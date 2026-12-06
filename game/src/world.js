// Complete point-and-click adventure state machine, puzzle chain,
// inventory handling, Miso NPC memory, and Captain Orla harbor radio updates.

import {
  COLOR_ORDER,
  CRANK_TARGET,
  ITEMS,
  SCENES,
  SCENE_HOTSPOTS,
} from './config.js';
import { createRng } from './random.js';

export function createWorld(seed = 1) {
  const rng = createRng(seed);
  const rainDrops = [];
  for (let i = 0; i < 95; i++) {
    rainDrops.push({
      x: rng() * 1280,
      y: rng() * 680,
      len: 14 + rng() * 20,
      speed: 440 + rng() * 280,
      alpha: 0.18 + rng() * 0.34,
    });
  }

  const world = {
    seed,
    mode: 'playing', // 'playing' | 'paused' | 'victory'
    scene: 'cottage',
    elapsed: 0,
    steps: 0,
    time: 0,
    beamAngle: -0.32,
    flashTimer: 0,
    rainDrops,

    // Character positions & animation
    nora: {
      x: SCENES.cottage.noraDefaultX,
      targetX: SCENES.cottage.noraDefaultX,
      facing: 1,
      walkPhase: 0,
      actionTimer: 0,
    },
    miso: {
      x: SCENES.cottage.misoDefaultX,
      y: SCENES.cottage.misoDefaultY,
      purrTimer: 0,
      tailPhase: 0,
      pets: 0,
      memories: [],
    },

    // Inventory & selection
    inventory: [],
    selectedItem: null,

    // Puzzle flags
    flags: {
      drawerOpened: false,
      keyTaken: false,
      oilTaken: false,
      noteRead: false,
      ironDoorUnlocked: false,
      crankTurns: 0,
      pedestalRaised: false,
      candlesLit: [],
      candlesSolved: false,
      prismTaken: false,
      oilFilled: false,
      prismInstalled: false,
      prismsAligned: [],
      prismsSolved: false,
      lampLit: false,
    },

    // Dialogue & interactive feedback
    dialogue: {
      speaker: 'Nora',
      portrait: 'nora',
      text: 'The lamp is out—the Starling will hit the reef before dawn!',
      timer: 0,
    },
    hoverHotspotId: null,
    focusIndex: -1,
    cursorKind: 'default',
    lastEvent: 'start',
    sparkles: [],
  };

  return world;
}

export function resetWorld(world, seed = world.seed) {
  const fresh = createWorld(seed);
  Object.assign(world, fresh);
  return world;
}

export function setDialogue(world, speaker, portrait, text) {
  world.dialogue = {
    speaker,
    portrait,
    text,
    timer: 0,
  };
}

export function addInventoryItem(world, itemId) {
  if (!ITEMS[itemId]) return false;
  if (!world.inventory.includes(itemId)) {
    world.inventory.push(itemId);
    return true;
  }
  return false;
}

export function removeInventoryItem(world, itemId) {
  const idx = world.inventory.indexOf(itemId);
  if (idx !== -1) {
    world.inventory.splice(idx, 1);
    if (world.selectedItem === itemId) world.selectedItem = null;
    return true;
  }
  return false;
}

export function hasItem(world, itemId) {
  return world.inventory.includes(itemId);
}

export function selectInventoryItem(world, itemId, audio) {
  if (!itemId || !hasItem(world, itemId)) {
    world.selectedItem = null;
    return;
  }
  if (world.selectedItem === itemId) {
    // Second click examines the selected item cleanly
    const item = ITEMS[itemId];
    world.selectedItem = null;
    const desc =
      itemId === 'oil_can' && world.flags.oilFilled
        ? 'The copper oil can feels light now—its kerosene rests in the Fresnel burner.'
        : item.description;
    setDialogue(world, 'Nora', 'nora', `${item.name}: ${desc}`);
    audio?.play('click');
    return;
  }
  world.selectedItem = itemId;
  const item = ITEMS[itemId];
  setDialogue(
    world,
    'Nora',
    'nora',
    itemId === 'clue_note'
      ? 'Keeper\'s Note: "Align by storm law — Red ember first, then Blue sea-glass, last Green harbor."'
      : `Holding ${item.name}. Click where to use it.`,
  );
  audio?.play('click');
}

export function getSceneHotspots(world) {
  const list = SCENE_HOTSPOTS[world.scene] || [];
  return list.filter((h) => isHotspotAvailable(world, h.id));
}

export function isHotspotAvailable(world, hotspotId) {
  const f = world.flags;
  if (world.scene === 'lamp') {
    if (hotspotId === 'prism_case' && f.prismTaken) return true;
  }
  return true;
}

export function isHotspotActionable(world, hotspotId) {
  const f = world.flags;
  switch (hotspotId) {
    case 'drawer':
      return !f.keyTaken;
    case 'shelf':
      return !f.oilTaken;
    case 'wall_note':
      return !f.noteRead;
    case 'radio':
      return !f.lampLit;
    case 'door_stairs':
      return true;
    case 'door_cottage':
    case 'hatch_down':
      return true;
    case 'miso':
      return true;
    case 'crank':
      return !f.pedestalRaised;
    case 'candle_red':
      return !f.candlesSolved && !f.candlesLit.includes('red');
    case 'candle_blue':
      return !f.candlesSolved && !f.candlesLit.includes('blue');
    case 'candle_green':
      return !f.candlesSolved && !f.candlesLit.includes('green');
    case 'iron_door':
      return !f.ironDoorUnlocked || (f.pedestalRaised && f.candlesSolved);
    case 'prism_case':
      return !f.prismTaken;
    case 'burner':
      return !f.oilFilled || (f.oilFilled && !f.prismInstalled);
    case 'prism_red':
      return f.prismInstalled && !f.prismsSolved && !f.prismsAligned.includes('red');
    case 'prism_blue':
      return f.prismInstalled && !f.prismsSolved && !f.prismsAligned.includes('blue');
    case 'prism_green':
      return f.prismInstalled && !f.prismsSolved && !f.prismsAligned.includes('green');
    case 'igniter':
      return !f.lampLit && f.prismsSolved;
    case 'sea_horizon':
      return true;
    default:
      return false;
  }
}

export function getHotspotPrompt(world, hotspot) {
  const f = world.flags;
  const sel = world.selectedItem ? ITEMS[world.selectedItem]?.name : null;

  if (hotspot.id === 'iron_door') {
    if (sel === 'Brass Key' && !f.ironDoorUnlocked) return 'Use Brass Key → Iron Hatch';
    if (!f.ironDoorUnlocked) {
      return hasItem(world, 'brass_key') ? 'Unlock · Iron Hatch' : 'Inspect · Locked Hatch';
    }
    if (f.pedestalRaised && f.candlesSolved) return 'Ascend · Lantern Room';
    return 'Inspect · Iron Hatch';
  }
  if (hotspot.id === 'crank') {
    if (f.pedestalRaised) return 'Inspect · Hoist Locked';
    return `Turn · Brass Crank (${f.crankTurns}/${CRANK_TARGET})`;
  }
  if (hotspot.id === 'drawer') {
    return f.keyTaken ? 'Inspect · Empty Drawer' : 'Open · Brass Drawer';
  }
  if (hotspot.id === 'shelf') {
    return f.oilTaken ? 'Inspect · Oak Shelf' : 'Take Oil · Oak Shelf';
  }
  if (hotspot.id === 'wall_note') {
    return f.noteRead ? 'Re-read · Lens Note' : 'Read · Wall Note';
  }
  if (hotspot.id === 'prism_case') {
    return f.prismTaken ? 'Inspect · Empty Case' : 'Take · Glass Prism';
  }
  if (hotspot.id === 'burner') {
    if (!f.oilFilled) {
      return sel === 'Oil Can' ? 'Pour Oil Can → Burner' : 'Fill · Lamp Burner';
    }
    if (!f.prismInstalled) {
      return sel === 'Glass Prism' ? 'Seat Glass Prism → Collar' : 'Install · Glass Prism';
    }
    return f.lampLit ? 'Admire · Blazing Lens' : 'Inspect · Fueled Burner';
  }
  if (hotspot.id === 'igniter') {
    if (f.lampLit) return 'Inspect · Beacon Lit';
    return f.prismsSolved ? 'Pull · Ignite Beacon!' : 'Inspect · Ignition Lever';
  }
  if (hotspot.id.startsWith('candle_')) {
    const color = hotspot.id.replace('candle_', '');
    if (f.candlesLit.includes(color)) return `Burning · ${hotspot.name}`;
    return `Light · ${hotspot.name}`;
  }
  if (hotspot.id.startsWith('prism_')) {
    const color = hotspot.id.replace('prism_', '');
    if (!f.prismInstalled) return `Inspect · ${hotspot.name} Slot`;
    if (f.prismsAligned.includes(color)) return `Aligned · ${hotspot.name}`;
    return `Align · ${hotspot.name}`;
  }
  if (sel) {
    return `Use ${sel} → ${hotspot.name}`;
  }
  return `${hotspot.verb} · ${hotspot.name}`;
}

export function changeScene(world, targetScene, audio) {
  const def = SCENES[targetScene];
  if (!def) return false;
  world.scene = targetScene;
  world.nora.x = def.noraDefaultX;
  world.nora.targetX = def.noraDefaultX;
  world.nora.facing = 1;
  world.miso.x = def.misoDefaultX;
  world.miso.y = def.misoDefaultY;
  world.hoverHotspotId = null;
  world.focusIndex = -1;
  audio?.play('door');
  return true;
}

function recordMisoMemory(world, tag) {
  if (!world.miso.memories.includes(tag)) {
    world.miso.memories.push(tag);
  }
}

function spawnSparkles(world, x, y, color = '#ffd782', count = 10) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (i % 2) * 0.2;
    const speed = 28 + (i % 4) * 18;
    world.sparkles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 18,
      life: 0.75 + (i % 3) * 0.15,
      maxLife: 0.9,
      color,
      size: 3 + (i % 3) * 1.5,
    });
  }
}

function talkToMiso(world, audio) {
  const f = world.flags;
  world.miso.pets += 1;
  world.miso.purrTimer = 2.4;
  audio?.play('purr');
  spawnSparkles(world, world.miso.x + 8, world.miso.y - 34, '#f5a623', 8);

  if (f.lampLit) {
    setDialogue(
      world,
      'Miso',
      'miso',
      `Purrrr! Miso remembers the dark storm just minutes ago—she curls happily in the warm golden beam (petted ${world.miso.pets}×).`,
    );
    return;
  }
  if (world.scene === 'cottage') {
    if (!f.keyTaken) {
      setDialogue(
        world,
        'Miso',
        'miso',
        'Mrow! Miso bats at the brass desk drawer—she remembers where you hid the tower hatch key.',
      );
    } else if (!f.oilTaken) {
      setDialogue(
        world,
        'Miso',
        'miso',
        'Miso sniffs the brass key in your coat pocket, then stares up at the copper oil can on the oak shelf.',
      );
    } else if (!f.noteRead) {
      setDialogue(
        world,
        'Miso',
        'miso',
        'Mrrp? Miso saw you grab both the key and oil can—now she flicks her ginger tail toward the pinned wall note.',
      );
    } else {
      setDialogue(
        world,
        'Miso',
        'miso',
        'Miso trots beside the stairwell door, purring. She knows you have the key, oil, and color order ready!',
      );
    }
    return;
  }
  if (world.scene === 'stairs') {
    if (!f.ironDoorUnlocked) {
      setDialogue(
        world,
        'Miso',
        'miso',
        'Miso remembers you taking that brass key from the cottage drawer—she paws impatiently toward the iron hatch!',
      );
    } else if (!f.pedestalRaised) {
      setDialogue(
        world,
        'Miso',
        'miso',
        `Miso heard the iron bolt slide! Now she watches the brass crank (${f.crankTurns}/${CRANK_TARGET} turns) with bright amber eyes.`,
      );
    } else if (!f.candlesSolved) {
      setDialogue(
        world,
        'Miso',
        'miso',
        'Miso\'s whiskers twitch toward the three sconces. She remembers grandfather\'s wall note: Red, Blue, then Green.',
      );
    } else {
      setDialogue(
        world,
        'Miso',
        'miso',
        'Purr! Miso watched you raise the hoist and light every seal candle in order—up through the iron hatch!',
      );
    }
    return;
  }
  // Lantern room
  if (!f.oilFilled) {
    setDialogue(
      world,
      'Miso',
      'miso',
      'Miso remembers you hauling that heavy oil can all the way up the spiral stairs—pour it into the brass burner!',
    );
  } else if (!f.prismInstalled) {
    setDialogue(
      world,
      'Miso',
      'miso',
      f.prismTaken
        ? 'Miso eyes the glittering crystal prism in your hand and taps the empty Fresnel collar!'
        : 'Miso sniffs the fueled burner, then curls around the brass lens case on the left workbench.',
    );
  } else if (!f.prismsSolved) {
    setDialogue(
      world,
      'Miso',
      'miso',
      'Miso leaps at colored sparkles from the prism you installed—align Red, Blue, then Green to focus the beam!',
    );
  } else {
    setDialogue(
      world,
      'Miso',
      'miso',
      'Mrow!! The whole Fresnel lens hums with amber light—pull the ignition lever, Nora!',
    );
  }
}

function listenToRadio(world, audio) {
  const f = world.flags;
  audio?.play('radio');
  if (f.lampLit) {
    setDialogue(
      world,
      'Capt. Orla (Radio)',
      'radio',
      '"Cape Marrow Tower, we see your golden beam! Starling is clear of the shoals—bless you, Nora!"',
    );
  } else if (f.candlesSolved && f.pedestalRaised) {
    setDialogue(
      world,
      'Capt. Orla (Radio)',
      'radio',
      '"Nora, I can see candlelight in your stair slits! Keep climbing—breakers dead ahead in five minutes!"',
    );
  } else if (f.keyTaken && f.oilTaken) {
    setDialogue(
      world,
      'Capt. Orla (Radio)',
      'radio',
      '"Copy you have key and fuel, Nora—hurry up that stairwell, our compass is spinning in the squall!"',
    );
  } else {
    setDialogue(
      world,
      'Capt. Orla (Radio)',
      'radio',
      '"Mayday, Cape Marrow Lighthouse! This is MV Starling—your beacon\'s dark and the outer reefs are close!"',
    );
  }
}

export function interactHotspot(world, hotspotId, audio) {
  if (world.mode !== 'playing') return { ok: false, reason: 'not_playing' };
  const hotspots = SCENE_HOTSPOTS[world.scene] || [];
  const hotspot = hotspots.find((h) => h.id === hotspotId);
  if (!hotspot) return { ok: false, reason: 'missing_hotspot' };

  world.steps += 1;
  world.nora.targetX = hotspot.walkX;
  world.nora.facing = hotspot.walkX >= world.nora.x ? 1 : -1;
  world.nora.actionTimer = 0.36;

  const f = world.flags;
  const cx = hotspot.x + hotspot.w * 0.5;
  const cy = hotspot.y + hotspot.h * 0.5;

  // Miso NPC
  if (hotspotId === 'miso') {
    world.selectedItem = null;
    talkToMiso(world, audio);
    world.lastEvent = 'pet_miso';
    return { ok: true, event: 'pet_miso' };
  }

  // ---- SCENE 1: KEEPER'S COTTAGE ----
  if (world.scene === 'cottage') {
    if (hotspotId === 'drawer') {
      world.selectedItem = null;
      if (!f.keyTaken) {
        f.drawerOpened = true;
        f.keyTaken = true;
        addInventoryItem(world, 'brass_key');
        recordMisoMemory(world, 'key');
        audio?.play('pickup');
        spawnSparkles(world, cx, cy, '#ffd782', 12);
        setDialogue(
          world,
          'Nora',
          'nora',
          'Found the heavy Brass Key tucked under grandfather\'s tide charts! That\'ll open the iron stairwell hatch.',
        );
        world.lastEvent = 'take_key';
        return { ok: true, event: 'take_key' };
      }
      audio?.play('click');
      setDialogue(
        world,
        'Nora',
        'nora',
        'Only spare cotton wicks and salt-curled logbooks left inside the drawer.',
      );
      return { ok: true, event: 'examine_drawer' };
    }

    if (hotspotId === 'shelf') {
      world.selectedItem = null;
      if (!f.oilTaken) {
        f.oilTaken = true;
        addInventoryItem(world, 'oil_can');
        recordMisoMemory(world, 'oil');
        audio?.play('pickup');
        spawnSparkles(world, cx, cy, '#f5a623', 12);
        setDialogue(
          world,
          'Nora',
          'Got the copper Oil Can—heavy and brim-full of clear kerosene for the Fresnel burner!',
        );
        world.lastEvent = 'take_oil';
        return { ok: true, event: 'take_oil' };
      }
      audio?.play('click');
      setDialogue(
        world,
        'Nora',
        'Tin mugs, sea-glass jars, and dried lavender—the oil can\'s spot is bare now.',
      );
      return { ok: true, event: 'examine_shelf' };
    }

    if (hotspotId === 'wall_note') {
      world.selectedItem = null;
      f.noteRead = true;
      addInventoryItem(world, 'clue_note');
      recordMisoMemory(world, 'note');
      audio?.play('pickup');
      spawnSparkles(world, cx, cy, '#f6ebd4', 10);
      setDialogue(
        world,
        'Keeper\'s Note',
        'note',
        '"Beacon Order — Red ember first, then Blue sea-glass, last Green harbor. Keep the sequence true!"',
      );
      world.lastEvent = 'read_note';
      return { ok: true, event: 'read_note' };
    }

    if (hotspotId === 'radio') {
      world.selectedItem = null;
      listenToRadio(world, audio);
      world.lastEvent = 'listen_radio';
      return { ok: true, event: 'listen_radio' };
    }

    if (hotspotId === 'hearth') {
      world.selectedItem = null;
      audio?.play('click');
      setDialogue(
        world,
        'Nora',
        'nora',
        f.lampLit
          ? 'The driftwood hearth crackles warmly—Miso deserves dried fish after tonight.'
          : 'Driftwood embers keep the cottage warm, while the real lamp sits cold eighty steps above.',
      );
      return { ok: true, event: 'examine_hearth' };
    }

    if (hotspotId === 'storm_window') {
      world.selectedItem = null;
      audio?.play('click');
      setDialogue(
        world,
        'Nora',
        'nora',
        f.lampLit
          ? 'Our golden beam sweeps the rain-swept sea—the Starling is steering cleanly past the reef!'
          : 'Rain lashes the panes. Far out beyond the jagged rocks, the Starling\'s dim mast-lamp pitches in the swell.',
      );
      return { ok: true, event: 'examine_window' };
    }

    if (hotspotId === 'door_stairs') {
      world.selectedItem = null;
      changeScene(world, 'stairs', audio);
      setDialogue(
        world,
        'Nora',
        'nora',
        f.ironDoorUnlocked
          ? 'Back on the spiral stairwell. Wind whistles through the narrow stone slits.'
          : 'The spiral stone stairwell climbs into the storm. The iron hatch above is bolted shut.',
      );
      world.lastEvent = 'enter_stairs';
      return { ok: true, event: 'enter_stairs' };
    }
  }

  // ---- SCENE 2: SPIRAL STAIRWELL ----
  if (world.scene === 'stairs') {
    if (hotspotId === 'door_cottage') {
      world.selectedItem = null;
      changeScene(world, 'cottage', audio);
      setDialogue(
        world,
        'Nora',
        'nora',
        'Back inside the warm cottage. The hearth glows against the howling gale.',
      );
      world.lastEvent = 'enter_cottage';
      return { ok: true, event: 'enter_cottage' };
    }

    if (hotspotId === 'iron_door') {
      if (!f.ironDoorUnlocked) {
        if (hasItem(world, 'brass_key') && (!world.selectedItem || world.selectedItem === 'brass_key')) {
          f.ironDoorUnlocked = true;
          removeInventoryItem(world, 'brass_key');
          recordMisoMemory(world, 'unlocked');
          audio?.play('unlock');
          spawnSparkles(world, cx, cy, '#ffd782', 14);
          setDialogue(
            world,
            'Nora',
            'nora',
            'The Brass Key bites home with a crisp clank! Now raise the lamp crank 3 times and light the 3 candles in order.',
          );
          world.lastEvent = 'unlock_iron_door';
          return { ok: true, event: 'unlock_iron_door' };
        }
        audio?.play('error');
        setDialogue(
          world,
          'Nora',
          'nora',
          world.selectedItem
            ? `The ${ITEMS[world.selectedItem].name} won't fit that padlock—I need the Brass Key from the cottage drawer.`
            : 'The heavy iron hatch is padlocked. Grandfather kept the Brass Key in the cottage drawer.',
        );
        return { ok: false, event: 'iron_door_locked' };
      }

      world.selectedItem = null;
      if (!f.pedestalRaised) {
        audio?.play('error');
        setDialogue(
          world,
          'Nora',
          'nora',
          `The hatch bolt is open, but the lamp pedestal is still lowered. Turn the brass crank (${f.crankTurns}/${CRANK_TARGET}).`,
        );
        return { ok: false, event: 'need_crank' };
      }
      if (!f.candlesSolved) {
        audio?.play('error');
        setDialogue(
          world,
          'Nora',
          'nora',
          'The storm seal latch still holds—light the three ritual candles in Red → Blue → Green order!',
        );
        return { ok: false, event: 'need_candles' };
      }
      changeScene(world, 'lamp', audio);
      setDialogue(
        world,
        'Nora',
        'nora',
        f.lampLit
          ? 'The Fresnel lantern room blazes with warm amber light!'
          : 'We made it to the Fresnel Lantern Room! Grab the prism, fill the oil burner, and align the lens.',
      );
      world.lastEvent = 'enter_lamp';
      return { ok: true, event: 'enter_lamp' };
    }

    if (hotspotId === 'crank') {
      world.selectedItem = null;
      if (!f.ironDoorUnlocked) {
        audio?.play('error');
        setDialogue(
          world,
          'Nora',
          'nora',
          'The winch brake is linked to the iron hatch lock—unlock the Iron Hatch Door with the Brass Key first.',
        );
        return { ok: false, event: 'crank_needs_unlock' };
      }
      if (!f.pedestalRaised) {
        f.crankTurns += 1;
        audio?.play('crank', f.crankTurns);
        spawnSparkles(world, cx, cy, '#f5a623', 9);
        if (f.crankTurns >= CRANK_TARGET) {
          f.pedestalRaised = true;
          recordMisoMemory(world, 'crank');
          setDialogue(
            world,
            'Nora',
            'nora',
            'Third turn—CLANG! The heavy brass lamp pedestal locks into place inside the glass dome above!',
          );
        } else if (f.crankTurns === 1) {
          setDialogue(
            world,
            'Nora',
            'nora',
            'Crank 1 of 3—iron chains groan as the counterweight begins descending.',
          );
        } else {
          setDialogue(
            world,
            'Nora',
            'nora',
            'Crank 2 of 3—almost at full height! One more pull to lock the lamp pedestal.',
          );
        }
        world.lastEvent = `crank_${f.crankTurns}`;
        return { ok: true, event: world.lastEvent };
      }
      audio?.play('click');
      setDialogue(
        world,
        'Nora',
        'nora',
        'The brass hoist is pinned firmly at full height—the lamp pedestal is ready upstairs.',
      );
      return { ok: true, event: 'crank_done' };
    }

    if (hotspotId.startsWith('candle_')) {
      world.selectedItem = null;
      const color = hotspotId.replace('candle_', '');
      if (f.candlesSolved) {
        audio?.play('click');
        setDialogue(
          world,
          'Nora',
          'nora',
          'All three signal candles burn steadily—Red, Blue, and Green. The lantern hatch is unsealed!',
        );
        return { ok: true, event: 'candles_already_solved' };
      }
      if (f.candlesLit.includes(color)) {
        audio?.play('click');
        setDialogue(world, 'Nora', 'nora', `The ${color} candle is already glowing warmly.`);
        return { ok: true, event: 'candle_already_lit' };
      }
      const expected = COLOR_ORDER[f.candlesLit.length];
      if (color === expected) {
        f.candlesLit.push(color);
        audio?.play('candle', f.candlesLit.length);
        const colorHex =
          color === 'red' ? '#ff6c5c' : color === 'blue' ? '#6cc4ff' : '#65e59d';
        spawnSparkles(world, cx, cy - 28, colorHex, 12);
        if (f.candlesLit.length === COLOR_ORDER.length) {
          f.candlesSolved = true;
          recordMisoMemory(world, 'candles');
          setDialogue(
            world,
            'Nora',
            'nora',
            'Red, Blue, Green—all three flames sing! The storm seal releases—climb the Iron Hatch to the Lantern Room!',
          );
          world.lastEvent = 'candles_solved';
        } else if (f.candlesLit.length === 1) {
          setDialogue(
            world,
            'Nora',
            'nora',
            'Red candle lit (1/3)! Next comes sea-glass Blue.',
          );
          world.lastEvent = 'candle_1';
        } else {
          setDialogue(
            world,
            'Nora',
            'nora',
            'Red, then Blue (2/3)—one Green flame left to unseal the lantern hatch!',
          );
          world.lastEvent = 'candle_2';
        }
        return { ok: true, event: world.lastEvent };
      }
      // Wrong order -> reset
      f.candlesLit = [];
      audio?.play('error');
      setDialogue(
        world,
        'Nora',
        'nora',
        'A cold draft snuffs the candles out! Wrong order—follow the wall note: Red → Blue → Green.',
      );
      world.lastEvent = 'candle_reset';
      return { ok: false, event: 'candle_reset' };
    }
  }

  // ---- SCENE 3: FRESNEL LANTERN ROOM ----
  if (world.scene === 'lamp') {
    if (hotspotId === 'hatch_down') {
      world.selectedItem = null;
      changeScene(world, 'stairs', audio);
      setDialogue(
        world,
        'Nora',
        'nora',
        'Back down in the spiral stairwell. The three signal candles warm the stone.',
      );
      world.lastEvent = 'return_stairs';
      return { ok: true, event: 'return_stairs' };
    }

    if (hotspotId === 'prism_case') {
      world.selectedItem = null;
      if (!f.prismTaken) {
        f.prismTaken = true;
        addInventoryItem(world, 'prism');
        recordMisoMemory(world, 'prism_taken');
        audio?.play('pickup');
        spawnSparkles(world, cx, cy, '#9ce4ff', 12);
        setDialogue(
          world,
          'Nora',
          'nora',
          'Got the cut Glass Prism from its velvet brass case! It fits right into the Fresnel lens collar.',
        );
        world.lastEvent = 'take_prism';
        return { ok: true, event: 'take_prism' };
      }
      audio?.play('click');
      setDialogue(
        world,
        'Nora',
        'nora',
        'Soft navy velvet lined for the spare optical prism—empty now.',
      );
      return { ok: true, event: 'examine_case' };
    }

    if (hotspotId === 'burner') {
      if (!f.oilFilled) {
        if (hasItem(world, 'oil_can') && (!world.selectedItem || world.selectedItem === 'oil_can')) {
          f.oilFilled = true;
          world.selectedItem = null;
          recordMisoMemory(world, 'oil_filled');
          audio?.play('pour');
          spawnSparkles(world, cx, cy, '#f5a623', 14);
          setDialogue(
            world,
            'Nora',
            'nora',
            'Clear kerosene fills the brass reservoir to the gold mark! Now fit the Glass Prism into the lens collar.',
          );
          world.lastEvent = 'fill_oil';
          return { ok: true, event: 'fill_oil' };
        }
        audio?.play('error');
        setDialogue(
          world,
          'Nora',
          'nora',
          'The Fresnel burner reservoir is bone dry! Fetch the copper Oil Can from the cottage shelf.',
        );
        return { ok: false, event: 'need_oil' };
      }

      if (!f.prismInstalled) {
        if (hasItem(world, 'prism') && (!world.selectedItem || world.selectedItem === 'prism')) {
          f.prismInstalled = true;
          removeInventoryItem(world, 'prism');
          addInventoryItem(world, 'keepsake_key');
          recordMisoMemory(world, 'prism_installed');
          audio?.play('prism', 2);
          spawnSparkles(world, cx, cy - 60, '#ffd782', 16);
          setDialogue(
            world,
            'Nora',
            'nora',
            'The Glass Prism clicks cleanly into the Fresnel ring! Now align the prisms in order: Red → Blue → Green.',
          );
          world.lastEvent = 'install_prism';
          return { ok: true, event: 'install_prism' };
        }
        audio?.play('error');
        setDialogue(
          world,
          'Nora',
          'nora',
          'Oil is topped up, but the central prism collar is empty—take the Glass Prism from the brass case on the left!',
        );
        return { ok: false, event: 'need_prism' };
      }

      world.selectedItem = null;
      audio?.play('click');
      setDialogue(
        world,
        'Nora',
        'nora',
        f.lampLit
          ? 'The brass mantle roars softly, pouring golden light through the cut Fresnel rings.'
          : f.prismsSolved
            ? 'Oil full, prisms focused! Pull the brass Ignition Lever to light the beacon!'
            : 'Oil full and prism seated—click the three prism facets in Red → Blue → Green order.',
      );
      return { ok: true, event: 'examine_burner' };
    }

    if (hotspotId.startsWith('prism_')) {
      world.selectedItem = null;
      const color = hotspotId.replace('prism_', '');
      if (!f.oilFilled) {
        audio?.play('error');
        setDialogue(
          world,
          'Nora',
          'nora',
          'Fill the Fresnel burner with lamp oil first before calibrating the prism ring.',
        );
        return { ok: false, event: 'prism_needs_oil' };
      }
      if (!f.prismInstalled) {
        audio?.play('error');
        setDialogue(
          world,
          'Nora',
          'nora',
          'Seat the Glass Prism into the Fresnel burner collar first—then we can align Red, Blue, and Green.',
        );
        return { ok: false, event: 'prism_needs_install' };
      }
      if (f.prismsSolved) {
        audio?.play('click');
        setDialogue(
          world,
          'Nora',
          'nora',
          f.lampLit
            ? 'The three prism facets focus the beacon miles across the storm!'
            : 'All three prisms are perfectly aligned! Pull the Ignition Lever to light the beacon!',
        );
        return { ok: true, event: 'prisms_done' };
      }
      if (f.prismsAligned.includes(color)) {
        audio?.play('click');
        setDialogue(world, 'Nora', 'nora', `The ${color} prism facet is already locked on beam.`);
        return { ok: true, event: 'prism_already_aligned' };
      }
      const expected = COLOR_ORDER[f.prismsAligned.length];
      if (color === expected) {
        f.prismsAligned.push(color);
        audio?.play('prism', f.prismsAligned.length);
        const colorHex =
          color === 'red' ? '#ff6c5c' : color === 'blue' ? '#6cc4ff' : '#65e59d';
        spawnSparkles(world, cx, cy, colorHex, 14);
        if (f.prismsAligned.length === COLOR_ORDER.length) {
          f.prismsSolved = true;
          recordMisoMemory(world, 'prisms_aligned');
          setDialogue(
            world,
            'Nora',
            'nora',
            'Red, Blue, Green—the Fresnel optical ring locks into crystal focus! Pull the Ignition Lever now!',
          );
          world.lastEvent = 'prisms_solved';
        } else if (f.prismsAligned.length === 1) {
          setDialogue(
            world,
            'Nora',
            'nora',
            'Red prism aligned (1/3)! Next, lock the Blue facet.',
          );
          world.lastEvent = 'prism_1';
        } else {
          setDialogue(
            world,
            'Nora',
            'nora',
            'Red and Blue aligned (2/3)—click the Green prism to focus the beam!',
          );
          world.lastEvent = 'prism_2';
        }
        return { ok: true, event: world.lastEvent };
      }
      f.prismsAligned = [];
      audio?.play('error');
      setDialogue(
        world,
        'Nora',
        'nora',
        'The refracted rays scatter out of phase! Resetting—align in order: Red → Blue → Green.',
      );
      world.lastEvent = 'prism_reset';
      return { ok: false, event: 'prism_reset' };
    }

    if (hotspotId === 'igniter') {
      world.selectedItem = null;
      if (f.lampLit) {
        audio?.play('click');
        setDialogue(
          world,
          'Nora',
          'nora',
          'The light is back! The Starling is safely past the reef!',
        );
        return { ok: true, event: 'already_lit' };
      }
      if (!f.oilFilled) {
        audio?.play('error');
        setDialogue(world, 'Nora', 'nora', 'No fuel in the burner yet—pour the Oil Can first!');
        return { ok: false, event: 'ignite_needs_oil' };
      }
      if (!f.prismInstalled) {
        audio?.play('error');
        setDialogue(world, 'Nora', 'nora', 'Seat the Glass Prism into the lens collar before igniting.');
        return { ok: false, event: 'ignite_needs_prism' };
      }
      if (!f.prismsSolved) {
        audio?.play('error');
        setDialogue(
          world,
          'Nora',
          'nora',
          'Align the three prism facets (Red → Blue → Green) first so the beam cuts through the storm!',
        );
        return { ok: false, event: 'ignite_needs_align' };
      }

      // VICTORY!
      f.lampLit = true;
      world.mode = 'victory';
      world.flashTimer = 1.1;
      recordMisoMemory(world, 'victory');
      audio?.play('victory');
      spawnSparkles(world, 646, 268, '#ffd782', 28);
      setDialogue(
        world,
        'Nora',
        'nora',
        'The light is back! The Starling sees our beam and turns safely past the reef!',
      );
      world.lastEvent = 'victory';
      return { ok: true, event: 'victory' };
    }

    if (hotspotId === 'sea_horizon') {
      world.selectedItem = null;
      audio?.play('click');
      setDialogue(
        world,
        'Nora',
        'nora',
        f.lampLit
          ? 'Look! The Starling answers with two green flares as she glides smoothly into calm harbor water.'
          : 'Whitecaps foam over Blacktooth Reef below. The Starling\'s dim lantern is drifting dangerously close!',
      );
      return { ok: true, event: 'examine_sea' };
    }
  }

  return { ok: false, reason: 'unhandled' };
}

export function updateWorld(world, dt) {
  const clampedDt = Math.min(0.1, Math.max(0, dt));
  world.time += clampedDt;
  if (world.mode === 'playing') {
    world.elapsed += clampedDt;
  }

  // Smooth Nora walking toward target
  const dx = world.nora.targetX - world.nora.x;
  if (Math.abs(dx) > 3) {
    const step = Math.sign(dx) * Math.min(Math.abs(dx), 360 * clampedDt);
    world.nora.x += step;
    world.nora.facing = dx >= 0 ? 1 : -1;
    world.nora.walkPhase += clampedDt * 10;
  } else {
    world.nora.x = world.nora.targetX;
  }
  if (world.nora.actionTimer > 0) {
    world.nora.actionTimer = Math.max(0, world.nora.actionTimer - clampedDt);
  }

  // Miso animations
  world.miso.tailPhase += clampedDt * (world.miso.purrTimer > 0 ? 5.5 : 2.2);
  if (world.miso.purrTimer > 0) {
    world.miso.purrTimer = Math.max(0, world.miso.purrTimer - clampedDt);
  }

  // Sweeping lighthouse beam when lit
  if (world.flags.lampLit) {
    world.beamAngle = Math.sin(world.time * 0.55) * 0.24 - 0.14;
  }
  if (world.flashTimer > 0) {
    world.flashTimer = Math.max(0, world.flashTimer - clampedDt);
  }

  // Slanted storm rain particles
  for (const drop of world.rainDrops) {
    drop.x -= drop.speed * 0.26 * clampedDt;
    drop.y += drop.speed * clampedDt;
    if (drop.y > 680) {
      drop.y = -20;
      drop.x = (drop.x + 1480) % 1480;
    }
    if (drop.x < -40) {
      drop.x += 1360;
    }
  }

  // Feedback sparkles
  for (let i = world.sparkles.length - 1; i >= 0; i--) {
    const s = world.sparkles[i];
    s.x += s.vx * clampedDt;
    s.y += s.vy * clampedDt;
    s.vy += 32 * clampedDt;
    s.life -= clampedDt;
    if (s.life <= 0) world.sparkles.splice(i, 1);
  }

  world.dialogue.timer += clampedDt;
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
