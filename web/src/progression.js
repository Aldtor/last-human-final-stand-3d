// =========================================================================
// PROGRESSION: Daily Missions, Wave Streaks, Hero Stars & Weapon Mastery
// 100% Offline, deterministic daily reset, backward-compatible save fields.
// =========================================================================

export const MISSION_TEMPLATES = [
  { id: 'kills',    icon: '💀', label: 'Eliminate Zombies',  target: 60, rewardScrap: 160, rewardCores: 8 },
  { id: 'gates',    icon: '🚪', label: 'Pass Math Gates',    target: 6,  rewardScrap: 120, rewardCores: 6 },
  { id: 'stages',   icon: '🏆', label: 'Clear Stages/Waves', target: 2,  rewardScrap: 220, rewardCores: 12 },
  { id: 'upgrades', icon: '🔨', label: 'Upgrade Buildings',  target: 2,  rewardScrap: 140, rewardCores: 8 },
  { id: 'drops',    icon: '🪂', label: 'Claim Air Drops',    target: 2,  rewardScrap: 150, rewardCores: 10 },
];

export const MASTERY_MAX_LVL = 10;
export const MAX_HERO_STARS = 5;

export function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function defaultMissions() {
  return {
    day: todayKey(),
    items: MISSION_TEMPLATES.slice(0, 4).map(t => ({ id: t.id, prog: 0, claimed: false })),
  };
}

export function defaultMastery(weaponIds) {
  const out = {};
  weaponIds.forEach(id => { out[id] = { lvl: 1, xp: 0 }; });
  return out;
}

export function migrateProgressionSave(saveObj, heroIds, weaponIds) {
  if (!saveObj.streak || typeof saveObj.streak !== 'number') saveObj.streak = 0;
  if (!saveObj.bestStreak || typeof saveObj.bestStreak !== 'number') saveObj.bestStreak = 0;
  if (typeof saveObj.musicMuted !== 'boolean') saveObj.musicMuted = false;

  // Migrate hero stars
  if (!saveObj.heroes) saveObj.heroes = {};
  heroIds.forEach(hid => {
    if (!saveObj.heroes[hid]) saveObj.heroes[hid] = { unlocked: hid === 'vance', lvl: 1, stars: 1 };
    if (typeof saveObj.heroes[hid].stars !== 'number' || saveObj.heroes[hid].stars < 1) {
      saveObj.heroes[hid].stars = 1;
    }
  });

  // Migrate weapon mastery
  if (!saveObj.mastery || typeof saveObj.mastery !== 'object') {
    saveObj.mastery = defaultMastery(weaponIds);
  } else {
    weaponIds.forEach(id => {
      if (!saveObj.mastery[id]) saveObj.mastery[id] = { lvl: 1, xp: 0 };
    });
  }

  // Migrate / reset daily missions
  const today = todayKey();
  if (!saveObj.missions || saveObj.missions.day !== today || !Array.isArray(saveObj.missions.items)) {
    saveObj.missions = {
      day: today,
      items: pickDailyTemplates(today).map(t => ({ id: t.id, prog: 0, claimed: false })),
    };
  }
  return saveObj;
}

function pickDailyTemplates(dayStr) {
  const seed = dayStr.split('-').reduce((a, b) => a + parseInt(b, 10), 0);
  const rotated = [...MISSION_TEMPLATES];
  const shift = seed % rotated.length;
  return rotated.slice(shift).concat(rotated.slice(0, shift)).slice(0, 4);
}

export function getMissionDef(id) {
  return MISSION_TEMPLATES.find(m => m.id === id) || MISSION_TEMPLATES[0];
}

export function trackMission(saveObj, id, amount = 1) {
  const today = todayKey();
  if (!saveObj.missions || saveObj.missions.day !== today) {
    saveObj.missions = {
      day: today,
      items: pickDailyTemplates(today).map(t => ({ id: t.id, prog: 0, claimed: false })),
    };
  }
  const item = saveObj.missions.items.find(x => x.id === id);
  if (!item || item.claimed) return false;
  const def = getMissionDef(id);
  const before = item.prog;
  item.prog = Math.min(def.target, item.prog + amount);
  return item.prog >= def.target && before < def.target;
}

export function getUnclaimedMissionCount(saveObj) {
  if (!saveObj.missions || !Array.isArray(saveObj.missions.items)) return 0;
  return saveObj.missions.items.filter(it => {
    const def = getMissionDef(it.id);
    return !it.claimed && it.prog >= def.target;
  }).length;
}

export function getStreakBonusMul(saveObj) {
  const s = Math.max(0, saveObj.streak || 0);
  return 1 + Math.min(0.5, s * 0.1); // Up to +50% Scrap
}

export function getStarUpCostCores(stars) {
  return Math.round(15 * Math.pow(1.65, Math.max(0, (stars || 1) - 1)));
}

export function getHeroStarMul(stars) {
  const s = Math.max(1, stars || 1);
  return {
    atk: 1 + (s - 1) * 0.35,
    rof: 1 + (s - 1) * 0.12,
  };
}

export function getMasteryXpNeeded(lvl) {
  return Math.round(28 + (lvl - 1) * 26);
}

export function addMasteryXp(saveObj, weaponId, amount = 1) {
  if (!saveObj.mastery) saveObj.mastery = {};
  if (!saveObj.mastery[weaponId]) saveObj.mastery[weaponId] = { lvl: 1, xp: 0 };
  const m = saveObj.mastery[weaponId];
  if (m.lvl >= MASTERY_MAX_LVL) return false;
  m.xp += amount;
  let leveled = false;
  while (m.lvl < MASTERY_MAX_LVL && m.xp >= getMasteryXpNeeded(m.lvl)) {
    m.xp -= getMasteryXpNeeded(m.lvl);
    m.lvl++;
    leveled = true;
  }
  return leveled;
}

export function getMasteryMul(saveObj, weaponId) {
  const lvl = saveObj.mastery?.[weaponId]?.lvl || 1;
  return {
    lvl,
    dmg: 1 + (lvl - 1) * 0.10,
    rof: 1 + (lvl - 1) * 0.03,
  };
}
