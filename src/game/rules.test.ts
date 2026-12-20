import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addArcadeCoin,
  applyShopPurchase,
  BIOME_LANDMARK_CYCLE,
  canBuyShopItem,
  circleHit,
  computeBossMotionPosition,
  computeKillScore,
  computeStageClearBonus,
  computeTwinPosition,
  computeWeaponMaxDps,
  createInitialUpgrades,
  cycleWeapon,
  ENEMY_VULNERABLE_TOP_Y,
  getComboMultiplier,
  getNextStageInfo,
  getShopItemCost,
  getStageBossBaseHp,
  getStageConfig,
  getStageEnemyHpScale,
  getWeaponTuning,
  hasHudSnapshotChanged,
  insertHighScore,
  isBossCoreInvincible,
  isEnemyOnScreenTargetable,
  isOneCoinClear,
  mapPointerToPlayfieldTarget,
  MAX_ARCADE_LIVES,
  pointToSegmentDistSq,
  resolveBiomeTileSlot,
  resolveShipDestruction,
  sanitizeInitials,
  smoothFrameDelta,
  stepBossEntryDescent,
  TOUCH_POINTER_Y_OFFSET,
  TWINS_ENTRY_HALF_SPAN,
} from './rules';
import { PLAYFIELD_HEIGHT, PLAYFIELD_WIDTH, SEED_HIGH_SCORES } from './constants';
import { ChiptuneAudio, TRACKS, type MusicTrack } from './audio';
import type { HudSnapshot } from './types';

test('5-stage biome progression matches Jungle -> Sea -> Asteroid -> Nebula -> Armada', () => {
  assert.equal(getStageConfig(1).biome, 'jungle');
  assert.equal(getStageConfig(2).biome, 'sea');
  assert.equal(getStageConfig(3).biome, 'asteroid');
  assert.equal(getStageConfig(4).biome, 'nebula');
  assert.equal(getStageConfig(5).biome, 'armada');

  assert.deepEqual(getNextStageInfo(1, 1), {
    nextStage: 2,
    nextLoop: 1,
    completedCampaign: false,
  });
  assert.deepEqual(getNextStageInfo(5, 1), {
    nextStage: 1,
    nextLoop: 2,
    completedCampaign: true,
  });
});

test('Scrap Hangar unlocks weapons, upgrades up to Lv. 4, and deducts scrap accurately', () => {
  const init = createInitialUpgrades('arcade');
  assert.equal(init.weapons.vulcan, 1);
  assert.equal(init.weapons.plasma, 0);

  const unlockCost = getShopItemCost('plasma', init);
  assert.equal(unlockCost, 340);
  assert.equal(canBuyShopItem('plasma', init, 300), false);
  assert.equal(canBuyShopItem('plasma', init, 340), true);

  const res = applyShopPurchase('plasma', init, 500);
  assert.equal(res.purchased, true);
  assert.equal(res.nextScrap, 160);
  assert.equal(res.nextState.weapons.plasma, 1);
  assert.equal(res.nextState.activeWeapon, 'plasma');

  // Cannot buy past Lv. 4
  let state = res.nextState;
  let scrap = 5000;
  for (let i = 0; i < 3; i++) {
    const up = applyShopPurchase('plasma', state, scrap);
    assert.equal(up.purchased, true);
    state = up.nextState;
    scrap = up.nextScrap;
  }
  assert.equal(state.weapons.plasma, 4);
  assert.equal(getShopItemCost('plasma', state), null);
  assert.equal(applyShopPurchase('plasma', state, scrap).purchased, false);
});

test('Wingmen, Aegis Shield, Scrap Magnet, EMP Refill, and Hull Patch obey caps', () => {
  let state = createInitialUpgrades('arcade');
  state.hull = 2;
  state.empBombs = 2;

  const hullBuy = applyShopPurchase('hullPatch', state, 500);
  assert.equal(hullBuy.purchased, true);
  assert.equal(hullBuy.nextState.hull, 3);

  const shieldBuy = applyShopPurchase('shield', hullBuy.nextState, 1000);
  assert.equal(shieldBuy.purchased, true);
  assert.equal(shieldBuy.nextState.shieldTier, 2);
  assert.equal(shieldBuy.nextState.shield, 2);

  const wingBuy = applyShopPurchase('wingmen', shieldBuy.nextState, 1000);
  assert.equal(wingBuy.purchased, true);
  assert.equal(wingBuy.nextState.wingmen, 1);

  const empBuy = applyShopPurchase('empRefill', wingBuy.nextState, 500);
  assert.equal(empBuy.purchased, true);
  assert.equal(empBuy.nextState.empBombs, 3);
});

test('Weapon cycling only cycles among unlocked weapons', () => {
  const weapons = { vulcan: 2, plasma: 0, wave: 1, missiles: 0 };
  assert.equal(cycleWeapon(weapons, 'vulcan', 1), 'wave');
  assert.equal(cycleWeapon(weapons, 'wave', 1), 'vulcan');
  assert.equal(cycleWeapon(weapons, 'vulcan', -1), 'wave');
});

test('Combo multiplier, Overdrive, and stage clear bonuses calculate accurately', () => {
  assert.equal(getComboMultiplier(0), 1);
  assert.equal(getComboMultiplier(5), 2);
  assert.equal(getComboMultiplier(20), 4);
  assert.equal(getComboMultiplier(45), 8);

  const normal = computeKillScore(100, 5, false, 'arcade', 1);
  const overdrive = computeKillScore(100, 5, true, 'arcade', 1);
  assert.equal(normal, 200);
  assert.equal(overdrive, 400);

  const cleanBonus = computeStageClearBonus(1, 200, false, 2);
  assert.equal(cleanBonus.untouchedBonus, 2500);
  assert.equal(cleanBonus.demolitionBonus, 1600);
  assert.equal(cleanBonus.totalBonus, 500 + 2500 + 1600);
});

test('Circle and laser-segment collision math detects hits accurately', () => {
  assert.equal(circleHit(10, 10, 5, 16, 10, 2), true);
  assert.equal(circleHit(10, 10, 5, 25, 10, 2), false);

  // Point at (50, 12) near horizontal tether from (0, 10) to (100, 10)
  assert.equal(pointToSegmentDistSq(50, 12, 0, 10, 100, 10), 4);
  // Point beyond segment end
  assert.equal(pointToSegmentDistSq(105, 10, 0, 10, 100, 10), 25);
});

test('High score leaderboard sorts descending, caps at 10, and sanitizes initials', () => {
  assert.equal(sanitizeInitials('a!b9z'), 'AB9');
  assert.equal(sanitizeInitials('   '), 'PIL');

  const updated = insertHighScore(SEED_HIGH_SCORES, {
    initials: 'mvp',
    score: 999999,
    stageReached: 5,
    loop: 2,
    weapon: 'vulcan',
    difficulty: 'ace',
    date: '2026-12-18',
  });
  assert.equal(updated[0].initials, 'MVP');
  assert.equal(updated[0].score, 999999);
  assert.ok(updated.length <= 10);
});

test('Stage tile pacing keeps high-detail landmarks at 20% (2-3 appearances per stage)', () => {
  assert.equal(BIOME_LANDMARK_CYCLE, 5);

  // Stage starts over pure ambient filler
  assert.equal(resolveBiomeTileSlot(0, 4).isLandmark, false);
  assert.equal(resolveBiomeTileSlot(1, 4).isLandmark, false);

  // Across a 15-tile stage span (3 full cycles), exactly 3 landmarks appear (20%)
  const landmarkSlots: number[] = [];
  const landmarkIndices: number[] = [];
  for (let i = 0; i < 15; i++) {
    const slot = resolveBiomeTileSlot(i, 4);
    if (slot.isLandmark) {
      landmarkSlots.push(i);
      landmarkIndices.push(slot.landmarkIndex);
    }
  }
  assert.equal(landmarkSlots.length, 3);
  assert.equal(landmarkSlots.length / 15, 0.2);
  assert.deepEqual(landmarkIndices, [0, 1, 2]);
});

test('Weapon balance preserves Stage 1 Lv. 1 Vulcan while curbing Lv. 3-4 Plasma & Missiles', () => {
  // Stage 1 Lv. 1 Vulcan baseline stays exact (2 shots x 13.5 dmg / 0.13s ≈ 207.7 DPS)
  const v1 = getWeaponTuning('vulcan', 1);
  assert.equal(v1.projectiles, 2);
  assert.equal(v1.damage, 13.5);
  assert.equal(v1.cooldown, 0.13);

  // Homing Missiles trade raw DPS for auto-lock safety (stays well below old 600/909 DPS)
  const m3Dps = computeWeaponMaxDps('missiles', 3);
  const m4Dps = computeWeaponMaxDps('missiles', 4);
  const p3Dps = computeWeaponMaxDps('plasma', 3);
  const p4Dps = computeWeaponMaxDps('plasma', 4);
  assert.ok(m3Dps > 200 && m3Dps < 260, `Expected Lv.3 Missiles DPS ~236, got ${m3Dps}`);
  assert.ok(m4Dps > 300 && m4Dps < 360, `Expected Lv.4 Missiles DPS ~332, got ${m4Dps}`);
  assert.ok(p3Dps > 260 && p3Dps < 310, `Expected Lv.3 Plasma DPS ~286, got ${p3Dps}`);
  assert.ok(p4Dps > 350 && p4Dps < 410, `Expected Lv.4 Plasma DPS ~377, got ${p4Dps}`);
  // Homing Missiles always have lower concentrated DPS than focused Plasma at matching level
  assert.ok(m3Dps < p3Dps);
  assert.ok(m4Dps < p4Dps);
});

test('Stage 2-5 HP scaling ramps up cleanly without altering Stage 1, and blocks off-screen spawn camping', () => {
  assert.equal(getStageEnemyHpScale(1, 'arcade', 1), 1.0);
  assert.equal(getStageBossBaseHp(1, 'arcade', 1), 520);
  assert.ok(getStageEnemyHpScale(2, 'arcade', 1) >= 1.35);
  assert.ok(getStageEnemyHpScale(3, 'arcade', 1) >= 1.8);
  assert.ok(getStageEnemyHpScale(5, 'arcade', 1) >= 3.0);
  assert.ok(getStageBossBaseHp(5, 'arcade', 1) >= 2000);

  // Enemies entering above the top border cannot be spawn-camped
  assert.equal(
    isEnemyOnScreenTargetable(240, -10, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT, ENEMY_VULNERABLE_TOP_Y),
    false
  );
  assert.equal(
    isEnemyOnScreenTargetable(240, 12, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT, ENEMY_VULNERABLE_TOP_Y),
    false
  );
  assert.equal(
    isEnemyOnScreenTargetable(240, 32, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT, ENEMY_VULNERABLE_TOP_Y),
    true
  );
});

test('Epic 16-bar soundtrack arrangements have 8 full 256-step multi-section tracks and safe Node instantiation', () => {
  const expectedTracks: MusicTrack[] = [
    'title',
    'jungle',
    'sea',
    'asteroid',
    'nebula',
    'armada',
    'boss',
    'shop',
  ];

  assert.deepEqual(Object.keys(TRACKS).sort(), [...expectedTracks].sort());

  for (const key of expectedTracks) {
    const track = TRACKS[key];
    assert.ok(track.name.length > 0, `${key} should have a title`);
    assert.ok(track.bpm >= 100 && track.bpm <= 180, `${key} BPM ${track.bpm} out of range`);
    assert.ok(track.swing >= 0 && track.swing <= 0.2, `${key} swing out of range`);
    assert.ok(track.echoMix >= 0 && track.echoMix <= 0.5, `${key} echoMix out of range`);
    assert.ok(track.reverbMix >= 0 && track.reverbMix <= 0.6, `${key} reverbMix out of range`);

    assert.equal(track.lead.length, 256, `${key} lead must have 256 steps (16 bars)`);
    assert.equal(track.counter.length, 256, `${key} counter-melody must have 256 steps (16 bars)`);
    assert.equal(track.bass.length, 256, `${key} bass must have 256 steps (16 bars)`);
    assert.equal(track.arp.length, 256, `${key} arp must have 256 steps (16 bars)`);
    assert.notEqual(track.lead[0], -1, `${key} lead must not start with sustain`);
    assert.notEqual(track.counter[0], -1, `${key} counter must not start with sustain`);
    assert.notEqual(track.bass[0], -1, `${key} bass must not start with sustain`);

    // Ensure Sections A, A', B, and C actually evolve melodically rather than repeating a 4-bar loop
    const secA = track.lead.slice(0, 64).join(',');
    const secA2 = track.lead.slice(64, 128).join(',');
    const secB = track.lead.slice(128, 192).join(',');
    const secC = track.lead.slice(192, 256).join(',');
    assert.notEqual(secA2, secA, `${key} Section A' should evolve beyond Section A`);
    assert.notEqual(secB, secA, `${key} Section B bridge must contrast with Section A`);
    assert.notEqual(secC, secA, `${key} Section C climax must differ from Section A`);
    assert.notEqual(secC, secB, `${key} Section C climax must differ from Section B`);

    assert.equal(track.chords.length, 32, `${key} must define 32 half-bar chords across 16 bars`);
    for (const chord of track.chords) {
      assert.ok(chord.length >= 3, `${key} chords must be polyphonic (3+ notes)`);
      for (const midi of chord) {
        assert.ok(midi >= 24 && midi <= 108, `${key} chord MIDI ${midi} out of range`);
      }
    }

    for (const layer of [track.lead, track.counter, track.bass, track.arp]) {
      for (const midi of layer) {
        assert.ok(
          midi === 0 || midi === -1 || (midi >= 24 && midi <= 108),
          `${key} note MIDI ${midi} out of range`
        );
      }
    }

    for (const hitStep of track.brassHits) {
      assert.ok(
        Number.isInteger(hitStep) && hitStep >= 0 && hitStep < 256,
        `${key} brassHit ${hitStep} out of 0..255 range`
      );
    }

    assert.ok(track.impactHits.length >= 2, `${key} should have cinematic section impacts`);
    for (const hitStep of track.impactHits) {
      assert.ok(
        Number.isInteger(hitStep) && hitStep >= 0 && hitStep < 256,
        `${key} impactHit ${hitStep} out of 0..255 range`
      );
    }
  }

  // Headless safety in Node (no window / AudioContext)
  const audio = new ChiptuneAudio();
  assert.equal(audio.isMuted(), false);
  assert.equal(audio.toggleMute(), true);
  audio.setMuted(false);
  assert.equal(audio.isMusicMuted(), false);
  assert.equal(audio.toggleMusicMute(), true);
  assert.equal(audio.isMusicMuted(), true);
  audio.setMusicMuted(false);
  assert.equal(audio.isMusicMuted(), false);
  audio.unlock();
  audio.playBiomeTrack('jungle');
  audio.playBiomeTrack('jungle');
  audio.setOverdrive(true);
  audio.setPaused(true);
  audio.setPaused(true);
  audio.setPaused(false);
  audio.setPaused(false);
  audio.sfxShoot('vulcan');
  audio.sfxExplosion(true);
  audio.sfxBossWarning();
  audio.sfxCoinInsert();
  audio.sfxContinueTick(5);
  audio.stopMusic();
});

test('Arcade coin insertion caps at 9 lives, triggers reserve respawn vs CONTINUE?, and tracks 1CC', () => {
  assert.equal(MAX_ARCADE_LIVES, 9);
  assert.deepEqual(addArcadeCoin(1), { nextLives: 2, added: true });
  assert.deepEqual(addArcadeCoin(8), { nextLives: 9, added: true });
  assert.deepEqual(addArcadeCoin(9), { nextLives: 9, added: false });

  // Reserve life remaining -> immediate respawn; last life lost -> CONTINUE? countdown
  assert.deepEqual(resolveShipDestruction(3), { nextLives: 2, action: 'respawn' });
  assert.deepEqual(resolveShipDestruction(2), { nextLives: 1, action: 'respawn' });
  assert.deepEqual(resolveShipDestruction(1), { nextLives: 0, action: 'continue' });

  // 1-Coin Clear badge only on victory with 1 coin
  assert.equal(isOneCoinClear('victory', 1), true);
  assert.equal(isOneCoinClear('victory', 2), false);
  assert.equal(isOneCoinClear('defeat', 1), false);
});

test('All multi-part boss cores stay invincible until all parts are destroyed (except Twins)', () => {
  for (const bossId of ['bastion', 'driller', 'aegis9', 'vespera'] as const) {
    assert.equal(isBossCoreInvincible(bossId, [{ alive: true }, { alive: true }]), true);
    assert.equal(isBossCoreInvincible(bossId, [{ alive: false }, { alive: true }]), true);
    assert.equal(isBossCoreInvincible(bossId, [{ alive: true }, { alive: false }]), true);
    assert.equal(isBossCoreInvincible(bossId, [{ alive: false }, { alive: false }]), false);
    assert.equal(isBossCoreInvincible(bossId, []), false);
  }

  // Stage 2 Twins (Castor & Pollux) fight directly as twin parts without an invincible core
  assert.equal(isBossCoreInvincible('twins', [{ alive: true }, { alive: true }]), false);
  assert.equal(isBossCoreInvincible('twins', [{ alive: false }, { alive: true }]), false);
});

test('Touch pointer places ship one ship length above finger while mouse stays 1:1', () => {
  const rect = { left: 0, top: 0, width: PLAYFIELD_WIDTH, height: PLAYFIELD_HEIGHT };

  // Mouse stays directly on the cursor
  const mouseTarget = mapPointerToPlayfieldTarget(
    270,
    500,
    rect,
    PLAYFIELD_WIDTH,
    PLAYFIELD_HEIGHT,
    'mouse'
  );
  assert.deepEqual(mouseTarget, { x: 270, y: 500 });

  // Touch lifts ship directly above the finger by ~1 ship length (64px)
  const touchTarget = mapPointerToPlayfieldTarget(
    270,
    500,
    rect,
    PLAYFIELD_WIDTH,
    PLAYFIELD_HEIGHT,
    'touch'
  );
  assert.deepEqual(touchTarget, { x: 270, y: 500 - TOUCH_POINTER_Y_OFFSET });

  // Top edge clamps cleanly inside playfield bounds even with offset
  const topTouch = mapPointerToPlayfieldTarget(
    270,
    40,
    rect,
    PLAYFIELD_WIDTH,
    PLAYFIELD_HEIGHT,
    'touch'
  );
  assert.deepEqual(topTouch, { x: 270, y: 54 });

  // Dragging below canvas bottom (with pointer capture on tall phones) reaches bottom margin
  const belowBottomTouch = mapPointerToPlayfieldTarget(
    270,
    PLAYFIELD_HEIGHT + 80,
    rect,
    PLAYFIELD_WIDTH,
    PLAYFIELD_HEIGHT,
    'touch'
  );
  assert.deepEqual(belowBottomTouch, { x: 270, y: PLAYFIELD_HEIGHT - 30 });

  // Zero-sized rect returns null safely
  assert.equal(
    mapPointerToPlayfieldTarget(
      100,
      100,
      { left: 0, top: 0, width: 0, height: 0 },
      PLAYFIELD_WIDTH,
      PLAYFIELD_HEIGHT,
      'touch'
    ),
    null
  );
});

test('smoothFrameDelta damps single-frame vsync jitter and clamps extreme pause spikes', () => {
  const nominal = 1 / 60;
  // Steady 60Hz stays exact
  assert.ok(Math.abs(smoothFrameDelta(nominal, nominal) - nominal) < 1e-6);
  // Single-frame 24ms jitter is damped instead of snapping directly to 24ms
  const damped = smoothFrameDelta(0.024, nominal);
  assert.ok(damped > nominal && damped < 0.024);
  // Extreme 250ms tab-switch spike is capped smoothly rather than jumping a full 50ms
  const afterSpike = smoothFrameDelta(0.25, nominal);
  assert.ok(Math.abs(afterSpike - nominal * 1.5) < 1e-6);
  // Zero / negative / NaN deltas return 0 safely
  assert.equal(smoothFrameDelta(0, nominal), 0);
  assert.equal(smoothFrameDelta(-0.01, nominal), 0);
  assert.equal(smoothFrameDelta(Number.NaN, nominal), 0);
});

test('hasHudSnapshotChanged skips redundant updates when HUD state is unchanged', () => {
  const base: HudSnapshot = {
    phase: 'playing',
    difficulty: 'arcade',
    loop: 1,
    stageNumber: 1,
    stageName: 'Emerald Canopy',
    biome: 'jungle',
    waveNumber: 2,
    totalWaves: 6,
    score: 1500,
    highScore: 50000,
    scrap: 120,
    combo: 4,
    multiplier: 1,
    overdrive: 32,
    overdriveActive: false,
    hull: 4,
    maxHull: 4,
    shield: 1,
    maxShield: 1,
    lives: 1,
    maxLives: MAX_ARCADE_LIVES,
    coinsUsed: 1,
    continueCountdown: 0,
    empBombs: 3,
    maxEmpBombs: 5,
    activeWeapon: 'vulcan',
    weapons: { vulcan: 1, plasma: 0, wave: 0, missiles: 0 },
    wingmen: 0,
    shieldTier: 1,
    magnetTier: 1,
    muted: false,
    musicMuted: false,
    gamepadConnected: false,
    bossWarning: false,
    bossWarningText: '',
    bossActive: false,
    bossName: '',
    bossTitle: '',
    bossHpRatio: 0,
    bossPhase: 1,
    stageBanner: '',
    powerSurgeTimer: 0,
    lastClearBonus: null,
  };

  assert.equal(hasHudSnapshotChanged(null, base), true);
  assert.equal(hasHudSnapshotChanged(base, { ...base, weapons: { ...base.weapons } }), false);
  assert.equal(hasHudSnapshotChanged(base, { ...base, score: 1600 }), true);
  assert.equal(hasHudSnapshotChanged(base, { ...base, bossHpRatio: 0.995 }), true);
  assert.equal(
    hasHudSnapshotChanged(base, { ...base, weapons: { ...base.weapons, plasma: 1 } }),
    true
  );
});

test('All 5 bosses enter smoothly and oscillate without teleports, freezes, or phase snaps', () => {
  const dt = 1 / 60;
  const centerBosses = ['bastion', 'driller', 'aegis9', 'vespera'] as const;

  for (const bossId of centerBosses) {
    const targetY = bossId === 'bastion' ? 158 : 148;
    const startPos = computeBossMotionPosition(bossId, 0, PLAYFIELD_WIDTH, targetY);
    assert.equal(startPos.x, PLAYFIELD_WIDTH * 0.5);
    assert.equal(startPos.y, targetY);

    let y = -96;
    let x = PLAYFIELD_WIDTH * 0.5;
    let entered = false;
    let motionPhase = 0;
    let wentAboveTargetY = false;

    for (let frame = 0; frame < 600; frame++) {
      const prevX = x;
      const prevY = y;
      if (!entered) {
        const res = stepBossEntryDescent(y, targetY, dt);
        y = res.y;
        entered = res.entered;
      } else {
        motionPhase += dt;
        const pos = computeBossMotionPosition(bossId, motionPhase, PLAYFIELD_WIDTH, targetY);
        x = pos.x;
        y = pos.y;
        if (y < targetY - 1) wentAboveTargetY = true;
      }
      const stepDist = Math.hypot(x - prevX, y - prevY);
      assert.ok(
        stepDist < 7,
        `${bossId} jumped ${stepDist.toFixed(2)}px on frame ${frame} (entered=${entered})`
      );
    }

    assert.equal(entered, true);
    if (bossId !== 'bastion') {
      assert.equal(wentAboveTargetY, true, `${bossId} should oscillate above targetY without freezing`);
    }
  }

  // Stage 2 Twins: exact match on entry lanes + zero teleport when Phase 2 speeds up 1.55x
  const targetY = 148;
  let twinY = -96;
  let entered = false;
  let motionPhase = 0;
  let cX = PLAYFIELD_WIDTH * 0.5 - TWINS_ENTRY_HALF_SPAN;
  let cY = twinY;
  let pX = PLAYFIELD_WIDTH * 0.5 + TWINS_ENTRY_HALF_SPAN;
  let pY = twinY;

  for (let frame = 0; frame < 600; frame++) {
    const prevCX = cX;
    const prevCY = cY;
    const prevPX = pX;
    const prevPY = pY;

    if (!entered) {
      const res = stepBossEntryDescent(twinY, targetY, dt);
      twinY = res.y;
      cY = twinY;
      pY = twinY;
      entered = res.entered;
    } else {
      const speedMult = frame >= 300 ? 1.55 : 1.0;
      motionPhase += dt * speedMult;
      const cPos = computeTwinPosition(0, motionPhase, PLAYFIELD_WIDTH, targetY);
      const pPos = computeTwinPosition(1, motionPhase, PLAYFIELD_WIDTH, targetY);
      cX = cPos.x;
      cY = cPos.y;
      pX = pPos.x;
      pY = pPos.y;
    }

    assert.ok(Math.hypot(cX - prevCX, cY - prevCY) < 8, `Castor jumped on frame ${frame}`);
    assert.ok(Math.hypot(pX - prevPX, pY - prevPY) < 8, `Pollux jumped on frame ${frame}`);
  }
});

test('ChiptuneAudio configures iOS playback audioSession, guards non-gesture creation, and resumes interrupted state', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  let createdCount = 0;
  let resumeCalls = 0;
  let silentKickStarts = 0;

  const makeParam = () => ({
    value: 0,
    setValueAtTime() {},
    setTargetAtTime() {},
    cancelScheduledValues() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
  });

  const makeNode = () => ({
    gain: makeParam(),
    threshold: makeParam(),
    knee: makeParam(),
    ratio: makeParam(),
    attack: makeParam(),
    release: makeParam(),
    frequency: makeParam(),
    delayTime: makeParam(),
    type: 'lowpass',
    connect() {},
  });

  const mockCtxInstances: MockAudioContext[] = [];

  let closeCalls = 0;

  class MockAudioContext {
    state = 'suspended';
    sampleRate = 44100;
    currentTime = 0;
    destination = {};
    onstatechange: (() => void) | null = null;
    constructor() {
      createdCount++;
      mockCtxInstances.push(this);
    }
    resume() {
      resumeCalls++;
      this.state = 'running';
      if (this.onstatechange) this.onstatechange();
      return Promise.resolve();
    }
    close() {
      closeCalls++;
      this.state = 'closed';
      return Promise.resolve();
    }
    createDynamicsCompressor() { return makeNode(); }
    createBiquadFilter() { return makeNode(); }
    createGain() { return makeNode(); }
    createDelay() { return makeNode(); }
    createChannelMerger() { return makeNode(); }
    createPeriodicWave() { return {}; }
    createBuffer(_ch: number, len: number) {
      const data = new Float32Array(len);
      return { getChannelData: () => data };
    }
    createBufferSource() {
      return {
        buffer: null,
        connect() {},
        start() { silentKickStarts++; },
      };
    }
  }

  const audioSession = { type: 'ambient' };
  const prevPerf = globalThis.performance;
  let fakeNow = 1000;
  Object.defineProperty(globalThis, 'performance', {
    configurable: true,
    value: { now: () => fakeNow },
  });
  (globalThis as { window?: unknown }).window = {
    navigator: { audioSession },
    AudioContext: MockAudioContext,
    setInterval: () => 42,
    clearInterval: () => {},
  };

  try {
    const audio = new ChiptuneAudio();

    // Non-gesture resume before any AudioContext exists should not prematurely create one
    audio.unlock(false);
    assert.equal(createdCount, 0);

    // First user gesture sets iOS audioSession to playback, creates AudioContext, resumes it, and kicks hardware
    audio.unlock(true);
    assert.equal(audioSession.type, 'playback');
    assert.equal(createdCount, 1);
    assert.equal(resumeCalls, 1);
    assert.equal(silentKickStarts, 1);
    const ctx = mockCtxInstances[0];
    assert.ok(ctx);
    assert.equal(ctx.state, 'running');

    // Simulate iOS WebKit putting AudioContext into 'interrupted' state after app-switch / screen lock
    ctx.currentTime = 1.25;
    ctx.state = 'interrupted';
    audio.unlock(false);
    assert.equal(resumeCalls, 2);
    assert.equal(ctx.state, 'running');

    // Simulate a frozen WebKit AudioContext stuck at currentTime === 0 after >500ms
    ctx.currentTime = 0;
    fakeNow += 800;
    audio.unlock(true);
    assert.equal(closeCalls, 1);
    assert.equal(createdCount, 2);
    assert.equal(mockCtxInstances[1]?.state, 'running');
    audio.stopMusic();
  } finally {
    Object.defineProperty(globalThis, 'performance', {
      configurable: true,
      value: prevPerf,
    });
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});



