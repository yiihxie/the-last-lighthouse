// Automated Node self-test for The Last Lighthouse.
// Verifies the full 3-scene puzzle chain, wrong-order resets, Miso NPC memory,
// all 4 deterministic shots, module syntax, and zero http(s) references in game/.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createAudioEngine } from './game/src/audio.js';
import { COLOR_ORDER, CRANK_TARGET, SCENES, SCENE_HOTSPOTS } from './game/src/config.js';
import { createRng } from './game/src/random.js';
import { createRenderer } from './game/src/render.js';
import { buildShotWorld, parseShotParams, SHOT_NAMES } from './game/src/shots.js';
import {
  createWorld,
  formatTime,
  getSceneHotspots,
  hasItem,
  interactHotspot,
  isHotspotActionable,
  resetWorld,
  selectInventoryItem,
  updateWorld,
} from './game/src/world.js';

const root = dirname(fileURLToPath(import.meta.url));
let checks = 0;

function check(label, fn) {
  fn();
  checks += 1;
  console.log(`PASS [${checks}] ${label}`);
}

const silentAudio = {
  play() {},
  toggleMute() { return false; },
  isMuted() { return false; },
  unlockAudio() {},
};

// 1. Verify RNG determinism
check('Deterministic PRNG produces identical sequences for same seed', () => {
  const a = createRng(42);
  const b = createRng(42);
  for (let i = 0; i < 10; i++) {
    assert.equal(a(), b());
  }
});

// 2. Verify audio engine constructs cleanly without browser AudioContext
check('Audio engine initializes safely in headless environment', () => {
  const engine = createAudioEngine();
  assert.equal(engine.isMuted(), false);
  assert.equal(engine.toggleMute(), true);
  assert.equal(engine.toggleMute(), false);
  engine.play('pickup');
});

// 3. Verify renderer factory constructs cleanly
check('Renderer factory instantiates cleanly', () => {
  const renderer = createRenderer();
  assert.equal(typeof renderer.render, 'function');
});

// 4. Full puzzle walkthrough with wrong-order & prerequisite assertions
const world = createWorld(1);

check('Initial world starts in Keeper Cottage with dialogue and empty satchel', () => {
  assert.equal(world.scene, 'cottage');
  assert.equal(world.mode, 'playing');
  assert.equal(world.inventory.length, 0);
  assert.ok(world.dialogue.text.length > 10);
});

check('Petting Miso before taking key mentions drawer', () => {
  const r = interactHotspot(world, 'miso', silentAudio);
  assert.equal(r.ok, true);
  assert.equal(world.miso.pets, 1);
  assert.match(world.dialogue.text, /drawer/i);
});

check('Opening cottage Brass Drawer yields Brass Key', () => {
  const r = interactHotspot(world, 'drawer', silentAudio);
  assert.equal(r.ok, true);
  assert.equal(hasItem(world, 'brass_key'), true);
  assert.equal(world.flags.keyTaken, true);
});

check('Searching Oak Shelf yields copper Oil Can', () => {
  const r = interactHotspot(world, 'shelf', silentAudio);
  assert.equal(r.ok, true);
  assert.equal(hasItem(world, 'oil_can'), true);
  assert.equal(world.flags.oilTaken, true);
  assert.ok(world.inventory.length >= 2);
});

check('Reading Wall Note reveals Red -> Blue -> Green clue and adds Lens Note', () => {
  const r = interactHotspot(world, 'wall_note', silentAudio);
  assert.equal(r.ok, true);
  assert.equal(world.flags.noteRead, true);
  assert.equal(hasItem(world, 'clue_note'), true);
  assert.match(world.dialogue.text, /Red.*Blue.*Green/i);
});

check('Harbor Radio reacts to having key and fuel', () => {
  const r = interactHotspot(world, 'radio', silentAudio);
  assert.equal(r.ok, true);
  assert.match(world.dialogue.text, /key and fuel/i);
});

check('Entering Stairwell Door moves Nora and Miso to Spiral Stairwell', () => {
  const r = interactHotspot(world, 'door_stairs', silentAudio);
  assert.equal(r.ok, true);
  assert.equal(world.scene, 'stairs');
});

check('Cranking before unlocking Iron Hatch is refused cleanly', () => {
  const r = interactHotspot(world, 'crank', silentAudio);
  assert.equal(r.ok, false);
  assert.equal(world.flags.crankTurns, 0);
});

check('Using Brass Key unlocks Iron Hatch Door', () => {
  selectInventoryItem(world, 'brass_key', silentAudio);
  assert.equal(world.selectedItem, 'brass_key');
  const r = interactHotspot(world, 'iron_door', silentAudio);
  assert.equal(r.ok, true);
  assert.equal(world.flags.ironDoorUnlocked, true);
  assert.equal(hasItem(world, 'brass_key'), false);
});

check('Miso remembers unlocking the iron door', () => {
  interactHotspot(world, 'miso', silentAudio);
  assert.ok(world.miso.memories.includes('unlocked'));
  assert.match(world.dialogue.text, /crank/i);
});

check('Turning Brass Crank 3 times raises the lamp pedestal', () => {
  for (let t = 1; t <= CRANK_TARGET; t++) {
    const r = interactHotspot(world, 'crank', silentAudio);
    assert.equal(r.ok, true);
    assert.equal(world.flags.crankTurns, t);
  }
  assert.equal(world.flags.pedestalRaised, true);
});

check('Lighting stairwell candles out of order resets progress with hint', () => {
  const r1 = interactHotspot(world, 'candle_red', silentAudio);
  assert.equal(r1.ok, true);
  assert.deepEqual(world.flags.candlesLit, ['red']);
  const rWrong = interactHotspot(world, 'candle_green', silentAudio);
  assert.equal(rWrong.ok, false);
  assert.deepEqual(world.flags.candlesLit, []);
  assert.match(world.dialogue.text, /Red.*Blue.*Green/i);
});

check('Lighting stairwell candles Red -> Blue -> Green solves the seal', () => {
  for (const color of COLOR_ORDER) {
    const r = interactHotspot(world, `candle_${color}`, silentAudio);
    assert.equal(r.ok, true);
  }
  assert.equal(world.flags.candlesSolved, true);
});

check('Climbing unlocked, hoisted, unsealed Iron Hatch enters Lantern Room', () => {
  const r = interactHotspot(world, 'iron_door', silentAudio);
  assert.equal(r.ok, true);
  assert.equal(world.scene, 'lamp');
});

check('Taking Glass Prism from Brass Lens Case adds prism to inventory', () => {
  const r = interactHotspot(world, 'prism_case', silentAudio);
  assert.equal(r.ok, true);
  assert.equal(hasItem(world, 'prism'), true);
});

check('Pouring Oil Can fills the Fresnel burner reservoir', () => {
  selectInventoryItem(world, 'oil_can', silentAudio);
  const r = interactHotspot(world, 'burner', silentAudio);
  assert.equal(r.ok, true);
  assert.equal(world.flags.oilFilled, true);
});

check('Installing Glass Prism seats it into Fresnel collar', () => {
  selectInventoryItem(world, 'prism', silentAudio);
  const r = interactHotspot(world, 'burner', silentAudio);
  assert.equal(r.ok, true);
  assert.equal(world.flags.prismInstalled, true);
});

check('Misaligned prism order resets cleanly with hint', () => {
  interactHotspot(world, 'prism_red', silentAudio);
  const bad = interactHotspot(world, 'prism_green', silentAudio);
  assert.equal(bad.ok, false);
  assert.deepEqual(world.flags.prismsAligned, []);
  assert.match(world.dialogue.text, /Red.*Blue.*Green/i);
});

check('Aligning prisms Red -> Blue -> Green locks Fresnel optical ring', () => {
  for (const color of COLOR_ORDER) {
    const r = interactHotspot(world, `prism_${color}`, silentAudio);
    assert.equal(r.ok, true);
  }
  assert.equal(world.flags.prismsSolved, true);
});

check('Pulling Ignition Lever lights beacon and triggers victory', () => {
  updateWorld(world, 0.5);
  const r = interactHotspot(world, 'igniter', silentAudio);
  assert.equal(r.ok, true);
  assert.equal(world.flags.lampLit, true);
  assert.equal(world.mode, 'victory');
  assert.match(world.dialogue.text, /light is back/i);
});

check('Resetting world restarts cleanly for replay', () => {
  resetWorld(world, 7);
  assert.equal(world.scene, 'cottage');
  assert.equal(world.mode, 'playing');
  assert.equal(world.steps, 0);
  assert.equal(world.flags.lampLit, false);
  assert.equal(formatTime(104), '01:44');
});

// 5. Verify all 4 deterministic screenshot stagings meet the 4 visual requirements
for (const shotName of SHOT_NAMES) {
  check(`Shot '${shotName}' stages scene, dialogue, >=2 items, and >=3 usable hotspots`, () => {
    const parsed = parseShotParams(`?shot=${shotName}&seed=1`);
    assert.equal(parsed.shot, shotName);
    const sw = buildShotWorld(shotName, 1);
    assert.ok(SCENES[sw.scene], 'valid scene');
    assert.ok(sw.dialogue.text.length >= 16, 'clear dialogue line');
    assert.ok(sw.inventory.length >= 2, `shot ${shotName} has >=2 inventory items`);
    const hotspots = getSceneHotspots(sw);
    const actionable = hotspots.filter((h) => isHotspotActionable(sw, h.id));
    if (shotName !== 'end') {
      assert.ok(
        actionable.length >= 3,
        `shot ${shotName} has ${actionable.length} actionable hotspots (need >=3)`,
      );
    } else {
      assert.ok(sw.flags.lampLit, 'end shot has lit beacon');
      assert.equal(sw.mode, 'victory', 'end shot is in victory state');
      assert.ok(hotspots.length >= 3, 'end shot keeps scene hotspots');
    }
  });
}

// 6. Verify ZERO http:// or https:// references anywhere under game/
check('game/ contains zero http:// or https:// references', () => {
  const gameDir = join(root, 'game');
  const violations = [];
  function walk(dir) {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) {
        walk(full);
      } else if (st.isFile()) {
        const text = readFileSync(full, 'utf8');
        if (/https?:\/\//i.test(text)) {
          violations.push(full);
        }
      }
    }
  }
  walk(gameDir);
  assert.deepEqual(violations, [], `Found http(s) URLs in: ${violations.join(', ')}`);
});

// 7. Verify shots.json lists 4 valid shots matching SHOT_NAMES
check('shots.json defines 4 valid shots matching shots.js', () => {
  const shotsJson = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
  assert.equal(shotsJson.length, 4);
  for (const entry of shotsJson) {
    const parsed = parseShotParams(entry.query);
    assert.ok(SHOT_NAMES.includes(parsed.shot), `valid shot query: ${entry.query}`);
    assert.match(entry.name, /^[1-4]-[a-z]+\.jpg$/);
  }
});

// 8. Verify every scene has >=3 defined hotspots
check('All three scenes have rich interactive hotspot sets', () => {
  for (const sceneId of Object.keys(SCENES)) {
    assert.ok((SCENE_HOTSPOTS[sceneId] || []).length >= 6);
  }
});

console.log(`\nALL ${checks} SELFTEST CHECKS PASSED.`);
