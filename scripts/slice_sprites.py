#!/usr/bin/env python3
"""
Slice 4x2 or 2x2 stylized 3D figurine sheets on pure white background into
individual 256x256 transparent PNGs with floodfill background + soft contact
shadow removal, enclosed pure-white hole cleanup, and clean bright-arena edges.
"""
import os
import sys
from collections import deque
import numpy as np
from PIL import Image


def find_valley(projection: np.ndarray, target: int, radius: int) -> int:
    lo = max(1, target - radius)
    hi = min(len(projection) - 2, target + radius)
    window = projection[lo:hi + 1]
    return lo + int(np.argmin(window))


def remove_white_bg_floodfill(rgba: np.ndarray) -> np.ndarray:
    h, w, _ = rgba.shape
    r = rgba[:, :, 0].astype(np.int16)
    g = rgba[:, :, 1].astype(np.int16)
    b = rgba[:, :, 2].astype(np.int16)

    max_c = np.maximum(np.maximum(r, g), b)
    min_c = np.minimum(np.minimum(r, g), b)
    sat = max_c - min_c
    lum = (r + g + b) // 3

    # Background candidate: pure white + very light neutral studio gray (catches soft floor shadows)
    is_bg_cand = ((lum >= 224) & (sat <= 24)) | ((lum >= 204) & (sat <= 12))
    is_fringe = (lum >= 195) & (sat <= 32)

    visited = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if is_bg_cand[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_bg_cand[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_bg_cand[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_bg_cand[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    out = rgba.copy()
    out[visited, 3] = 0

    # Clean enclosed interior pure-white holes (e.g., inside arms, wings, rings, legs)
    interior_white = (~visited) & (lum >= 242) & (sat <= 10)
    seen_hole = np.zeros((h, w), dtype=bool)
    for y in range(h):
        for x in range(w):
            if interior_white[y, x] and not seen_hole[y, x]:
                comp = []
                hq = deque([(y, x)])
                seen_hole[y, x] = True
                while hq:
                    cy, cx = hq.popleft()
                    comp.append((cy, cx))
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < h and 0 <= nx < w and interior_white[ny, nx] and not seen_hole[ny, nx]:
                            seen_hole[ny, nx] = True
                            hq.append((ny, nx))
                if len(comp) >= 45:
                    for cy, cx in comp:
                        out[cy, cx, 3] = 0
                        visited[cy, cx] = True

    # Smooth 1px anti-aliased fringe feathering (natural on bright sunlit arena, zero dark smudge!)
    bg_mask = visited
    dil1 = bg_mask.copy()
    dil1[1:, :] |= bg_mask[:-1, :]
    dil1[:-1, :] |= bg_mask[1:, :]
    dil1[:, 1:] |= bg_mask[:, :-1]
    dil1[:, :-1] |= bg_mask[:, 1:]

    fringe_ring = dil1 & (~bg_mask) & is_fringe
    fringe_alpha = np.clip((248 - lum) * 4, 0, 255).astype(np.uint8)
    out[fringe_ring, 3] = np.minimum(out[fringe_ring, 3], fringe_alpha[fringe_ring])

    return out


def crop_and_center(rgba: np.ndarray, size: int = 256, pad: int = 10) -> Image.Image:
    alpha = rgba[:, :, 3]
    ys, xs = np.where(alpha > 36)
    if len(xs) == 0 or len(ys) == 0:
        return Image.new("RGBA", (size, size), (0, 0, 0, 0))

    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    cropped = Image.fromarray(rgba[y0:y1, x0:x1], mode="RGBA")

    cw, ch = cropped.size
    avail = size - pad * 2
    scale = min(avail / max(1, cw), avail / max(1, ch))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ox = (size - nw) // 2
    oy = size - pad - nh - max(0, (avail - nh) // 4)
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def slice_sheet(sheet_path: str, cols: int, rows: int, names: list[str], out_dir: str):
    assert len(names) == cols * rows, f"Expected {cols*rows} names for {cols}x{rows} sheet, got {len(names)}"
    os.makedirs(out_dir, exist_ok=True)
    img = Image.open(sheet_path).convert("RGBA")
    arr = np.array(img)
    h, w, _ = arr.shape

    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    ink = ((r + g + b) // 3 < 232).astype(np.int32)

    row_proj = ink.sum(axis=1)
    y_splits = [0]
    for ri in range(1, rows):
        y_splits.append(find_valley(row_proj, (ri * h) // rows, h // (rows * 4)))
    y_splits.append(h)

    for row_idx in range(rows):
        y0, y1 = y_splits[row_idx], y_splits[row_idx + 1]
        col_proj = ink[y0:y1, :].sum(axis=0)
        x_splits = [0]
        for ci in range(1, cols):
            x_splits.append(find_valley(col_proj, (ci * w) // cols, w // (cols * 3)))
        x_splits.append(w)

        for col_idx in range(cols):
            x0, xc1 = x_splits[col_idx], x_splits[col_idx + 1]
            cell = arr[y0:y1, x0:xc1]
            cleaned = remove_white_bg_floodfill(cell)
            sprite = crop_and_center(cleaned, size=256, pad=10)
            name = names[row_idx * cols + col_idx]
            out_path = os.path.join(out_dir, f"{name}.png")
            sprite.save(out_path, "PNG")
            print(f"Saved {out_path} (cell {x0}:{xc1}, {y0}:{y1})")


if __name__ == "__main__":
    # Usage: slice_sprites.py <sheet_path> <out_dir> <cols> <rows> <name1> ...
    if len(sys.argv) < 6:
        print("Usage: slice_sprites.py <sheet_path> <out_dir> <cols> <rows> <names...>")
        sys.exit(1)
    slice_sheet(sys.argv[1], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5:], sys.argv[2])
