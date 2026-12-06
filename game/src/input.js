// Pointer and keyboard input controller for The Last Lighthouse.
// Handles hover labels, pointer cursor feedback, hotspot clicks, inventory slots,
// Tab hotspot cycling, Enter activation, 1-5 item selection, M mute, and Esc pause.

import { LAYOUT, SCENES, STAGE_HEIGHT, STAGE_WIDTH } from './config.js';
import { UI_RECTS } from './render.js';
import {
  getSceneHotspots,
  interactHotspot,
  resetWorld,
  selectInventoryItem,
} from './world.js';

function pointInRect(px, py, rect) {
  return (
    px >= rect.x &&
    px <= rect.x + rect.w &&
    py >= rect.y &&
    py <= rect.y + rect.h
  );
}

export function attachInput(canvas, world, audio) {
  function toStageCoords(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = STAGE_WIDTH / Math.max(1, rect.width);
    const scaleY = STAGE_HEIGHT / Math.max(1, rect.height);
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function findHotspotAt(x, y) {
    if (y < LAYOUT.hudHeight || y > LAYOUT.dialogueTop) return null;
    const hotspots = getSceneHotspots(world);
    // Reverse order so foreground interactive props win overlap ties
    for (let i = hotspots.length - 1; i >= 0; i--) {
      if (pointInRect(x, y, hotspots[i])) return hotspots[i];
    }
    return null;
  }

  function findInventorySlotAt(x, y) {
    for (let i = 0; i < LAYOUT.slotCount; i++) {
      if (pointInRect(x, y, UI_RECTS.inventorySlot(i))) return i;
    }
    return -1;
  }

  function updateHover(x, y) {
    let pointer = false;
    if (pointInRect(x, y, UI_RECTS.muteButton) || pointInRect(x, y, UI_RECTS.pauseButton)) {
      pointer = true;
      world.hoverHotspotId = null;
    } else if (world.mode === 'paused') {
      pointer =
        pointInRect(x, y, UI_RECTS.resumeButton) ||
        pointInRect(x, y, UI_RECTS.restartButton);
      world.hoverHotspotId = null;
    } else if (world.mode === 'victory') {
      if (pointInRect(x, y, UI_RECTS.replayButton)) {
        pointer = true;
        world.hoverHotspotId = null;
      } else {
        const hs = findHotspotAt(x, y);
        world.hoverHotspotId = hs ? hs.id : null;
        pointer = Boolean(hs);
      }
    } else {
      const slot = findInventorySlotAt(x, y);
      if (slot !== -1 && world.inventory[slot]) {
        pointer = true;
        world.hoverHotspotId = null;
      } else {
        const hs = findHotspotAt(x, y);
        world.hoverHotspotId = hs ? hs.id : null;
        pointer = Boolean(hs);
      }
    }
    canvas.style.cursor = pointer ? 'pointer' : 'default';
    world.cursorKind = pointer ? 'pointer' : 'default';
  }

  function onMouseMove(event) {
    const pos = toStageCoords(event);
    updateHover(pos.x, pos.y);
  }

  function onMouseDown(event) {
    if (event.button !== 0) return;
    audio?.unlockAudio();
    const pos = toStageCoords(event);

    // Top HUD controls always available
    if (pointInRect(pos.x, pos.y, UI_RECTS.muteButton)) {
      audio?.toggleMute();
      return;
    }
    if (pointInRect(pos.x, pos.y, UI_RECTS.pauseButton)) {
      if (world.mode === 'playing') {
        world.mode = 'paused';
        audio?.play('click');
      } else if (world.mode === 'paused') {
        world.mode = 'playing';
        audio?.play('click');
      }
      return;
    }

    // Pause menu buttons
    if (world.mode === 'paused') {
      if (pointInRect(pos.x, pos.y, UI_RECTS.resumeButton)) {
        world.mode = 'playing';
        audio?.play('click');
      } else if (pointInRect(pos.x, pos.y, UI_RECTS.restartButton)) {
        resetWorld(world, world.seed);
        audio?.play('click');
      }
      return;
    }

    // Victory screen replay button
    if (world.mode === 'victory') {
      if (pointInRect(pos.x, pos.y, UI_RECTS.replayButton)) {
        resetWorld(world, world.seed);
        audio?.play('click');
        return;
      }
    }

    // Inventory strip click
    const slot = findInventorySlotAt(pos.x, pos.y);
    if (slot !== -1) {
      const itemId = world.inventory[slot];
      if (itemId) {
        selectInventoryItem(world, itemId, audio);
      } else {
        world.selectedItem = null;
      }
      return;
    }

    // Hotspot click
    const hotspot = findHotspotAt(pos.x, pos.y);
    if (hotspot) {
      if (world.mode === 'victory') {
        // Still let players pet Miso or admire the beacon after winning
        world.mode = 'playing';
        interactHotspot(world, hotspot.id, audio);
        world.mode = 'victory';
      } else {
        interactHotspot(world, hotspot.id, audio);
      }
      return;
    }

    // Clicking open floor walks Nora immediately toward that spot
    if (pos.y >= LAYOUT.hudHeight && pos.y < LAYOUT.dialogueTop) {
      const sceneDef = SCENES[world.scene];
      const clampedX = Math.max(sceneDef.walkMinX, Math.min(sceneDef.walkMaxX, pos.x));
      world.nora.targetX = clampedX;
      world.nora.facing = clampedX >= world.nora.x ? 1 : -1;
      world.selectedItem = null;
      audio?.play('step');
    }
  }

  function onKeyDown(event) {
    audio?.unlockAudio();
    if (event.key === 'Escape') {
      event.preventDefault();
      if (world.mode === 'playing') {
        world.mode = 'paused';
      } else if (world.mode === 'paused') {
        world.mode = 'playing';
      }
      audio?.play('click');
      return;
    }

    if (event.key === 'm' || event.key === 'M') {
      audio?.toggleMute();
      return;
    }

    if (world.mode === 'victory' && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      resetWorld(world, world.seed);
      audio?.play('click');
      return;
    }

    if (world.mode !== 'playing') return;

    if (event.key === 'Tab') {
      event.preventDefault();
      const hotspots = getSceneHotspots(world);
      if (!hotspots.length) return;
      const dir = event.shiftKey ? -1 : 1;
      world.focusIndex = (world.focusIndex + dir + hotspots.length) % hotspots.length;
      world.hoverHotspotId = hotspots[world.focusIndex].id;
      audio?.play('click');
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      const hotspots = getSceneHotspots(world);
      if (world.focusIndex >= 0 && world.focusIndex < hotspots.length) {
        event.preventDefault();
        interactHotspot(world, hotspots[world.focusIndex].id, audio);
      }
      return;
    }

    if (event.key >= '1' && event.key <= '5') {
      const idx = Number(event.key) - 1;
      const itemId = world.inventory[idx];
      if (itemId) {
        selectInventoryItem(world, itemId, audio);
      }
    }
  }

  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('keydown', onKeyDown);

  return function detachInput() {
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('keydown', onKeyDown);
  };
}
