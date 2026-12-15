(() => {
  const GRID_SIZE = 7;
  const MAX_ENERGY = 25;
  const STORAGE_KEY = "popcoins_app_state_v1";

  const TILE_TYPES = [
    { symbol: "₿", color: 0xf59e0b, rim: 0xb45309, hi: 0xfef08a, name: "Gold" },
    { symbol: "Ξ", color: 0x06b6d4, rim: 0x0e7490, hi: 0xa5f3fc, name: "Cyan" },
    { symbol: "₮", color: 0x22c55e, rim: 0x15803d, hi: 0xbbf7d0, name: "Green" },
    { symbol: "◎", color: 0x9333ea, rim: 0x6b21a8, hi: 0xe9d5ff, name: "Purple" },
    { symbol: "◈", color: 0xef4444, rim: 0x991b1b, hi: 0xfecaca, name: "Ruby", isGem: true },
  ];

  const ZONE_BOARD_THEMES = {
    1: { frame: 0xf59e0b, rim: 0x0ea5e9, depth: 0xb45309, c1: 0xfffbeb, c2: 0xfde68a, inner: 0x78350f },
    2: { frame: 0x7dd3fc, rim: 0x0284c7, depth: 0x0369a1, c1: 0xf0f9ff, c2: 0xbae6fd, inner: 0x0c4a6e },
    3: { frame: 0xfbbf24, rim: 0x06b6d4, depth: 0x92400e, c1: 0xfef3c7, c2: 0xfcd34d, inner: 0x78350f },
    4: { frame: 0xd97706, rim: 0x14b8a6, depth: 0x78350f, c1: 0xfef3c7, c2: 0xfdba74, inner: 0x7c2d12 },
    5: { frame: 0xfbbf24, rim: 0xe2e8f0, depth: 0xb45309, c1: 0xffffff, c2: 0xfef08a, inner: 0x92400e },
    6: { frame: 0x334155, rim: 0x22d3ee, depth: 0x0f172a, c1: 0x1e293b, c2: 0x0f172a, inner: 0xec4899 },
    7: { frame: 0xfbbf24, rim: 0x9333ea, depth: 0x581c87, c1: 0x312e81, c2: 0xfde68a, inner: 0x4c1d95 },
  };

  const WEAPON_UNLOCKS = { hammer: 3, bomb: 6, rocket: 10 };

  // ponytail: Client-side level generator & state; move level config & PopCoins ledger to Supabase backend in Step 2 so total level count stays hidden.
  const state = {
    popCoins: 0,
    vaultCoins: 0,
    energy: MAX_ENERGY,
    sparks: 0,
    streakDays: 0,
    missedDays: 0,
    gamesToday: 0,
    dailySpinClaimed: false,
    claimedQuestsToday: [],
    mult2xLeft: 0,
    mult2xGrantedToday: false,
    lastActiveDate: null,
    level: 1,
    levelConfig: null,
    score: 0,
    targetProgress: 0,
    moves: 6,
    shuffles: 2,
    comboMeter: 0, // Every 3 big combos (5+/7+/9+) grants +1 weapon!
    weapons: { hammer: 0, bomb: 0, rocket: 0 },
    armedWeapon: null, // null | 'hammer' | 'bomb' | 'rocket'
    firstCashoutDone: false,
    tutorialDone: false,
    lastAdFullWatched: false,
    lastGameplayPerf: 1.0,
    rewardNonce: 0,
    userEmail: null,
    displayName: "",
    userHandle: "",
    bioNote: "",
    weeklyPopScore: 0,
    monthlyPopScore: 0,
    weekKey: "",
    monthKey: "",
    inviteCode: "",
    referCount: 0,
    referEarned: 0,
    redeemedRefCode: null,
    referrals: [],
    soundOn: true,
    musicOn: true,
    grid: [],
    history: [],
    pointsLog: [],
    inbox: [
      {
        id: "welcome-1",
        title: "Welcome to PopCoins!",
        body: "You have 25/25 daily energy ready. Tap PLAY to start earning PopCoins, and cash out via USDT (BEP-20), Bitcoin Lightning, or FaucetPay!",
        read: false,
        date: "Today",
      },
    ],
  };

  function seededRand(seed) {
    let s = (seed * 1664525 + 1013904223) >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function getShapeMask(shapeIdx) {
    const blocked = new Set();
    if (shapeIdx === 1) {
      ["0,0", "0,6", "6,0", "6,6"].forEach((k) => blocked.add(k));
    } else if (shapeIdx === 2 && GRID_SIZE === 7) {
      ["0,0", "0,1", "1,0", "0,5", "0,6", "1,6", "5,0", "6,0", "6,1", "5,6", "6,5", "6,6"].forEach((k) =>
        blocked.add(k)
      );
    } else if (shapeIdx === 3) {
      ["3,1", "3,5"].forEach((k) => blocked.add(k));
    } else if (shapeIdx === 4) {
      // Zone 3: Donut Ring (center 3x3 rock)
      ["2,2", "2,3", "2,4", "3,2", "3,3", "3,4", "4,2", "4,3", "4,4"].forEach((k) => blocked.add(k));
    } else if (shapeIdx === 5) {
      // Zone 4: Pyramid Staircase
      ["0,0", "0,1", "0,5", "0,6", "1,0", "1,6"].forEach((k) => blocked.add(k));
    } else if (shapeIdx === 6) {
      // Zone 5: Split-Island Bridge (col 3 blocked except bridge rows 2 & 4)
      ["0,3", "1,3", "3,3", "5,3", "6,3"].forEach((k) => blocked.add(k));
    } else if (shapeIdx === 7) {
      // Zone 6: 4-Chamber Laser Grid
      ["0,3", "2,3", "4,3", "6,3", "3,0", "3,2", "3,4", "3,6"].forEach((k) => blocked.add(k));
    } else if (shapeIdx === 8) {
      // Zone 7: Celestial Portal Cut-Corner
      ["0,0", "0,6", "6,0", "6,6", "3,3"].forEach((k) => blocked.add(k));
    }
    return blocked;
  }

  function getLevelConfig(levelNum) {
    const lvl = Math.max(1, Math.min(1000, levelNum));
    if (lvl === 1) {
      return {
        level: 1, zone: 1, zoneName: "Sunny Meadow", mode: "collect", targetCount: 10, targetScore: 300, moves: 15,
        nextReward: 118, shape: 0, vaultCount: 0, iceCount: 0, diamondCount: 0, iceLayer: 1,
        chainCount: 0, clamCount: 0, timerMode: null, timerSec: 0, isSuperReward: false,
        collectType: 0, desc: "Collect 10 Gold coins", icon: "₿",
      };
    }

    const rng = seededRand(lvl * 7919);
    const modes = ["collect", "vaults", "diamonds", "ice"];
    let mode;
    if (lvl === 2) mode = "collect";
    else if (lvl === 3) mode = "vaults";
    else if (lvl === 4) mode = "diamonds";
    else if (lvl === 5) mode = "ice";
    else mode = modes[Math.floor(rng() * modes.length)];

    // 7 Progressive Zones across 1-1000 mapped to zone1.png..zone7.png
    const zone =
      lvl <= 10 ? 1 :
      lvl <= 50 ? 2 :
      lvl <= 100 ? 3 :
      lvl <= 200 ? 4 :
      lvl <= 350 ? 5 :
      lvl <= 500 ? 6 : 7;

    const zoneNames = {
      1: "Sunny Meadow",
      2: "Crystal Ice Caves",
      3: "Underwater Coral Reef",
      4: "Golden Desert Oasis",
      5: "Sky Cloud Kingdom",
      6: "Cyber Neon City",
      7: "Celestial Crypto Nebula",
    };

    const isSuperReward = lvl > 8 && lvl % 4 === 0;
    const movesByZone = {
      1: 15 + Math.floor(rng() * 4),  // 15-18 moves (no timer, friendly onboarding)
      2: 11 + Math.floor(rng() * 4),  // 11-14 moves
      3: 11 + Math.floor(rng() * 4),  // 11-14 moves
      4: 11 + Math.floor(rng() * 4),  // 11-14 moves
      5: 10 + Math.floor(rng() * 4),  // 10-13 tight moves
      6: 11 + Math.floor(rng() * 4),  // 11-14 moves
      7: 12 + Math.floor(rng() * 4),  // 12-15 moves
    };
    const moves = movesByZone[zone] + (isSuperReward ? 4 : 0);
    const shapeByZone = { 1: 0, 2: rng() < 0.5 ? 1 : 2, 3: 4, 4: 5, 5: 6, 6: 7, 7: 8 };
    const shape = shapeByZone[zone] ?? 0;
    const timerMode = zone >= 4 && lvl % 5 === 0 ? "rush" : zone === 2 && lvl % 3 === 0 ? "bonus" : null;
    const timerSec = timerMode === "rush" ? 60 : timerMode === "bonus" ? 45 : 0;
    const iceLayer = zone === 1 ? 1 : 2;
    const chainCount = zone >= 2 ? Math.min(5, 1 + Math.floor(zone * 0.6)) : 0;
    const clamCount = zone >= 3 && lvl % 2 === 1 ? 2 : 0;
    const nextReward = 95 + zone * 18 + Math.floor(rng() * 55);
    const targetScore = zone === 1 ? 350 + lvl * 25 : 650 + zone * 180 + Math.min(1200, lvl * 4);
    const zoneName = zoneNames[zone];
    const extraMeta = {
      iceLayer, chainCount, clamCount, timerMode, timerSec, isSuperReward,
      quicksand: zone === 4, windGust: zone === 5, tickBomb: zone >= 6, chameleon: zone === 7,
    };

    if (mode === "collect") {
      const collectType = Math.floor(rng() * TILE_TYPES.length);
      const baseCount = [0, 10, 14, 18, 20, 22, 24, 26][zone];
      const count = baseCount + Math.floor(rng() * 5);
      return {
        level: lvl, zone, zoneName, mode, targetCount: count, targetScore, moves, nextReward, shape,
        vaultCount: zone >= 4 ? zone - 2 : 0,
        iceCount: zone >= 5 ? zone - 1 : zone >= 3 ? 3 : 0,
        diamondCount: 0, collectType, ...extraMeta,
        desc: isSuperReward ? `SUPER! Collect ${count} ${TILE_TYPES[collectType].name} coins` : `Collect ${count} ${TILE_TYPES[collectType].name} coins`,
        icon: TILE_TYPES[collectType].symbol,
      };
    }
    if (mode === "vaults") {
      const baseVault = [0, 3, 4, 6, 7, 8, 9, 10][zone];
      const vaultCount = baseVault + Math.floor(rng() * 2);
      return {
        level: lvl, zone, zoneName, mode, targetCount: vaultCount, targetScore, moves, nextReward, shape,
        vaultCount, iceCount: zone >= 5 ? 3 : 0, diamondCount: 0, collectType: 0, ...extraMeta,
        desc: `Break ${vaultCount} Vault(s)`, icon: "🔒",
      };
    }
    if (mode === "diamonds") {
      const diamondCount = zone === 1 ? 1 : zone <= 4 ? 2 : 3;
      return {
        level: lvl, zone, zoneName, mode, targetCount: diamondCount, targetScore, moves: moves + 1, nextReward, shape: zone >= 2 ? 1 : 0,
        vaultCount: zone >= 3 ? Math.min(5, zone - 1) : 0,
        iceCount: zone >= 6 ? 4 : 0, diamondCount, collectType: 0, ...extraMeta,
        desc: `Drop ${diamondCount} Diamond(s)`, icon: "💎",
      };
    }
    if (mode === "ice") {
      const baseIce = [0, 4, 6, 8, 9, 11, 12, 14][zone];
      const iceCount = baseIce + Math.floor(rng() * 3);
      return {
        level: lvl, zone, zoneName, mode, targetCount: iceCount, targetScore, moves, nextReward, shape,
        vaultCount: zone >= 6 ? 3 : 0, iceCount, diamondCount: 0, collectType: 0, ...extraMeta,
        desc: `Clear ${iceCount} Ice tile(s)`, icon: "❄️",
      };
    }
    const fallbackCount = 12 + zone * 2;
    return {
      level: lvl, zone, zoneName, mode: "collect", targetCount: fallbackCount, targetScore, moves, nextReward, shape,
      vaultCount: 0, iceCount: 0, diamondCount: 0, collectType: 0, ...extraMeta,
      desc: `Collect ${fallbackCount} Gold coins`, icon: "₿",
    };
  }

  // --- Pure Board & Power-Up Logic ---
  function createRandomTile(typeOverride = null, power = null, extra = {}) {
    const type = typeOverride !== null ? typeOverride : Math.floor(Math.random() * TILE_TYPES.length);
    return {
      type,
      power, // null | 'bomb' | 'rocket' | 'hyper'
      blocked: Boolean(extra.blocked),
      vault: Boolean(extra.vault),
      shield: extra.shield || 0,
      ice: extra.ice || 0,
      chain: Boolean(extra.chain),
      clam: Boolean(extra.clam),
      tickBomb: extra.tickBomb || 0,
      chameleon: Boolean(extra.chameleon),
      diamond: Boolean(extra.diamond),
    };
  }

  function isAdjacent(r1, c1, r2, c2) {
    const dr = Math.abs(r1 - r2);
    const dc = Math.abs(c1 - c2);
    return dr <= 1 && dc <= 1 && !(dr === 0 && dc === 0);
  }

  function isPlayableCoin(cell) {
    return cell && !cell.blocked && !cell.vault && !cell.diamond && !cell.chain && !cell.clam;
  }

  function hasAnyValidLink3(grid) {
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = grid[r][c];
        if (!isPlayableCoin(cell)) continue;
        if (cell.power) return true;
        let sameNeighbors = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
              const nCell = grid[nr][nc];
              if (isPlayableCoin(nCell) && nCell.type === cell.type) sameNeighbors++;
            }
          }
        }
        if (sameNeighbors >= 2) return true;
      }
    }
    return false;
  }

  function buildGridForConfig(cfg) {
    const blockedSet = getShapeMask(cfg.shape);
    const rng = seededRand(cfg.level * 3571);
    let grid = Array.from({ length: GRID_SIZE }, (_, r) =>
      Array.from({ length: GRID_SIZE }, (_, c) =>
        blockedSet.has(`${r},${c}`) ? createRandomTile(0, null, { blocked: true }) : createRandomTile()
      )
    );

    let vaultsLeft = cfg.vaultCount;
    while (vaultsLeft > 0) {
      const r = 3 + Math.floor(rng() * (GRID_SIZE - 3));
      const c = Math.floor(rng() * GRID_SIZE);
      if (isPlayableCoin(grid[r][c])) {
        grid[r][c] = createRandomTile(0, null, { vault: true, shield: cfg.zone === 7 ? 2 : 0 });
        vaultsLeft--;
      }
    }
    let iceLeft = cfg.iceCount;
    while (iceLeft > 0) {
      const r = 1 + Math.floor(rng() * (GRID_SIZE - 2));
      const c = Math.floor(rng() * GRID_SIZE);
      if (isPlayableCoin(grid[r][c]) && grid[r][c].ice === 0) { grid[r][c].ice = cfg.iceLayer || 2; iceLeft--; }
    }
    let chainsLeft = cfg.chainCount || 0;
    while (chainsLeft > 0) {
      const r = 1 + Math.floor(rng() * (GRID_SIZE - 2));
      const c = Math.floor(rng() * GRID_SIZE);
      if (isPlayableCoin(grid[r][c]) && grid[r][c].ice === 0) { grid[r][c].chain = true; chainsLeft--; }
    }
    let clamsLeft = cfg.clamCount || 0;
    while (clamsLeft > 0) {
      const r = 2 + Math.floor(rng() * (GRID_SIZE - 3));
      const c = Math.floor(rng() * GRID_SIZE);
      if (isPlayableCoin(grid[r][c]) && grid[r][c].ice === 0) { grid[r][c].clam = true; clamsLeft--; }
    }
    if (cfg.tickBomb) {
      for (let tries = 0; tries < 20; tries++) {
        const r = 1 + Math.floor(rng() * 4), c = 1 + Math.floor(rng() * 5);
        if (isPlayableCoin(grid[r][c])) { grid[r][c].tickBomb = 4; break; }
      }
    }
    if (cfg.chameleon) {
      for (let n = 0; n < 2; n++) {
        const r = 1 + Math.floor(rng() * 5), c = Math.floor(rng() * GRID_SIZE);
        if (isPlayableCoin(grid[r][c])) grid[r][c].chameleon = true;
      }
    }
    if (cfg.isSuperReward) {
      let placed = 0;
      for (let r = 2; r < 5 && placed < 2; r++) {
        for (let c = 1; c < 6 && placed < 2; c += 3) {
          if (isPlayableCoin(grid[r][c])) { grid[r][c].power = placed === 0 ? "bomb" : "rocket"; placed++; }
        }
      }
    }
    let diaLeft = cfg.diamondCount;
    let colOffset = 1;
    while (diaLeft > 0 && colOffset < GRID_SIZE) {
      if (isPlayableCoin(grid[0][colOffset])) { grid[0][colOffset] = createRandomTile(0, null, { diamond: true }); diaLeft--; }
      colOffset += 2;
    }
    if (!hasAnyValidLink3(grid)) {
      for (let r = 1; r < GRID_SIZE - 1; r++) {
        if (isPlayableCoin(grid[r][1]) && isPlayableCoin(grid[r][2]) && isPlayableCoin(grid[r][3])) {
          grid[r][1].type = 0; grid[r][2].type = 0; grid[r][3].type = 0; break;
        }
      }
    }
    return grid;
  }

  function shuffleGridInPlace(grid) {
    const coords = [], coins = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (isPlayableCoin(grid[r][c]) && grid[r][c].ice === 0) { coords.push([r, c]); coins.push(grid[r][c]); }
      }
    }
    for (let i = coins.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [coins[i], coins[j]] = [coins[j], coins[i]];
    }
    coords.forEach(([r, c], idx) => { grid[r][c] = coins[idx]; });
    if (!hasAnyValidLink3(grid) && coords.length >= 3) {
      coins[0].type = 0; coins[1].type = 0; coins[2].type = 0;
    }
  }

  function applyGravityAndRefill(grid) {
    let diamondsDropped = 0;
    for (let c = 0; c < GRID_SIZE; c++) {
      let writeRow = GRID_SIZE - 1;
      for (let r = GRID_SIZE - 1; r >= 0; r--) {
        const cell = grid[r][c];
        if (cell && (cell.blocked || cell.vault)) { writeRow = r - 1; continue; }
        if (cell !== null) {
          while (writeRow >= 0 && grid[writeRow][c] && (grid[writeRow][c].blocked || grid[writeRow][c].vault)) writeRow--;
          if (writeRow >= 0) {
            grid[writeRow][c] = cell;
            if (writeRow !== r) grid[r][c] = null;
            writeRow--;
          }
        }
      }
      for (let r = writeRow; r >= 0; r--) {
        if (grid[r][c] && (grid[r][c].blocked || grid[r][c].vault)) continue;
        if (grid[r][c] === null) grid[r][c] = createRandomTile();
      }
    }
    for (let c = 0; c < GRID_SIZE; c++) {
      if (grid[GRID_SIZE - 1][c]?.diamond) { grid[GRID_SIZE - 1][c] = createRandomTile(); diamondsDropped++; }
    }
    if (diamondsDropped > 0) applyGravityAndRefill(grid);
    if (!hasAnyValidLink3(grid)) shuffleGridInPlace(grid);
    return diamondsDropped;
  }

  function getBombBlastCells(centerR, centerC) {
    const cells = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = centerR + dr, nc = centerC + dc;
        if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) cells.push([nr, nc]);
      }
    }
    return cells;
  }

  function getRocketBlastCells(centerR, centerC) {
    const seen = new Set(), cells = [];
    for (let i = 0; i < GRID_SIZE; i++) {
      if (!seen.has(`${centerR},${i}`)) { seen.add(`${centerR},${i}`); cells.push([centerR, i]); }
      if (!seen.has(`${i},${centerC}`)) { seen.add(`${i},${centerC}`); cells.push([i, centerC]); }
    }
    return cells;
  }

  function getHyperBlastCells(grid, targetType) {
    const cells = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (isPlayableCoin(grid[r][c]) && grid[r][c].type === targetType) cells.push([r, c]);
      }
    }
    return cells;
  }

  // Recursive Chain Reaction: Bombs, Rockets & Hyper Orbs trigger each other!
  function expandPowerChain(grid, initialCells) {
    const popMap = new Map();
    const triggeredPowers = new Set();
    const queue = [...initialCells];
    let chainCount = 0;

    while (queue.length > 0) {
      const [r, c] = queue.shift();
      const key = `${r},${c}`;
      if (!popMap.has(key)) popMap.set(key, [r, c]);

      const cell = grid[r]?.[c];
      if (cell?.power && !triggeredPowers.has(key)) {
        triggeredPowers.add(key);
        chainCount++;
        const blast =
          cell.power === "rocket"
            ? getRocketBlastCells(r, c)
            : cell.power === "hyper"
            ? getHyperBlastCells(grid, cell.type)
            : getBombBlastCells(r, c);
        blast.forEach(([br, bc]) => {
          if (!popMap.has(`${br},${bc}`)) queue.push([br, bc]);
        });
      }
    }
    return { cells: Array.from(popMap.values()), chainCount };
  }

  function getPowerSpawnForLength(linkLength) {
    if (linkLength >= 9) return "hyper";
    if (linkLength >= 7) return "rocket";
    if (linkLength >= 5) return "bomb";
    return null;
  }

  function getUnlockedWeaponsForLevel(lvl) {
    return {
      hammer: lvl >= WEAPON_UNLOCKS.hammer,
      bomb: lvl >= WEAPON_UNLOCKS.bomb,
      rocket: lvl >= WEAPON_UNLOCKS.rocket,
    };
  }

  function getSparkMultiplier(sparks) {
    if (sparks >= 550) return 2.1;
    if (sparks >= 350) return 1.6;
    if (sparks >= 200) return 1.3;
    if (sparks >= 80) return 1.15;
    return 1.0;
  }

  if (typeof window === "undefined") {
    module.exports = {
      GRID_SIZE, MAX_ENERGY, WEAPON_UNLOCKS, getLevelConfig, buildGridForConfig,
      isAdjacent, hasAnyValidLink3, applyGravityAndRefill, getBombBlastCells,
      getRocketBlastCells, getHyperBlastCells, expandPowerChain,
      getPowerSpawnForLength, getUnlockedWeaponsForLevel, getSparkMultiplier,
    };
    return;
  }

  // --- Web Audio Synthesizer (Soft Cartoon SFX + Low-Volume BG Music) ---
  let audioCtx = null;
  let bgMusicTimer = null;
  let bgStep = 0;

  function ensureAudioCtx() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playTone(freq, duration = 0.08, type = "sine", gainVal = 0.09, bypassSoundFlag = false) {
    if (!bypassSoundFlag && !state.soundOn) return;
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(now); osc.stop(now + duration + 0.01);
  }

  function playUiClickSound() {
    if (!state.soundOn) return;
    playTone(540, 0.045, "sine", 0.055);
    setTimeout(() => playTone(720, 0.04, "sine", 0.04), 22);
  }

  function playStartSound() {
    if (!state.soundOn) return;
    [523.25, 659.25, 783.99].forEach((f, i) => setTimeout(() => playTone(f, 0.11, "triangle", 0.075), i * 45));
  }

  const PENTATONIC_STEPS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
  function playLinkStepSound(step) {
    const idx = Math.max(0, Math.min(PENTATONIC_STEPS.length - 1, step - 1));
    playTone(PENTATONIC_STEPS[idx], 0.08, "sine", 0.075);
  }

  function playPopSound(count) {
    if (!state.soundOn) return;
    const base = Math.min(740, 380 + count * 32);
    playTone(base, 0.11, "sine", 0.085);
    setTimeout(() => playTone(base * 1.25, 0.12, "triangle", 0.07), 35);
  }

  function playWinSound() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => playTone(f, 0.16, "sine", 0.09), i * 85));
  }

  function playStarSound(starIdx) {
    const base = starIdx === 1 ? 659.25 : starIdx === 2 ? 783.99 : 987.77;
    [base, base * 1.25, base * 1.5].forEach((f, i) => setTimeout(() => playTone(f, 0.12, "triangle", 0.08), i * 55));
  }

  const BG_MELODY = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 698.46, 523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 587.33];
  const BG_BASS = [261.63, 220.0, 174.61, 196.0];
  function startBgMusic() {
    if (!state.musicOn || bgMusicTimer) return;
    if (!ensureAudioCtx()) return;
    bgMusicTimer = setInterval(() => {
      if (!state.musicOn || document.hidden) return;
      const note = BG_MELODY[bgStep % BG_MELODY.length];
      playTone(note, 0.28, "sine", 0.024, true);
      if (bgStep % 4 === 0) {
        const bass = BG_BASS[Math.floor(bgStep / 4) % BG_BASS.length];
        playTone(bass, 0.45, "triangle", 0.018, true);
      }
      bgStep++;
    }, 420);
  }

  function stopBgMusic() {
    if (bgMusicTimer) {
      clearInterval(bgMusicTimer);
      bgMusicTimer = null;
    }
  }

  function syncAudioControls() {
    if ($("profileMusicToggle")) $("profileMusicToggle").classList.toggle("on", Boolean(state.musicOn));
    if ($("toggleSoundBtn")) $("toggleSoundBtn").classList.toggle("on", Boolean(state.soundOn));
    if ($("pauseMusicBtn")) $("pauseMusicBtn").style.opacity = state.musicOn ? "1" : "0.45";
    if ($("pauseSoundBtn")) $("pauseSoundBtn").textContent = state.soundOn ? "🔊" : "🔇";
    if (state.musicOn) startBgMusic();
    else stopBgMusic();
  }

  function getTodayDateKey() {
    return new Date().toISOString().slice(0, 10);
  }

  function applyDailyResetIfNeeded(savedDate) {
    const today = getTodayDateKey();
    if (!savedDate) {
      state.lastActiveDate = today;
      return;
    }
    if (savedDate === today) return;

    const prevMs = Date.parse(savedDate);
    const todayMs = Date.parse(today);
    const daysDiff = Math.round((todayMs - prevMs) / 86400000);

    if (state.userEmail && daysDiff === 1 && state.gamesToday > 0) {
      state.streakDays++;
      state.missedDays = 0;
    } else if (state.userEmail && daysDiff > 1) {
      const missed = Math.max(1, daysDiff - 1);
      state.streakDays = 0;
      state.missedDays = missed;
      state.sparks = Math.max(0, state.sparks - missed * 15);
    }
    state.energy = MAX_ENERGY;
    state.gamesToday = 0;
    state.dailySpinClaimed = false;
    state.claimedQuestsToday = [];
    state.mult2xGrantedToday = false;
    state.lastActiveDate = today;
  }

  // --- Persistence ---
  const REF_DIR_KEY = "popcoins_ref_directory_v1";
  function generateInviteCode(seedStr) {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let h = 2166136261;
    const s = seedStr || `guest-${Date.now()}-${Math.random()}`;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    let out = "POP-";
    for (let i = 0; i < 5; i++) {
      out += chars[Math.abs((h >>> (i * 5)) ^ (h >>> 3)) % chars.length];
    }
    return out;
  }

  function loadRefDirectory() {
    try { return JSON.parse(localStorage.getItem(REF_DIR_KEY) || "{}"); } catch { return {}; }
  }
  function registerInviteOwner(code, emailKey) {
    if (!code) return;
    try {
      const dir = loadRefDirectory();
      dir[code.toUpperCase()] = emailKey || "guest";
      localStorage.setItem(REF_DIR_KEY, JSON.stringify(dir));
    } catch { /* ignore */ }
  }

  function creditReferrerByCode(code) {
    const clean = (code || "").trim().toUpperCase();
    if (!clean || clean === (state.inviteCode || "").toUpperCase()) return false;
    const dir = loadRefDirectory();
    const ownerEmail = dir[clean];
    if (!ownerEmail) return false;
    const snap = loadAccountSnapshot(ownerEmail === "guest" ? null : ownerEmail);
    if (!snap) return false;
    const friendEmail = state.userEmail || "Guest Player";
    const friendName = localStorage.getItem("popcoins_display_name") || (state.userEmail ? state.userEmail.split("@")[0] : "Guest Player");
    if (!Array.isArray(snap.referrals)) snap.referrals = [];
    snap.referrals.unshift({
      name: friendName,
      email: friendEmail,
      code: clean,
      points: 100,
      claimed: false,
      at: new Date().toISOString(),
    });
    snap.referCount = (Number(snap.referCount) || 0) + 1;
    localStorage.setItem(getAccountStorageKey(ownerEmail === "guest" ? null : ownerEmail), JSON.stringify(snap));
    return true;
  }

  function resetStateToFreshAccount(email) {
    Object.assign(state, {
      popCoins: 0, vaultCoins: 0, energy: MAX_ENERGY, sparks: 0, streakDays: 0, missedDays: 0,
      gamesToday: 0, dailySpinClaimed: false, claimedQuestsToday: [], mult2xLeft: 0, mult2xGrantedToday: false,
      lastActiveDate: getTodayDateKey(), level: 1, comboMeter: 0,
      weapons: { hammer: 0, bomb: 0, rocket: 0 }, firstCashoutDone: false,
      userEmail: email || null, displayName: "", userHandle: "", bioNote: "",
      weeklyPopScore: 0, monthlyPopScore: 0, weekKey: getCurrentWeekKey(), monthKey: getCurrentMonthKey(),
      inviteCode: generateInviteCode(email),
      referCount: 0, referEarned: 0, redeemedRefCode: null, referrals: [],
      history: [], pointsLog: [],
    });
  }

  function switchToAccount(newEmail) {
    saveState();
    const snap = loadAccountSnapshot(newEmail);
    if (snap) {
      resetStateToFreshAccount(newEmail);
      Object.assign(state, {
        popCoins: typeof snap.popCoins === "number" ? snap.popCoins : 0,
        vaultCoins: typeof snap.vaultCoins === "number" ? snap.vaultCoins : 0,
        energy: typeof snap.energy === "number" ? snap.energy : MAX_ENERGY,
        sparks: typeof snap.sparks === "number" ? snap.sparks : 0,
        streakDays: typeof snap.streakDays === "number" ? snap.streakDays : 0,
        missedDays: typeof snap.missedDays === "number" ? snap.missedDays : 0,
        gamesToday: typeof snap.gamesToday === "number" ? snap.gamesToday : 0,
        dailySpinClaimed: Boolean(snap.dailySpinClaimed),
        claimedQuestsToday: Array.isArray(snap.claimedQuestsToday) ? snap.claimedQuestsToday : [],
        mult2xLeft: typeof snap.mult2xLeft === "number" ? snap.mult2xLeft : 0,
        mult2xGrantedToday: Boolean(snap.mult2xGrantedToday),
        lastActiveDate: snap.lastActiveDate || getTodayDateKey(),
        level: typeof snap.level === "number" ? snap.level : 1,
        weapons: snap.weapons && typeof snap.weapons === "object" ? snap.weapons : { hammer: 0, bomb: 0, rocket: 0 },
        firstCashoutDone: Boolean(snap.firstCashoutDone),
        userEmail: newEmail || null,
        displayName: snap.displayName || "",
        userHandle: snap.userHandle || "",
        bioNote: snap.bioNote || "",
        weeklyPopScore: typeof snap.weeklyPopScore === "number" ? snap.weeklyPopScore : 0,
        monthlyPopScore: typeof snap.monthlyPopScore === "number" ? snap.monthlyPopScore : 0,
        weekKey: snap.weekKey || getCurrentWeekKey(),
        monthKey: snap.monthKey || getCurrentMonthKey(),
        inviteCode: snap.inviteCode || generateInviteCode(newEmail),
        referCount: typeof snap.referCount === "number" ? snap.referCount : 0,
        referEarned: typeof snap.referEarned === "number" ? snap.referEarned : 0,
        redeemedRefCode: snap.redeemedRefCode || null,
        referrals: Array.isArray(snap.referrals) ? snap.referrals : [],
        history: Array.isArray(snap.history) ? snap.history : [],
        pointsLog: Array.isArray(snap.pointsLog) ? snap.pointsLog : [],
      });
      applyDailyResetIfNeeded(state.lastActiveDate);
      if (state.gamesToday === 0 && state.popCoins === 0 && state.sparks === 4 && !state.userEmail) {
        state.sparks = 0;
      }
    } else {
      resetStateToFreshAccount(newEmail);
    }
    saveState();
    renderHomeUI();
    renderAccountModal();
    renderProfileModal();
  }

  function getAccountStorageKey(email) {
    return `${STORAGE_KEY}__${(email || "guest").toLowerCase()}`;
  }

  function loadAccountSnapshot(email) {
    try {
      return JSON.parse(localStorage.getItem(getAccountStorageKey(email)) || "null");
    } catch {
      return null;
    }
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      const acct = saved.userEmail ? loadAccountSnapshot(saved.userEmail) : null;
      const src = acct && (acct.popCoins || 0) >= (saved.popCoins || 0) ? acct : saved;
      Object.assign(state, {
        popCoins: typeof src.popCoins === "number" ? src.popCoins : 0,
        vaultCoins: typeof src.vaultCoins === "number" ? src.vaultCoins : 0,
        energy: typeof src.energy === "number" ? src.energy : MAX_ENERGY,
        sparks: typeof src.sparks === "number" ? src.sparks : 0,
        streakDays: typeof src.streakDays === "number" ? src.streakDays : 0,
        missedDays: typeof src.missedDays === "number" ? src.missedDays : 0,
        gamesToday: typeof src.gamesToday === "number" ? src.gamesToday : 0,
        dailySpinClaimed: Boolean(src.dailySpinClaimed),
        claimedQuestsToday: Array.isArray(src.claimedQuestsToday) ? src.claimedQuestsToday : [],
        mult2xLeft: typeof src.mult2xLeft === "number" ? src.mult2xLeft : 0,
        mult2xGrantedToday: Boolean(src.mult2xGrantedToday),
        lastActiveDate: src.lastActiveDate || null,
        level: typeof src.level === "number" ? src.level : 1,
        comboMeter: typeof src.comboMeter === "number" ? src.comboMeter : 0,
        weapons: src.weapons && typeof src.weapons === "object" ? src.weapons : { hammer: 0, bomb: 0, rocket: 0 },
        firstCashoutDone: Boolean(src.firstCashoutDone),
        tutorialDone: Boolean(src.tutorialDone),
        lastAdFullWatched: Boolean(src.lastAdFullWatched),
        lastGameplayPerf: typeof src.lastGameplayPerf === "number" ? src.lastGameplayPerf : 1.0,
        rewardNonce: typeof src.rewardNonce === "number" ? src.rewardNonce : 0,
        userEmail: saved.userEmail || src.userEmail || null,
        displayName: src.displayName || "",
        userHandle: src.userHandle || "",
        bioNote: src.bioNote || "",
        weeklyPopScore: typeof src.weeklyPopScore === "number" ? src.weeklyPopScore : 0,
        monthlyPopScore: typeof src.monthlyPopScore === "number" ? src.monthlyPopScore : 0,
        weekKey: src.weekKey || getCurrentWeekKey(),
        monthKey: src.monthKey || getCurrentMonthKey(),
        inviteCode: src.inviteCode || generateInviteCode(saved.userEmail || src.userEmail),
        referCount: typeof src.referCount === "number" ? src.referCount : 0,
        referEarned: typeof src.referEarned === "number" ? src.referEarned : 0,
        redeemedRefCode: src.redeemedRefCode || null,
        referrals: Array.isArray(src.referrals) ? src.referrals : [],
        soundOn: typeof src.soundOn === "boolean" ? src.soundOn : true,
        musicOn: typeof src.musicOn === "boolean" ? src.musicOn : true,
        history: Array.isArray(src.history) ? src.history : [],
        pointsLog: Array.isArray(src.pointsLog) ? src.pointsLog : [],
        inbox: Array.isArray(src.inbox) && src.inbox.length ? src.inbox : state.inbox,
      });
      applyDailyResetIfNeeded(state.lastActiveDate);
      if (state.gamesToday === 0 && state.popCoins === 0 && state.sparks === 4 && !state.userEmail) {
        state.sparks = 0;
      }
    } catch { /* ignore */ }
  }

  function saveState() {
    try {
      if (!state.inviteCode) state.inviteCode = generateInviteCode(state.userEmail);
      const payload = JSON.stringify({
        popCoins: state.popCoins, vaultCoins: state.vaultCoins, energy: state.energy,
        sparks: state.sparks, streakDays: state.streakDays, missedDays: state.missedDays, gamesToday: state.gamesToday,
        dailySpinClaimed: state.dailySpinClaimed, claimedQuestsToday: state.claimedQuestsToday, mult2xLeft: state.mult2xLeft, mult2xGrantedToday: state.mult2xGrantedToday,
        lastActiveDate: state.lastActiveDate || getTodayDateKey(),
        level: state.level, comboMeter: state.comboMeter,
        weapons: state.weapons, firstCashoutDone: state.firstCashoutDone, tutorialDone: state.tutorialDone,
        lastAdFullWatched: state.lastAdFullWatched, lastGameplayPerf: state.lastGameplayPerf, rewardNonce: state.rewardNonce,
        userEmail: state.userEmail, displayName: state.displayName, userHandle: state.userHandle, bioNote: state.bioNote,
        weeklyPopScore: state.weeklyPopScore, monthlyPopScore: state.monthlyPopScore, weekKey: state.weekKey, monthKey: state.monthKey,
        inviteCode: state.inviteCode, referCount: state.referCount,
        referEarned: state.referEarned, redeemedRefCode: state.redeemedRefCode, referrals: state.referrals,
        soundOn: state.soundOn, musicOn: state.musicOn, history: state.history, pointsLog: state.pointsLog, inbox: state.inbox,
      });
      localStorage.setItem(STORAGE_KEY, payload);
      localStorage.setItem(getAccountStorageKey(state.userEmail), payload);
      registerInviteOwner(state.inviteCode, state.userEmail || "guest");
      window.PopAds?.saveCloudData?.(STORAGE_KEY, payload);
    } catch { /* ignore */ }
  }

  const $ = (id) => document.getElementById(id);
  const escapeHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  function openModal(id) { $(id).classList.remove("hidden"); }
  function closeModal(id) { $(id).classList.add("hidden"); }
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.dataset.close));
  });

  function getConsistentMultiplier() {
    if (!state.userEmail) return 1;
    if (state.gamesToday >= 10 || (state.streakDays >= 2 && state.gamesToday >= 5)) return 3;
    if (state.gamesToday >= 5) return 2;
    return 1;
  }

  function renderHomeUI() {
    const consMult = getConsistentMultiplier();
    $("homeBalance").textContent = state.popCoins.toLocaleString();
    const msLeft = Math.max(0, getNextSunday7PM() - new Date());
    const vDays = Math.floor(msLeft / 86400000);
    const vHrs = Math.floor((msLeft % 86400000) / 3600000);
    $("vaultAmountText").textContent = `${state.vaultCoins} P • ${vDays}d ${vHrs}h`;
    $("dailyBonusProgress").textContent = state.gamesToday >= 3 && !state.dailySpinClaimed ? "SPIN READY!" : `${Math.min(3, state.gamesToday)}/3`;
    $("sparksCount").textContent = state.sparks;
    if ($("mult2xProgress")) {
      $("mult2xProgress").textContent = consMult === 3
        ? "🔥 3X MAX"
        : consMult === 2
        ? "🔥 2X ACTIVE"
        : `${Math.min(5, state.gamesToday)}/5 GAMES`;
    }
    $("multiplier2xBtn")?.classList.toggle("active-2x", consMult >= 2);
    $("energyText").textContent = `${state.energy}/${MAX_ENERGY}`;
    if ($("homeMultiplierBadge")) {
      $("homeMultiplierBadge").textContent = `${consMult}X`;
      $("homeMultiplierBadge").classList.toggle("mult-2x", consMult === 2);
      $("homeMultiplierBadge").classList.toggle("mult-3x", consMult === 3);
    }
    if (window.PopAds?.isCrazyGames?.()) {
      $("openWalletBtn")?.classList.add("hidden");
      $("openOfferwallBtn")?.classList.add("hidden");
      $("profileCashoutBtn")?.classList.add("hidden");
      $("authSignedOutView")?.classList.add("hidden");
      $("profileAccountRow")?.classList.add("hidden");
      $("profileEmailText")?.closest?.("div")?.classList?.add("hidden");
    }
    renderInboxBadge();
  }

  function renderInboxBadge() {
    const unread = (state.inbox || []).filter((m) => !m.read).length;
    const dot = $("inboxDot");
    if (!dot) return;
    dot.textContent = unread;
    dot.classList.toggle("hidden", unread === 0);
  }

  function renderInboxModal(openMsgId = null) {
    const list = $("inboxList");
    if (!list) return;
    list.innerHTML = state.inbox
      .map((m) => {
        const cls = `inbox-item ${m.read ? "read" : "unread"} ${openMsgId === m.id ? "open" : ""}`;
        return `
          <li class="${cls}" data-msg-id="${m.id}">
            <div class="inbox-row-top">
              <strong>${escapeHtml(m.title)}</strong>
              ${m.read ? `<small>${escapeHtml(m.date || "")}</small>` : `<span class="inbox-unread-tag">NEW</span>`}
            </div>
            <div class="inbox-body-preview">${escapeHtml(m.body)}</div>
          </li>`;
      })
      .join("");

    list.querySelectorAll(".inbox-item").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.dataset.msgId;
        const msg = state.inbox.find((x) => x.id === id);
        if (msg && !msg.read) {
          msg.read = true;
          saveState();
          renderInboxBadge();
        }
        const wasOpen = el.classList.contains("open");
        renderInboxModal(wasOpen ? null : id);
      });
    });
  }

  function renderWeaponsBar() {
    const unlocked = getUnlockedWeaponsForLevel(state.level);
    const map = [
      { key: "hammer", btn: "weaponHammerBtn", cnt: "wHammerCount" },
      { key: "bomb", btn: "weaponBombBtn", cnt: "wBombCount" },
      { key: "rocket", btn: "weaponRocketBtn", cnt: "wRocketCount" },
    ];
    map.forEach(({ key, btn, cnt }) => {
      const isUnlocked = unlocked[key];
      const count = state.weapons[key] || 0;
      $(cnt).textContent = isUnlocked ? count : "";
      $(cnt).classList.toggle("is-locked", !isUnlocked);
      $(btn).disabled = !isUnlocked || count <= 0;
      $(btn).classList.toggle("armed", state.armedWeapon === key);
    });
  }

  let liveBtcUsd = 95000;
  let btcPriceFetched = false;
  async function refreshLiveBtcPrice() {
    if (btcPriceFetched) return;
    btcPriceFetched = true;
    try {
      const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd");
      const json = await res.json();
      if (json?.bitcoin?.usd > 1000) {
        liveBtcUsd = Number(json.bitcoin.usd);
        if (!$("walletModal").classList.contains("hidden")) renderWalletModal();
      }
    } catch { /* keep fallback price */ }
  }

  function convertPopCoins(coins, btcPrice = liveBtcUsd) {
    const usd = (coins / 1000) * 0.01;
    const btc = usd / Math.max(1000, btcPrice || 95000);
    const sats = Math.round(btc * 100000000);
    return { usd, btc, sats };
  }

  const NETWORK_INPUT_META = {
    "USDT-BEP20": { placeholder: "Enter USDT (BEP-20) Address (0x...)", minLen: 42 },
    "BTC-LN": { placeholder: "Enter Lightning Email / Address (you@walletofsatoshi.com)", minLen: 5 },
    "FAUCETPAY": { placeholder: "Enter FaucetPay Email or BTC Address", minLen: 5 },
  };

  function isValidNetworkAddress(net, val) {
    const v = (val || "").trim();
    if (net === "USDT-BEP20") return /^0x[a-fA-F0-9]{40}$/.test(v);
    if (net === "BTC-LN") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || /^(lnbc|lntb)[a-z0-9]{20,}$/i.test(v);
    if (net === "FAUCETPAY") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || /^(1|3|bc1)[a-zA-Z0-9]{25,62}$/.test(v);
    return v.length >= 10;
  }

  function updateCashoutBtnState() {
    const net = $("networkSelect")?.value || "USDT-BEP20";
    const val = ($("walletAddressInput")?.value || "").trim();
    const btn = $("withdrawSubmitBtn");
    if (btn) btn.disabled = !isValidNetworkAddress(net, val);
  }

  function updateNetworkInputUI(net) {
    const meta = NETWORK_INPUT_META[net] || NETWORK_INPUT_META["USDT-BEP20"];
    const inp = $("walletAddressInput");
    if (inp) inp.placeholder = meta.placeholder;
    updateCashoutBtnState();
  }

  function renderWalletModal() {
    refreshLiveBtcPrice();
    const minCoins = state.firstCashoutDone ? 10000 : 5000;
    const net = $("networkSelect")?.value || "USDT-BEP20";
    const conv = convertPopCoins(state.popCoins);
    $("walletBalance").textContent = state.popCoins.toLocaleString();
    $("walletUsd").textContent = net === "BTC-LN"
      ? `≈ ${conv.sats.toLocaleString()} sats ($${conv.usd.toFixed(4)} • ${conv.btc.toFixed(8)} BTC)`
      : net === "FAUCETPAY"
      ? `≈ ${conv.btc.toFixed(8)} BTC (${conv.sats.toLocaleString()} sats • $${conv.usd.toFixed(4)})`
      : `≈ $${conv.usd.toFixed(4)} USDT (${conv.sats.toLocaleString()} sats)`;
    $("cashoutMinLabel").textContent = state.firstCashoutDone ? `Min Cashout: 10,000 P ($0.10)` : `First Cashout: 5,000 P ($0.05)`;
    const pct = Math.min(100, Math.round((state.popCoins / minCoins) * 100));
    $("cashoutPct").textContent = pct >= 100 ? "READY" : `${pct}%`;
    $("cashoutBar").style.width = `${pct}%`;
    updateNetworkInputUI(net);

    const listEl = $("walletHistoryList");
    if (listEl) {
      listEl.innerHTML = state.history.length
        ? state.history.slice(0, 8).map((h) => {
            const hNet = h.network;
            const amt = Number(h.popcoins_spent || h.amount || 0);
            const c = convertPopCoins(amt, h.btc_usd || liveBtcUsd);
            const valHtml = hNet === "BTC-LN"
              ? `${c.sats.toLocaleString()} sats`
              : hNet === "FAUCETPAY"
              ? `${c.btc.toFixed(8)} BTC`
              : `$${c.usd.toFixed(4)} USDT`;
            const timeStr = h.created_at
              ? new Date(h.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
              : "Just now";
            const status = (h.status || "pending").toUpperCase();
            return `
            <li>
              <div class="rp-left">
                <span class="net-ico ${hNet === "USDT-BEP20" ? "usdt" : hNet === "BTC-LN" ? "btc" : "fp"}">${hNet === "USDT-BEP20" ? "₮" : hNet === "BTC-LN" ? "⚡" : "◈"}</span>
                <div><strong>${hNet}</strong><br/><small>${timeStr}${h.tx_hash ? " • " + h.tx_hash.slice(0, 8) + "..." : ""}</small></div>
              </div>
              <div class="rp-right"><strong>${valHtml}</strong><br/><small>${amt.toLocaleString()} P • ${status}</small></div>
            </li>`;
          }).join("")
        : `<li class="rp-empty">No cashout requests yet.</li>`;
    }
  }

  function renderQuestsModal() {
    if ($("pvVaultCoins")) $("pvVaultCoins").textContent = state.vaultCoins.toLocaleString();
    const msSun = Math.max(0, getNextSunday7PM() - new Date());
    const vDays = Math.floor(msSun / 86400000);
    const vHrs = Math.floor((msSun % 86400000) / 3600000);
    if ($("pvVaultTimer")) $("pvVaultTimer").textContent = `🔒 COLLECT IN ${vDays}d ${vHrs}h`;

    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    const msDay = Math.max(0, midnight - now);
    const dh = String(Math.floor(msDay / 3600000)).padStart(2, "0");
    const dm = String(Math.floor((msDay % 3600000) / 60000)).padStart(2, "0");
    const ds = String(Math.floor((msDay % 60000) / 1000)).padStart(2, "0");
    if ($("pvDailyTimer")) $("pvDailyTimer").textContent = `🕒 ${dh}H ${dm}M ${ds}S`;

    const sparks = Number(state.sparks || 0);
    $("modalSparksCount").textContent = sparks;
    const sparkPct = Math.min(100, Math.round((sparks / 550) * 100));
    if ($("pvSparkFillBar")) $("pvSparkFillBar").style.width = `${sparkPct}%`;
    const bonusPct = Math.round((getSparkMultiplier(sparks) - 1) * 100);
    if ($("pvSparkLevelPill")) $("pvSparkLevelPill").textContent = `+${bonusPct}% PopCoins`;
    const missed = Number(state.missedDays || 0);
    if ($("pvMissDayPill")) {
      $("pvMissDayPill").textContent = `🔥 ${missed} MISSED`;
    }

    const claimedList = Array.isArray(state.claimedQuestsToday) ? state.claimedQuestsToday : [];
    const quests = [
      { id: "q_streak", ico: "🔥", title: "Start your streak! (+12 P)", cur: Math.min(1, state.gamesToday), max: 1, vaultBonus: 12, sparkBonus: 1, action: "play" },
      { id: "q_1", ico: "🔥1", title: "Play 1 Game (+15 P)", cur: Math.min(1, state.gamesToday), max: 1, vaultBonus: 15, sparkBonus: 1, action: "play" },
      { id: "q_3", ico: "🔥5", title: "Play 3 Games (+25 P)", cur: Math.min(3, state.gamesToday), max: 3, vaultBonus: 25, sparkBonus: 5, action: "play" },
      { id: "q_spin", ico: "🎁", title: "Daily Bonus Spin", cur: Math.min(3, state.gamesToday), max: 3, vaultBonus: 0, sparkBonus: 0, action: state.gamesToday >= 3 && !state.dailySpinClaimed ? "spin" : (state.dailySpinClaimed ? "claimed" : "play") },
      { id: "q_7", ico: "🔥24", title: "Play 7 Games (+45 P)", cur: Math.min(7, state.gamesToday), max: 7, vaultBonus: 45, sparkBonus: 24, action: "play" },
    ];
    $("questList").innerHTML = quests
      .map((q) => {
        const pct = Math.min(100, Math.round((q.cur / q.max) * 100));
        const alreadyClaimed = claimedList.includes(q.id) || q.action === "claimed";
        const canClaim = q.vaultBonus > 0 && q.cur >= q.max && !alreadyClaimed;
        const btnAction = canClaim ? "claim" : (alreadyClaimed ? "done" : q.action);
        const btnLabel = canClaim ? `Claim +${q.vaultBonus}P` : alreadyClaimed ? "Claimed" : q.action === "spin" ? "Spin" : "Play";
        return `
        <li class="pv-quest-row">
          <div class="pv-q-ico">${q.ico}</div>
          <div class="pv-q-mid">
            <div class="pv-q-title">${q.title}</div>
            <div class="pv-q-bar-wrap">
              <div class="pv-q-track"><div class="pv-q-fill" style="width:${pct}%"></div></div>
              <span class="pv-q-frac">(${q.cur}/${q.max})</span>
            </div>
          </div>
          <button type="button" class="pv-q-btn ${alreadyClaimed || canClaim ? "done" : ""}" data-q-id="${q.id}" data-q-action="${btnAction}" ${alreadyClaimed ? "disabled" : ""}>${btnLabel}</button>
        </li>`;
      })
      .join("");

    $("questList").querySelectorAll("[data-q-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const act = btn.dataset.qAction;
        const qid = btn.dataset.qId;
        if (act === "claim") {
          const q = quests.find((x) => x.id === qid);
          if (!q || (state.claimedQuestsToday || []).includes(qid)) return;
          if (!Array.isArray(state.claimedQuestsToday)) state.claimedQuestsToday = [];
          state.claimedQuestsToday.push(qid);
          state.vaultCoins = (state.vaultCoins || 0) + q.vaultBonus;
          state.sparks = (state.sparks || 0) + q.sparkBonus;
          recordPointsEvent(`Quest Vault Bonus (${q.title.split(" (+")[0]})`, q.vaultBonus);
          saveState();
          renderHomeUI();
          renderQuestsModal();
          playWinSound();
          window.PopBackend?.syncProgress({ vaultDelta: q.vaultBonus, sparksDelta: q.sparkBonus });
          return;
        }
        if (act === "done") return;
        closeModal("questsModal");
        if (act === "spin") {
          $("dailyBonusBtn")?.click();
        } else {
          if (state.energy <= 0) { openModal("offerwallModal"); return; }
          showPreLevelModal(state.level);
        }
      });
    });
  }

  function addInboxMessage(id, title, body) {
    if (!Array.isArray(state.inbox)) state.inbox = [];
    if (id && state.inbox.some((m) => m.id === id)) return;
    const nowLabel = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    state.inbox.unshift({
      id: id || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      body,
      read: false,
      date: `Today ${nowLabel}`,
    });
    if (state.inbox.length > 40) state.inbox.length = 40;
    renderInboxBadge();
  }

  function recordPointsEvent(title, delta, inboxId = null) {
    if (!delta) return;
    state.pointsLog.unshift({
      title,
      delta,
      at: new Date().toISOString(),
    });
    if (state.pointsLog.length > 100) state.pointsLog.length = 100;
    const isEarn = delta > 0;
    const msgTitle = isEarn ? `${title} (+${delta.toLocaleString()} P)` : `${title} (${delta.toLocaleString()} P)`;
    const msgBody = isEarn
      ? `+${delta.toLocaleString()} PopCoins added to your balance.`
      : `${Math.abs(delta).toLocaleString()} PopCoins used from your balance.`;
    addInboxMessage(inboxId, msgTitle, msgBody);
  }

  let phFilterMode = "all"; // 'all' | 'earn' | 'spend'
  let phPage = 1;
  function renderPointsHistoryModal() {
    $("phTotalPoints").textContent = state.popCoins.toLocaleString();
    $("phFilterLabel").textContent = phFilterMode === "earn" ? "Earned (+)" : phFilterMode === "spend" ? "Cash Out (-)" : "Filters: All";
    const combined = state.pointsLog.length
      ? state.pointsLog
      : state.history.map((h) => ({ title: `Cash Out (${h.network})`, delta: -Number(h.popcoins_spent || h.amount || 0), at: h.created_at || new Date().toISOString() }));
    const filtered = combined.filter((item) =>
      phFilterMode === "earn" ? item.delta > 0 : phFilterMode === "spend" ? item.delta < 0 : true
    );
    const perPage = 8;
    const maxPage = Math.max(1, Math.ceil(filtered.length / perPage));
    phPage = Math.max(1, Math.min(maxPage, phPage));
    const slice = filtered.slice((phPage - 1) * perPage, phPage * perPage);
    $("phPageNum").textContent = phPage;
    $("phPrevBtn").disabled = phPage <= 1;
    $("phNextBtn").disabled = phPage >= maxPage;
    $("phActivityList").innerHTML = slice.length
      ? slice.map((item) => {
          const isPlus = item.delta > 0;
          const dt = new Date(item.at).toLocaleString([], { month: "long", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
          return `
          <li>
            <div class="ph-item-left">
              <span class="ph-item-ico ${isPlus ? "earn" : "spend"}">${isPlus ? "🪙" : "P"}</span>
              <div>
                <div class="ph-item-title">${item.title}</div>
                <div class="ph-item-date">${dt}</div>
              </div>
            </div>
            <div class="ph-item-amt ${isPlus ? "plus" : "minus"}">${isPlus ? "+" : ""}${item.delta.toLocaleString()}</div>
          </li>`;
        }).join("")
      : `<li class="ph-empty">No points activity yet. Play a level or claim a quest!</li>`;
  }

  function getNextSunday7PM(from = new Date()) {
    const d = new Date(from);
    const day = d.getDay(); // 0 = Sun
    let diffDays = (7 - day) % 7;
    if (diffDays === 0 && (d.getHours() > 19 || (d.getHours() === 19 && d.getMinutes() > 0))) diffDays = 7;
    const target = new Date(d);
    target.setDate(d.getDate() + diffDays);
    target.setHours(19, 0, 0, 0);
    return target;
  }

  function getCurrentWeekKey() {
    const endSun = getNextSunday7PM();
    return `${endSun.getFullYear()}-W${endSun.getMonth() + 1}-${endSun.getDate()}`;
  }

  function getCurrentMonthKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function ensureScoreboardPeriod() {
    const wk = getCurrentWeekKey();
    const mk = getCurrentMonthKey();
    if (state.weekKey && state.weekKey !== wk) state.weeklyPopScore = 0;
    if (state.monthKey && state.monthKey !== mk) state.monthlyPopScore = 0;
    state.weekKey = wk;
    state.monthKey = mk;
  }

  let sbActiveTab = "weekly";
  async function renderScoreboardModal() {
    ensureScoreboardPeriod();
    const isWeekly = sbActiveTab === "weekly";
    $("sbWeeklyTab").classList.toggle("active", isWeekly);
    $("sbMonthlyTab").classList.toggle("active", !isWeekly);

    const now = new Date();
    const targetDate = isWeekly ? getNextSunday7PM(now) : new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0);
    const msLeft = Math.max(0, targetDate - now);
    const d = Math.floor(msLeft / 86400000);
    const h = Math.floor((msLeft % 86400000) / 3600000);
    const m = Math.floor((msLeft % 3600000) / 60000);

    $("sbPoolTitle").textContent = isWeekly ? "Weekly Pool • Sunday 7:00 PM" : "Monthly Grand Pool • Top #1 Winner";
    $("sbCountdown").textContent = isWeekly ? `Sunday 7 PM in: ${d}d ${h}h ${m}m` : `Month End in: ${d}d ${h}h ${m}m`;
    $("sbPrizesLine").textContent = isWeekly ? "🥇 1,000 P • 🥈 500 P • 🥉 250 P" : "👑 1st Place Grand Prize: 50,000 PopCoins";

    const maskEmail = (em) => {
      if (!em || !em.includes("@")) return em || "player";
      const [l, d] = em.split("@");
      return `${l.slice(0, Math.min(2, l.length))}***@${d}`;
    };

    const byEmail = new Map();
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(`${STORAGE_KEY}__`)) continue;
      const emailKey = k.slice(`${STORAGE_KEY}__`.length);
      if (emailKey === "guest") continue;
      try {
        const s = JSON.parse(localStorage.getItem(k) || "{}");
        const score = isWeekly ? (s.weekKey === state.weekKey ? Number(s.weeklyPopScore || 0) : 0) : (s.monthKey === state.monthKey ? Number(s.monthlyPopScore || 0) : 0);
        byEmail.set(emailKey, {
          key: emailKey,
          sub: maskEmail(s.userEmail || emailKey),
          name: s.displayName || (s.userEmail || emailKey).split("@")[0],
          level: s.level || 1,
          score,
          isMe: false,
        });
      } catch { /* ignore */ }
    }
    if (state.userEmail) {
      const myKey = state.userEmail.toLowerCase();
      byEmail.set(myKey, {
        key: myKey,
        sub: maskEmail(state.userEmail),
        name: state.displayName || state.userEmail.split("@")[0],
        level: state.level || 1,
        score: isWeekly ? (state.weeklyPopScore || 0) : (state.monthlyPopScore || 0),
        isMe: true,
      });
    }
    const remote = await window.PopBackend?.fetchLeaderboard();
    if (Array.isArray(remote)) {
      remote.forEach((r, idx) => {
        const key = (r.masked_email || r.display_name || `remote-${idx}`).toLowerCase();
        const rScore = isWeekly
          ? (r.week_key === state.weekKey ? Number(r.weekly_pop_score || 0) : Number(r.weekly_pop_score ?? r.popcoins ?? 0))
          : (r.month_key === state.monthKey ? Number(r.monthly_pop_score || 0) : Number(r.monthly_pop_score ?? r.popcoins ?? 0));
        if (r.is_me && state.userEmail) return;
        if (!byEmail.has(key)) {
          byEmail.set(key, {
            key,
            sub: r.masked_email || maskEmail(r.email || "player"),
            name: r.display_name || (r.email ? r.email.split("@")[0] : "Player"),
            level: r.current_level || 1,
            score: rScore,
            isMe: Boolean(r.is_me),
          });
        }
      });
    }

    const rows = Array.from(byEmail.values()).sort((a, b) => b.score - a.score);
    const listEl = $("scoreboardList");
    listEl.innerHTML = rows.length
      ? rows.map((r, idx) => {
          const rank = idx + 1;
          const isMe = Boolean(r.isMe);
          const badge = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `#${rank}`;
          const prize = isWeekly
            ? (rank === 1 ? "Prize: 1,000 P" : rank === 2 ? "Prize: 500 P" : rank === 3 ? "Prize: 250 P" : "")
            : (rank === 1 ? "Grand Prize: 50,000 P" : "");
          return `
          <li class="${isMe ? "me" : ""} ${rank <= 3 ? "top" + rank : ""}">
            <div class="sb-left">
              <span class="sb-rank">${badge}</span>
              <div>
                <div class="sb-name">${escapeHtml(r.name)}${isMe ? " (YOU)" : ""}</div>
                <div class="sb-sub">${escapeHtml(r.sub)} • Lvl ${r.level}</div>
              </div>
            </div>
            <div class="sb-right">
              <div class="sb-score">${r.score.toLocaleString()} pts</div>
              ${prize ? `<div class="sb-prize-tag">${prize}</div>` : ""}
            </div>
          </li>`;
        }).join("")
      : `<li class="rp-empty">Sign in with Google or Email to join the Team ScoreBoard!</li>`;
  }

  function renderAccountModal() {
    const signedIn = Boolean(state.userEmail);
    $("accEmailLabel").textContent = signedIn ? state.userEmail : "Not signed in";
    $("accPointsVal").textContent = state.popCoins.toLocaleString();
    const gBtn = $("accGoogleBtn");
    const eBtn = $("accEmailBtn");
    gBtn.textContent = signedIn ? "Connected" : "Connect";
    gBtn.classList.toggle("connected", signedIn);
    eBtn.textContent = signedIn ? "Connected" : "Connect";
    eBtn.classList.toggle("connected", signedIn);
  }

  function renderProfileModal() {
    const signedIn = Boolean(state.userEmail);
    $("authSignedOutView").classList.toggle("hidden", signedIn || Boolean(window.PopAds?.isCrazyGames?.()));
    $("authSignedInView").classList.toggle("hidden", !signedIn);
    $("userEmailText").textContent = signedIn ? state.userEmail : "Tap to Sign In with Google / Email";
    $("profilePointsVal").textContent = state.popCoins.toLocaleString();
    const displayName = state.displayName || (signedIn ? state.userEmail.split("@")[0] : "PopCoins Player");
    const cleanHandle = (state.userHandle || displayName).toLowerCase().replace(/[^a-z0-9_]/g, "") || "popcoins";
    $("profileDisplayName").textContent = displayName;
    $("profileHandle").textContent = `@${cleanHandle}${state.bioNote ? " • " + state.bioNote : ""}`;
    $("profileMusicToggle").classList.toggle("on", Boolean(state.musicOn));
    $("toggleSoundBtn").classList.toggle("on", Boolean(state.soundOn));
  }

  function getEarnedStarsForLevel(score, cfg) {
    const pct = (score / Math.max(1, cfg?.targetScore || 1)) * 100;
    return pct >= 100 ? 3 : pct >= 66 ? 2 : pct >= 33 ? 1 : 0;
  }

  function renderGameHUD() {
    const cfg = state.levelConfig;
    $("gameLevelTitle").textContent = `LVL ${cfg.level}`;
    $("gameMoves").textContent = state.moves;
    $("gameScore").textContent = state.score.toLocaleString();
    $("gameShuffleCount").textContent = state.shuffles;
    $("gameShuffleBtn").disabled = state.shuffles <= 0;
    $("gameTargetIcon").textContent = cfg.icon;
    if (cfg.mode === "stars") {
      const earnedStars = getEarnedStarsForLevel(state.score, cfg);
      $("gameTargetText").textContent = `${Math.min(cfg.targetCount, earnedStars)}/${cfg.targetCount}`;
    } else {
      $("gameTargetText").textContent = `${Math.min(cfg.targetCount, state.targetProgress)}/${cfg.targetCount}`;
    }
    const starPct = Math.min(100, Math.round((state.score / cfg.targetScore) * 100));
    const barEl = $("gameProgressBar");
    barEl.style.clipPath = `inset(0 ${100 - starPct}% 0 0)`;
    barEl.style.webkitClipPath = `inset(0 ${100 - starPct}% 0 0)`;
    const newLit = starPct >= 100 ? 3 : starPct >= 66 ? 2 : starPct >= 33 ? 1 : 0;
    if (newLit > (state.litStarsCount || 0)) {
      playStarSound(newLit);
      window.PopAds?.vibrate("Light");
    }
    state.litStarsCount = newLit;
    $("star1").classList.toggle("lit", starPct >= 33);
    $("star2").classList.toggle("lit", starPct >= 66);
    $("star3").classList.toggle("lit", starPct >= 100);
    renderWeaponsBar();
  }

  function grantComboWeaponIfReady(scene) {
    const unlocked = getUnlockedWeaponsForLevel(state.level);
    const pool = Object.keys(unlocked).filter((k) => unlocked[k]);
    if (pool.length === 0) return;
    state.comboMeter++;
    if (state.comboMeter >= 3) {
      state.comboMeter = 0;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      state.weapons[pick] = (state.weapons[pick] || 0) + 1;
      if (scene) {
        const banner = scene.add.text(scene.scale.width / 2, 70, `+1 ${pick.toUpperCase()} WEAPON!`, {
          fontSize: "20px", fontStyle: "bold", color: "#fde047", stroke: "#7c2d12", strokeThickness: 5,
        }).setOrigin(0.5).setDepth(30);
        scene.tweens.add({ targets: banner, y: 40, alpha: 0, duration: 1100, onComplete: () => banner.destroy() });
      }
    }
  }

  // --- Phaser 3 Scene ---
  let phaserGame = null;
  let activeScene = null;

  class PopPuzzleScene extends Phaser.Scene {
    constructor() {
      super("PopPuzzleScene");
      this.busy = false;
      this.dragging = false;
      this.chain = [];
      this.tileContainers = [];
    }

    create() {
      activeScene = this;
      this.boardPx = Math.min(this.scale.width - 16, 368);
      this.cellSize = this.boardPx / GRID_SIZE;
      this.offsetX = (this.scale.width - this.boardPx) / 2;
      this.offsetY = (this.scale.height - this.boardPx) / 2;

      this.boardBg = this.add.graphics();
      this.lineGfx = this.add.graphics().setDepth(10);

      const pGfx = this.make.graphics({ x: 0, y: 0, add: false });
      pGfx.fillStyle(0xffffff, 1); pGfx.fillCircle(6, 6, 6);
      pGfx.generateTexture("sparkParticle", 12, 12);

      this.input.on("pointerdown", (ptr) => this.onPointerDown(ptr));
      this.input.on("pointermove", (ptr) => this.onPointerMove(ptr));
      this.input.on("pointerup", () => this.onPointerUp());
      this.drawGrid(true);
    }

    getCellAtPointer(ptr) {
      const c = Math.floor((ptr.x - this.offsetX) / this.cellSize);
      const r = Math.floor((ptr.y - this.offsetY) / this.cellSize);
      if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return null;
      return [r, c];
    }

    onPointerDown(ptr) {
      if (this.busy) return;
      const pos = this.getCellAtPointer(ptr);
      if (!pos) return;
      const [r, c] = pos;
      const cell = state.grid[r]?.[c];
      if (!cell || cell.blocked) return;

      // Armed Weapon Execution (Does NOT cost a move!)
      if (state.armedWeapon) {
        const w = state.armedWeapon;
        state.armedWeapon = null;
        state.weapons[w] = Math.max(0, (state.weapons[w] || 0) - 1);
        renderWeaponsBar();
        const initial = w === "rocket" ? getRocketBlastCells(r, c) : w === "bomb" ? getBombBlastCells(r, c) : [[r, c]];
        const { cells, chainCount } = expandPowerChain(state.grid, initial);
        this.busy = true;
        this.cameras.main.shake(160, 0.012);
        this.finishPop(cells, r, c, cell.type || 0, null, chainCount > 0 ? "⚡ MEGA CHAIN!" : `🔨 ${w.toUpperCase()}!`);
        return;
      }

      if (!isPlayableCoin(cell)) return;
      if (cell.power) {
        this.triggerPowerTile(r, c, cell.power, cell.type);
        return;
      }

      this.dragging = true;
      this.chain = [[r, c]];
      this.setTilePressed(r, c, true);
      this.drawChainLine();
      playLinkStepSound(1);
    }

    setTilePressed(r, c, pressed) {
      const cont = this.tileGrid?.[r]?.[c];
      if (!cont) return;
      const baseY = this.offsetY + (r + 0.5) * this.cellSize;
      this.tweens.killTweensOf(cont);
      this.tweens.add({
        targets: cont,
        scaleX: pressed ? 0.87 : 1,
        scaleY: pressed ? 0.87 : 1,
        y: pressed ? baseY + 3 : baseY,
        duration: 65,
        ease: "Quad.easeOut",
      });
    }

    onPointerMove(ptr) {
      if (!this.dragging || this.busy || !ptr.isDown) return;
      const pos = this.getCellAtPointer(ptr);
      if (!pos) return;
      const [r, c] = pos;
      const cell = state.grid[r]?.[c];
      if (!isPlayableCoin(cell)) return;

      const last = this.chain[this.chain.length - 1];
      if (last[0] === r && last[1] === c) return;

      if (this.chain.length >= 2) {
        const prev = this.chain[this.chain.length - 2];
        if (prev[0] === r && prev[1] === c) {
          const popped = this.chain.pop();
          this.setTilePressed(popped[0], popped[1], false);
          this.drawChainLine();
          return;
        }
      }

      const firstCell = state.grid[this.chain[0][0]][this.chain[0][1]];
      if (cell.type !== firstCell.type) return;
      if (!isAdjacent(last[0], last[1], r, c)) return;
      if (this.chain.some(([cr, cc]) => cr === r && cc === c)) return;

      this.chain.push([r, c]);
      this.setTilePressed(r, c, true);
      this.drawChainLine();
      playLinkStepSound(this.chain.length);
    }

    onPointerUp() {
      if (!this.dragging) return;
      this.dragging = false;
      this.lineGfx.clear();
      this.chain.forEach(([r, c]) => this.setTilePressed(r, c, false));

      if (this.chain.length < 3) {
        playTone(210, 0.06, "sine", 0.04);
        this.chain = [];
        return;
      }

      if (!state.tutorialDone) {
        state.tutorialDone = true;
        $("tutorialOverlay").classList.add("hidden");
        saveState();
      }
      const linked = [...this.chain];
      this.chain = [];
      this.resolveLinkedMatch(linked);
    }

    drawChainLine() {
      this.lineGfx.clear();
      if (this.chain.length === 0) return;
      this.lineGfx.lineStyle(8, 0xffffff, 0.92);
      this.lineGfx.beginPath();
      this.chain.forEach(([r, c], idx) => {
        const x = this.offsetX + (c + 0.5) * this.cellSize;
        const y = this.offsetY + (r + 0.5) * this.cellSize;
        if (idx === 0) this.lineGfx.moveTo(x, y);
        else this.lineGfx.lineTo(x, y);
      });
      this.lineGfx.strokePath();
    }

    triggerPowerTile(r, c, power, type) {
      this.busy = true;
      state.moves--;
      const { cells, chainCount } = expandPowerChain(state.grid, [[r, c]]);
      this.cameras.main.shake(power === "rocket" || power === "hyper" ? 200 : 140, 0.014);
      const badge = chainCount > 1 ? "🔥 MEGA CHAIN!" : power === "hyper" ? "🌈 HYPER ORB!" : power === "rocket" ? "🚀 ROW + COL!" : "💥 BOOM!";
      this.finishPop(cells, r, c, type, null, badge);
    }

    resolveLinkedMatch(linked) {
      this.busy = true;
      state.moves--;
      const [lastR, lastC] = linked[linked.length - 1];
      const baseType = state.grid[lastR][lastC].type;
      const spawnPower = getPowerSpawnForLength(linked.length);

      const initial = [...linked];
      linked.forEach(([r, c]) => {
        for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
          const nr = r + dr, nc = c + dc;
          const adj = state.grid[nr]?.[nc];
          if (adj && (adj.vault || adj.ice > 0 || adj.chain)) initial.push([nr, nc]);
        }
      });

      const { cells: allToPop, chainCount } = expandPowerChain(state.grid, initial);
      if (linked.length >= 5) {
        this.cameras.main.shake(120, 0.009);
        window.PopAds?.vibrate("Medium");
        grantComboWeaponIfReady(this);
      }

      const label = chainCount > 0 ? "🔥 CHAIN!" : spawnPower === "hyper" ? "🌈 HYPER!" : spawnPower === "rocket" ? "🚀 ROCKET!" : spawnPower === "bomb" ? "💥 BOMB!" : null;
      this.finishPop(allToPop, lastR, lastC, baseType, spawnPower ? [lastR, lastC, baseType, spawnPower] : null, label);
    }

    finishPop(toPop, fxR, fxC, colorType, spawnSpec, badgeText) {
      const cfg = state.levelConfig;
      const mult = getSparkMultiplier(state.sparks) * ((state.mult2xLeft || 0) > 0 ? 2 : 1);
      const gainedScore = toPop.length * 25 + (toPop.length >= 5 ? toPop.length * 10 : 0);
      const gainedCoins = Math.max(2, Math.round(toPop.length * 1.5 * mult));
      state.score += gainedScore;
      state.popCoins += gainedCoins;

      playPopSound(toPop.length);

      const tapX = this.offsetX + (fxC + 0.5) * this.cellSize;
      const tapY = this.offsetY + (fxR + 0.5) * this.cellSize;
      const emitter = this.add.particles(tapX, tapY, "sparkParticle", {
        speed: { min: 70, max: 200 }, scale: { start: 1, end: 0 }, lifespan: 400,
        tint: TILE_TYPES[colorType].color, emitting: false,
      });
      emitter.explode(Math.min(28, toPop.length * 4));

      const floatTxt = this.add.text(tapX, tapY - 10, badgeText ? `${badgeText} +${gainedCoins} P` : `+${gainedCoins} P`, {
        fontSize: "18px", fontStyle: "bold", color: "#ffffff", stroke: "#b45309", strokeThickness: 5,
      }).setOrigin(0.5).setDepth(20);
      this.tweens.add({ targets: floatTxt, y: tapY - 60, alpha: 0, duration: 700, onComplete: () => floatTxt.destroy() });

      const hadPowerBlast = Boolean(badgeText && (badgeText.includes("BOOM") || badgeText.includes("ROW") || badgeText.includes("HYPER") || badgeText.includes("CHAIN")));
      this.time.delayedCall(140, () => {
        for (const [pr, pc] of toPop) {
          const cell = state.grid[pr][pc];
          if (!cell || cell.blocked || cell.diamond) continue;
          if (cell.clam) {
            if (hadPowerBlast) { cell.clam = false; }
            continue;
          }
          if (cell.chain) {
            cell.chain = false;
            continue;
          }
          if (cell.vault) {
            if (cell.shield > 1) { cell.shield--; continue; }
            state.grid[pr][pc] = null;
            if (cfg.mode === "vaults") state.targetProgress++;
          } else if (cell.ice > 0) {
            cell.ice--;
            if (cell.ice === 0 && cfg.mode === "ice") state.targetProgress++;
          } else {
            if (cfg.mode === "collect" && cell.type === cfg.collectType) state.targetProgress++;
            state.grid[pr][pc] = null;
          }
        }
        if (spawnSpec) {
          const [sr, sc, sType, sPower] = spawnSpec;
          state.grid[sr][sc] = createRandomTile(sType, sPower);
        }
        const dropped = applyGravityAndRefill(state.grid);
        if (cfg.mode === "diamonds") state.targetProgress += dropped;

        // Zone 4-7 Dynamic After-Move Mechanics
        applyZonePostMoveEffects(cfg);

        this.drawGrid(true);
        this.busy = false;
        saveState();
        renderGameHUD();
        renderHomeUI();
        checkLevelEnd();
      });
    }

    drawGrid(animateDrop = false) {
      const cfg = state.levelConfig || getLevelConfig(state.level);
      const zone = cfg.zone || 1;
      const th = ZONE_BOARD_THEMES[zone] || ZONE_BOARD_THEMES[1];

      this.boardBg.clear();
      this.tileContainers.forEach((c) => c && c.destroy());
      this.tileContainers = [];
      this.tileGrid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));

      // 3D Outer Beveled Frame around active cells (supports shaped boards cleanly!)
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const cell = state.grid[r][c];
          if (!cell || cell.blocked) continue;
          const cx = this.offsetX + c * this.cellSize;
          const cy = this.offsetY + r * this.cellSize;
          // 3D drop shadow + outer rim behind active cell
          this.boardBg.fillStyle(0x000000, 0.25);
          this.boardBg.fillRoundedRect(cx - 6, cy - 2, this.cellSize + 12, this.cellSize + 14, 12);
          this.boardBg.fillStyle(th.depth, 1);
          this.boardBg.fillRoundedRect(cx - 6, cy - 5, this.cellSize + 12, this.cellSize + 12, 12);
          this.boardBg.fillStyle(th.frame, 1);
          this.boardBg.fillRoundedRect(cx - 5, cy - 6, this.cellSize + 10, this.cellSize + 10, 11);
          this.boardBg.lineStyle(2, th.rim, 0.95);
          this.boardBg.strokeRoundedRect(cx - 5, cy - 6, this.cellSize + 10, this.cellSize + 10, 11);
        }
      }

      // Inner 3D Recessed Checkerboard Tiles
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const cell = state.grid[r][c];
          if (!cell || cell.blocked) continue;
          const cx = this.offsetX + c * this.cellSize;
          const cy = this.offsetY + r * this.cellSize;
          const tileCol = (r + c) % 2 === 0 ? th.c1 : th.c2;
          this.boardBg.fillStyle(tileCol, 0.98);
          this.boardBg.fillRoundedRect(cx + 1, cy + 1, this.cellSize - 2, this.cellSize - 2, 6);
          this.boardBg.lineStyle(1, th.inner, 0.22);
          this.boardBg.strokeRoundedRect(cx + 1, cy + 1, this.cellSize - 2, this.cellSize - 2, 6);
        }
      }

      // Zone 6: Cyber Neon Laser Crossbars | Zone 7: Celestial Portals
      if (zone === 6) {
        const midX = this.offsetX + this.boardPx / 2;
        const midY = this.offsetY + this.boardPx / 2;
        this.boardBg.lineStyle(4, 0xec4899, 0.75);
        this.boardBg.lineBetween(midX, this.offsetY, midX, this.offsetY + this.boardPx);
        this.boardBg.lineStyle(4, 0x22d3ee, 0.75);
        this.boardBg.lineBetween(this.offsetX, midY, this.offsetX + this.boardPx, midY);
      } else if (zone === 7) {
        this.boardBg.lineStyle(3, 0x38bdf8, 0.8);
        this.boardBg.strokeCircle(this.offsetX + this.cellSize * 0.5, this.offsetY + this.cellSize * 0.5, this.cellSize * 0.46);
        this.boardBg.lineStyle(3, 0xc084fc, 0.8);
        this.boardBg.strokeCircle(this.offsetX + (GRID_SIZE - 0.5) * this.cellSize, this.offsetY + (GRID_SIZE - 0.5) * this.cellSize, this.cellSize * 0.46);
      }

      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const cell = state.grid[r][c];
          if (!cell || cell.blocked) continue;

          const x = this.offsetX + (c + 0.5) * this.cellSize;
          const y = this.offsetY + (r + 0.5) * this.cellSize;
          const radius = this.cellSize * 0.41;
          const container = this.add.container(x, animateDrop ? y - 34 : y);
          const gfx = this.add.graphics();

          if (cell.vault) {
            gfx.fillStyle(0x000000, 0.35);
            gfx.fillRoundedRect(-radius, -radius + 3, radius * 2, radius * 2, 9);
            gfx.fillStyle(cell.shield > 1 ? 0x334155 : 0x475569, 1);
            gfx.fillRoundedRect(-radius, -radius, radius * 2, radius * 2, 9);
            gfx.lineStyle(2.5, 0xfbbf24, 0.9);
            gfx.strokeRoundedRect(-radius, -radius, radius * 2, radius * 2, 9);
            container.add([gfx, this.add.text(0, 0, cell.shield > 1 ? "🛡️" : "🔒", { fontSize: `${Math.round(this.cellSize * 0.5)}px` }).setOrigin(0.5)]);
          } else if (cell.clam) {
            gfx.fillStyle(0x000000, 0.3);
            gfx.fillRoundedRect(-radius, -radius + 3, radius * 2, radius * 2, 11);
            gfx.fillStyle(0x0284c7, 0.9);
            gfx.fillRoundedRect(-radius, -radius, radius * 2, radius * 2, 11);
            gfx.lineStyle(2, 0xbae6fd, 0.9);
            gfx.strokeRoundedRect(-radius, -radius, radius * 2, radius * 2, 11);
            container.add([gfx, this.add.text(0, 0, "🐚", { fontSize: `${Math.round(this.cellSize * 0.5)}px` }).setOrigin(0.5)]);
          } else if (cell.diamond) {
            gfx.fillStyle(0x38bdf8, 0.35);
            gfx.fillCircle(0, 2, radius);
            container.add([gfx, this.add.text(0, 0, "💎", { fontSize: `${Math.round(this.cellSize * 0.54)}px` }).setOrigin(0.5)]);
          } else {
            const info = TILE_TYPES[cell.type];
            if (info.isGem && !cell.power) {
              // 3D Beveled Rotated Ruby Diamond Gem (like zone1 level.png!)
              const s = radius * 1.25;
              const drawDiamond = (ox, oy, sz, col, alpha = 1) => {
                gfx.fillStyle(col, alpha);
                gfx.beginPath();
                gfx.moveTo(ox, oy - sz);
                gfx.lineTo(ox + sz, oy);
                gfx.lineTo(ox, oy + sz);
                gfx.lineTo(ox - sz, oy);
                gfx.closePath();
                gfx.fillPath();
              };
              drawDiamond(0, 3.5, s, 0x000000, 0.32);
              drawDiamond(0, 2, s, info.rim, 1);
              drawDiamond(0, 0, s, info.color, 1);
              drawDiamond(0, -1, s * 0.72, info.hi, 0.38);
              gfx.lineStyle(2, info.hi, 0.85);
              gfx.beginPath();
              gfx.moveTo(0, -s); gfx.lineTo(s, 0); gfx.lineTo(0, s); gfx.lineTo(-s, 0); gfx.closePath();
              gfx.strokePath();
            } else {
              // 3D Glossy Beveled Coin (like zone1 level.png!)
              gfx.fillStyle(0x000000, 0.32);
              gfx.fillCircle(0, 3.5, radius);
              gfx.fillStyle(info.rim, 1);
              gfx.fillCircle(0, 2.2, radius);
              gfx.fillStyle(info.color, 1);
              gfx.fillCircle(0, 0, radius);
              // Inner recessed 3D ring
              gfx.lineStyle(2, info.rim, 0.75);
              gfx.strokeCircle(0, 0, radius * 0.78);
              // Top glossy specular highlight
              gfx.fillStyle(0xffffff, 0.32);
              gfx.fillEllipse(0, -radius * 0.42, radius * 1.15, radius * 0.48);
              // Outer rim shine
              gfx.lineStyle(2, cell.chain ? 0xcbd5e1 : cell.ice > 0 ? 0xbae6fd : cell.power ? 0xfef08a : info.hi, 0.92);
              gfx.strokeCircle(0, 0, radius);
            }
            const icon = cell.power === "hyper" ? "🌈" : cell.power === "rocket" ? "🚀" : cell.power === "bomb" ? "💥" : info.symbol;
            container.add([gfx, this.add.text(0, 0, icon, {
              fontSize: `${Math.round(this.cellSize * 0.45)}px`,
              fontStyle: "bold",
              color: "#ffffff",
              stroke: `#${info.rim.toString(16).padStart(6, "0")}`,
              strokeThickness: 3,
              shadow: { offsetX: 0, offsetY: 2, color: "rgba(0,0,0,0.45)", blur: 2, fill: true },
            }).setOrigin(0.5)]);
            if (cell.ice > 0) {
              container.add(this.add.text(radius * 0.55, -radius * 0.55, cell.ice === 2 ? "❄️" : "💧", { fontSize: "12px" }).setOrigin(0.5));
            }
            if (cell.chain) {
              container.add(this.add.text(-radius * 0.55, -radius * 0.55, "⛓️", { fontSize: "12px" }).setOrigin(0.5));
            }
            if (cell.tickBomb > 0) {
              container.add(this.add.text(0, radius * 0.52, `💣${cell.tickBomb}`, { fontSize: "11px", fontStyle: "bold", color: "#fef08a", stroke: "#7f1d1d", strokeThickness: 3 }).setOrigin(0.5));
            }
            if (cell.chameleon) {
              container.add(this.add.text(radius * 0.55, radius * 0.52, "🦎", { fontSize: "11px" }).setOrigin(0.5));
            }
          }
          if (animateDrop) this.tweens.add({ targets: container, y, duration: 220, ease: "Bounce.easeOut" });
          this.tileGrid[r][c] = container;
          this.tileContainers.push(container);
        }
      }
    }
  }

  // Profit-safe dynamic reward algorithm (1,000 P = $0.01 USDT):
  // - Full ad watched: higher tier (105..240 P) keeping >=60% margin vs ad eCPM
  // - Skipped / no ad: safe retention floor (40..95 P) so payouts never exceed revenue
  // - Always scales with gameplay performance & changes every round via rewardNonce
  function computeDynamicNextReward(cfg) {
    const zone = cfg.zone || 1;
    const perf = Math.max(0.75, Math.min(1.35, state.lastGameplayPerf || 1.0));
    const rng = seededRand((cfg.level * 131) + (state.rewardNonce * 977) + (state.gamesToday * 37));
    const consMult = getConsistentMultiplier();
    if (consMult === 3) {
      // At 3X multiplier, keep base smaller (e.g. ~40) so 40 * 3 = 120 PopCoins
      const base3 = 36 + Math.min(14, zone * 2);
      const jitter3 = Math.floor(rng() * 7) - 2;
      return Math.max(35, Math.min(55, Math.round(base3 * Math.min(1.15, perf) + jitter3)));
    }
    if (consMult === 2) {
      const base2 = 44 + Math.min(18, zone * 3);
      const jitter2 = Math.floor(rng() * 9) - 3;
      return Math.max(40, Math.min(70, Math.round(base2 * Math.min(1.18, perf) + jitter2)));
    }
    if (state.lastAdFullWatched) {
      const base = 115 + Math.min(45, zone * 7);
      const jitter = Math.floor(rng() * 23) - 8; // -8..+14
      return Math.max(105, Math.min(240, Math.round(base * perf + jitter)));
    }
    const base = 48 + Math.min(24, zone * 4);
    const jitter = Math.floor(rng() * 14) - 5; // -5..+8
    return Math.max(40, Math.min(95, Math.round(base * Math.min(1.25, perf) + jitter)));
  }

  function showPreLevelModal(lvl) {
    closeModal("resultModal");
    closeModal("pauseModal");
    const cfg = getLevelConfig(lvl);
    cfg.nextReward = computeDynamicNextReward(cfg);
    state.levelConfig = cfg;
    $("preNextReward").textContent = cfg.nextReward;
    $("preLevelTitle").textContent = cfg.zoneName ? `LVL ${cfg.level} • ${cfg.zoneName}` : `LEVEL ${cfg.level}`;
    $("preTargetDesc").textContent = cfg.desc;
    $("preTargetIcon").textContent = cfg.icon;
    $("preTargetCount").textContent = cfg.targetCount;
    openModal("preLevelModal");
  }

  let levelTimerInterval = null;
  function stopLevelTimer() {
    if (levelTimerInterval) { clearInterval(levelTimerInterval); levelTimerInterval = null; }
  }
  function startLevelTimer(cfg) {
    stopLevelTimer();
    const pill = $("gameTimerPill");
    if (!cfg.timerMode || !cfg.timerSec) { pill.classList.add("hidden"); return; }
    state.timeLeft = cfg.timerSec;
    pill.classList.remove("hidden");
    pill.classList.toggle("rush", cfg.timerMode === "rush");
    pill.textContent = cfg.timerMode === "rush" ? `⏱️ ${state.timeLeft}s` : `⚡ Bonus ${state.timeLeft}s`;
    levelTimerInterval = setInterval(() => {
      if ($("gameScreen").classList.contains("hidden")) { stopLevelTimer(); return; }
      state.timeLeft = Math.max(0, state.timeLeft - 1);
      pill.textContent = cfg.timerMode === "rush" ? `⏱️ ${state.timeLeft}s` : `⚡ Bonus ${state.timeLeft}s`;
      if (state.timeLeft === 0) {
        stopLevelTimer();
        if (cfg.timerMode === "rush") {
          state.moves = 0;
          checkLevelEnd();
        } else {
          pill.textContent = "Bonus Ended";
        }
      }
    }, 1000);
  }

  function playHeartbeatSound() {
    playTone(85, 0.12, "sine", 0.16);
    setTimeout(() => playTone(75, 0.16, "sine", 0.14), 160);
  }

  function applyZonePostMoveEffects(cfg) {
    if (cfg.quicksand) {
      const pool = [];
      for (let r = 0; r < GRID_SIZE; r++) for (let c = 0; c < GRID_SIZE; c++) if (isPlayableCoin(state.grid[r][c]) && !state.grid[r][c].ice) pool.push([r, c]);
      if (pool.length >= 2) {
        const i = Math.floor(Math.random() * pool.length);
        let j = Math.floor(Math.random() * pool.length);
        if (j === i) j = (i + 1) % pool.length;
        const [r1, c1] = pool[i], [r2, c2] = pool[j];
        [state.grid[r1][c1], state.grid[r2][c2]] = [state.grid[r2][c2], state.grid[r1][c1]];
      }
    }
    if (cfg.windGust && state.moves % 4 === 0) {
      const r = 1 + Math.floor(Math.random() * (GRID_SIZE - 2));
      const cols = [];
      for (let c = 0; c < GRID_SIZE; c++) if (isPlayableCoin(state.grid[r][c])) cols.push(c);
      if (cols.length >= 2) {
        const first = state.grid[r][cols[0]];
        for (let k = 0; k < cols.length - 1; k++) state.grid[r][cols[k]] = state.grid[r][cols[k + 1]];
        state.grid[r][cols[cols.length - 1]] = first;
      }
    }
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = state.grid[r][c];
        if (!cell) continue;
        if (cell.chameleon) cell.type = (cell.type + 1) % TILE_TYPES.length;
        if (cell.tickBomb > 0) {
          cell.tickBomb--;
          if (cell.tickBomb === 0) {
            state.moves = Math.max(0, state.moves - 2);
            cell.tickBomb = 0;
          }
        }
      }
    }
  }

  function launchCurrentLevel() {
    closeModal("preLevelModal");
    closeModal("resultModal");
    closeModal("pauseModal");
    const cfg = state.levelConfig || getLevelConfig(state.level);
    state.levelConfig = cfg;
    state.score = 0;
    state.targetProgress = 0;
    state.litStarsCount = 0;
    state.nearMissShown = false;
    state.moves = cfg.moves;
    state.shuffles = 2;
    state.armedWeapon = null;
    state.grid = buildGridForConfig(cfg);

    $("homeScreen").classList.add("hidden");
    const gameScreenEl = $("gameScreen");
    gameScreenEl.classList.remove("near-miss-pulse");
    $("nearMissBanner").classList.add("hidden");
    gameScreenEl.style.backgroundImage = `url("assets/zones/zone${cfg.zone || 1}.png")`;
    gameScreenEl.style.backgroundSize = "cover";
    gameScreenEl.style.backgroundPosition = "center center";
    gameScreenEl.classList.remove("hidden");
    $("tutorialOverlay").classList.toggle("hidden", state.tutorialDone || cfg.level !== 1);
    renderGameHUD();
    startLevelTimer(cfg);
    window.PopAds?.gameplayStart?.();

    if (phaserGame) {
      if (activeScene) activeScene.drawGrid(true);
      return;
    }
    if (typeof Phaser === "undefined") {
      $("phaserContainer").innerHTML = `<p style="color:#fff;text-align:center;padding:20px;">Phaser 3 CDN offline — connect internet once to load WebGL engine.</p>`;
      return;
    }
    const container = $("phaserContainer");
    phaserGame = new Phaser.Game({
      type: Phaser.AUTO, parent: "phaserContainer",
      width: Math.min(container.clientWidth || 380, 400),
      height: Math.min(container.clientHeight || 400, 420),
      transparent: true, scene: [PopPuzzleScene],
    });
  }

  function checkLevelEnd() {
    const cfg = state.levelConfig;
    const earnedBefore = getEarnedStarsForLevel(state.score, cfg);
    const won = cfg.mode === "stars" ? earnedBefore >= cfg.targetCount : state.targetProgress >= cfg.targetCount;

    if (won) {
      stopLevelTimer();
      window.PopAds?.gameplayStop?.();
      window.PopAds?.happytime?.();
      $("gameScreen").classList.remove("near-miss-pulse");
      $("nearMissBanner").classList.add("hidden");

      // Convert remaining moves into Bomb/Rocket fireworks & bonus score!
      const leftoverMoves = Math.max(0, state.moves);
      let fireworksDelay = 0;
      if (leftoverMoves > 0 && activeScene) {
        activeScene.busy = true;
        const candidates = [];
        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const cell = state.grid[r]?.[c];
            if (isPlayableCoin(cell) && !cell.power && !cell.ice) candidates.push([r, c]);
          }
        }
        const convertCount = Math.min(leftoverMoves, 5, candidates.length);
        for (let i = 0; i < convertCount; i++) {
          const idx = Math.floor(Math.random() * candidates.length);
          const [rr, cc] = candidates.splice(idx, 1)[0];
          state.grid[rr][cc].power = i % 2 === 0 ? "bomb" : "rocket";
        }
        const bonusScore = leftoverMoves * 45;
        state.score += bonusScore;
        state.moves = 0;
        activeScene.drawGrid(false);
        renderGameHUD();
        playPopSound(6);
        const fx = activeScene.add.text(activeScene.scale.width / 2, activeScene.scale.height * 0.45, `🚀 BONUS FIREWORKS! +${bonusScore}`, {
          fontSize: "20px", fontStyle: "bold", color: "#fde047", stroke: "#7c2d12", strokeThickness: 5,
        }).setOrigin(0.5).setDepth(35);
        activeScene.tweens.add({ targets: fx, y: fx.y - 38, alpha: 0, duration: 750, onComplete: () => fx.destroy() });
        fireworksDelay = 650;
      }

      const leftoverBonus = leftoverMoves * 15; // Leftover Moves Fireworks Bonus!
      const timeBonus = cfg.timerMode === "bonus" && state.timeLeft > 0 ? 1.25 : 1;
      const superMult = cfg.isSuperReward ? 1.4 : 1;
      const consMult = getConsistentMultiplier();
      const reward = Math.round((cfg.nextReward + leftoverBonus) * getSparkMultiplier(state.sparks) * timeBonus * superMult * consMult);
      const vaultCut = Math.max(5, Math.round(reward * 0.1));
      ensureScoreboardPeriod();
      state.weeklyPopScore = (state.weeklyPopScore || 0) + state.score;
      state.monthlyPopScore = (state.monthlyPopScore || 0) + state.score;
      state.popCoins += reward;
      state.vaultCoins += vaultCut;
      recordPointsEvent(`Level ${cfg.level} Reward`, reward);
      if (state.userEmail) {
        state.gamesToday++;
        state.missedDays = 0;
        if (state.mult2xLeft > 0) state.mult2xLeft--;
        if (state.gamesToday >= 5 && !state.mult2xGrantedToday) {
          state.mult2xLeft = 3;
          state.mult2xGrantedToday = true;
        }
        state.sparks += 2;
      }
      state.level++; // Advance to NEXT level!
      state.lastGameplayPerf = Math.min(1.35, 1.0 + leftoverMoves * 0.06 + (state.score / Math.max(1, cfg.targetScore)) * 0.15);
      state.rewardNonce++;

      // Weapon Unlock & Milestone Gifts!
      let weaponMsg = "";
      if (state.level === WEAPON_UNLOCKS.hammer) { state.weapons.hammer += 2; weaponMsg = " • +2 Hammer 🔨!"; }
      else if (state.level === WEAPON_UNLOCKS.bomb) { state.weapons.bomb += 2; weaponMsg = " • +2 Bomb 💣!"; }
      else if (state.level === WEAPON_UNLOCKS.rocket) { state.weapons.rocket += 1; weaponMsg = " • +1 Rocket 🚀!"; }
      else if (state.level % 5 === 0) { state.weapons.hammer += 1; weaponMsg = " • +1 Hammer 🔨!"; }

      saveState();
      renderHomeUI();
      playWinSound();
      window.PopBackend?.syncProgress({
        popcoinsDelta: reward,
        vaultDelta: vaultCut,
        scoreDelta: state.score,
        energy: state.energy,
        sparksDelta: 2,
        level: state.level,
        weekKey: state.weekKey,
        monthKey: state.monthKey,
      }).then((srv) => {
        if (srv && typeof srv.popcoins === "number") {
          state.popCoins = srv.popcoins;
          state.vaultCoins = srv.vault_coins ?? state.vaultCoins;
          saveState();
          renderHomeUI();
        }
      });

      const earnedStars = getEarnedStarsForLevel(state.score, cfg);
      const showWinPopup = () => {
        if (activeScene) activeScene.busy = false;
        $("resultWinCard").classList.remove("hidden");
        $("resultLossCard").classList.add("hidden");
        ["winStar1", "winStar2", "winStar3"].forEach((id, idx) => {
          $(id).src = idx < earnedStars ? "assets/icons_clean/hud_star_3d.png" : "assets/icons_clean/hud_star_grey_3d.png";
        });
        $("winCoinsText").textContent = `+${reward} PopCoins${weaponMsg}`;
        $("winScoreText").textContent = `Score: ${state.score.toLocaleString()}`;
        const dblBtn = $("winDoubleAdBtn");
        if (dblBtn) {
          dblBtn.disabled = false;
          dblBtn.textContent = "🎬 2X COINS (WATCH AD)";
          dblBtn.onclick = () => {
            window.PopAds?.showRewardedAd(() => {
              dblBtn.disabled = true;
              dblBtn.textContent = "✅ 2X BONUS CLAIMED!";
              state.popCoins += reward;
              recordPointsEvent(`2X Win Bonus (Lvl ${cfg.level})`, reward);
              $("winCoinsText").textContent = `+${reward * 2} PopCoins${weaponMsg}`;
              saveState();
              renderHomeUI();
              playWinSound();
              window.PopBackend?.syncProgress({ popcoinsDelta: reward });
            });
          };
        }
        $("winNextBtn").onclick = async () => {
          if (state.energy <= 0) { showHomeScreen(); return; }
          const watched = await window.PopAds?.showInterstitialAd();
          if (watched) state.lastAdFullWatched = true;
          state.rewardNonce++;
          saveState();
          showPreLevelModal(state.level);
        };
        $("winMenuBtn").onclick = showHomeScreen;
        openModal("resultModal");
      };
      if (fireworksDelay > 0) setTimeout(showWinPopup, fireworksDelay);
      else showWinPopup();
    } else if (state.moves === 1 && !state.nearMissShown) {
      state.nearMissShown = true;
      $("gameScreen").classList.add("near-miss-pulse");
      $("nearMissBanner").classList.remove("hidden");
      playHeartbeatSound();
    } else if (state.moves <= 0) {
      stopLevelTimer();
      $("gameScreen").classList.remove("near-miss-pulse");
      $("nearMissBanner").classList.add("hidden");
      // Strict LOSS: keep SAME level (do NOT increment state.level)
      const curProg = cfg.mode === "stars"
        ? Math.min(cfg.targetCount, getEarnedStarsForLevel(state.score, cfg))
        : Math.min(cfg.targetCount, state.targetProgress);
      const progressRatio = cfg.mode === "stars"
        ? Math.min(1, state.score / Math.max(1, cfg.targetScore))
        : Math.min(1, curProg / Math.max(1, cfg.targetCount));
      ensureScoreboardPeriod();
      state.weeklyPopScore = (state.weeklyPopScore || 0) + state.score;
      state.monthlyPopScore = (state.monthlyPopScore || 0) + state.score;
      if (state.userEmail) {
        state.gamesToday++;
        state.missedDays = 0;
        if (state.gamesToday >= 5 && !state.mult2xGrantedToday) {
          state.mult2xLeft = 3;
          state.mult2xGrantedToday = true;
        }
      }
      state.lastGameplayPerf = Math.max(0.75, Math.min(1.15, 0.75 + progressRatio * 0.4));
      state.rewardNonce++;
      saveState();
      renderHomeUI();
      playTone(220, 0.18, "triangle", 0.07);
      setTimeout(() => playTone(165, 0.24, "sine", 0.06), 110);
      window.PopBackend?.syncProgress({
        scoreDelta: state.score,
        weekKey: state.weekKey,
        monthKey: state.monthKey,
      });

      $("resultWinCard").classList.add("hidden");
      $("resultLossCard").classList.remove("hidden");
      $("lossTargetIcon").textContent = cfg.icon;
      $("lossTargetText").textContent = `Target Missed: ${curProg}/${cfg.targetCount}`;
      $("lossRetryBtn").onclick = async () => {
        if (state.energy <= 0) { showHomeScreen(); return; }
        const watched = await window.PopAds?.showInterstitialAd();
        state.lastAdFullWatched = Boolean(watched);
        state.rewardNonce++;
        saveState();
        showPreLevelModal(cfg.level); // Retry SAME level!
      };
      $("lossMenuBtn").onclick = showHomeScreen;
      openModal("resultModal");
    }
  }

  function showHomeScreen() {
    window.PopAds?.gameplayStop?.();
    closeModal("resultModal");
    closeModal("pauseModal");
    closeModal("preLevelModal");
    $("gameScreen").classList.add("hidden");
    $("homeScreen").classList.remove("hidden");
    renderHomeUI();
  }

  // --- Listeners ---
  $("playGameBtn").addEventListener("click", () => {
    if (state.energy <= 0) { openModal("offerwallModal"); return; }
    showPreLevelModal(state.level);
  });
  $("preLevelPlayBtn").addEventListener("click", () => {
    if (state.energy <= 0) { closeModal("preLevelModal"); openModal("offerwallModal"); return; }
    playStartSound();
    if (state.musicOn) startBgMusic();
    state.lastAdFullWatched = false;
    if (state.levelConfig) {
      state.levelConfig.nextReward = computeDynamicNextReward(state.levelConfig);
    }
    state.energy--; saveState(); renderHomeUI(); launchCurrentLevel();
    window.PopBackend?.syncProgress({ energy: state.energy });
  });
  $("preLevelCloseBtn").addEventListener("click", () => closeModal("preLevelModal"));

  function grantNearMissMoves() {
    state.moves += 3;
    $("gameScreen").classList.remove("near-miss-pulse");
    $("nearMissBanner").classList.add("hidden");
    saveState();
    renderGameHUD();
    playWinSound();
  }
  $("nearMissAdBtn").addEventListener("click", () => {
    window.PopAds?.showRewardedAd(() => {
      state.lastAdFullWatched = true;
      grantNearMissMoves();
    });
  });
  $("nearMissCoinBtn").addEventListener("click", () => {
    if (state.popCoins < 50) return;
    state.popCoins -= 50;
    recordPointsEvent("Near-Miss +3 Moves", -50);
    renderHomeUI();
    grantNearMissMoves();
    window.PopBackend?.syncProgress({ popcoinsDelta: -50 });
  });

  // Weapons Dock listeners
  ["hammer", "bomb", "rocket"].forEach((w) => {
    const id = w === "hammer" ? "weaponHammerBtn" : w === "bomb" ? "weaponBombBtn" : "weaponRocketBtn";
    $(id).addEventListener("click", () => {
      if ((state.weapons[w] || 0) <= 0) return;
      state.armedWeapon = state.armedWeapon === w ? null : w;
      renderWeaponsBar();
    });
  });

  // Daily Spin Wheel
  $("dailyBonusBtn").addEventListener("click", () => {
    if (state.gamesToday < 3 || state.dailySpinClaimed) {
      renderQuestsModal();
      openModal("questsModal");
      return;
    }
    $("spinResultText").textContent = "";
    $("spinNowBtn").disabled = false;
    $("spinWheelBox").style.transform = "rotate(0deg)";
    openModal("spinModal");
  });

  $("spinNowBtn").addEventListener("click", () => {
    $("spinNowBtn").disabled = true;
    $("spinWheelBox").style.transform = `rotate(${720 + Math.floor(Math.random() * 360)}deg)`;
    setTimeout(async () => {
      const prizes = [
        { label: "+150 PopCoins!", coins: 150, fn: () => { state.popCoins += 150; } },
        { label: "+300 PopCoins!", coins: 300, fn: () => { state.popCoins += 300; } },
        { label: "+1 Hammer 🔨!", coins: 0, fn: () => { state.weapons.hammer += 1; } },
      ];
      const win = prizes[Math.floor(Math.random() * prizes.length)];
      if (window.PopBackend?.isConfigured() && state.userEmail) {
        const res = await window.PopBackend.claimDailySpin(win.coins);
        if (res && res.ok === false) {
          state.dailySpinClaimed = true;
          saveState();
          renderHomeUI();
          $("spinResultText").textContent = res.reason || "Already spun today!";
          return;
        }
      }
      win.fn();
      state.dailySpinClaimed = true;
      if (win.coins > 0) recordPointsEvent("Daily Spin", win.coins);
      saveState();
      renderHomeUI();
      $("spinResultText").textContent = `You won ${win.label}`;
      playWinSound();
    }, 1000);
  });

  $("pauseBtn").addEventListener("click", () => openModal("pauseModal"));
  $("pauseResumeBtn").addEventListener("click", () => closeModal("pauseModal"));
  $("pauseRestartBtn").addEventListener("click", () => launchCurrentLevel());
  $("pauseHomeBtn").addEventListener("click", showHomeScreen);
  $("pauseMusicBtn").addEventListener("click", () => { state.musicOn = !state.musicOn; saveState(); syncAudioControls(); });
  $("pauseSoundBtn").addEventListener("click", () => { state.soundOn = !state.soundOn; saveState(); syncAudioControls(); });


  $("gameShuffleBtn").addEventListener("click", () => {
    if (state.shuffles <= 0) {
      window.PopAds?.showRewardedAd(() => {
        shuffleGridInPlace(state.grid);
        if (activeScene) activeScene.drawGrid(true);
        renderGameHUD();
        playWinSound();
      });
      return;
    }
    state.shuffles--;
    shuffleGridInPlace(state.grid);
    if (activeScene) activeScene.drawGrid(true);
    renderGameHUD();
  });

  function grantAdReward(coins = 52) {
    window.PopAds?.showRewardedAd((res) => {
      state.popCoins += coins; state.energy = Math.min(MAX_ENERGY, state.energy + 1);
      recordPointsEvent("Ad Reward", coins);
      state.lastAdFullWatched = true;
      state.rewardNonce++;
      saveState(); renderHomeUI(); playWinSound();
      window.PopBackend?.syncProgress({ popcoinsDelta: coins, energy: state.energy });
    });
  }
  $("offerWatchAdBtn").addEventListener("click", () => { grantAdReward(52); closeModal("offerwallModal"); });
  $("openWalletBtn").addEventListener("click", async () => {
    $("withdrawMsg").textContent = "";
    renderWalletModal();
    openModal("walletModal");
    const liveHistory = await window.PopBackend?.fetchCashouts();
    if (Array.isArray(liveHistory)) {
      state.history = liveHistory;
      // Notify user in Inbox when a weekly batch payout is marked SENT
      const sentItems = liveHistory.filter((h) => h.status === "sent");
      if (sentItems.length > 0) {
        sentItems.forEach((s, idx) => {
          const id = `sent-${s.tx_hash || idx}`;
          if (!state.inbox.some((m) => m.id === id)) {
            state.inbox.unshift({
              id,
              title: `Payout Sent! (${s.network})`,
              body: `$${(((s.popcoins_spent || 0) / 1000) * 0.01).toFixed(2)} sent! Tx: ${s.tx_hash || "Confirmed"}`,
              read: false,
              date: "Recent",
            });
          }
        });
        renderInboxBadge();
      }
      saveState();
      renderWalletModal();
    }
  });
  $("walletInfoBtn").addEventListener("click", () => openModal("infoModal"));
  document.querySelectorAll("#networkPills .net-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll("#networkPills .net-pill").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      $("networkSelect").value = pill.dataset.net;
      renderWalletModal();
      $("walletAddressInput")?.focus();
    });
  });
  $("walletAddressInput").addEventListener("input", updateCashoutBtnState);
  $("pasteAddressBtn").addEventListener("click", async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) { $("walletAddressInput").value = txt.trim(); updateCashoutBtnState(); }
    } catch { /* ignore clipboard permission */ }
  });
  $("openInfoBtn").addEventListener("click", () => openModal("infoModal"));
  $("pvInfoBtn")?.addEventListener("click", () => openModal("vaultInfoModal"));
  $("openQuestsBtn").addEventListener("click", () => {
    if (!state.userEmail && !window.PopAds?.isCrazyGames?.()) {
      openModal("guestQuestModal");
      return;
    }
    renderQuestsModal();
    openModal("questsModal");
  });
  $("guestQuestSignInBtn")?.addEventListener("click", () => {
    closeModal("guestQuestModal");
    renderAccountModal();
    openModal("accountModal");
  });
  $("openVaultBtn").addEventListener("click", () => { $("modalVaultCoins").textContent = state.vaultCoins; openModal("vaultModal"); });
  $("claimVaultBtn").addEventListener("click", async () => {
    if (state.vaultCoins <= 0) return;
    const claimed = state.vaultCoins;
    if (window.PopBackend?.isConfigured() && state.userEmail) {
      const srv = await window.PopBackend.claimVaultCoins();
      if (srv && typeof srv.popcoins === "number") {
        state.popCoins = srv.popcoins;
        state.vaultCoins = Number(srv.vault_coins || 0);
      } else {
        state.popCoins += claimed;
        state.vaultCoins = 0;
      }
    } else {
      state.popCoins += claimed;
      state.vaultCoins = 0;
    }
    recordPointsEvent("Vault Claim", claimed);
    saveState(); renderHomeUI(); $("modalVaultCoins").textContent = state.vaultCoins; playWinSound();
  });

  function renderReferModal() {
    if (!state.inviteCode) state.inviteCode = generateInviteCode(state.userEmail);
    const freshSnap = loadAccountSnapshot(state.userEmail);
    if (freshSnap) {
      state.referCount = Math.max(state.referCount || 0, freshSnap.referCount || 0);
      state.referEarned = Math.max(state.referEarned || 0, freshSnap.referEarned || 0);
      if (Array.isArray(freshSnap.referrals) && freshSnap.referrals.length > state.referrals.length) {
        state.referrals = freshSnap.referrals;
      }
    }
    $("myInviteCode").textContent = state.inviteCode;
    const totalRefs = Math.max(state.referCount, state.referrals.length);
    $("referCount").textContent = totalRefs;
    $("referEarned").textContent = `${state.referEarned} PopCoins`;
    const list = $("referFriendsList");
    if (list) {
      let displayRefs = state.referrals;
      if (displayRefs.length === 0 && totalRefs > 0) {
        displayRefs = Array.from({ length: totalRefs }, (_, i) => ({
          name: `Active Friend #${i + 1}`,
          email: "Redeemed Invite Code",
          points: 100,
          claimed: true,
          at: new Date().toISOString(),
        }));
      }
      list.innerHTML = displayRefs.length
        ? displayRefs.map((r, idx) => {
            const dt = r.at ? new Date(r.at).toLocaleDateString([], { month: "short", day: "numeric" }) : "Today";
            return `
            <li>
              <div class="rf-left">
                <div class="rf-name">${escapeHtml(r.name || r.email || "Friend")}</div>
                <div class="rf-meta">${r.email && r.email !== r.name ? escapeHtml(r.email) + " • " : ""}${dt}</div>
              </div>
              ${r.claimed
                ? `<span class="rf-claimed-tag">✅ +${r.points || 100} P</span>`
                : `<button type="button" class="rf-claim-btn" data-ref-idx="${idx}">Claim +${r.points || 100} P</button>`}
            </li>`;
          }).join("")
        : `<li class="rp-empty">No friends have redeemed your code yet.</li>`;
      list.querySelectorAll("[data-ref-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.refIdx);
          const item = state.referrals[idx];
          if (!item || item.claimed) return;
          const pts = Number(item.points || 100);
          item.claimed = true;
          state.popCoins += pts;
          state.referEarned += pts;
          recordPointsEvent(`Referral Claim (${item.name || "Friend"})`, pts);
          saveState();
          renderHomeUI();
          renderReferModal();
          playWinSound();
        });
      });
    }
  }

  $("openReferBtn").addEventListener("click", () => {
    renderReferModal();
    openModal("referModal");
    if (state.userEmail) {
      window.PopBackend?.fetchReferrals().then((refs) => {
        if (Array.isArray(refs) && refs.length > 0) {
          state.referrals = refs;
          state.referCount = Math.max(state.referCount || 0, refs.length);
          saveState();
          renderReferModal();
        }
      });
    }
  });
  $("copyInviteBtn").addEventListener("click", () => {
    navigator.clipboard?.writeText(state.inviteCode); $("copyInviteBtn").textContent = "Copied!";
    setTimeout(() => ($("copyInviteBtn").textContent = "Copy"), 1200);
  });

  $("openOfferwallBtn").addEventListener("click", () => openModal("offerwallModal"));
  $("multiplier2xBtn")?.addEventListener("click", () => {
    const consMult = getConsistentMultiplier();
    $("modalMult2xProgress").textContent = consMult === 3
      ? "🔥 3X MAX ACTIVE"
      : consMult === 2
      ? "🔥 2X ACTIVE (5/5)"
      : `${Math.min(5, state.gamesToday)}/5 Games`;
    if ($("mult2xBarFill")) {
      const pct = consMult === 3 ? 100 : Math.min(100, Math.round((state.gamesToday / 10) * 100));
      $("mult2xBarFill").style.width = `${pct}%`;
    }
    openModal("mult2xModal");
  });
  $("mult2xPlayBtn")?.addEventListener("click", () => {
    closeModal("mult2xModal");
    if (state.energy <= 0) { openModal("offerwallModal"); return; }
    showPreLevelModal(state.level);
  });
  $("megaPopBtn").addEventListener("click", () => openModal("megaPopModal"));
  $("megaPopPlayBtn").addEventListener("click", () => {
    closeModal("megaPopModal");
    if (state.energy <= 0) { openModal("offerwallModal"); return; }
    const cfg = getLevelConfig(state.level);
    state.lastAdFullWatched = false;
    cfg.nextReward = computeDynamicNextReward(cfg);
    state.levelConfig = cfg;
    state.energy--;
    saveState();
    renderHomeUI();
    launchCurrentLevel();
    window.PopBackend?.syncProgress({ energy: state.energy });
  });
  $("openScoreboardBtn").addEventListener("click", () => {
    closeModal("megaPopModal");
    sbActiveTab = "weekly";
    openModal("scoreboardModal");
    renderScoreboardModal();
  });
  $("sbWeeklyTab").addEventListener("click", () => { sbActiveTab = "weekly"; renderScoreboardModal(); });
  $("sbMonthlyTab").addEventListener("click", () => { sbActiveTab = "monthly"; renderScoreboardModal(); });
  function updateEnergyModalUI() {
    $("modalEnergyCount").textContent = `${state.energy}/${MAX_ENERGY}`;
    if ($("energyBarFill")) {
      const pct = Math.max(0, Math.min(100, Math.round((state.energy / MAX_ENERGY) * 100)));
      $("energyBarFill").style.width = `${pct}%`;
    }
  }
  $("energyPillBtn").addEventListener("click", () => {
    updateEnergyModalUI();
    openModal("energyModal");
  });
  $("energyWatchAdBtn").addEventListener("click", () => {
    window.PopAds?.showRewardedAd(() => {
      state.energy = Math.min(MAX_ENERGY, state.energy + 5);
      saveState();
      renderHomeUI();
      updateEnergyModalUI();
      playWinSound();
      window.PopBackend?.syncProgress({ energy: state.energy });
    });
  });
  $("openInboxBtn").addEventListener("click", () => { renderInboxModal(); openModal("inboxModal"); });
  $("openProfileBtn").addEventListener("click", () => { renderProfileModal(); openModal("profileModal"); });

  $("googleSignInBtn").addEventListener("click", async () => {
    try {
      const res = await window.PopBackend?.signInWithGoogle();
      if (res?.demo) {
        switchToAccount(res.email);
      }
    } catch (err) {
      alert(err.message || "Google Sign-In failed");
    }
  });
  $("emailLoginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("emailInput").value.trim();
    const refCode = $("refCodeInput").value.trim();
    try {
      const res = await window.PopBackend?.signInWithEmail(email, refCode);
      if (res?.otpSent) {
        alert("Check your email for the magic login link!");
      } else {
        switchToAccount(email);
      }
    } catch (err) {
      alert(err.message || "Email login failed");
    }
  });
  $("toggleSoundBtn").addEventListener("click", () => { state.soundOn = !state.soundOn; saveState(); syncAudioControls(); renderProfileModal(); });
  $("profileMusicToggle").addEventListener("click", () => { state.musicOn = !state.musicOn; saveState(); syncAudioControls(); renderProfileModal(); });

  // Global soft UI click sound on every button + start cartoon BG music on first interaction
  document.addEventListener("click", (e) => {
    if (state.musicOn && !bgMusicTimer) startBgMusic();
    const btn = e.target?.closest?.("button, .net-pill, .sb-tab");
    if (btn && !btn.disabled && btn.id !== "preLevelPlayBtn") {
      playUiClickSound();
    }
  });
  $("profileAccountRow").addEventListener("click", () => { renderAccountModal(); openModal("accountModal"); });
  $("accGoogleBtn").addEventListener("click", () => $("googleSignInBtn").click());
  $("accEmailBtn").addEventListener("click", () => $("accEmailForm").classList.toggle("hidden"));
  $("accEditEmailBtn").addEventListener("click", () => $("accEmailForm").classList.toggle("hidden"));
  $("accEmailForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("accEmailInput").value.trim();
    const refCode = $("accRefCodeInput").value.trim();
    try {
      const res = await window.PopBackend?.signInWithEmail(email, refCode);
      if (res?.otpSent) alert("Check your email for the magic login link!");
      else { switchToAccount(email); }
    } catch (err) { alert(err.message || "Email login failed"); }
  });
  $("accDeleteBtn").addEventListener("click", () => openModal("deleteAccountModal"));
  $("accSwitchBtn").addEventListener("click", async () => {
    saveState();
    await window.PopBackend?.signOut();
    switchToAccount(null);
    $("accEmailForm").classList.remove("hidden");
  });
  $("profilePointsRow").addEventListener("click", () => { phPage = 1; renderPointsHistoryModal(); openModal("pointsHistoryModal"); });
  $("accPointsRow").addEventListener("click", () => { phPage = 1; renderPointsHistoryModal(); openModal("pointsHistoryModal"); });
  $("phFilterBtn").addEventListener("click", () => {
    phFilterMode = phFilterMode === "all" ? "earn" : phFilterMode === "earn" ? "spend" : "all";
    phPage = 1;
    renderPointsHistoryModal();
  });
  $("phPrevBtn").addEventListener("click", () => { if (phPage > 1) { phPage--; renderPointsHistoryModal(); } });
  $("phNextBtn").addEventListener("click", () => { phPage++; renderPointsHistoryModal(); });
  $("profileCashoutBtn").addEventListener("click", () => { closeModal("profileModal"); renderWalletModal(); openModal("walletModal"); });
  $("profileReferRow").addEventListener("click", () => {
    closeModal("profileModal");
    renderReferModal();
    openModal("referModal");
  });
  $("profileHelpRow").addEventListener("click", () => openModal("helpCenterModal"));
  $("profileTermsRow").addEventListener("click", () => openModal("termsModal"));
  $("copySupportEmailBtn").addEventListener("click", () => {
    navigator.clipboard?.writeText("support@operoncore.space");
    $("copySupportEmailBtn").textContent = "✅ Copied!";
    setTimeout(() => ($("copySupportEmailBtn").textContent = "📋 Copy Email"), 1500);
  });
  $("profileEditNameBtn").addEventListener("click", () => {
    const signedIn = Boolean(state.userEmail);
    const curName = state.displayName || (signedIn ? state.userEmail.split("@")[0] : "PopCoins Player");
    const curHandle = state.userHandle || curName.toLowerCase().replace(/[^a-z0-9_]/g, "") || "popcoins";
    $("editDisplayNameInput").value = curName;
    $("editHandleInput").value = `@${curHandle.replace(/^@/, "")}`;
    $("editBioNoteInput").value = state.bioNote || "";
    openModal("editProfileModal");
  });
  $("editProfileForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const nextName = ($("editDisplayNameInput").value || "").trim().slice(0, 24);
    const nextHandle = ($("editHandleInput").value || "").trim().replace(/^@+/, "").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20);
    const nextBio = ($("editBioNoteInput").value || "").trim().slice(0, 40);
    if (nextName) state.displayName = nextName;
    if (nextHandle) state.userHandle = nextHandle;
    state.bioNote = nextBio;
    saveState();
    renderProfileModal();
    closeModal("editProfileModal");
    window.PopBackend?.syncProgress({ displayName: state.displayName });
  });
  $("secretCodeBtn").addEventListener("click", async () => {
    const code = ($("secretCodeInput").value || "").trim().toUpperCase();
    const msg = $("secretCodeMsg");
    if (!code) { msg.textContent = "Enter a secret or promo code first."; return; }
    if (code === (state.inviteCode || "").toUpperCase()) { msg.textContent = "You cannot redeem your own referral code!"; return; }
    const acctKey = (state.userEmail || "guest").toLowerCase();
    const usedKey = `used_secret_${acctKey}_${code}`;
    if (localStorage.getItem(usedKey)) { msg.textContent = "Code already redeemed!"; return; }

    if (code.startsWith("POP-")) {
      if (state.redeemedRefCode) {
        msg.textContent = "Referral code already redeemed on this account!";
        return;
      }
      if (window.PopBackend?.isConfigured()) {
        if (!state.userEmail) {
          msg.textContent = "Sign in first to redeem a friend's referral code!";
          return;
        }
        const ok = await window.PopBackend.applyReferralCode(code);
        if (!ok) {
          msg.textContent = "Invalid or already used referral code!";
          return;
        }
      } else {
        creditReferrerByCode(code);
      }
      localStorage.setItem(usedKey, "1");
      state.redeemedRefCode = code;
      state.popCoins += 100;
      recordPointsEvent(`Secret Code (${code})`, 100);
      saveState(); renderHomeUI(); renderProfileModal();
      $("secretCodeInput").value = "";
      msg.textContent = "🎉 +100 PopCoins credited!";
      playWinSound();
      return;
    }

    if (code === "POP100" || code === "WELCOME") {
      if (window.PopBackend?.isConfigured() && state.userEmail) {
        const ok = await window.PopBackend.redeemPromoCode(code);
        if (!ok) {
          localStorage.setItem(usedKey, "1");
          msg.textContent = "Promo code already redeemed on this account!";
          return;
        }
      }
      localStorage.setItem(usedKey, "1");
      state.popCoins += 100;
      recordPointsEvent(`Secret Code (${code})`, 100);
      saveState(); renderHomeUI(); renderProfileModal();
      $("secretCodeInput").value = "";
      msg.textContent = "🎉 +100 PopCoins credited!";
      playWinSound();
    } else {
      msg.textContent = "Invalid or expired secret code.";
    }
  });
  $("signOutBtn").addEventListener("click", async () => {
    await window.PopBackend?.signOut();
    switchToAccount(null);
  });
  $("deleteAccountBtn").addEventListener("click", () => openModal("deleteAccountModal"));
  $("confirmDeleteAccountBtn").addEventListener("click", async () => {
    try {
      await window.PopBackend?.deleteAccount();
    } catch (err) {
      if (window.PopBackend?.isConfigured() && state.userEmail) {
        alert(err?.message || "Account delete failed on server. Run supabase_security_patch.sql first.");
        return;
      }
    }
    if (state.userEmail) localStorage.removeItem(getAccountStorageKey(state.userEmail));
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
  });

  $("withdrawForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (window.PopBackend?.isConfigured() && !state.userEmail) {
      $("withdrawMsg").className = "form-msg err";
      $("withdrawMsg").textContent = "Please sign in with Google or Email first (Profile ⚙️).";
      return;
    }
    const minCoins = state.firstCashoutDone ? 10000 : 5000;
    const addr = $("walletAddressInput").value.trim();
    const network = $("networkSelect").value;
    if (state.popCoins < minCoins) { $("withdrawMsg").className = "form-msg err"; $("withdrawMsg").textContent = `Minimum ${minCoins.toLocaleString()} PopCoins required.`; return; }
    if (!isValidNetworkAddress(network, addr)) {
      $("withdrawMsg").className = "form-msg err";
      $("withdrawMsg").textContent = network === "USDT-BEP20"
        ? "Enter a valid 42-char BEP-20 address starting with 0x."
        : `Enter a valid ${network} email or address.`;
      return;
    }

    try {
      const res = await window.PopBackend?.requestCashout(network, addr);
      state.popCoins -= minCoins;
      state.firstCashoutDone = true;
      recordPointsEvent(`Cash Out (${network})`, -minCoins);
      state.history.unshift({
        network,
        amount: minCoins,
        btc_usd: liveBtcUsd,
        status: "pending",
        created_at: new Date().toISOString(),
      });
      $("walletAddressInput").value = "";
      saveState();
      renderHomeUI();
      renderWalletModal();
      $("withdrawMsg").className = "form-msg ok";
      $("withdrawMsg").textContent = res?.cashoutId
        ? `Cashout queued! ID: ${res.cashoutId}`
        : "Demo cashout queued! Add Supabase keys in supabase-client.js for live payouts.";
    } catch (err) {
      $("withdrawMsg").className = "form-msg err";
      $("withdrawMsg").textContent = err.message || "Cashout failed.";
    }
  });

  function runSplashSequence() {
    const s1 = $("splashBrand");
    const s2 = $("splashGame");
    const home = $("homeScreen");
    if (!s1 || !s2 || !home) return;

    setTimeout(() => {
      s1.classList.add("hidden");
      s2.classList.remove("hidden");
      setTimeout(() => {
        s2.classList.add("hidden");
        home.classList.remove("hidden");
      }, 2500);
    }, 1000);
  }

  loadState();
  renderHomeUI();
  runSplashSequence();
  Promise.resolve(window.PopAds?.initAds()).then(() => {
    const cgRaw = window.PopAds?.loadCloudData?.(STORAGE_KEY);
    if (cgRaw && !localStorage.getItem(STORAGE_KEY)) {
      localStorage.setItem(STORAGE_KEY, cgRaw);
      loadState();
      renderHomeUI();
    }
  });
  window.PopBackend?.fetchProfile().then(async (prof) => {
    if (!prof) return;
    const acctSnap = loadAccountSnapshot(prof.email);
    const guestSnap = loadAccountSnapshot(null);
    const isFreshServer = Number(prof.popcoins || 0) === 0 && Number(prof.current_level || 1) <= 1;
    const hasGuestProgress = guestSnap && (Number(guestSnap.popCoins || 0) > 0 || Number(guestSnap.level || 1) > 1 || Number(guestSnap.vaultCoins || 0) > 0);

    if (acctSnap) {
      switchToAccount(prof.email);
    } else {
      resetStateToFreshAccount(prof.email);
    }
    state.userEmail = prof.email;
    if (prof.display_name) state.displayName = prof.display_name;
    if (typeof prof.popcoins === "number") state.popCoins = Number(prof.popcoins);
    if (typeof prof.vault_coins === "number") state.vaultCoins = Number(prof.vault_coins);
    state.energy = prof.energy ?? state.energy;
    state.sparks = Math.max(state.sparks || 0, Number(prof.sparks || 0));
    state.streakDays = Math.max(state.streakDays || 0, Number(prof.streak_days || 0));
    state.level = Math.max(state.level || 1, Number(prof.current_level || 1));
    state.inviteCode = prof.invite_code || state.inviteCode;
    state.firstCashoutDone = Boolean(prof.first_cashout_done || state.firstCashoutDone);
    if (prof.week_key) state.weekKey = prof.week_key;
    if (prof.month_key) state.monthKey = prof.month_key;
    state.weeklyPopScore = Math.max(state.weeklyPopScore || 0, Number(prof.weekly_pop_score || 0));
    state.monthlyPopScore = Math.max(state.monthlyPopScore || 0, Number(prof.monthly_pop_score || 0));
    state.referCount = Math.max(state.referCount || 0, Number(prof.refer_count || 0));
    if (Array.isArray(prof.referrals) && prof.referrals.length > state.referrals.length) {
      state.referrals = prof.referrals;
    }

    // Preserve guest earnings on first-time account creation
    if (!acctSnap && isFreshServer && hasGuestProgress) {
      const migCoins = Math.min(600, Math.max(0, Number(guestSnap.popCoins || 0)));
      const migVault = Math.min(150, Math.max(0, Number(guestSnap.vaultCoins || 0)));
      const migSparks = Math.min(10, Math.max(0, Number(guestSnap.sparks || 0)));
      const migScore = Math.max(0, Number(guestSnap.weeklyPopScore || 0));
      const migLevel = Math.max(1, Number(guestSnap.level || 1));
      state.popCoins += migCoins;
      state.vaultCoins += migVault;
      state.sparks += migSparks;
      state.level = Math.max(state.level, migLevel);
      state.weeklyPopScore += migScore;
      state.monthlyPopScore += migScore;
      if (Array.isArray(guestSnap.pointsLog) && guestSnap.pointsLog.length) {
        state.pointsLog = guestSnap.pointsLog.slice(0, 50);
      }
      localStorage.removeItem(getAccountStorageKey(null));
      const srv = await window.PopBackend?.syncProgress({
        popcoinsDelta: migCoins,
        vaultDelta: migVault,
        scoreDelta: migScore,
        sparksDelta: migSparks,
        level: state.level,
        weekKey: state.weekKey,
        monthKey: state.monthKey,
      });
      if (srv && typeof srv.popcoins === "number") {
        state.popCoins = Number(srv.popcoins);
        state.vaultCoins = Number(srv.vault_coins || 0);
      }
    }

    saveState();
    renderHomeUI();
    renderAccountModal();
    renderProfileModal();

    // Sync any completed Offerwall rewards ("Reward Received!") into Points History & Inbox
    window.PopBackend?.fetchOfferwallTransactions().then((txs) => {
      if (!Array.isArray(txs) || !txs.length) return;
      let added = false;
      txs.forEach((tx) => {
        const msgId = `ow-${tx.tx_id}`;
        if (!state.inbox.some((m) => m.id === msgId) && Number(tx.amount || 0) > 0) {
          state.pointsLog.unshift({
            title: `Reward Received (${tx.provider || "Offerwall"})`,
            delta: Number(tx.amount),
            at: tx.created_at || new Date().toISOString(),
          });
          addInboxMessage(
            msgId,
            "Reward Received!",
            `+${Number(tx.amount).toLocaleString()} PopCoins credited from ${tx.provider || "Offerwall"}${tx.offer_name ? ` (${tx.offer_name})` : ""}!`
          );
          added = true;
        }
      });
      if (added) saveState();
    });
  });
})();
