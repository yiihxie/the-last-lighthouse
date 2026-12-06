// Painterly Canvas 2D renderer for The Last Lighthouse.
// Draws procedural gouache paper grain, three atmospheric lighthouse scenes,
// expressive silhouettes for Nora and Miso, pulsing hotspots, dialogue, and inventory.

import {
  CRANK_TARGET,
  GAME_TITLE,
  ITEMS,
  LAYOUT,
  PALETTE,
  SCENES,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from './config.js';
import { createRng } from './random.js';
import {
  formatTime,
  getHotspotPrompt,
  getSceneHotspots,
  isHotspotActionable,
} from './world.js';

export const UI_RECTS = {
  muteButton: { x: 1038, y: 10, w: 112, h: 34 },
  pauseButton: { x: 1160, y: 10, w: 102, h: 34 },
  replayButton: { x: 96, y: 204, w: 174, h: 40 },
  resumeButton: { x: 520, y: 416, w: 240, h: 48 },
  restartButton: { x: 520, y: 480, w: 240, h: 44 },
  inventorySlot(index) {
    const startX = 278;
    const step = LAYOUT.slotSize + LAYOUT.slotGap;
    return {
      x: startX + index * step,
      y: LAYOUT.inventoryTop + 14,
      w: LAYOUT.slotSize,
      h: LAYOUT.slotSize + 14,
    };
  },
};

export function createRenderer() {
  let paperPattern = null;

  function ensurePaperPattern(ctx) {
    if (paperPattern || typeof document === 'undefined') return paperPattern;
    const tile = document.createElement('canvas');
    tile.width = 160;
    tile.height = 160;
    const tctx = tile.getContext('2d');
    const rng = createRng(4099);

    tctx.fillStyle = 'rgba(248, 236, 212, 0.012)';
    tctx.fillRect(0, 0, 160, 160);
    for (let i = 0; i < 680; i++) {
      const x = rng() * 160;
      const y = rng() * 160;
      const w = 1 + rng() * 4.5;
      const h = 1 + rng() * 2;
      tctx.fillStyle =
        rng() > 0.5 ? 'rgba(255, 245, 224, 0.042)' : 'rgba(10, 16, 30, 0.05)';
      tctx.fillRect(x, y, w, h);
    }
    paperPattern = ctx.createPattern(tile, 'repeat');
    return paperPattern;
  }

  function roundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawStormBackdrop(ctx, x, y, w, h, world, lit, options = {}) {
    const shipRatio = options.shipRatio ?? (lit ? 0.34 : 0.36);
    const reefRatio = options.reefRatio ?? 0.78;
    const shipScale = options.shipScale ?? 1.0;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    // Stormy indigo sky transitioning to warm breaking dawn when lit
    const skyGrad = ctx.createLinearGradient(x, y, x, y + h);
    if (lit) {
      skyGrad.addColorStop(0, '#101d3a');
      skyGrad.addColorStop(0.42, '#223862');
      skyGrad.addColorStop(0.62, '#8b5b49');
      skyGrad.addColorStop(0.72, '#f0b164');
      skyGrad.addColorStop(1, '#112442');
    } else {
      skyGrad.addColorStop(0, '#091122');
      skyGrad.addColorStop(0.42, '#1b2a4a');
      skyGrad.addColorStop(0.71, '#263e66');
      skyGrad.addColorStop(1, '#0d1a31');
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(x, y, w, h);

    // Painterly storm clouds with soft rim highlights
    const cloudY = y + h * 0.24;
    for (let i = 0; i < 8; i++) {
      const cx = x + (i / 7) * w + Math.sin(world.time * 0.14 + i) * 14;
      const cy = cloudY + Math.sin(i * 1.85) * 28;
      const rad = 56 + (i % 3) * 32;
      const cg = ctx.createRadialGradient(cx, cy, rad * 0.12, cx, cy, rad);
      cg.addColorStop(0, lit ? 'rgba(66, 84, 118, 0.45)' : 'rgba(11, 19, 36, 0.72)');
      cg.addColorStop(1, 'rgba(11, 19, 36, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pale moon halo behind storm mist
    const moonX = x + w * 0.22;
    const moonY = y + h * 0.2;
    const moonGlow = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 72);
    moonGlow.addColorStop(0, 'rgba(218, 234, 255, 0.42)');
    moonGlow.addColorStop(0.4, 'rgba(180, 210, 245, 0.14)');
    moonGlow.addColorStop(1, 'rgba(180, 210, 245, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 72, 0, Math.PI * 2);
    ctx.fill();

    // Horizon & stormy sea
    const horizonY = y + h * 0.72;
    const seaGrad = ctx.createLinearGradient(x, horizonY, x, y + h);
    seaGrad.addColorStop(0, lit ? '#1d3961' : '#10223d');
    seaGrad.addColorStop(1, '#071122');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(x, horizonY, w, y + h - horizonY);

    // Golden sea shimmer path when beacon is lit
    if (lit) {
      const refGrad = ctx.createLinearGradient(x + w * 0.5, horizonY, x + w * 0.96, y + h);
      refGrad.addColorStop(0, 'rgba(255, 206, 108, 0.48)');
      refGrad.addColorStop(0.55, 'rgba(245, 166, 35, 0.22)');
      refGrad.addColorStop(1, 'rgba(245, 166, 35, 0)');
      ctx.fillStyle = refGrad;
      ctx.fillRect(x + w * 0.48, horizonY, w * 0.52, y + h - horizonY);
    }

    // Layered rolling wave crests
    ctx.strokeStyle = lit ? 'rgba(255, 228, 170, 0.38)' : 'rgba(155, 186, 214, 0.3)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 5; row++) {
      const wy = horizonY + 12 + row * ((y + h - horizonY) / 5.2);
      ctx.beginPath();
      for (let wx = x - 12; wx <= x + w + 12; wx += 24) {
        const lift = Math.sin(wx * 0.04 + world.time * 2.2 + row * 1.4) * (2.4 + row * 0.65);
        if (wx === x - 12) ctx.moveTo(wx, wy + lift);
        else ctx.lineTo(wx, wy + lift);
      }
      ctx.stroke();
    }

    // Jagged Blacktooth Reef silhouette
    const reefX = x + w * reefRatio;
    const reefY = horizonY + 18;
    ctx.fillStyle = '#08101d';
    ctx.beginPath();
    ctx.moveTo(reefX - 58 * shipScale, reefY + 26);
    ctx.lineTo(reefX - 34 * shipScale, reefY - 14 * shipScale);
    ctx.lineTo(reefX - 10 * shipScale, reefY + 4);
    ctx.lineTo(reefX + 12 * shipScale, reefY - 26 * shipScale);
    ctx.lineTo(reefX + 36 * shipScale, reefY - 7 * shipScale);
    ctx.lineTo(reefX + 58 * shipScale, reefY + 26);
    ctx.closePath();
    ctx.fill();
    // Crashing white foam collar
    ctx.strokeStyle = 'rgba(205, 228, 246, 0.52)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(reefX - 52 * shipScale, reefY + 20);
    ctx.quadraticCurveTo(reefX, reefY + 9, reefX + 52 * shipScale, reefY + 20);
    ctx.stroke();

    // MV Starling vessel silhouette (clearly positioned in view!)
    const shipX = x + w * shipRatio;
    const shipY = horizonY + (lit ? 11 : 15) + Math.sin(world.time * 2.4) * 2;
    const shipTilt = Math.sin(world.time * 2.1) * (lit ? 0.025 : 0.08);
    ctx.save();
    ctx.translate(shipX, shipY);
    ctx.scale(shipScale, shipScale);
    ctx.rotate(shipTilt);

    // Subtle funnel smoke puff
    ctx.fillStyle = lit ? 'rgba(255, 232, 188, 0.34)' : 'rgba(155, 175, 205, 0.25)';
    ctx.beginPath();
    ctx.arc(8, -24, 6, 0, Math.PI * 2);
    ctx.arc(16, -29, 8, 0, Math.PI * 2);
    ctx.fill();

    // Hull & deckhouse
    ctx.fillStyle = '#0a1324';
    ctx.beginPath();
    ctx.moveTo(-34, 2);
    ctx.lineTo(36, 0);
    ctx.lineTo(26, 14);
    ctx.lineTo(-26, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#14233d';
    ctx.fillRect(-14, -10, 24, 12);
    ctx.fillStyle = '#a33d2e';
    ctx.fillRect(0, -20, 8, 10);

    // Warm cabin portholes
    ctx.fillStyle = '#ffd782';
    ctx.fillRect(-10, -6, 4, 4);
    ctx.fillRect(-2, -6, 4, 4);
    ctx.fillRect(5, -6, 4, 4);

    // Foremast
    ctx.strokeStyle = '#1b2c4c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-18, 2);
    ctx.lineTo(-18, -26);
    ctx.stroke();

    // Mast lantern (urgent orange flicker in storm -> vivid safe green flare when lit!)
    const lampCol = lit ? '#62f5a5' : '#ff9d42';
    const sg = ctx.createRadialGradient(-18, -26, 1, -18, -26, lit ? 22 : 13);
    sg.addColorStop(0, lampCol);
    sg.addColorStop(1, 'rgba(255, 180, 90, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(-18, -26, lit ? 22 : 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9eb';
    ctx.beginPath();
    ctx.arc(-18, -26, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Slanted storm rain streaks
    ctx.strokeStyle = lit ? 'rgba(232, 240, 250, 0.16)' : 'rgba(176, 206, 238, 0.34)';
    ctx.lineWidth = 1.25;
    for (const d of world.rainDrops) {
      if (d.x < x - 20 || d.x > x + w + 20 || d.y < y - 20 || d.y > y + h + 20) continue;
      ctx.globalAlpha = d.alpha * (lit ? 0.52 : 1);
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.len * 0.28, d.y + d.len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // ---- SCENE 1: KEEPER'S COTTAGE ----
  function drawCottageScene(ctx, world) {
    const f = world.flags;

    // Warm hearth-lit timber wall fading toward cool storm-blue window wall
    const wallGrad = ctx.createLinearGradient(0, 0, STAGE_WIDTH, 0);
    wallGrad.addColorStop(0, '#522e1e');
    wallGrad.addColorStop(0.34, '#3d2723');
    wallGrad.addColorStop(0.7, '#222d46');
    wallGrad.addColorStop(1, '#192238');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, STAGE_WIDTH, 515);

    // Vertical cottage planking with soft highlight seams
    for (let px = 48; px < STAGE_WIDTH; px += 52) {
      ctx.strokeStyle = 'rgba(11, 15, 26, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, 50);
      ctx.lineTo(px, 512);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 220, 170, 0.04)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px + 2, 50);
      ctx.lineTo(px + 2, 512);
      ctx.stroke();
    }

    // Wainscoting chair rail & ceiling rafters
    ctx.fillStyle = '#241612';
    ctx.fillRect(0, 50, STAGE_WIDTH, 26);
    for (let bx = 120; bx < STAGE_WIDTH; bx += 260) {
      ctx.fillStyle = '#332018';
      ctx.fillRect(bx, 74, 24, 34);
    }
    ctx.fillStyle = 'rgba(20, 14, 15, 0.35)';
    ctx.fillRect(0, 496, STAGE_WIDTH, 16);

    // Hanging coastal chart frame on upper-left wall for painterly warmth
    ctx.save();
    ctx.fillStyle = '#4f311e';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    roundedRect(ctx, 114, 116, 134, 82, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dfd1b4';
    ctx.fillRect(124, 126, 114, 62);
    // Tiny hand-drawn lighthouse & coastline chart inside frame
    ctx.strokeStyle = '#39557a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(130, 164);
    ctx.quadraticCurveTo(175, 146, 232, 168);
    ctx.stroke();
    ctx.fillStyle = '#c44636';
    ctx.fillRect(174, 136, 10, 28);
    ctx.fillStyle = '#f5a623';
    ctx.beginPath();
    ctx.arc(179, 136, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Warm oak floorboards with plank joints
    const floorGrad = ctx.createLinearGradient(0, 508, 0, 682);
    floorGrad.addColorStop(0, '#4c3020');
    floorGrad.addColorStop(0.5, '#352117');
    floorGrad.addColorStop(1, '#1e130f');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 508, STAGE_WIDTH, 174);
    ctx.strokeStyle = 'rgba(14, 8, 6, 0.45)';
    ctx.lineWidth = 2;
    for (let fy = 528; fy <= 668; fy += 24) {
      ctx.beginPath();
      ctx.moveTo(0, fy);
      ctx.lineTo(STAGE_WIDTH, fy);
      ctx.stroke();
    }

    // Cozy braided wool oval rug
    ctx.save();
    ctx.translate(456, 566);
    ctx.scale(1, 0.28);
    const rugColors = ['#6b2822', '#b0632e', '#2b4266', '#943c2b', '#db9c4b'];
    for (let r = 0; r < rugColors.length; r++) {
      ctx.fillStyle = rugColors[r];
      ctx.beginPath();
      ctx.arc(0, 0, 238 - r * 36, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Warm hearth radiance pool across left cottage
    const flicker = 0.94 + Math.sin(world.time * 7.5) * 0.06;
    const hearthGlow = ctx.createRadialGradient(180, 442, 24, 224, 434, 440 * flicker);
    hearthGlow.addColorStop(0, 'rgba(255, 194, 88, 0.36)');
    hearthGlow.addColorStop(0.5, 'rgba(245, 146, 35, 0.14)');
    hearthGlow.addColorStop(1, 'rgba(245, 146, 35, 0)');
    ctx.fillStyle = hearthGlow;
    ctx.fillRect(0, 80, 690, 580);

    // ---- STONE HEARTH (left) ----
    ctx.save();
    ctx.fillStyle = '#383d4f';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    roundedRect(ctx, 74, 240, 212, 286, 12);
    ctx.fill();
    ctx.stroke();

    const stones = [
      [82, 250, 64, 30], [150, 250, 58, 30], [212, 250, 66, 30],
      [82, 286, 48, 30], [134, 286, 76, 30], [214, 286, 64, 30],
      [82, 322, 36, 46], [240, 322, 38, 46],
      [82, 372, 36, 52], [240, 372, 38, 52],
      [82, 428, 36, 52], [240, 428, 38, 52],
    ];
    for (let i = 0; i < stones.length; i++) {
      const [sx, sy, sw, sh] = stones[i];
      ctx.fillStyle = i % 2 === 0 ? '#50566b' : '#42475c';
      roundedRect(ctx, sx, sy, sw, sh, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(16, 22, 36, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Timber mantelpiece & ship-in-a-bottle
    ctx.fillStyle = '#5e3822';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.5;
    roundedRect(ctx, 62, 228, 236, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(155, 218, 238, 0.45)';
    roundedRect(ctx, 132, 200, 68, 28, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d49a52';
    ctx.fillRect(148, 216, 34, 7);
    ctx.fillStyle = '#fff1d6';
    ctx.beginPath();
    ctx.moveTo(164, 216);
    ctx.lineTo(164, 204);
    ctx.lineTo(174, 214);
    ctx.closePath();
    ctx.fill();

    // Firebox arch
    ctx.fillStyle = '#170f13';
    ctx.beginPath();
    ctx.moveTo(122, 514);
    ctx.lineTo(122, 376);
    ctx.arc(180, 376, 58, Math.PI, 0);
    ctx.lineTo(238, 514);
    ctx.closePath();
    ctx.fill();

    // Driftwood logs & dancing flames
    ctx.fillStyle = '#4a2614';
    ctx.fillRect(138, 488, 84, 16);
    ctx.fillStyle = '#633319';
    ctx.fillRect(148, 476, 62, 14);
    const flames = [
      { ox: -22, h: 64 * flicker, w: 22, col: '#e35c1e' },
      { ox: 20, h: 58 * flicker, w: 20, col: '#eb6c21' },
      { ox: 0, h: 88 * flicker, w: 28, col: '#f5a623' },
      { ox: 0, h: 54 * flicker, w: 15, col: '#ffe8a3' },
    ];
    for (const fl of flames) {
      const sway = Math.sin(world.time * 9 + fl.ox) * 5;
      ctx.fillStyle = fl.col;
      ctx.beginPath();
      ctx.moveTo(180 + fl.ox - fl.w, 486);
      ctx.quadraticCurveTo(180 + fl.ox - fl.w * 0.6, 486 - fl.h * 0.6, 180 + fl.ox + sway, 486 - fl.h);
      ctx.quadraticCurveTo(180 + fl.ox + fl.w * 0.6, 486 - fl.h * 0.6, 180 + fl.ox + fl.w, 486);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // ---- OAK SHELF & OIL CAN ----
    ctx.save();
    ctx.fillStyle = '#6c3f25';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.5;
    roundedRect(ctx, 342, 248, 224, 20, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2d374c';
    ctx.fillRect(366, 268, 12, 26);
    ctx.fillRect(530, 268, 12, 26);

    // Sea-glass jar, books, & tin mug
    ctx.fillStyle = '#2d7580';
    roundedRect(ctx, 362, 198, 28, 50, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#91352e';
    ctx.fillRect(402, 192, 18, 56);
    ctx.strokeRect(402, 192, 18, 56);
    ctx.fillStyle = '#2e5480';
    ctx.fillRect(422, 200, 16, 48);
    ctx.strokeRect(422, 200, 16, 48);

    if (!f.oilTaken) {
      drawCopperOilCan(ctx, 496, 212, 1.05);
    } else {
      ctx.strokeStyle = 'rgba(255, 226, 170, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(498, 245, 22, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // ---- KEEPER'S DESK, BRASS DRAWER & HARBOR RADIO ----
    ctx.save();
    ctx.fillStyle = '#5c3520';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.5;
    ctx.fillRect(354, 360, 256, 152);
    ctx.strokeRect(354, 360, 256, 152);
    ctx.fillStyle = '#78482c';
    roundedRect(ctx, 342, 348, 280, 18, 4);
    ctx.fill();
    ctx.stroke();

    // Warm tea mug on left edge of desk
    ctx.fillStyle = '#d9ccb2';
    roundedRect(ctx, 368, 326, 22, 22, 4);
    ctx.fill();
    ctx.stroke();

    // Brass Drawer
    const slide = f.drawerOpened ? 12 : 0;
    ctx.fillStyle = '#6c3f25';
    roundedRect(ctx, 370, 382 + slide, 174, 58, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.amberGlow;
    ctx.beginPath();
    ctx.arc(457, 411 + slide, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1b1414';
    ctx.fillRect(455, 408 + slide, 4, 8);
    if (!f.keyTaken) {
      ctx.fillStyle = '#ffe599';
      ctx.beginPath();
      ctx.arc(457, 411, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Brass Ship-to-Shore Harbor Radio
    ctx.fillStyle = '#2d3d57';
    roundedRect(ctx, 508, 294, 92, 54, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#182133';
    roundedRect(ctx, 516, 304, 42, 34, 4);
    ctx.fill();
    ctx.fillStyle = f.lampLit ? '#67f2a1' : '#f5a623';
    ctx.fillRect(565, 308, 26, 14);
    ctx.strokeStyle = PALETTE.ink;
    ctx.strokeRect(565, 308, 26, 14);
    ctx.strokeStyle = '#c9d7ea';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(588, 294);
    ctx.lineTo(598, 254);
    ctx.stroke();
    ctx.restore();

    // ---- ARCHED STORM WINDOW (Starling visible cleanly in left pane!) ----
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(644, 362);
    ctx.lineTo(644, 210);
    ctx.arc(747, 210, 103, Math.PI, 0);
    ctx.lineTo(850, 362);
    ctx.closePath();
    ctx.save();
    ctx.clip();
    drawStormBackdrop(ctx, 640, 104, 214, 262, world, f.lampLit, {
      shipRatio: 0.28,
      reefRatio: 0.78,
      shipScale: 0.72,
    });
    if (f.lampLit) {
      const bg = ctx.createLinearGradient(745, 110, 745 + Math.cos(world.beamAngle) * 180, 310);
      bg.addColorStop(0, 'rgba(255, 224, 130, 0.52)');
      bg.addColorStop(1, 'rgba(245, 166, 35, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(745, 108);
      ctx.lineTo(660, 310);
      ctx.lineTo(830, 310);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = '#251a18';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(747, 108);
    ctx.lineTo(747, 362);
    ctx.moveTo(644, 248);
    ctx.lineTo(850, 248);
    ctx.stroke();
    ctx.fillStyle = '#4e3120';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.5;
    roundedRect(ctx, 628, 358, 238, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // ---- WALL NOTE (pinned parchment with Red -> Blue -> Green clue) ----
    ctx.save();
    ctx.translate(932, 268);
    ctx.rotate(-0.04);
    ctx.fillStyle = '#f4e6c6';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.2;
    roundedRect(ctx, -44, -56, 88, 112, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.scarfRed;
    ctx.beginPath();
    ctx.arc(0, -44, 6, 0, Math.PI * 2);
    ctx.fill();
    const dotColors = [PALETTE.candleRed, PALETTE.candleBlue, PALETTE.candleGreen];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = dotColors[i];
      ctx.beginPath();
      ctx.arc(-22 + i * 22, -14, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.strokeStyle = '#5a4431';
    ctx.lineWidth = 2;
    for (let l = 0; l < 4; l++) {
      ctx.beginPath();
      ctx.moveTo(-28, 10 + l * 10);
      ctx.lineTo(l === 3 ? 8 : 28, 10 + l * 10);
      ctx.stroke();
    }
    ctx.restore();

    // ---- STAIRWELL DOOR (far right) ----
    ctx.save();
    ctx.fillStyle = '#201822';
    ctx.beginPath();
    ctx.moveTo(1024, 526);
    ctx.lineTo(1024, 248);
    ctx.arc(1112, 248, 88, Math.PI, 0);
    ctx.lineTo(1200, 526);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#4a2e21';
    ctx.beginPath();
    ctx.moveTo(1038, 524);
    ctx.lineTo(1038, 252);
    ctx.arc(1112, 252, 74, Math.PI, 0);
    ctx.lineTo(1186, 524);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(16, 22, 36, 0.55)';
    ctx.lineWidth = 2;
    for (let dx = 1068; dx <= 1158; dx += 30) {
      ctx.beginPath();
      ctx.moveTo(dx, 188);
      ctx.lineTo(dx, 524);
      ctx.stroke();
    }
    ctx.fillStyle = '#222b3d';
    ctx.fillRect(1038, 290, 62, 12);
    ctx.fillRect(1038, 434, 62, 12);
    ctx.strokeStyle = PALETTE.amberGlow;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(1158, 376, 13, 0, Math.PI * 2);
    ctx.stroke();
    drawSignPlaque(ctx, 1112, 222, 'STAIRS ▶', true);
    ctx.restore();
  }

  // ---- SCENE 2: SPIRAL STAIRWELL ----
  function drawStairsScene(ctx, world) {
    const f = world.flags;

    const wallGrad = ctx.createLinearGradient(0, 0, STAGE_WIDTH, 0);
    wallGrad.addColorStop(0, '#121c32');
    wallGrad.addColorStop(0.28, '#233454');
    wallGrad.addColorStop(0.55, '#2e4166');
    wallGrad.addColorStop(0.82, '#202f4d');
    wallGrad.addColorStop(1, '#10182b');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, STAGE_WIDTH, 682);

    // Curved stone tower masonry
    ctx.strokeStyle = 'rgba(11, 17, 30, 0.42)';
    ctx.lineWidth = 1.6;
    for (let row = 0; row < 15; row++) {
      const ry = 66 + row * 38;
      ctx.beginPath();
      ctx.moveTo(0, ry + 10);
      ctx.quadraticCurveTo(STAGE_WIDTH * 0.5, ry - 12, STAGE_WIDTH, ry + 10);
      ctx.stroke();
      const offset = (row % 2) * 44;
      for (let col = offset; col < STAGE_WIDTH; col += 88) {
        ctx.beginPath();
        ctx.moveTo(col, ry);
        ctx.lineTo(col, ry + 38);
        ctx.stroke();
      }
    }

    // Two narrow arched storm slit windows
    for (const wx of [268, 896]) {
      ctx.save();
      roundedRect(ctx, wx, 112, 46, 128, 22);
      ctx.save();
      ctx.clip();
      drawStormBackdrop(ctx, wx - 16, 108, 82, 138, world, f.lampLit, {
        shipRatio: 0.45,
        reefRatio: 0.85,
        shipScale: 0.45,
      });
      ctx.restore();
      ctx.strokeStyle = '#141d31';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
    }

    // Central tower masonry pier
    const pierGrad = ctx.createLinearGradient(356, 0, 512, 0);
    pierGrad.addColorStop(0, '#1c2842');
    pierGrad.addColorStop(0.5, '#35486b');
    pierGrad.addColorStop(1, '#182238');
    ctx.fillStyle = pierGrad;
    ctx.fillRect(356, 54, 152, 462);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(356, 54, 152, 462);

    // Stone floor
    const floorGrad = ctx.createLinearGradient(0, 500, 0, 682);
    floorGrad.addColorStop(0, '#30405e');
    floorGrad.addColorStop(1, '#162036');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 508, STAGE_WIDTH, 174);

    // Sculpted ascending spiral stone steps & balustrade posts
    for (let s = 0; s < 6; s++) {
      const sx = 824 + s * 46;
      const sy = 520 - s * 22;
      ctx.fillStyle = s % 2 === 0 ? '#43577a' : '#364969';
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.5;
      roundedRect(ctx, sx, sy, 224, 26, 4);
      ctx.fill();
      ctx.stroke();
      // Baluster post
      if (s < 5) {
        ctx.strokeStyle = '#141b2b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sx + 16, sy);
        ctx.lineTo(sx + 16, sy - 64);
        ctx.stroke();
      }
    }

    // Wrought-iron stair handrail
    ctx.strokeStyle = '#141b2b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(818, 456);
    ctx.lineTo(1062, 342);
    ctx.stroke();

    // ---- LEFT DOOR BACK TO COTTAGE ----
    ctx.save();
    ctx.fillStyle = '#5c3621';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(54, 542);
    ctx.lineTo(54, 294);
    ctx.arc(120, 294, 66, Math.PI, 0);
    ctx.lineTo(186, 542);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const doorGlow = ctx.createRadialGradient(120, 538, 10, 120, 520, 95);
    doorGlow.addColorStop(0, 'rgba(245, 166, 35, 0.36)');
    doorGlow.addColorStop(1, 'rgba(245, 166, 35, 0)');
    ctx.fillStyle = doorGlow;
    ctx.fillRect(30, 440, 180, 130);
    drawSignPlaque(ctx, 120, 262, '◀ COTTAGE', false);
    ctx.restore();

    // ---- BRASS WINCH CRANK & HOIST CHAIN ----
    ctx.save();
    const chainOffset = (f.crankTurns * 18) % 24;
    ctx.strokeStyle = '#6c7c99';
    ctx.lineWidth = 5;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -chainOffset;
    ctx.beginPath();
    ctx.moveTo(418, 54);
    ctx.lineTo(418, 366);
    ctx.moveTo(454, 54);
    ctx.lineTo(454, 366);
    ctx.stroke();
    ctx.setLineDash([]);

    const progressRatio = Math.min(1, f.crankTurns / CRANK_TARGET);
    ctx.fillStyle = '#182238';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    roundedRect(ctx, 480, 146, 18, 140, 6);
    ctx.fill();
    ctx.stroke();
    const fillH = Math.max(8, 132 * progressRatio);
    ctx.fillStyle = f.pedestalRaised ? '#56e391' : PALETTE.amberGlow;
    roundedRect(ctx, 483, 282 - fillH, 12, fillH, 4);
    ctx.fill();

    const gx = 436;
    const gy = 382;
    const crankAngle = f.crankTurns * 1.45 - 0.5;
    ctx.fillStyle = '#8c5d23';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(gx, gy, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(crankAngle);
    for (let t = 0; t < 10; t++) {
      ctx.rotate((Math.PI * 2) / 10);
      ctx.fillStyle = '#d49a38';
      ctx.fillRect(-5, -52, 10, 12);
    }
    ctx.fillStyle = '#e8b34a';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#c4892a';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(54, -22);
    ctx.stroke();
    ctx.fillStyle = '#733822';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(54, -22, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    for (let p = 0; p < CRANK_TARGET; p++) {
      const litPip = p < f.crankTurns;
      ctx.fillStyle = litPip ? PALETTE.amberBright : '#1c263b';
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(412 + p * 24, 446, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // ---- THREE RITUAL SIGNAL CANDLES (Red, Blue, Green) ----
    const candles = [
      { id: 'red', x: 646, y: 318, body: '#c43c35', halo: 'rgba(255, 92, 74, 0.45)', label: 'RED' },
      { id: 'blue', x: 748, y: 298, body: '#3184c9', halo: 'rgba(78, 176, 255, 0.45)', label: 'BLUE' },
      { id: 'green', x: 850, y: 318, body: '#2fa866', halo: 'rgba(72, 224, 138, 0.45)', label: 'GREEN' },
    ];
    for (const c of candles) {
      const isLit = f.candlesLit.includes(c.id) || f.candlesSolved;
      ctx.save();
      ctx.fillStyle = isLit ? c.halo : 'rgba(13, 21, 38, 0.65)';
      ctx.strokeStyle = '#182236';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c.x - 32, c.y + 44);
      ctx.lineTo(c.x - 32, c.y - 26);
      ctx.arc(c.x, c.y - 26, 32, Math.PI, 0);
      ctx.lineTo(c.x + 32, c.y + 44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1e2738';
      roundedRect(ctx, c.x - 26, c.y + 38, 52, 12, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = c.body;
      roundedRect(ctx, c.x - 15, c.y - 16, 30, 56, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(c.x - 10, c.y - 12, 6, 44);

      ctx.strokeStyle = '#161616';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - 16);
      ctx.lineTo(c.x, c.y - 26);
      ctx.stroke();

      if (isLit) {
        const sway = Math.sin(world.time * 8 + c.x) * 2.5;
        const fg = ctx.createRadialGradient(c.x, c.y - 38, 4, c.x, c.y - 38, 72);
        fg.addColorStop(0, 'rgba(255, 232, 160, 0.88)');
        fg.addColorStop(0.4, c.halo);
        fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(c.x, c.y - 38, 72, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ff9d3b';
        ctx.beginPath();
        ctx.moveTo(c.x - 11, c.y - 24);
        ctx.quadraticCurveTo(c.x - 10, c.y - 44, c.x + sway, c.y - 58);
        ctx.quadraticCurveTo(c.x + 10, c.y - 44, c.x + 11, c.y - 24);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fff8cf';
        ctx.beginPath();
        ctx.moveTo(c.x - 5, c.y - 26);
        ctx.quadraticCurveTo(c.x, c.y - 42, c.x + sway * 0.5, c.y - 48);
        ctx.quadraticCurveTo(c.x + 5, c.y - 42, c.x + 5, c.y - 26);
        ctx.closePath();
        ctx.fill();
      }

      ctx.font = 'bold 11px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = isLit ? PALETTE.amberBright : '#a5b9d6';
      ctx.fillText(c.label, c.x, c.y + 66);
      ctx.restore();
    }

    // ---- IRON HATCH DOOR (upper-right) ----
    ctx.save();
    const ready = f.ironDoorUnlocked && f.pedestalRaised && f.candlesSolved;
    if (ready) {
      const openGlow = ctx.createRadialGradient(1080, 290, 24, 1080, 290, 175);
      openGlow.addColorStop(0, 'rgba(255, 212, 118, 0.45)');
      openGlow.addColorStop(1, 'rgba(245, 166, 35, 0)');
      ctx.fillStyle = openGlow;
      ctx.beginPath();
      ctx.arc(1080, 290, 175, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = ready ? '#2e3f5e' : '#1f293b';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(982, 422);
    ctx.lineTo(982, 224);
    ctx.arc(1080, 224, 98, Math.PI, 0);
    ctx.lineTo(1178, 422);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#151c29';
    ctx.fillRect(984, 246, 192, 16);
    ctx.fillRect(984, 344, 192, 16);
    for (let rx = 1002; rx <= 1160; rx += 38) {
      ctx.fillStyle = '#5b6c8a';
      ctx.beginPath();
      ctx.arc(rx, 254, 4, 0, Math.PI * 2);
      ctx.arc(rx, 352, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Three labeled seal status runes above arch
    const seals = [
      { ok: f.ironDoorUnlocked, x: 1030, label: 'KEY' },
      { ok: f.pedestalRaised, x: 1080, label: 'HOIST' },
      { ok: f.candlesSolved, x: 1130, label: 'SEAL' },
    ];
    for (const s of seals) {
      ctx.fillStyle = s.ok ? '#58e392' : '#253147';
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, 162, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 9px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
      ctx.fillStyle = s.ok ? '#9ef5c2' : '#8fa3c4';
      ctx.textAlign = 'center';
      ctx.fillText(s.label, s.x, 184);
    }

    if (!f.ironDoorUnlocked) {
      ctx.strokeStyle = '#d49a38';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(1080, 294, 15, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = PALETTE.amberGlow;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.5;
      roundedRect(ctx, 1060, 294, 40, 34, 6);
      ctx.fill();
      ctx.stroke();
    } else {
      drawSignPlaque(ctx, 1080, 302, ready ? 'LANTERN ▲' : 'UNBOLTED', ready);
    }
    ctx.restore();
  }

  // ---- SCENE 3: FRESNEL LANTERN ROOM ----
  function drawLampScene(ctx, world) {
    const f = world.flags;

    // Panoramic ocean vista with MV Starling clearly visible in right bay!
    drawStormBackdrop(ctx, 0, 44, STAGE_WIDTH, 496, world, f.lampLit, {
      shipRatio: f.lampLit ? 0.79 : 0.83,
      reefRatio: 0.92,
      shipScale: 1.15,
    });

    // Dramatic sweeping volumetric golden beacon beam when LIT!
    if (f.lampLit) {
      ctx.save();
      const originX = 646;
      const originY = 252;
      const angle = world.beamAngle;
      const beamLen = 960;

      // Primary right beam sweeping directly across the sea onto MV Starling
      ctx.save();
      ctx.translate(originX, originY);
      ctx.rotate(angle);
      const beamGrad = ctx.createLinearGradient(0, 0, beamLen, 0);
      beamGrad.addColorStop(0, 'rgba(255, 242, 184, 0.9)');
      beamGrad.addColorStop(0.32, 'rgba(245, 180, 56, 0.56)');
      beamGrad.addColorStop(0.76, 'rgba(245, 166, 35, 0.24)');
      beamGrad.addColorStop(1, 'rgba(245, 166, 35, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, -38);
      ctx.lineTo(beamLen, -172);
      ctx.lineTo(beamLen, 198);
      ctx.lineTo(0, 38);
      ctx.closePath();
      ctx.fill();

      const coreGrad = ctx.createLinearGradient(0, 0, beamLen * 0.85, 0);
      coreGrad.addColorStop(0, 'rgba(255, 252, 228, 0.94)');
      coreGrad.addColorStop(0.45, 'rgba(255, 218, 128, 0.36)');
      coreGrad.addColorStop(1, 'rgba(255, 218, 128, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(beamLen * 0.85, -58);
      ctx.lineTo(beamLen * 0.85, 68);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Secondary counter-beam left
      ctx.save();
      ctx.translate(originX, originY);
      ctx.rotate(angle + Math.PI);
      const backGrad = ctx.createLinearGradient(0, 0, 580, 0);
      backGrad.addColorStop(0, 'rgba(255, 232, 162, 0.54)');
      backGrad.addColorStop(1, 'rgba(245, 166, 35, 0)');
      ctx.fillStyle = backGrad;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(580, -110);
      ctx.lineTo(580, 110);
      ctx.lineTo(0, 24);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.restore();
    }

    // Cast-iron lantern dome glazing mullions
    ctx.save();
    ctx.strokeStyle = 'rgba(18, 26, 44, 0.82)';
    ctx.lineWidth = 7;
    for (let gx = 100; gx < STAGE_WIDTH; gx += 180) {
      ctx.beginPath();
      ctx.moveTo(gx, 52);
      ctx.lineTo(gx, 448);
      ctx.stroke();
    }
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 168);
    ctx.lineTo(STAGE_WIDTH, 168);
    ctx.moveTo(0, 324);
    ctx.lineTo(STAGE_WIDTH, 324);
    ctx.stroke();
    ctx.fillStyle = '#151f33';
    ctx.fillRect(0, 48, STAGE_WIDTH, 24);
    ctx.restore();

    // Lower circular iron parapet & riveted catwalk deck
    const paraGrad = ctx.createLinearGradient(0, 448, 0, 524);
    paraGrad.addColorStop(0, '#2c3d5c');
    paraGrad.addColorStop(1, '#1b263d');
    ctx.fillStyle = paraGrad;
    ctx.fillRect(0, 448, STAGE_WIDTH, 70);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 448, STAGE_WIDTH, 70);

    ctx.fillStyle = '#c4892a';
    ctx.fillRect(0, 442, STAGE_WIDTH, 9);
    ctx.strokeRect(0, 442, STAGE_WIDTH, 9);

    const deckGrad = ctx.createLinearGradient(0, 514, 0, 682);
    deckGrad.addColorStop(0, '#27344f');
    deckGrad.addColorStop(1, '#121a2d');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(0, 514, STAGE_WIDTH, 168);

    // ---- LEFT STAIR HATCH ----
    ctx.save();
    ctx.fillStyle = '#1c263b';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    roundedRect(ctx, 54, 336, 120, 196, 10);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#6c7e9e';
    ctx.lineWidth = 4;
    for (let r = 0; r < 5; r++) {
      ctx.beginPath();
      ctx.moveTo(76, 376 + r * 32);
      ctx.lineTo(152, 376 + r * 32);
      ctx.stroke();
    }
    drawSignPlaque(ctx, 114, 318, '▼ STAIRS', false);
    ctx.restore();

    // ---- BRASS WORKBENCH & VELVET PRISM CASE ----
    ctx.save();
    ctx.fillStyle = '#543322';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.5;
    ctx.fillRect(204, 404, 150, 116);
    ctx.strokeRect(204, 404, 150, 116);
    ctx.fillStyle = '#6e432c';
    roundedRect(ctx, 196, 392, 166, 16, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#9c6c28';
    roundedRect(ctx, 224, 354, 98, 40, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#192a4c';
    ctx.fillRect(232, 362, 82, 24);
    if (!f.prismTaken) {
      drawCrystalPrism(ctx, 273, 366, 1.15);
    }
    ctx.restore();

    // ---- MONUMENTAL FRESNEL LENS & BURNER PEDESTAL ----
    ctx.save();
    const cx = 646;
    const lensY = 252;

    const glowStrength = f.lampLit ? 1.0 : f.prismsSolved ? 0.65 : f.prismInstalled ? 0.38 : 0.2;
    const aura = ctx.createRadialGradient(cx, lensY, 20, cx, lensY, f.lampLit ? 330 : 196);
    aura.addColorStop(0, `rgba(255, 228, 154, ${glowStrength})`);
    aura.addColorStop(0.5, `rgba(245, 166, 35, ${glowStrength * 0.45})`);
    aura.addColorStop(1, 'rgba(245, 166, 35, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, lensY, f.lampLit ? 330 : 196, 0, Math.PI * 2);
    ctx.fill();

    // Octagonal brass pedestal base
    const pedGrad = ctx.createLinearGradient(566, 0, 726, 0);
    pedGrad.addColorStop(0, '#6b4418');
    pedGrad.addColorStop(0.48, '#daa03d');
    pedGrad.addColorStop(1, '#5a3813');
    ctx.fillStyle = pedGrad;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    roundedRect(ctx, 574, 344, 144, 178, 10);
    ctx.fill();
    ctx.stroke();

    // Pedestal crown ring & brass rivets
    ctx.fillStyle = '#e8b550';
    roundedRect(ctx, 558, 336, 176, 20, 6);
    ctx.fill();
    ctx.stroke();

    // Kerosene oil reservoir sight-gauge
    ctx.fillStyle = '#141e33';
    roundedRect(ctx, 618, 378, 56, 92, 10);
    ctx.fill();
    ctx.stroke();
    if (f.oilFilled) {
      const oilGrad = ctx.createLinearGradient(0, 392, 0, 466);
      oilGrad.addColorStop(0, '#ffe492');
      oilGrad.addColorStop(1, '#d98218');
      ctx.fillStyle = oilGrad;
      roundedRect(ctx, 622, 392, 48, 74, 7);
      ctx.fill();
    } else {
      ctx.font = 'bold 11px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8fa4c4';
      ctx.fillText('EMPTY', 646, 430);
    }

    // Main circular cut-glass Fresnel Drum Lens
    const drumGrad = ctx.createRadialGradient(cx - 24, lensY - 24, 12, cx, lensY, 114);
    if (f.lampLit) {
      drumGrad.addColorStop(0, '#fffef2');
      drumGrad.addColorStop(0.45, '#ffd97d');
      drumGrad.addColorStop(0.85, '#f5a623');
      drumGrad.addColorStop(1, '#a66214');
    } else {
      drumGrad.addColorStop(0, f.prismInstalled ? '#9fd8f5' : '#4a648a');
      drumGrad.addColorStop(0.6, '#2e476e');
      drumGrad.addColorStop(1, '#1b2b47');
    }
    ctx.fillStyle = drumGrad;
    ctx.strokeStyle = '#d49a38';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, lensY, 106, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Concentric catadioptric Fresnel glass rings & delicate brass spoke ribs
    for (const rad of [84, 62, 40, 20]) {
      ctx.strokeStyle = f.lampLit
        ? 'rgba(255, 252, 232, 0.72)'
        : 'rgba(186, 224, 255, 0.44)';
      ctx.lineWidth = rad === 40 ? 3 : 2;
      ctx.beginPath();
      ctx.arc(cx, lensY, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(212, 154, 56, 0.42)';
    ctx.lineWidth = 2;
    for (let sp = 0; sp < 8; sp++) {
      const a = (Math.PI * 2 * sp) / 8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 42, lensY + Math.sin(a) * 42);
      ctx.lineTo(cx + Math.cos(a) * 104, lensY + Math.sin(a) * 104);
      ctx.stroke();
    }

    // Focused prism rays rendered cleanly beneath bezels & prism core
    const prisms = [
      { id: 'red', x: 542, y: 238, col: PALETTE.candleRed, glow: 'rgba(255, 92, 76, 0.55)', label: 'R' },
      { id: 'blue', x: 646, y: 196, col: PALETTE.candleBlue, glow: 'rgba(72, 182, 255, 0.55)', label: 'B' },
      { id: 'green', x: 750, y: 238, col: PALETTE.candleGreen, glow: 'rgba(72, 230, 142, 0.55)', label: 'G' },
    ];
    for (const pr of prisms) {
      const aligned = f.prismsAligned.includes(pr.id) || f.prismsSolved;
      if (aligned) {
        ctx.save();
        ctx.strokeStyle = pr.glow;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pr.x, pr.y);
        ctx.lineTo(cx, lensY);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Central crystal prism seated in collar
    if (f.prismInstalled) {
      drawCrystalPrism(ctx, cx, lensY + 4, 1.35);
    }

    // Three Colored Prism Mount Bezels
    for (const pr of prisms) {
      const aligned = f.prismsAligned.includes(pr.id) || f.prismsSolved;
      ctx.fillStyle = '#b57e28';
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = aligned ? pr.col : '#253552';
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y - 18);
      ctx.lineTo(pr.x + 17, pr.y);
      ctx.lineTo(pr.x, pr.y + 18);
      ctx.lineTo(pr.x - 17, pr.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = aligned ? '#ffffff' : pr.col;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.font = 'bold 12px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff8e8';
      ctx.fillText(pr.label, pr.x, pr.y + 4);
    }

    // ---- BRASS IGNITION LEVER ----
    const leverDown = f.lampLit;
    ctx.fillStyle = '#33425e';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.5;
    roundedRect(ctx, 830, 386, 64, 128, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f5ead2';
    ctx.beginPath();
    ctx.arc(862, 422, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = PALETTE.scarfRed;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(862, 422);
    ctx.lineTo(862 + (f.prismsSolved ? 12 : -10), 422 - (f.prismsSolved ? 8 : 6));
    ctx.stroke();
    ctx.strokeStyle = '#d49a38';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(862, 392);
    ctx.lineTo(leverDown ? 892 : 842, leverDown ? 430 : 332);
    ctx.stroke();
    ctx.fillStyle = f.prismsSolved ? PALETTE.amberBright : PALETTE.scarfRed;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(leverDown ? 892 : 842, leverDown ? 430 : 332, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawSignPlaque(ctx, x, y, text, active) {
    ctx.save();
    ctx.font = 'bold 12px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
    const w = Math.max(88, ctx.measureText(text).width + 24);
    ctx.fillStyle = active ? 'rgba(245, 166, 35, 0.94)' : 'rgba(20, 31, 54, 0.92)';
    ctx.strokeStyle = active ? '#fff4d4' : '#c4892a';
    ctx.lineWidth = 2;
    roundedRect(ctx, x - w / 2, y - 13, w, 26, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = active ? '#151c2b' : '#f5e8ce';
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y + 4);
    ctx.restore();
  }

  function drawCopperOilCan(ctx, x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.moveTo(10, 4);
    ctx.quadraticCurveTo(26, -6, 32, -22);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#d98a36';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-16, 12, 10, Math.PI * 0.5, Math.PI * 1.6);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#b8681f';
    ctx.stroke();
    const bodyGrad = ctx.createLinearGradient(-16, 0, 16, 0);
    bodyGrad.addColorStop(0, '#9c4e18');
    bodyGrad.addColorStop(0.45, '#f2a944');
    bodyGrad.addColorStop(1, '#8c4414');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-16, 28);
    ctx.lineTo(-10, -4);
    ctx.lineTo(10, -4);
    ctx.lineTo(16, 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd782';
    roundedRect(ctx, -7, -11, 14, 8, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawCrystalPrism(ctx, x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    const g = ctx.createLinearGradient(-16, -18, 16, 18);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, '#8ee0ff');
    g.addColorStop(0.7, '#f8b4ff');
    g.addColorStop(1, '#ffe28a');
    ctx.fillStyle = g;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(18, 14);
    ctx.lineTo(-18, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(3, 14);
    ctx.stroke();
    ctx.restore();
  }

  // ---- CHARACTER: NORA ----
  function drawNora(ctx, world) {
    const sceneDef = SCENES[world.scene];
    const x = world.nora.x;
    const y = sceneDef.floorY;
    const facing = world.nora.facing;
    const moving = Math.abs(world.nora.targetX - world.nora.x) > 4;
    const bob = moving ? Math.abs(Math.sin(world.nora.walkPhase)) * 5 : Math.sin(world.time * 2.2) * 1.6;
    const stride = moving ? Math.sin(world.nora.walkPhase) * 10 : 0;
    const scarfWave = Math.sin(world.time * 4.4) * 6;

    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 24, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 36, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(x, y - bob);
    ctx.scale(facing, 1);

    // Yellow-ochre weather boots
    ctx.fillStyle = '#cf9229';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.6;
    roundedRect(ctx, -18 - stride * 0.5, -26, 15, 28, 5);
    ctx.fill();
    ctx.stroke();
    roundedRect(ctx, 4 + stride * 0.5, -26, 15, 28, 5);
    ctx.fill();
    ctx.stroke();

    // Iconic billowing crimson scarf with subtle fringe tassels
    ctx.fillStyle = PALETTE.scarfRed;
    ctx.beginPath();
    ctx.moveTo(-10, -114);
    ctx.quadraticCurveTo(-42, -108 + scarfWave * 0.5, -66, -86 + scarfWave);
    ctx.lineTo(-56, -72 + scarfWave);
    ctx.quadraticCurveTo(-32, -92 + scarfWave * 0.5, -6, -98);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = PALETTE.scarfHighlight;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-16, -106);
    ctx.quadraticCurveTo(-38, -98 + scarfWave * 0.5, -56, -82 + scarfWave);
    ctx.stroke();

    // Tailored navy oilskin keeper coat
    const coatGrad = ctx.createLinearGradient(-26, -114, 26, -24);
    coatGrad.addColorStop(0, '#2a4573');
    coatGrad.addColorStop(0.55, '#192b4d');
    coatGrad.addColorStop(1, '#101d36');
    ctx.fillStyle = coatGrad;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-16, -114);
    ctx.lineTo(16, -114);
    ctx.lineTo(30, -24);
    ctx.lineTo(-28, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brass coat buttons
    ctx.fillStyle = PALETTE.amberGlow;
    for (let b = 0; b < 3; b++) {
      ctx.beginPath();
      ctx.arc(8, -90 + b * 18, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Arm holding warm pocket brass lantern
    ctx.strokeStyle = '#192b4d';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(12, -98);
    ctx.lineTo(28, -68 - (world.flags.lampLit ? 26 : 0));
    ctx.stroke();
    const lx = 30;
    const ly = world.flags.lampLit ? -98 : -58;
    const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 30);
    lg.addColorStop(0, 'rgba(255, 228, 142, 0.88)');
    lg.addColorStop(1, 'rgba(245, 166, 35, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe599';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    roundedRect(ctx, lx - 6, ly - 9, 12, 17, 4);
    ctx.fill();
    ctx.stroke();

    // Crimson scarf collar wrap
    ctx.fillStyle = PALETTE.scarfRed;
    roundedRect(ctx, -19, -118, 38, 17, 8);
    ctx.fill();
    ctx.stroke();

    // Head, warm chestnut bob hair, & expressive face
    ctx.fillStyle = '#522e20';
    ctx.beginPath();
    ctx.arc(-5, -140, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f5d2b3';
    ctx.beginPath();
    ctx.arc(4, -138, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Hair bang swoop
    ctx.fillStyle = '#522e20';
    ctx.beginPath();
    ctx.arc(-4, -146, 16, Math.PI * 0.6, Math.PI * 1.45);
    ctx.fill();
    // Cheek blush & bright eye
    ctx.fillStyle = 'rgba(224, 105, 88, 0.35)';
    ctx.beginPath();
    ctx.arc(10, -133, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#181c2b';
    ctx.beginPath();
    ctx.arc(11, -141, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6e3b2e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(10, -133, 5, 0.15, world.flags.lampLit ? 1.65 : 1.15);
    ctx.stroke();

    // Knit storm beanie with keeper's brass pompin
    ctx.fillStyle = '#263e69';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -146, 21, Math.PI * 1.05, Math.PI * 2.02);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38588f';
    roundedRect(ctx, -21, -153, 42, 9, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.amberGlow;
    ctx.beginPath();
    ctx.arc(-2, -168, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  // ---- NPC: MISO THE GINGER CAT ----
  function drawMiso(ctx, world) {
    const x = world.miso.x;
    const y = world.miso.y;
    const tailWag = Math.sin(world.miso.tailPhase) * 11;
    const purring = world.miso.purrTimer > 0 || world.flags.lampLit;

    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 24, 0.42)';
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 28, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(x, y);

    // Animated curled striped ginger tail
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, -12);
    ctx.quadraticCurveTo(-40, -18, -34 + tailWag * 0.6, -46);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.misoOrange;
    ctx.lineWidth = 8.5;
    ctx.stroke();

    // Sitting ginger body
    ctx.fillStyle = PALETTE.misoOrange;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, -20, 22, 25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = PALETTE.misoStripe;
    ctx.lineWidth = 3;
    for (let s = 0; s < 3; s++) {
      ctx.beginPath();
      ctx.moveTo(-16, -26 + s * 8);
      ctx.lineTo(-4, -24 + s * 8);
      ctx.stroke();
    }

    // Cream bib & paws
    ctx.fillStyle = PALETTE.misoCream;
    ctx.beginPath();
    ctx.ellipse(6, -14, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-5, 2, 7, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(10, 2, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Crimson collar & golden bell
    ctx.fillStyle = PALETTE.scarfRed;
    roundedRect(ctx, -11, -38, 25, 6, 3);
    ctx.fill();
    ctx.fillStyle = PALETTE.amberBright;
    ctx.beginPath();
    ctx.arc(8, -33, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head & ears
    ctx.fillStyle = PALETTE.misoOrange;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-14, -52);
    ctx.lineTo(-18, -70);
    ctx.lineTo(-2, -60);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, -60);
    ctx.lineTo(18, -70);
    ctx.lineTo(16, -50);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(2, -49, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (purring) {
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(-4, -50, 4, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(9, -50, 4, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.fillStyle = PALETTE.amberBright;
      ctx.font = 'bold 16px Georgia, serif';
      ctx.fillText('♪', 20, -68 - Math.sin(world.time * 5) * 4);
    } else {
      ctx.fillStyle = '#ffe078';
      ctx.beginPath();
      ctx.arc(-4, -50, 4.2, 0, Math.PI * 2);
      ctx.arc(9, -50, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#121826';
      ctx.beginPath();
      ctx.arc(-3.5, -50, 2, 0, Math.PI * 2);
      ctx.arc(9.5, -50, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#f28d8d';
    ctx.beginPath();
    ctx.arc(3, -44, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff3de';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-10, -44);
    ctx.lineTo(-22, -46);
    ctx.moveTo(-10, -41);
    ctx.lineTo(-22, -40);
    ctx.moveTo(15, -44);
    ctx.lineTo(27, -46);
    ctx.moveTo(15, -41);
    ctx.lineTo(27, -40);
    ctx.stroke();
    ctx.restore();
  }

  // ---- HOTSPOT BEACONS & NON-OVERLAPPING TOOLTIPS ----
  function getBeaconAnchor(h) {
    let cx = h.x + h.w * 0.5;
    let cy = h.y + h.h * 0.5;
    if (h.id === 'miso') {
      cy = h.y - 10;
    } else if (h.id === 'wall_note') {
      cx = h.x + h.w - 14;
      cy = h.y + 18;
    } else if (h.id === 'prism_green' || h.id === 'prism_red' || h.id === 'prism_blue') {
      cy = h.y + 84;
    } else if (h.id === 'sea_horizon') {
      cx = h.x + 86;
      cy = h.y + 52;
    }
    return { cx, cy };
  }

  function drawHotspotAffordances(ctx, world) {
    const hotspots = getSceneHotspots(world);
    const pulse = 0.55 + 0.45 * Math.sin(world.time * 3.8);
    let activeTooltipHotspot = null;

    for (let i = 0; i < hotspots.length; i++) {
      const h = hotspots[i];
      const hovered = world.hoverHotspotId === h.id;
      const focused = world.focusIndex === i;
      const actionable = isHotspotActionable(world, h.id);
      const { cx, cy } = getBeaconAnchor(h);

      if (hovered || focused) {
        activeTooltipHotspot = h;
      }

      if (!actionable && !hovered && !focused) continue;

      ctx.save();
      const haloR = Math.max(24, Math.min(48, Math.min(h.w, h.h) * 0.42));
      const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, haloR * (hovered || focused ? 1.32 : 1.02));
      halo.addColorStop(0, hovered || focused ? 'rgba(255, 224, 132, 0.55)' : `rgba(245, 166, 35, ${0.22 + pulse * 0.2})`);
      halo.addColorStop(1, 'rgba(245, 166, 35, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, haloR * (hovered || focused ? 1.32 : 1.02), 0, Math.PI * 2);
      ctx.fill();

      const ringR = 12 + pulse * 4.5;
      ctx.strokeStyle = hovered || focused ? '#fff3cc' : `rgba(255, 214, 122, ${0.58 + pulse * 0.34})`;
      ctx.lineWidth = hovered || focused ? 2.6 : 2;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = hovered || focused ? '#ffffff' : PALETTE.amberBright;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 7.5);
      ctx.lineTo(cx + 5.5, cy);
      ctx.lineTo(cx, cy + 7.5);
      ctx.lineTo(cx - 5.5, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (focused) {
        ctx.strokeStyle = PALETTE.amberBright;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 5]);
        roundedRect(ctx, h.x + 2, h.y + 2, h.w - 4, h.h - 4, 10);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    if (activeTooltipHotspot && world.mode === 'playing') {
      const h = activeTooltipHotspot;
      const label = getHotspotPrompt(world, h);
      ctx.save();
      ctx.font = 'bold 15px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
      const padX = 16;
      const tw = ctx.measureText(label).width + padX * 2;
      const th = 32;
      let tx = h.x + h.w * 0.5 - tw * 0.5;
      let ty = h.y - th - 12;
      if (h.id === 'prism_green') {
        tx = h.x + h.w + 14;
        ty = h.y + 38;
      }
      tx = Math.max(16, Math.min(STAGE_WIDTH - tw - 16, tx));
      ty = Math.max(LAYOUT.hudHeight + 10, ty);

      ctx.fillStyle = 'rgba(13, 21, 40, 0.95)';
      ctx.strokeStyle = PALETTE.amberGlow;
      ctx.lineWidth = 2;
      roundedRect(ctx, tx, ty, tw, th, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff5dc';
      ctx.textAlign = 'center';
      ctx.fillText(label, tx + tw * 0.5, ty + 21);
      ctx.restore();
    }
  }

  function drawSparkles(ctx, world) {
    for (const s of world.sparkles) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // ---- SPEAKER PORTRAIT MEDALLION ----
  function drawSpeakerPortrait(ctx, x, y, portrait) {
    ctx.save();
    ctx.fillStyle = '#1b2a4a';
    ctx.strokeStyle = PALETTE.amberGlow;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(x, y, 31, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 28, 0, Math.PI * 2);
    ctx.clip();

    if (portrait === 'miso') {
      ctx.fillStyle = PALETTE.misoOrange;
      ctx.beginPath();
      ctx.arc(x, y + 6, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 4);
      ctx.lineTo(x - 18, y - 20);
      ctx.lineTo(x - 4, y - 12);
      ctx.moveTo(x + 14, y - 4);
      ctx.lineTo(x + 18, y - 20);
      ctx.lineTo(x + 4, y - 12);
      ctx.fill();
      ctx.fillStyle = '#ffe078';
      ctx.beginPath();
      ctx.arc(x - 6, y + 3, 3.5, 0, Math.PI * 2);
      ctx.arc(x + 6, y + 3, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(x - 6, y + 3, 1.7, 0, Math.PI * 2);
      ctx.arc(x + 6, y + 3, 1.7, 0, Math.PI * 2);
      ctx.fill();
    } else if (portrait === 'note') {
      ctx.fillStyle = '#f2e4c4';
      roundedRect(ctx, x - 16, y - 18, 32, 36, 4);
      ctx.fill();
      const cols = [PALETTE.candleRed, PALETTE.candleBlue, PALETTE.candleGreen];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = cols[i];
        ctx.beginPath();
        ctx.arc(x - 9 + i * 9, y - 4, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (portrait === 'radio') {
      ctx.fillStyle = '#33486b';
      roundedRect(ctx, x - 18, y - 12, 36, 26, 4);
      ctx.fill();
      ctx.fillStyle = '#65f2a2';
      ctx.fillRect(x + 2, y - 5, 11, 8);
      ctx.fillStyle = '#131d30';
      ctx.fillRect(x - 13, y - 7, 12, 16);
    } else {
      ctx.fillStyle = '#522e20';
      ctx.beginPath();
      ctx.arc(x - 2, y - 1, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5d2b3';
      ctx.beginPath();
      ctx.arc(x + 1, y + 1, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#253c66';
      ctx.beginPath();
      ctx.arc(x, y - 6, 15.5, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#38588f';
      ctx.fillRect(x - 15, y - 8, 30, 4);
      ctx.fillStyle = PALETTE.scarfRed;
      ctx.fillRect(x - 22, y + 12, 44, 18);
      ctx.fillStyle = '#161b29';
      ctx.beginPath();
      ctx.arc(x - 3, y, 2.2, 0, Math.PI * 2);
      ctx.arc(x + 6, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6e3b2e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x + 1.5, y + 5, 3.5, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }

  // ---- DIALOGUE BAR ----
  function drawDialogueBar(ctx, world) {
    const x = 66;
    const y = LAYOUT.dialogueTop;
    const w = STAGE_WIDTH - 132;
    const h = LAYOUT.dialogueHeight;

    ctx.save();
    ctx.fillStyle = 'rgba(13, 22, 42, 0.94)';
    ctx.strokeStyle = PALETTE.amberGlow;
    ctx.lineWidth = 2.6;
    roundedRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 224, 148, 0.25)';
    ctx.lineWidth = 1;
    roundedRect(ctx, x + 5, y + 5, w - 10, h - 10, 10);
    ctx.stroke();

    drawSpeakerPortrait(ctx, x + 50, y + h * 0.5, world.dialogue.portrait);

    ctx.font = 'bold 13px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
    ctx.fillStyle = PALETTE.amberGlow;
    ctx.textAlign = 'left';
    ctx.fillText(world.dialogue.speaker.toUpperCase(), x + 98, y + 27);

    ctx.font = 'bold 22px Georgia, "C059", "Liberation Serif", serif';
    ctx.fillStyle = '#fff6e4';
    const maxLineW = w - 126;
    const words = world.dialogue.text.split(' ');
    const lines = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxLineW && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);

    if (lines.length === 1) {
      ctx.fillText(lines[0], x + 98, y + 60);
    } else {
      ctx.font = 'bold 19px Georgia, "C059", "Liberation Serif", serif';
      ctx.fillText(lines[0], x + 98, y + 52);
      ctx.fillText(lines.slice(1).join(' '), x + 98, y + 76);
    }
    ctx.restore();
  }

  function drawItemIcon(ctx, itemId, cx, cy) {
    ctx.save();
    if (itemId === 'brass_key') {
      ctx.translate(cx, cy);
      ctx.rotate(-0.45);
      ctx.strokeStyle = PALETTE.ink;
      ctx.fillStyle = PALETTE.amberGlow;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(-14, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#18243d';
      ctx.beginPath();
      ctx.arc(-14, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.amberBright;
      ctx.fillRect(-3, -3.5, 28, 7);
      ctx.strokeRect(-3, -3.5, 28, 7);
      ctx.fillRect(14, 3.5, 4, 8);
      ctx.fillRect(21, 3.5, 4, 6);
    } else if (itemId === 'oil_can') {
      drawCopperOilCan(ctx, cx - 2, cy - 6, 0.88);
    } else if (itemId === 'clue_note') {
      ctx.translate(cx, cy);
      ctx.rotate(-0.08);
      ctx.fillStyle = '#f4e6c6';
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2;
      roundedRect(ctx, -18, -22, 36, 44, 4);
      ctx.fill();
      ctx.stroke();
      const cols = [PALETTE.candleRed, PALETTE.candleBlue, PALETTE.candleGreen];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = cols[i];
        ctx.beginPath();
        ctx.arc(-10 + i * 10, -5, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#5c4632';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-11, 8);
      ctx.lineTo(11, 8);
      ctx.moveTo(-11, 14);
      ctx.lineTo(7, 14);
      ctx.stroke();
    } else if (itemId === 'prism') {
      drawCrystalPrism(ctx, cx, cy + 4, 1.15);
    } else if (itemId === 'keepsake_key') {
      ctx.translate(cx, cy);
      ctx.fillStyle = PALETTE.amberGlow;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff5d4';
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(5, 8);
      ctx.lineTo(-5, 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawInventoryStrip(ctx, world) {
    const top = LAYOUT.inventoryTop;
    const h = LAYOUT.inventoryHeight;

    ctx.save();
    const trayGrad = ctx.createLinearGradient(0, top, 0, STAGE_HEIGHT);
    trayGrad.addColorStop(0, '#192642');
    trayGrad.addColorStop(1, '#0d1528');
    ctx.fillStyle = trayGrad;
    ctx.fillRect(0, top, STAGE_WIDTH, h);

    ctx.fillStyle = '#c48628';
    ctx.fillRect(0, top, STAGE_WIDTH, 3);

    ctx.font = 'bold 15px Georgia, "C059", "Liberation Serif", serif';
    ctx.fillStyle = PALETTE.amberGlow;
    ctx.textAlign = 'left';
    ctx.fillText("KEEPER'S SATCHEL", 28, top + 40);

    ctx.font = '12px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
    ctx.fillStyle = '#9bb0d1';
    ctx.fillText('Click item to use or inspect', 28, top + 64);
    ctx.fillText('Tab: Hotspots · Enter: Act', 28, top + 84);
    ctx.fillText('M: Audio · Esc: Pause', 28, top + 102);

    for (let i = 0; i < LAYOUT.slotCount; i++) {
      const slot = UI_RECTS.inventorySlot(i);
      const itemId = world.inventory[i];
      const selected = Boolean(itemId && world.selectedItem === itemId);

      ctx.fillStyle = selected ? 'rgba(245, 166, 35, 0.24)' : 'rgba(11, 18, 34, 0.85)';
      ctx.strokeStyle = selected
        ? '#ffe08a'
        : itemId
          ? '#c78c2e'
          : 'rgba(130, 155, 196, 0.34)';
      ctx.lineWidth = selected ? 3 : 2;
      roundedRect(ctx, slot.x, slot.y, slot.w, slot.h, 10);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 11px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
      ctx.fillStyle = 'rgba(182, 200, 226, 0.58)';
      ctx.textAlign = 'left';
      ctx.fillText(String(i + 1), slot.x + 7, slot.y + 15);

      if (itemId && ITEMS[itemId]) {
        drawItemIcon(ctx, itemId, slot.x + slot.w * 0.5, slot.y + 39);
        ctx.font = 'bold 12px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
        ctx.fillStyle = selected ? '#fff7dc' : '#f0e2c6';
        ctx.textAlign = 'center';
        ctx.fillText(ITEMS[itemId].shortName, slot.x + slot.w * 0.5, slot.y + slot.h - 10);
      }
    }

    const goalText = getCurrentGoalText(world);
    ctx.fillStyle = 'rgba(11, 18, 34, 0.72)';
    ctx.strokeStyle = 'rgba(245, 166, 35, 0.45)';
    ctx.lineWidth = 1.8;
    roundedRect(ctx, 814, top + 16, 438, 86, 10);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 12px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
    ctx.fillStyle = PALETTE.amberGlow;
    ctx.textAlign = 'left';
    ctx.fillText('NEXT OBJECTIVE', 834, top + 40);

    ctx.font = 'bold 16px Georgia, "C059", "Liberation Serif", serif';
    ctx.fillStyle = '#fff3da';
    ctx.fillText(goalText, 834, top + 68);

    ctx.font = '12px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
    ctx.fillStyle = '#9bb0d1';
    ctx.fillText(
      `Miso memories: ${world.miso.memories.length} · Order clue: ${world.flags.noteRead ? 'Red → Blue → Green' : 'Unread'}`,
      834,
      top + 90,
    );
    ctx.restore();
  }

  function getCurrentGoalText(world) {
    const f = world.flags;
    if (f.lampLit) return 'The Starling is safe! Replay anytime.';
    if (!f.keyTaken) return 'Open the cottage drawer for the Brass Key.';
    if (!f.oilTaken) return 'Take the copper Oil Can from the oak shelf.';
    if (!f.noteRead) return 'Read the wall note for the lens order clue.';
    if (!f.ironDoorUnlocked) return 'Use the Brass Key on the stairwell Iron Hatch.';
    if (!f.pedestalRaised) return `Turn the stairwell crank (${f.crankTurns}/${CRANK_TARGET}) to hoist lamp.`;
    if (!f.candlesSolved) return 'Light stairwell candles: Red → Blue → Green.';
    if (world.scene !== 'lamp') return 'Ascend the unlocked Iron Hatch to the Lamp!';
    if (!f.oilFilled) return 'Pour the Oil Can into the Fresnel burner.';
    if (!f.prismTaken) return 'Take the Glass Prism from the brass case.';
    if (!f.prismInstalled) return 'Seat the Glass Prism into the Fresnel burner.';
    if (!f.prismsSolved) return 'Align Fresnel prisms: Red → Blue → Green.';
    return 'Pull the Ignition Lever to light the beacon!';
  }

  function drawSpeakerIcon(ctx, x, y, muted) {
    ctx.save();
    ctx.fillStyle = '#fff3da';
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 3);
    ctx.lineTo(x - 3, y - 3);
    ctx.lineTo(x + 2, y - 7);
    ctx.lineTo(x + 2, y + 7);
    ctx.lineTo(x - 3, y + 3);
    ctx.lineTo(x - 8, y + 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = muted ? '#ff968a' : '#f5a623';
    ctx.lineWidth = 1.8;
    if (muted) {
      ctx.beginPath();
      ctx.moveTo(x + 6, y - 4);
      ctx.lineTo(x + 12, y + 4);
      ctx.moveTo(x + 12, y - 4);
      ctx.lineTo(x + 6, y + 4);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(x + 4, y, 4.5, -0.7, 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 4, y, 8, -0.7, 0.7);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTopHud(ctx, world, audio) {
    const sceneDef = SCENES[world.scene];
    ctx.save();
    ctx.fillStyle = 'rgba(11, 18, 34, 0.86)';
    ctx.fillRect(0, 0, STAGE_WIDTH, LAYOUT.hudHeight);
    ctx.fillStyle = 'rgba(245, 166, 35, 0.45)';
    ctx.fillRect(0, LAYOUT.hudHeight - 2, STAGE_WIDTH, 2);

    // Dynamically spaced Chapter numeral + Scene Title
    ctx.font = 'bold 18px Georgia, "C059", "Liberation Serif", serif';
    ctx.textAlign = 'left';
    const chapText = `${sceneDef.chapter}.`;
    ctx.fillStyle = PALETTE.amberGlow;
    ctx.fillText(chapText, 24, 34);
    const chapW = ctx.measureText(chapText).width;
    ctx.fillStyle = '#fff5e0';
    ctx.fillText(sceneDef.title, 24 + chapW + 10, 34);

    // Center Game Title Crest
    ctx.font = 'bold 19px Georgia, "C059", "Liberation Serif", serif';
    ctx.fillStyle = '#f8e6c1';
    ctx.textAlign = 'center';
    ctx.fillText(GAME_TITLE.toUpperCase(), STAGE_WIDTH * 0.5, 34);

    // Timer & Moves
    ctx.font = 'bold 14px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
    ctx.fillStyle = '#cad8ef';
    ctx.textAlign = 'right';
    ctx.fillText(`TIME ${formatTime(world.elapsed)}   ·   MOVES ${world.steps}`, 1014, 33);

    // Custom vector Mute button
    const mBtn = UI_RECTS.muteButton;
    const muted = audio ? audio.isMuted() : false;
    ctx.fillStyle = muted ? 'rgba(130, 56, 48, 0.88)' : 'rgba(30, 46, 78, 0.92)';
    ctx.strokeStyle = PALETTE.amberGlow;
    ctx.lineWidth = 1.6;
    roundedRect(ctx, mBtn.x, mBtn.y, mBtn.w, mBtn.h, 7);
    ctx.fill();
    ctx.stroke();
    drawSpeakerIcon(ctx, mBtn.x + 22, mBtn.y + 17, muted);
    ctx.font = 'bold 13px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
    ctx.fillStyle = '#fff3da';
    ctx.textAlign = 'left';
    ctx.fillText(muted ? 'MUTED' : 'SOUND', mBtn.x + 42, mBtn.y + 22);

    // Pause button
    const pBtn = UI_RECTS.pauseButton;
    ctx.fillStyle = 'rgba(30, 46, 78, 0.92)';
    ctx.strokeStyle = '#9bb2d4';
    roundedRect(ctx, pBtn.x, pBtn.y, pBtn.w, pBtn.h, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff3da';
    ctx.textAlign = 'center';
    ctx.fillText(world.mode === 'paused' ? '▶ RESUME' : 'II  PAUSE', pBtn.x + pBtn.w * 0.5, pBtn.y + 22);
    ctx.restore();
  }

  function drawVictoryCard(ctx, world) {
    if (world.mode !== 'victory') return;
    ctx.save();
    ctx.fillStyle = 'rgba(13, 22, 42, 0.92)';
    ctx.strokeStyle = PALETTE.amberGlow;
    ctx.lineWidth = 3;
    roundedRect(ctx, 66, 76, 396, 190, 14);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 28px Georgia, "C059", "Liberation Serif", serif';
    ctx.fillStyle = PALETTE.amberBright;
    ctx.textAlign = 'left';
    ctx.fillText('THE LIGHT IS BACK!', 96, 120);

    ctx.font = '16px Georgia, "C059", "Liberation Serif", serif';
    ctx.fillStyle = '#f5e8ce';
    ctx.fillText('MV Starling steers clear of Blacktooth Reef.', 96, 150);

    ctx.font = 'bold 16px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
    ctx.fillStyle = '#95e8b8';
    ctx.fillText(
      `Time: ${formatTime(world.elapsed)}   ·   Moves: ${world.steps}`,
      96,
      182,
    );

    const btn = UI_RECTS.replayButton;
    ctx.fillStyle = PALETTE.amberGlow;
    ctx.strokeStyle = '#fff6dc';
    ctx.lineWidth = 2;
    roundedRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 16px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
    ctx.fillStyle = '#141c2c';
    ctx.textAlign = 'center';
    ctx.fillText('↻ PLAY AGAIN', btn.x + btn.w * 0.5, btn.y + 26);
    ctx.restore();
  }

  function drawPauseOverlay(ctx, world) {
    if (world.mode !== 'paused') return;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 13, 26, 0.72)';
    ctx.fillRect(0, LAYOUT.hudHeight, STAGE_WIDTH, STAGE_HEIGHT - LAYOUT.hudHeight);

    ctx.fillStyle = 'rgba(16, 26, 48, 0.96)';
    ctx.strokeStyle = PALETTE.amberGlow;
    ctx.lineWidth = 3;
    roundedRect(ctx, 430, 232, 420, 324, 16);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 30px Georgia, "C059", "Liberation Serif", serif';
    ctx.fillStyle = PALETTE.amberBright;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', STAGE_WIDTH * 0.5, 290);

    ctx.font = '16px Georgia, "C059", "Liberation Serif", serif';
    ctx.fillStyle = '#e7d9bf';
    ctx.fillText('Click glowing hotspots or use Tab + Enter.', STAGE_WIDTH * 0.5, 336);
    ctx.fillText('Select items in the bottom satchel (keys 1–5).', STAGE_WIDTH * 0.5, 366);

    const res = UI_RECTS.resumeButton;
    ctx.fillStyle = PALETTE.amberGlow;
    roundedRect(ctx, res.x, res.y, res.w, res.h, 10);
    ctx.fill();
    ctx.font = 'bold 17px "Trebuchet MS", Arimo, "Liberation Sans", sans-serif';
    ctx.fillStyle = '#141c2d';
    ctx.fillText('RESUME WATCH', res.x + res.w * 0.5, res.y + 30);

    const rst = UI_RECTS.restartButton;
    ctx.fillStyle = '#25385c';
    ctx.strokeStyle = '#9bb2d4';
    ctx.lineWidth = 2;
    roundedRect(ctx, rst.x, rst.y, rst.w, rst.h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f5e8ce';
    ctx.fillText('RESTART STORY', rst.x + rst.w * 0.5, rst.y + 28);
    ctx.restore();
  }

  return {
    render(ctx, world, audio) {
      ctx.save();
      ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

      if (world.scene === 'cottage') {
        drawCottageScene(ctx, world);
      } else if (world.scene === 'stairs') {
        drawStairsScene(ctx, world);
      } else {
        drawLampScene(ctx, world);
      }

      drawMiso(ctx, world);
      drawNora(ctx, world);
      drawHotspotAffordances(ctx, world);
      drawSparkles(ctx, world);

      const pattern = ensurePaperPattern(ctx);
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(0, LAYOUT.hudHeight, STAGE_WIDTH, LAYOUT.sceneBottom - LAYOUT.hudHeight);
      }

      if (world.flashTimer > 0) {
        ctx.fillStyle = `rgba(255, 240, 190, ${Math.min(0.65, world.flashTimer * 0.6)})`;
        ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
      }

      drawTopHud(ctx, world, audio);
      drawDialogueBar(ctx, world);
      drawInventoryStrip(ctx, world);
      drawVictoryCard(ctx, world);
      drawPauseOverlay(ctx, world);

      ctx.restore();
    },
  };
}
