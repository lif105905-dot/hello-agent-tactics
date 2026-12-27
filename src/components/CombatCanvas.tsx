import React, { useEffect, useRef } from 'react';
import {
  ARENA_BG_URL,
  getCachedImage,
  getUnitSpriteUrl,
  preloadAllSprites,
} from '../data/sprites';
import { ITEMS } from '../data/items';
import { getPrimaryOriginTrait, hexToRgba, TRAITS } from '../data/traits';
import { UNITS } from '../data/units';
import {
  BOARD_COLS,
  BOARD_ROWS,
  continuousHexToPixel,
  getHexPolygonPoints,
  hexToPixel,
} from '../engine/hex';
import {
  ArchitectureBusLink,
  BoardUnitInstance,
  CombatFrame,
  CombatRecording,
  CombatUnitSnapshot,
  EnemyUnitSpec,
  HexCoord,
  ItemId,
  TraitId,
} from '../types/game';

export const BOARD_CANVAS_W = 960;
export const BOARD_CANVAS_H = 540;
export const HEX_RADIUS = 41;
export const HEX_ORIGIN_X = 286;
export const HEX_ORIGIN_Y = 154;

const BUS_COLORS: Record<ArchitectureBusLink['type'], string> = {
  tool_bus: '#22d3ee',
  gssc_pipe: '#f59e0b',
  reflect_arc: '#10b981',
  a2a_mesh: '#a78bfa',
};

interface CombatCanvasProps {
  mode: 'prep' | 'combat';
  prepPlayerUnits: BoardUnitInstance[];
  prepEnemies: EnemyUnitSpec[];
  busLinks: ArchitectureBusLink[];
  blueprintHints: { unitId: string; row: number; col: number }[];
  recording: CombatRecording | null;
  playheadFloat: number;
  highlightedUid: string | null;
  highlightedTraitId: TraitId | null;
  hoveredHex: HexCoord | null;
  draggingUid: string | null;
  starUpEffect: { uid: string; star: 2 | 3; ts: number } | null;
}

function drawHex(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  fill: string,
  stroke: string,
  lineWidth = 1.4,
) {
  const pts = getHexPolygonPoints(cx, cy, radius);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 6; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function hashSeed(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h % 1000) / 100;
}

function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fill: string,
  font: string,
  stroke = 'rgba(2, 6, 23, 0.92)',
  lineWidth = 3.5,
) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

export const CombatCanvas: React.FC<CombatCanvasProps> = (props) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  useEffect(() => {
    preloadAllSprites();
  }, []);

  useEffect(() => {
    let rafId = 0;

    const render = (nowMs: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const p = propsRef.current;
          const dpr = window.devicePixelRatio || 1;
          if (canvas.width !== BOARD_CANVAS_W * dpr || canvas.height !== BOARD_CANVAS_H * dpr) {
            canvas.width = BOARD_CANVAS_W * dpr;
            canvas.height = BOARD_CANVAS_H * dpr;
          }

          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, BOARD_CANVAS_W, BOARD_CANVAS_H);

          const frameIdx = p.recording
            ? Math.min(p.recording.frames.length - 1, Math.max(0, Math.floor(p.playheadFloat)))
            : 0;
          const nextFrameIdx = p.recording
            ? Math.min(p.recording.frames.length - 1, frameIdx + 1)
            : 0;
          const prevFrameIdx = Math.max(0, frameIdx - 1);
          const alpha = p.recording ? Math.min(1, Math.max(0, p.playheadFloat - frameIdx)) : 0;
          const currFrame: CombatFrame | null = p.recording ? p.recording.frames[frameIdx] : null;
          const nextFrame: CombatFrame | null = p.recording ? p.recording.frames[nextFrameIdx] : null;
          const prevFrame: CombatFrame | null = p.recording ? p.recording.frames[prevFrameIdx] : null;

          // Subtle camera shake on heavy impacts / overflows / big ults
          let shakeX = 0;
          let shakeY = 0;
          if (p.mode === 'combat' && p.recording && currFrame) {
            const hasBigVfx = currFrame.vfx.some(
              (v) =>
                v.kind === 'aoe_wave' ||
                v.kind === 'grpo_branches' ||
                v.kind === 'inject_hijack' ||
                v.kind === 'boss_phase2',
            );
            if (hasBigVfx || currFrame.contextOverflowTicks > 0) {
              const mag = currFrame.contextOverflowTicks > 0 ? 3.5 : 4.2;
              shakeX = Math.sin(nowMs * 0.08) * mag;
              shakeY = Math.cos(nowMs * 0.11) * mag * 0.7;
            }
          }
          ctx.translate(shakeX, shakeY);

          // 0. Draw Full-Bleed Sunlit 3D Floating Sky-Island Arena Background
          const bgImg = getCachedImage(ARENA_BG_URL);
          if (bgImg) {
            ctx.drawImage(bgImg, 0, 0, BOARD_CANVAS_W, BOARD_CANVAS_H);
          } else {
            const fallbackBg = ctx.createRadialGradient(
              BOARD_CANVAS_W / 2,
              BOARD_CANVAS_H / 2,
              50,
              BOARD_CANVAS_W / 2,
              BOARD_CANVAS_H / 2,
              520,
            );
            fallbackBg.addColorStop(0, '#f8ecd4');
            fallbackBg.addColorStop(1, '#9bd5f8');
            ctx.fillStyle = fallbackBg;
            ctx.fillRect(0, 0, BOARD_CANVAS_W, BOARD_CANVAS_H);
          }

          // Subtle sunlit shimmer motes
          const motePulse = 0.16 + 0.1 * Math.sin(nowMs * 0.0022);
          const sunGlow = ctx.createRadialGradient(BOARD_CANVAS_W * 0.5, 48, 12, BOARD_CANVAS_W * 0.5, 48, 220);
          sunGlow.addColorStop(0, `rgba(255, 248, 220, ${motePulse})`);
          sunGlow.addColorStop(1, 'rgba(255, 248, 220, 0)');
          ctx.fillStyle = sunGlow;
          ctx.fillRect(240, 0, 480, 220);

          // Context Overheat / Overflow Arena Rim Warning
          if (p.mode === 'combat' && currFrame) {
            if (currFrame.contextOverflowTicks > 0) {
              ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
              ctx.lineWidth = 8;
              ctx.strokeRect(4, 4, BOARD_CANVAS_W - 8, BOARD_CANVAS_H - 8);
            } else if (currFrame.contextLoad >= 70) {
              ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
              ctx.lineWidth = 4;
              ctx.strokeRect(2, 2, BOARD_CANVAS_W - 4, BOARD_CANVAS_H - 4);
            }
          }

          // 1. Draw Stylized Sunlit Translucent 4x6 Hex Grid on the Marble Stage
          const showStrongGrid = p.mode === 'prep' || Boolean(p.draggingUid);
          for (let r = 0; r < BOARD_ROWS; r++) {
            for (let c = 0; c < BOARD_COLS; c++) {
              const { x, y } = hexToPixel(r, c, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y);
              const isPlayerRow = r >= 2;
              const isHovered = p.hoveredHex?.row === r && p.hoveredHex?.col === c;

              let fill = 'rgba(255, 252, 240, 0.16)';
              let stroke = isPlayerRow
                ? 'rgba(180, 128, 38, 0.48)'
                : 'rgba(225, 29, 72, 0.26)';
              let lw = 1.3;

              if (p.mode === 'combat') {
                fill = 'rgba(255, 255, 255, 0.06)';
                stroke = 'rgba(180, 145, 88, 0.22)';
              } else if (isHovered) {
                fill = isPlayerRow
                  ? 'rgba(14, 165, 233, 0.3)'
                  : 'rgba(244, 63, 94, 0.22)';
                stroke = isPlayerRow ? '#0284c7' : '#e11d48';
                lw = 2.6;
              } else if (p.draggingUid && isPlayerRow) {
                fill = 'rgba(14, 165, 233, 0.2)';
                stroke = 'rgba(2, 132, 199, 0.72)';
                lw = 1.8;
              } else if (showStrongGrid && isPlayerRow) {
                fill = 'rgba(255, 250, 232, 0.28)';
                stroke = 'rgba(196, 142, 42, 0.56)';
              }

              drawHex(ctx, x, y, HEX_RADIUS - 2.5, fill, stroke, lw);
            }
          }

          // Subtle golden tactical midline during prep
          if (p.mode === 'prep') {
            const midY =
              (hexToPixel(1, 0, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y).y +
                hexToPixel(2, 0, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y).y) /
              2;
            ctx.save();
            ctx.setLineDash([8, 8]);
            ctx.strokeStyle = 'rgba(180, 125, 35, 0.5)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(235, midY);
            ctx.lineTo(725, midY);
            ctx.stroke();
            ctx.restore();
          }

          // 2. Blueprint ghost hints (only in prep when enabled)
          if (p.mode === 'prep' && p.blueprintHints.length > 0) {
            for (const hint of p.blueprintHints) {
              const occupied = p.prepPlayerUnits.some(
                (u) =>
                  u.location.type === 'board' &&
                  u.location.row === hint.row &&
                  u.location.col === hint.col,
              );
              if (occupied) continue;
              const def = UNITS[hint.unitId];
              if (!def) continue;
              const { x, y } = hexToPixel(hint.row, hint.col, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y);
              ctx.save();
              ctx.setLineDash([5, 4]);
              drawHex(ctx, x, y, HEX_RADIUS - 7, 'rgba(34, 211, 238, 0.08)', 'rgba(34, 211, 238, 0.65)', 1.6);
              ctx.setLineDash([]);
              const ghostSprite = getCachedImage(getUnitSpriteUrl(hint.unitId, 'player'));
              if (ghostSprite) {
                ctx.globalAlpha = 0.26;
                ctx.drawImage(ghostSprite, x - 26, y - 34, 52, 52);
              }
              ctx.globalAlpha = 0.85;
              drawOutlinedText(ctx, def.name.slice(0, 4), x, y + 18, '#a5f3fc', 'bold 10px sans-serif');
              ctx.restore();
            }
          }

          // 3. Animated Energy Bus Tethers (spatial architecture synergy links)
          const linksToDraw = p.mode === 'combat' && p.recording ? p.recording.busLinks : p.busLinks;
          const pulsePhase = (nowMs * 0.0018) % 1;

          for (const link of linksToDraw) {
            let p1 = hexToPixel(link.fromPos.row, link.fromPos.col, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y);
            let p2 = hexToPixel(link.toPos.row, link.toPos.col, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y);

            if (p.mode === 'combat' && currFrame) {
              const u1 = currFrame.units.find((u) => u.uid === link.fromUid && u.alive);
              const u2 = currFrame.units.find((u) => u.uid === link.toUid && u.alive);
              if (!u1 || !u2) continue;
              p1 = continuousHexToPixel(u1.y, u1.x, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y);
              p2 = continuousHexToPixel(u2.y, u2.x, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y);
            }

            const busColor = BUS_COLORS[link.type];
            ctx.save();
            ctx.strokeStyle = busColor;
            ctx.globalAlpha = 0.34;
            ctx.lineWidth = 8;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();

            ctx.globalAlpha = 0.92;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();

            // Traveling energy orbs along the tether
            for (const offset of [0, 0.5]) {
              const t = (pulsePhase + offset) % 1;
              const ox = lerp(p1.x, p2.x, t);
              const oy = lerp(p1.y, p2.y, t);
              ctx.beginPath();
              ctx.arc(ox, oy, 4, 0, Math.PI * 2);
              ctx.fillStyle = '#ffffff';
              ctx.fill();
              ctx.beginPath();
              ctx.arc(ox, oy, 7, 0, Math.PI * 2);
              ctx.fillStyle = busColor;
              ctx.globalAlpha = 0.45;
              ctx.fill();
              ctx.globalAlpha = 0.92;
            }
            ctx.restore();
          }

          // 3b. Same-Trait Resonance Tethers when hovering/pinning a trait in prep
          if (p.mode === 'prep' && p.highlightedTraitId) {
            const trColor = TRAITS[p.highlightedTraitId]?.color ?? '#38bdf8';
            const matchedUnits = p.prepPlayerUnits.filter(
              (u) =>
                u.location.type === 'board' &&
                UNITS[u.defId]?.traits.includes(p.highlightedTraitId!),
            );
            if (matchedUnits.length >= 2) {
              ctx.save();
              ctx.strokeStyle = hexToRgba(trColor, 0.72);
              ctx.lineWidth = 2.6;
              ctx.setLineDash([7, 5]);
              ctx.lineDashOffset = -(nowMs * 0.03);
              for (let i = 0; i < matchedUnits.length; i++) {
                const a = matchedUnits[i];
                const b = matchedUnits[(i + 1) % matchedUnits.length];
                if (matchedUnits.length === 2 && i === 1) break;
                if (a.location.type !== 'board' || b.location.type !== 'board') continue;
                const pa = hexToPixel(a.location.row, a.location.col, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y);
                const pb = hexToPixel(b.location.row, b.location.col, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y);
                ctx.beginPath();
                ctx.moveTo(pa.x, pa.y + 15);
                ctx.lineTo(pb.x, pb.y + 15);
                ctx.stroke();
              }
              ctx.restore();
            }
          }

          // Collect recent combat attack/lunge & hit cues per unit for lively animations
          const lungeByPos = new Map<string, { dx: number; dy: number; intensity: number }>();
          const recentFramesStart = Math.max(0, frameIdx - 5);
          if (p.mode === 'combat' && p.recording) {
            for (let t = recentFramesStart; t <= frameIdx; t++) {
              const fr = p.recording.frames[t];
              const age = (p.playheadFloat - t) / 5;
              if (age < 0 || age > 1) continue;
              const intensity = Math.sin(age * Math.PI); // smooth punch out & recoil
              for (const ev of fr.vfx) {
                if (
                  ev.kind === 'projectile' ||
                  ev.kind === 'grounded_crit' ||
                  ev.kind === 'hallucinate' ||
                  ev.kind === 'inject_hijack'
                ) {
                  const key = `${Math.round(ev.fromY)}_${Math.round(ev.fromX)}`;
                  const dx = ev.toX - ev.fromX;
                  const dy = ev.toY - ev.fromY;
                  const len = Math.hypot(dx, dy) || 1;
                  lungeByPos.set(key, {
                    dx: (dx / len) * 14 * intensity,
                    dy: (dy / len) * 11 * intensity,
                    intensity,
                  });
                }
              }
            }
          }

          // Helper to render a full chibi hero / boss sprite with skeletal motion & TFT overhead HUD
          interface RenderUnitData {
            uid: string;
            defId: string;
            name: string;
            icon: string;
            color: string;
            team: 'player' | 'enemy';
            star: 1 | 2 | 3;
            px: number;
            py: number;
            hp: number;
            maxHp: number;
            shield: number;
            mana: number;
            maxMana: number;
            isBoss?: boolean;
            isSummon?: boolean;
            phase2?: boolean;
            grievous?: boolean;
            hallucShield?: number;
            hijacked?: boolean;
            vulnerable?: boolean;
            casting?: boolean;
            reactPhase?: 0 | 1 | 2 | 3;
            items: ItemId[];
            traits?: TraitId[];
            primaryTraitColor?: string;
            traitMatched?: boolean;
            traitDimmed?: boolean;
            isSelected?: boolean;
            isHovered?: boolean;
            isDragging?: boolean;
            movingFrac?: number;
            hitFlash?: boolean;
            lungeDx?: number;
            lungeDy?: number;
            faceLeft?: boolean;
          }

          const drawChibiUnit = (u: RenderUnitData) => {
            const seed = hashSeed(u.uid);
            const tSec = nowMs * 0.001;
            const breath = Math.sin(tSec * 3.8 + seed * 6.28);
            const hop = u.movingFrac ? Math.sin(u.movingFrac * Math.PI) * 14 : 0;
            const idleBob = u.movingFrac ? 0 : Math.abs(breath) * 2.5;

            const baseSpriteSize = u.isBoss
              ? 122
              : u.isSummon
                ? 72
                : u.star === 3
                  ? 100
                  : u.star === 2
                    ? 92
                    : 84;

            const castScale = u.casting ? 1.15 : 1.0;
            const hitRecoilX = u.hitFlash ? (u.team === 'player' ? -4 : 4) : 0;
            const hitRecoilY = u.hitFlash ? (u.team === 'player' ? 4 : -4) : 0;

            const cx = u.px + (u.lungeDx ?? 0) + hitRecoilX;
            const cy = u.py + (u.lungeDy ?? 0) + hitRecoilY;

            ctx.save();
            if (u.isDragging) ctx.globalAlpha = 0.35;
            else if (u.traitDimmed) ctx.globalAlpha = 0.45;

            // 1. Soft sunlit contact shadow
            const shadowScale = Math.max(0.65, 1 - hop * 0.02);
            ctx.beginPath();
            ctx.ellipse(u.px, u.py + 16, (u.isBoss ? 34 : 24) * shadowScale, (u.isBoss ? 12 : 9) * shadowScale, 0, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(72, 54, 32, 0.36)';
            ctx.fill();

            // 2. Pedestal Aura Ring (Trait Color Family / Star level / Selection / Boss / Hallucination Shield)
            const ringRx = u.isBoss ? 38 : 27;
            const ringRy = u.isBoss ? 14 : 10;

            if (u.team === 'player' && u.primaryTraitColor && !u.isSummon) {
              const traitPulse = u.traitMatched ? 0.78 + 0.22 * Math.sin(tSec * 7) : 0.42;
              ctx.beginPath();
              ctx.ellipse(u.px, u.py + 15, ringRx + (u.traitMatched ? 4 : 1), ringRy + (u.traitMatched ? 2 : 0.5), 0, 0, Math.PI * 2);
              ctx.fillStyle = hexToRgba(u.primaryTraitColor, u.traitMatched ? 0.28 : 0.12);
              ctx.fill();
              ctx.strokeStyle = hexToRgba(u.primaryTraitColor, traitPulse);
              ctx.lineWidth = u.traitMatched ? 3.2 : 1.9;
              ctx.stroke();
            }

            if (u.isSelected || u.isHovered) {
              ctx.beginPath();
              ctx.ellipse(u.px, u.py + 15, ringRx + 6, ringRy + 3, 0, 0, Math.PI * 2);
              ctx.strokeStyle = '#fbbf24';
              ctx.lineWidth = 2.6;
              ctx.stroke();
            }

            if (u.isBoss) {
              ctx.beginPath();
              ctx.ellipse(u.px, u.py + 15, ringRx, ringRy, 0, 0, Math.PI * 2);
              ctx.strokeStyle = u.phase2
                ? `rgba(225, 29, 72, ${0.85 + 0.15 * Math.sin(tSec * 9)})`
                : `rgba(244, 63, 94, ${0.65 + 0.3 * Math.sin(tSec * 5)})`;
              ctx.lineWidth = u.phase2 ? 4.5 : 3;
              ctx.stroke();
            } else if (u.isSummon) {
              ctx.beginPath();
              ctx.ellipse(u.px, u.py + 15, ringRx - 3, ringRy - 1, 0, 0, Math.PI * 2);
              ctx.strokeStyle = '#a78bfa';
              ctx.lineWidth = 2.4;
              ctx.stroke();
            } else if (u.team === 'player' && u.star >= 2) {
              ctx.beginPath();
              ctx.ellipse(u.px, u.py + 15, ringRx, ringRy, 0, 0, Math.PI * 2);
              ctx.strokeStyle = u.star === 3 ? '#fbbf24' : '#38bdf8';
              ctx.lineWidth = u.star === 3 ? 2.8 : 2;
              ctx.stroke();
            }

            if (u.hallucShield && u.hallucShield > 0) {
              ctx.save();
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.ellipse(u.px, u.py + 14, ringRx + 3, ringRy + 2, 0, 0, Math.PI * 2);
              ctx.strokeStyle = '#c084fc';
              ctx.lineWidth = 2.2;
              ctx.stroke();
              ctx.restore();
            }

            if (u.hijacked) {
              ctx.beginPath();
              ctx.arc(cx, cy - 12, 38, 0, Math.PI * 2);
              ctx.strokeStyle = '#f43f5e';
              ctx.lineWidth = 3.2;
              ctx.stroke();
            }

            // Cast arcane ground glow
            if (u.casting) {
              const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 48);
              glow.addColorStop(0, u.color);
              glow.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.save();
              ctx.globalAlpha = 0.55;
              ctx.fillStyle = glow;
              ctx.beginPath();
              ctx.arc(cx, cy - 8, 48, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }

            // 3. Draw Chibi Character Sprite with squash-and-stretch
            const spriteUrl = getUnitSpriteUrl(u.defId, u.team);
            const sprite = getCachedImage(spriteUrl);

            ctx.save();
            ctx.translate(cx, cy + 16 - hop - idleBob);
            const sx = (u.faceLeft ? -1 : 1) * (1 - breath * 0.022) * castScale;
            const sy = (1 + breath * 0.032) * castScale;
            ctx.scale(sx, sy);

            if (sprite) {
              if (u.hitFlash) {
                ctx.filter = 'brightness(1.85) saturate(0.7)';
              }
              ctx.drawImage(
                sprite,
                -baseSpriteSize / 2,
                -baseSpriteSize + 8,
                baseSpriteSize,
                baseSpriteSize,
              );
              ctx.filter = 'none';
            } else {
              // Crisp fallback crest while loading
              ctx.beginPath();
              ctx.arc(0, -28, 24, 0, Math.PI * 2);
              ctx.fillStyle = u.team === 'player' ? '#13264a' : '#33122a';
              ctx.fill();
              ctx.strokeStyle = u.color;
              ctx.lineWidth = 2.5;
              ctx.stroke();
              ctx.font = '20px sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(u.icon, 0, -28);
            }
            ctx.restore();

            // 4. Star-Up Golden Light Pillar (in Prep right after merging)
            if (p.starUpEffect && p.starUpEffect.uid === u.uid) {
              const ageMs = nowMs - p.starUpEffect.ts;
              if (ageMs >= 0 && ageMs < 1400) {
                const prog = ageMs / 1400;
                const beamAlpha = 1 - prog;
                const beamGrad = ctx.createLinearGradient(cx, cy - 160, cx, cy + 20);
                beamGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
                beamGrad.addColorStop(0.5, `rgba(253, 224, 71, ${beamAlpha * 0.65})`);
                beamGrad.addColorStop(1, `rgba(251, 191, 36, ${beamAlpha * 0.9})`);
                ctx.fillStyle = beamGrad;
                ctx.fillRect(cx - 28 * (1 - prog * 0.3), cy - 160, 56 * (1 - prog * 0.3), 180);
              }
            }

            // 5. Crisp TFT Overhead HP + Shield + Mana Bar
            const barW = u.isBoss ? 72 : 52;
            const barH = u.isBoss ? 7 : 6;
            const barX = cx - barW / 2;
            const barY = cy - baseSpriteSize + 10 - hop;

            // Star or Boss badge left of bar
            if (u.isBoss) {
              drawOutlinedText(
                ctx,
                u.phase2 ? 'BOSS · 二阶段!' : 'BOSS',
                cx,
                barY - 9,
                u.phase2 ? '#fde047' : '#fb7185',
                '900 10px sans-serif',
              );
            } else if (u.isSummon) {
              drawOutlinedText(ctx, 'A2A子代理', cx, barY - 8, '#ddd6fe', 'bold 9px sans-serif');
            } else if (u.team === 'player') {
              const starStr = '★'.repeat(u.star);
              const starColor =
                u.star === 3 ? '#fde047' : u.star === 2 ? '#7dd3fc' : '#e2e8f0';
              drawOutlinedText(ctx, starStr, cx, barY - 8, starColor, 'bold 11px sans-serif');
            }

            // Outer frame
            ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
            ctx.fillRect(barX - 1.5, barY - 1.5, barW + 3, barH + 5.5);

            // HP Fill
            const hpPct = Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp)));
            const hpColor = u.hijacked
              ? '#f43f5e'
              : u.team === 'player'
                ? '#22c55e'
                : u.isBoss
                  ? '#e11d48'
                  : '#f43f5e';
            ctx.fillStyle = hpColor;
            ctx.fillRect(barX, barY, barW * hpPct, barH);

            // TFT-style HP segment ticks
            ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
            const segCount = u.isBoss ? 6 : 4;
            for (let s = 1; s < segCount; s++) {
              ctx.fillRect(barX + (barW * s) / segCount, barY, 1, barH);
            }

            // Shield overlay
            if (u.shield > 0) {
              const shPct = Math.min(1, u.shield / Math.max(1, u.maxHp));
              ctx.fillStyle = '#f8fafc';
              ctx.fillRect(barX, barY, barW * shPct, 2.5);
            }

            // Mana Fill
            const manaPct = Math.max(0, Math.min(1, u.mana / Math.max(1, u.maxMana)));
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(barX, barY + barH + 0.5, barW, 3);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(barX, barY + barH + 0.5, barW * manaPct, 3);

            // Equipped plugin icon pips right under/beside bar
            if (u.items.length > 0) {
              for (let k = 0; k < u.items.length; k++) {
                const it = ITEMS[u.items[k]];
                const ix = barX + barW + 7 + k * 12;
                const iy = barY + 4;
                ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
                ctx.beginPath();
                ctx.arc(ix, iy, 6, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = it?.color ?? '#fbbf24';
                ctx.lineWidth = 1.4;
                ctx.stroke();
                ctx.font = '8px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(it?.icon ?? '⚡', ix, iy + 0.5);
              }
            }

            // Status callouts
            if (u.reactPhase && u.reactPhase > 0) {
              const tag =
                u.reactPhase === 1 ? '💭思考' : u.reactPhase === 2 ? '⚡行动' : '👁观察';
              drawOutlinedText(ctx, tag, cx, barY - 21, '#67e8f9', 'bold 10px sans-serif');
            } else if (u.grievous) {
              drawOutlinedText(ctx, '重伤', cx + barW / 2 + 12, barY - 4, '#34d399', 'bold 9px sans-serif');
            } else if (u.vulnerable) {
              drawOutlinedText(ctx, '易伤!', cx + barW / 2 + 12, barY - 4, '#fb7185', 'bold 10px sans-serif');
            }

            // Clean Nameplate ONLY on hover/selected/Boss or Prep allies (subtle compact pill)
            if (u.isBoss || u.isHovered || u.isSelected || (p.mode === 'prep' && u.team === 'player')) {
              const label = u.name.slice(0, 7);
              drawOutlinedText(
                ctx,
                label,
                u.px,
                u.py + 28,
                u.team === 'enemy' ? '#fda4af' : '#e2e8f0',
                '600 11px "Inter", sans-serif',
              );
            }

            // Compact Trait Color Gems beneath player units in Prep for instant same-color-family grouping
            if (p.mode === 'prep' && u.team === 'player' && u.traits && u.traits.length > 0) {
              const dotR = 3.6;
              const spacing = 9.5;
              const totalW = (u.traits.length - 1) * spacing;
              const startX = u.px - totalW / 2;
              const dotY = u.py + 39;
              for (let idx = 0; idx < u.traits.length; idx++) {
                const tid = u.traits[idx];
                const tr = TRAITS[tid];
                if (!tr) continue;
                const isLit = p.highlightedTraitId === tid;
                ctx.beginPath();
                ctx.arc(startX + idx * spacing, dotY, isLit ? dotR + 1.4 : dotR, 0, Math.PI * 2);
                ctx.fillStyle = tr.color;
                ctx.fill();
                ctx.strokeStyle = isLit ? '#fef08a' : '#ffffff';
                ctx.lineWidth = isLit ? 1.8 : 1.1;
                ctx.stroke();
              }
            }

            ctx.restore();
          };

          // 4. Build depth-sorted unit list (painter's order by Y!)
          const renderList: RenderUnitData[] = [];

          if (p.mode === 'prep') {
            for (const e of p.prepEnemies) {
              const { x, y } = hexToPixel(e.row, e.col, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y);
              const isHov = p.hoveredHex?.row === e.row && p.hoveredHex?.col === e.col;
              renderList.push({
                uid: e.id,
                defId: e.id,
                name: e.name,
                icon: e.icon,
                color: e.color,
                team: 'enemy',
                star: e.isBoss ? 3 : 1,
                px: x,
                py: y,
                hp: e.maxHp,
                maxHp: e.maxHp,
                shield: 0,
                mana: 15,
                maxMana: e.maxMana,
                isBoss: e.isBoss,
                hallucShield: e.hallucinationShield,
                items: [],
                isSelected: p.highlightedUid === e.id,
                isHovered: isHov,
                faceLeft: e.col >= 3,
              });
            }

            for (const u of p.prepPlayerUnits) {
              if (u.location.type !== 'board') continue;
              const def = UNITS[u.defId];
              if (!def) continue;
              const { x, y } = hexToPixel(u.location.row, u.location.col, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y);
              const isHov = p.hoveredHex?.row === u.location.row && p.hoveredHex?.col === u.location.col;
              const primaryTrait = getPrimaryOriginTrait(def.traits);
              const matched = Boolean(p.highlightedTraitId && def.traits.includes(p.highlightedTraitId));
              renderList.push({
                uid: u.uid,
                defId: u.defId,
                name: def.name,
                icon: def.icon,
                color: def.color,
                team: 'player',
                star: u.star,
                px: x,
                py: y,
                hp: def.maxHp,
                maxHp: def.maxHp,
                shield: 0,
                mana: def.startMana,
                maxMana: def.maxMana,
                items: u.items,
                traits: def.traits,
                primaryTraitColor: p.highlightedTraitId && matched
                  ? TRAITS[p.highlightedTraitId].color
                  : primaryTrait.color,
                traitMatched: matched,
                traitDimmed: Boolean(p.highlightedTraitId && !matched),
                isSelected: p.highlightedUid === u.uid,
                isHovered: isHov,
                isDragging: p.draggingUid === u.uid,
                faceLeft: u.location.col >= 3,
              });
            }
          } else if (currFrame && nextFrame) {
            const nextMap = new Map<string, CombatUnitSnapshot>();
            for (const nu of nextFrame.units) nextMap.set(nu.uid, nu);
            const prevMap = new Map<string, CombatUnitSnapshot>();
            if (prevFrame) {
              for (const pu of prevFrame.units) prevMap.set(pu.uid, pu);
            }

            for (const cu of currFrame.units) {
              if (!cu.alive) continue;
              const nu = nextMap.get(cu.uid);
              const pu = prevMap.get(cu.uid);
              const ix = nu ? lerp(cu.x, nu.x, alpha) : cu.x;
              const iy = nu ? lerp(cu.y, nu.y, alpha) : cu.y;
              const ihp = nu ? lerp(cu.hp, nu.hp, alpha) : cu.hp;
              const imana = nu ? lerp(cu.mana, nu.mana, alpha) : cu.mana;
              const { x: px, y: py } = continuousHexToPixel(iy, ix, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y);

              const movingDist = nu ? Math.hypot(nu.x - cu.x, nu.y - cu.y) : 0;
              const hitFlash = Boolean(pu && cu.hp < pu.hp - 1);
              const lunge = lungeByPos.get(`${Math.round(cu.y)}_${Math.round(cu.x)}`);
              const faceLeft = lunge
                ? lunge.dx < -1
                : nu && Math.abs(nu.x - cu.x) > 0.02
                  ? nu.x < cu.x
                  : cu.col >= 3;

              renderList.push({
                uid: cu.uid,
                defId: cu.defId,
                name: cu.name,
                icon: cu.icon,
                color: cu.color,
                team: cu.team,
                star: cu.star,
                px,
                py,
                hp: ihp,
                maxHp: cu.maxHp,
                shield: cu.shield,
                mana: imana,
                maxMana: cu.maxMana,
                isBoss: cu.isBoss,
                isSummon: cu.isSummon,
                phase2: cu.phase2,
                grievous: Boolean(cu.grievousTicks && cu.grievousTicks > 0),
                hallucShield: cu.hallucinationShield,
                hijacked: cu.hijackedTicks > 0,
                vulnerable: cu.vulnerableTicks > 0,
                casting: cu.castingTicks > 0,
                reactPhase: cu.reactPhase,
                items: cu.items,
                primaryTraitColor:
                  cu.team === 'player' && UNITS[cu.defId]
                    ? getPrimaryOriginTrait(UNITS[cu.defId].traits).color
                    : undefined,
                isSelected: p.highlightedUid === cu.uid,
                movingFrac: movingDist > 0.01 ? alpha : 0,
                hitFlash,
                lungeDx: lunge?.dx ?? 0,
                lungeDy: lunge?.dy ?? 0,
                faceLeft,
              });
            }
          }

          renderList.sort((a, b) => a.py - b.py);
          for (const item of renderList) {
            drawChibiUnit(item);
          }

          // 5. Juicy Combat VFX Layer (projectiles, energy rings, crits, floating damage numbers)
          if (p.mode === 'combat' && p.recording) {
            const startT = Math.max(0, frameIdx - 12);
            for (let t = startT; t <= frameIdx; t++) {
              const fr = p.recording.frames[t];
              const age = (p.playheadFloat - t) / 12; // 0..1
              if (age < 0 || age > 1) continue;
              const fade = 1 - age;

              for (const ev of fr.vfx) {
                const pFrom = continuousHexToPixel(ev.fromY, ev.fromX, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y);
                const pTo = continuousHexToPixel(ev.toY, ev.toX, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y);
                // Shift anchor slightly up to torso height
                pFrom.y -= 14;
                pTo.y -= 14;

                ctx.save();
                ctx.globalAlpha = fade;

                if (ev.kind === 'hallucinate') {
                  ctx.setLineDash([6, 5]);
                  ctx.strokeStyle = '#c084fc';
                  ctx.lineWidth = 2.6;
                  ctx.beginPath();
                  ctx.moveTo(pFrom.x, pFrom.y);
                  ctx.lineTo(pTo.x, pTo.y);
                  ctx.stroke();
                  ctx.setLineDash([]);
                  drawOutlinedText(ctx, '幻觉偏斜!', pTo.x, pTo.y - 16 - age * 22, '#e879f9', 'bold 12px sans-serif');
                } else if (ev.kind === 'grounded_crit' || ev.kind === 'projectile') {
                  const prog = Math.min(1, age * 2.6);
                  const headX = lerp(pFrom.x, pTo.x, prog);
                  const headY = lerp(pFrom.y, pTo.y, prog);
                  const tailProg = Math.max(0, prog - 0.35);
                  const tailX = lerp(pFrom.x, pTo.x, tailProg);
                  const tailY = lerp(pFrom.y, pTo.y, tailProg);

                  // Tapered neon bolt
                  const grad = ctx.createLinearGradient(tailX, tailY, headX, headY);
                  grad.addColorStop(0, 'rgba(255,255,255,0)');
                  grad.addColorStop(1, ev.color);
                  ctx.strokeStyle = grad;
                  ctx.lineWidth = ev.kind === 'grounded_crit' ? 6 : 3.5;
                  ctx.lineCap = 'round';
                  ctx.beginPath();
                  ctx.moveTo(tailX, tailY);
                  ctx.lineTo(headX, headY);
                  ctx.stroke();

                  // Bright energy orb head
                  ctx.beginPath();
                  ctx.arc(headX, headY, ev.kind === 'grounded_crit' ? 6 : 3.8, 0, Math.PI * 2);
                  ctx.fillStyle = '#ffffff';
                  ctx.fill();

                  // Impact burst ring
                  if (prog >= 0.95) {
                    const burstAge = (age - 0.36) / 0.64;
                    if (burstAge > 0) {
                      ctx.beginPath();
                      ctx.arc(pTo.x, pTo.y, 8 + burstAge * (ev.kind === 'grounded_crit' ? 32 : 18), 0, Math.PI * 2);
                      ctx.strokeStyle = ev.color;
                      ctx.lineWidth = (ev.kind === 'grounded_crit' ? 3.5 : 2) * (1 - burstAge);
                      ctx.stroke();
                    }
                  }
                } else if (ev.kind === 'reflect_arc') {
                  ctx.strokeStyle = '#34d399';
                  ctx.lineWidth = 4;
                  ctx.beginPath();
                  ctx.moveTo(pFrom.x, pFrom.y);
                  ctx.quadraticCurveTo((pFrom.x + pTo.x) / 2, Math.min(pFrom.y, pTo.y) - 52, pTo.x, pTo.y);
                  ctx.stroke();
                  drawOutlinedText(ctx, '反思弹反!', (pFrom.x + pTo.x) / 2, Math.min(pFrom.y, pTo.y) - 34, '#6ee7b7', 'bold 12px sans-serif');
                } else if (ev.kind === 'gssc_suck') {
                  for (let k = 0; k < 8; k++) {
                    const ang = (k / 8) * Math.PI * 2 + age * 5.5;
                    const rad = (1 - age) * 95;
                    ctx.beginPath();
                    ctx.arc(pTo.x + Math.cos(ang) * rad, pTo.y + Math.sin(ang) * rad, 4.5, 0, Math.PI * 2);
                    ctx.fillStyle = '#fbbf24';
                    ctx.fill();
                  }
                  if (ev.text) {
                    drawOutlinedText(ctx, ev.text, pTo.x, pTo.y - 46 - age * 18, '#fde047', 'bold 13px sans-serif');
                  }
                } else if (ev.kind === 'grpo_branches' && ev.altTargets) {
                  for (const alt of ev.altTargets) {
                    const pt = continuousHexToPixel(alt.y, alt.x, HEX_RADIUS, HEX_ORIGIN_X, HEX_ORIGIN_Y);
                    pt.y -= 14;
                    ctx.beginPath();
                    ctx.moveTo(pFrom.x, pFrom.y);
                    ctx.lineTo(pt.x, pt.y);
                    ctx.strokeStyle = alt.chosen ? '#fde047' : 'rgba(148, 163, 184, 0.5)';
                    ctx.lineWidth = alt.chosen ? 5.5 : 2;
                    if (!alt.chosen) ctx.setLineDash([5, 5]);
                    ctx.stroke();
                    ctx.setLineDash([]);
                    if (alt.chosen) {
                      ctx.beginPath();
                      ctx.arc(pt.x, pt.y, 12 + age * 34, 0, Math.PI * 2);
                      ctx.strokeStyle = '#fbbf24';
                      ctx.lineWidth = 3 * fade;
                      ctx.stroke();
                    }
                  }
                } else if (ev.kind === 'aoe_wave') {
                  ctx.beginPath();
                  ctx.arc(pFrom.x, pFrom.y, 22 + age * 135, 0, Math.PI * 2);
                  ctx.strokeStyle = ev.color;
                  ctx.lineWidth = 5 * fade;
                  ctx.stroke();
                  ctx.beginPath();
                  ctx.arc(pFrom.x, pFrom.y, 10 + age * 95, 0, Math.PI * 2);
                  ctx.strokeStyle = '#ffffff';
                  ctx.lineWidth = 2 * fade;
                  ctx.stroke();
                  if (ev.text) {
                    drawOutlinedText(ctx, ev.text, pFrom.x, pFrom.y - 42 - age * 20, '#fde047', '900 12px sans-serif');
                  }
                } else if (ev.kind === 'boss_phase2' || ev.kind === 'trait_proc' || ev.kind === 'revive' || ev.kind === 'summon') {
                  const maxR = ev.kind === 'boss_phase2' ? 140 : 88;
                  ctx.beginPath();
                  ctx.arc(pFrom.x, pFrom.y, 18 + age * maxR, 0, Math.PI * 2);
                  ctx.strokeStyle = ev.color;
                  ctx.lineWidth = (ev.kind === 'boss_phase2' ? 6 : 4) * fade;
                  ctx.stroke();
                  if (ev.text) {
                    drawOutlinedText(
                      ctx,
                      ev.text,
                      pFrom.x,
                      pFrom.y - 44 - age * 28,
                      ev.kind === 'boss_phase2' ? '#fde047' : '#ffffff',
                      ev.kind === 'boss_phase2' ? '900 14px sans-serif' : '900 12px sans-serif',
                    );
                  }
                } else if (ev.kind === 'inject_hijack' || ev.kind === 'inject_blocked') {
                  ctx.strokeStyle = ev.color;
                  ctx.lineWidth = 4;
                  ctx.beginPath();
                  ctx.moveTo(pFrom.x, pFrom.y);
                  ctx.lineTo(pTo.x, pTo.y);
                  ctx.stroke();
                  if (ev.text) {
                    drawOutlinedText(ctx, ev.text, pTo.x, pTo.y - 38 - age * 16, ev.color, 'bold 12px sans-serif');
                  }
                } else if (ev.kind === 'float_text' && ev.text) {
                  const isBig = ev.text.includes('!') || ev.text.includes('暴');
                  drawOutlinedText(
                    ctx,
                    ev.text,
                    pFrom.x,
                    pFrom.y - 24 - age * 34,
                    ev.color,
                    isBig ? '900 15px monospace' : 'bold 13px monospace',
                  );
                } else if ((ev.kind === 'heal' || ev.kind === 'shield') && ev.text) {
                  drawOutlinedText(ctx, ev.text, pTo.x, pTo.y - 32 - age * 22, ev.color, 'bold 12px sans-serif');
                }

                ctx.restore();
              }
            }
          }

          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block select-none pointer-events-none"
    />
  );
};
