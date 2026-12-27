#!/usr/bin/env python3
"""
Slice 4x2 chibi sprite sheets on solid white background into individual
256x256 transparent PNGs with edge-connected flood-fill background removal
and anti-aliased edge feathering (zero white halo on dark arenas).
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

    # Background candidate: bright & neutral (near white / very light gray)
    is_bg_cand = (lum >= 225) & (sat <= 26)
    # Soft fringe candidate adjacent to bg
    is_fringe = (lum >= 195) & (sat <= 38)

    visited = np.zeros((h, w), dtype=bool)
    q = deque()

    # Seed from all 4 borders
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

    # 4-connected BFS flood fill
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    out = rgba.copy()
    out[visited, 3] = 0

    # Clean tiny stray 1px bright fringe touching transparent pixels (kills white halo!)
    bg_mask = visited
    # Dilate bg_mask by 1 pixel
    dil1 = bg_mask.copy()
    dil1[1:, :] |= bg_mask[:-1, :]
    dil1[:-1, :] |= bg_mask[1:, :]
    dil1[:, 1:] |= bg_mask[:, :-1]
    dil1[:, :-1] |= bg_mask[:, 1:]

    fringe_ring = dil1 & (~bg_mask) & is_fringe
    # Fade alpha smoothly based on brightness
    fringe_alpha = np.clip((248 - lum) * 4, 0, 255).astype(np.uint8)
    out[fringe_ring, 3] = np.minimum(out[fringe_ring, 3], fringe_alpha[fringe_ring])

    # Second 1px de-halo pass for remaining bright white edge pixels
    bg2 = out[:, :, 3] < 40
    dil2 = bg2.copy()
    dil2[1:, :] |= bg2[:-1, :]
    dil2[:-1, :] |= bg2[1:, :]
    dil2[:, 1:] |= bg2[:, :-1]
    dil2[:, :-1] |= bg2[:, 1:]
    fringe2 = dil2 & (~bg2) & (lum >= 210) & (sat <= 32)
    out[fringe2, 3] = np.minimum(out[fringe2, 3], 90)
    # Darken faint white fringe RGB slightly so dark-arena blending looks crisp
    out[fringe2, 0] = (out[fringe2, 0].astype(np.float32) * 0.65).astype(np.uint8)
    out[fringe2, 1] = (out[fringe2, 1].astype(np.float32) * 0.65).astype(np.uint8)
    out[fringe2, 2] = (out[fringe2, 2].astype(np.float32) * 0.65).astype(np.uint8)

    return out


def crop_and_center(rgba: np.ndarray, size: int = 256, pad: int = 12) -> Image.Image:
    alpha = rgba[:, :, 3]
    # Ignore tiny isolated speckles via threshold
    ys, xs = np.where(alpha > 32)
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
    # Slightly bottom-weighted so character feet anchor cleanly on hex tiles
    oy = size - pad - nh - max(0, (avail - nh) // 4)
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def slice_sheet(sheet_path: str, names: list[str], out_dir: str):
    assert len(names) == 8, f"Expected 8 names for 4x2 sheet, got {len(names)}"
    os.makedirs(out_dir, exist_ok=True)
    img = Image.open(sheet_path).convert("RGBA")
    arr = np.array(img)
    h, w, _ = arr.shape

    # Compute ink density projections to locate optimal split valleys
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    ink = ((r + g + b) // 3 < 235).astype(np.int32)

    row_proj = ink.sum(axis=1)
    y_mid = find_valley(row_proj, h // 2, h // 8)
    y_splits = [0, y_mid, h]

    for row_idx in range(2):
        y0, y1 = y_splits[row_idx], y_splits[row_idx + 1]
        col_proj = ink[y0:y1, :].sum(axis=0)
        x1 = find_valley(col_proj, w // 4, w // 12)
        x2 = find_valley(col_proj, w // 2, w // 12)
        x3 = find_valley(col_proj, (3 * w) // 4, w // 12)
        x_splits = [0, x1, x2, x3, w]

        for col_idx in range(4):
            x0, xc1 = x_splits[col_idx], x_splits[col_idx + 1]
            cell = arr[y0:y1, x0:xc1]
            cleaned = remove_white_bg_floodfill(cell)
            sprite = crop_and_center(cleaned, size=256, pad=10)
            name = names[row_idx * 4 + col_idx]
            out_path = os.path.join(out_dir, f"{name}.png")
            sprite.save(out_path, "PNG")
            print(f"Saved {out_path} (cell {x0}:{xc1}, {y0}:{y1})")


if __name__ == "__main__":
    # Usage: slice_sprites.py <sheet_path> <out_dir> <name1> ... <name8>
    if len(sys.argv) != 11:
        print("Usage: slice_sprites.py <sheet_path> <out_dir> <8 sprite names>")
        sys.exit(1)
    slice_sheet(sys.argv[1], sys.argv[3:], sys.argv[2])
