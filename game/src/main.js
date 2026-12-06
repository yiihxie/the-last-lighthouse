// Game entrypoint: configures canvas scaling, creates world/audio/renderer,
// handles deterministic ?shot= captures, and runs the interactive frame loop.

import { createAudioEngine } from './audio.js';
import { STAGE_HEIGHT, STAGE_WIDTH } from './config.js';
import { attachInput } from './input.js';
import { createRenderer } from './render.js';
import { buildShotWorld, parseShotParams } from './shots.js';
import { createWorld, updateWorld } from './world.js';

function configureCanvas(canvas, ctx) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = STAGE_WIDTH * dpr;
  canvas.height = STAGE_HEIGHT * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  configureCanvas(canvas, ctx);
  window.addEventListener('resize', () => configureCanvas(canvas, ctx));

  const { shot, seed } = parseShotParams(window.location.search);
  const audio = createAudioEngine();
  const renderer = createRenderer();
  const world = shot ? buildShotWorld(shot, seed) : createWorld(seed);

  if (shot) {
    // Draw two crisp frames deterministically, then signal headless capture ready.
    renderer.render(ctx, world, audio);
    requestAnimationFrame(() => {
      renderer.render(ctx, world, audio);
      window.__shotReady = true;
    });
    return;
  }

  attachInput(canvas, world, audio);
  canvas.focus();

  let lastTs = performance.now();
  function frame(now) {
    const dt = (now - lastTs) / 1000;
    lastTs = now;
    updateWorld(world, dt);
    renderer.render(ctx, world, audio);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

bootstrap();
