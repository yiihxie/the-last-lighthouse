// Deterministic URL-driven screenshot director (?shot=<name>&seed=<n>).
// Stages the four representative gameplay moments:
//   start -> Keeper's Cottage (cover)
//   play  -> Spiral Stairwell candle & crank puzzle
//   lamp  -> Fresnel Lantern Room prism alignment
//   end   -> Rekindled lighthouse beam & rescued ship

import { SCENES } from './config.js';
import { createWorld, setDialogue } from './world.js';

export const SHOT_NAMES = ['start', 'play', 'lamp', 'end'];

export function parseShotParams(search = '') {
  const params = new URLSearchParams(search);
  const rawShot = params.get('shot');
  const shot = rawShot && SHOT_NAMES.includes(rawShot) ? rawShot : null;
  const parsedSeed = Number(params.get('seed'));
  const seed = Number.isFinite(parsedSeed) && parsedSeed > 0 ? Math.floor(parsedSeed) : 1;
  return { shot, seed };
}

export function buildShotWorld(shotName, seed = 1) {
  const world = createWorld(seed);
  world.time = 3.2;

  if (shotName === 'start') {
    // 1-cottage.jpg (Cover): Warm cottage, Nora + Miso, Key & Oil Can in inventory,
    // glowing Wall Note, Radio, Miso, and Stairwell Door hotspots.
    world.scene = 'cottage';
    world.elapsed = 19;
    world.steps = 3;
    world.nora.x = 414;
    world.nora.targetX = 414;
    world.nora.facing = 1;
    world.miso.x = 290;
    world.miso.y = SCENES.cottage.misoDefaultY;
    world.miso.purrTimer = 1.6;
    world.miso.memories = ['key', 'oil'];
    world.inventory = ['brass_key', 'oil_can'];
    world.flags.drawerOpened = true;
    world.flags.keyTaken = true;
    world.flags.oilTaken = true;
    world.flags.noteRead = false;
    world.hoverHotspotId = 'wall_note';
    setDialogue(
      world,
      'Nora',
      'nora',
      'The lamp is out—the Starling will hit the reef before dawn!',
    );
    return world;
  }

  if (shotName === 'play') {
    // 2-stairs.jpg: Spiral stairwell, Red & Blue candles lit (2/3), crank 2/3,
    // Oil Can + Keeper's Note in satchel, hovering Green Candle.
    world.scene = 'stairs';
    world.elapsed = 58;
    world.steps = 8;
    world.nora.x = 556;
    world.nora.targetX = 556;
    world.nora.facing = 1;
    world.miso.x = 248;
    world.miso.y = SCENES.stairs.misoDefaultY;
    world.miso.memories = ['key', 'oil', 'note', 'unlocked'];
    world.inventory = ['oil_can', 'clue_note'];
    world.flags.drawerOpened = true;
    world.flags.keyTaken = true;
    world.flags.oilTaken = true;
    world.flags.noteRead = true;
    world.flags.ironDoorUnlocked = true;
    world.flags.crankTurns = 2;
    world.flags.pedestalRaised = false;
    world.flags.candlesLit = ['red', 'blue'];
    world.flags.candlesSolved = false;
    world.hoverHotspotId = 'candle_green';
    setDialogue(
      world,
      'Nora',
      'nora',
      'Red, then Blue—light the Green candle and give the brass crank one last turn!',
    );
    return world;
  }

  if (shotName === 'lamp') {
    // 3-lamp.jpg: Fresnel Lantern Room, lens glowing, prism alignment in progress,
    // Oil Can, Glass Prism, and Lens Note clearly shown in inventory strip.
    world.scene = 'lamp';
    world.elapsed = 89;
    world.steps = 12;
    world.nora.x = 416;
    world.nora.targetX = 416;
    world.nora.facing = 1;
    world.miso.x = 256;
    world.miso.y = SCENES.lamp.misoDefaultY;
    world.miso.memories = ['key', 'oil', 'note', 'unlocked', 'crank', 'candles', 'prism_taken'];
    world.inventory = ['oil_can', 'prism', 'clue_note'];
    world.flags.drawerOpened = true;
    world.flags.keyTaken = true;
    world.flags.oilTaken = true;
    world.flags.noteRead = true;
    world.flags.ironDoorUnlocked = true;
    world.flags.crankTurns = 3;
    world.flags.pedestalRaised = true;
    world.flags.candlesLit = ['red', 'blue', 'green'];
    world.flags.candlesSolved = true;
    world.flags.prismTaken = true;
    world.flags.oilFilled = true;
    world.flags.prismInstalled = true;
    world.flags.prismsAligned = ['red', 'blue'];
    world.flags.prismsSolved = false;
    world.hoverHotspotId = 'prism_green';
    setDialogue(
      world,
      'Nora',
      'nora',
      'Red and Blue prisms locked—align the Green prism next, then pull the Ignition Lever!',
    );
    return world;
  }

  // end -> 4-beam.jpg: Rekindled beacon sweeping over stormy sea, Starling safe!
  world.scene = 'lamp';
  world.mode = 'victory';
  world.elapsed = 104;
  world.steps = 15;
  world.beamAngle = 0.21;
  world.nora.x = 432;
  world.nora.targetX = 432;
  world.nora.facing = 1;
  world.miso.x = 264;
  world.miso.y = SCENES.lamp.misoDefaultY;
  world.miso.purrTimer = 2.0;
  world.miso.memories = [
    'key',
    'oil',
    'note',
    'unlocked',
    'crank',
    'candles',
    'prism_taken',
    'oil_filled',
    'prism_installed',
    'prisms_aligned',
    'victory',
  ];
  world.inventory = ['oil_can', 'clue_note', 'keepsake_key'];
  world.flags.drawerOpened = true;
  world.flags.keyTaken = true;
  world.flags.oilTaken = true;
  world.flags.noteRead = true;
  world.flags.ironDoorUnlocked = true;
  world.flags.crankTurns = 3;
  world.flags.pedestalRaised = true;
  world.flags.candlesLit = ['red', 'blue', 'green'];
  world.flags.candlesSolved = true;
  world.flags.prismTaken = true;
  world.flags.oilFilled = true;
  world.flags.prismInstalled = true;
  world.flags.prismsAligned = ['red', 'blue', 'green'];
  world.flags.prismsSolved = true;
  world.flags.lampLit = true;
  setDialogue(
    world,
    'Nora',
    'nora',
    'The light is back! The Starling sees our beam and turns safely past the reef!',
  );
  return world;
}
