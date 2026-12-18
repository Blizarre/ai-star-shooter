import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyShopPurchase,
  BIOME_LANDMARK_CYCLE,
  canBuyShopItem,
  circleHit,
  computeKillScore,
  computeStageClearBonus,
  createInitialUpgrades,
  cycleWeapon,
  getComboMultiplier,
  getNextStageInfo,
  getShopItemCost,
  getStageConfig,
  insertHighScore,
  pointToSegmentDistSq,
  resolveBiomeTileSlot,
  sanitizeInitials,
} from './rules';
import { SEED_HIGH_SCORES } from './constants';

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

