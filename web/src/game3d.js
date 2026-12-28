import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {
  BUILDING_CATEGORIES,
  initUIEnhancements,
  updateShelterKPIs,
  updateDepotIncomeKPI,
  updateShelterCallout,
  filterBuildings,
  filterHeroes,
  filterZones,
  updateResultCount,
  updateMapProgress,
  updateNavIndicator,
  observeResources,
  closeOnboarding,
  isOnboardingOpen,
  maybeAutoShowOnboarding,
  isTypingInInput
} from './ui-enhancements.js';
import { createShelter3D } from './shelter3d.js';
import {
  migrateProgressionSave,
  getMissionDef,
  trackMission,
  getUnclaimedMissionCount,
  getStreakBonusMul,
  getStarUpCostCores,
  getHeroStarMul,
  getMasteryXpNeeded,
  addMasteryXp,
  getMasteryMul,
  MAX_HERO_STARS,
  MASTERY_MAX_LVL
} from './progression.js';

// =========================================================================
// CONSTANTS & GAME DATA
// =========================================================================

const ZONES = [
  { id: 0, name: 'Dusty Outskirts', boss: 'Subject Zero',     skyTop: 0x1e1318, skyMid: 0x8f4324, skyBot: 0xf4a259, sunCol: 0xffe4a8, sunY: 0.22, fog: 0x824a2b, sun: 0xffd89c, hemiTop: 0xffdca8, hemiBot: 0x523624, road: '#302a26', stripe: '#f5b841', ground: 0x62422f, lamp: 0xffc66d, weather: 'dust',   swatch: '#e8a25d', neon: '#f59e0b', sign: 'EXIT 04 · DOWNTOWN' },
  { id: 1, name: 'Bio-Refinery',    boss: 'Acid Goliath',     skyTop: 0x061614, skyMid: 0x164a3b, skyBot: 0x77d694, sunCol: 0xcaffbf, sunY: 0.26, fog: 0x1d4d3e, sun: 0xaef5be, hemiTop: 0x9ef0b8, hemiBot: 0x1b3329, road: '#222b27', stripe: '#a7d95b', ground: 0x263f35, lamp: 0x86efac, weather: 'spores', swatch: '#4ade80', neon: '#4ade80', sign: 'SECTOR B · BIO-LAB' },
  { id: 2, name: 'Dead Highway',    boss: 'Iron Juggernaut',  skyTop: 0x161824, skyMid: 0x454659, skyBot: 0xb7b1bf, sunCol: 0xe2e8f0, sunY: 0.28, fog: 0x4e4e5e, sun: 0xe2e8f0, hemiTop: 0xcbd5e1, hemiBot: 0x2b2b36, road: '#26262e', stripe: '#f1f5f9', ground: 0x403e48, lamp: 0xe2e8f0, weather: 'ash',    swatch: '#94a3b8', neon: '#38bdf8', sign: 'I-95 NORTH · EVAC' },
  { id: 3, name: 'Red Quarantine',  boss: 'Crimson Butcher',  skyTop: 0x19080c, skyMid: 0x6b181d, skyBot: 0xe6533e, sunCol: 0xffb4a2, sunY: 0.20, fog: 0x6f2021, sun: 0xff9b85, hemiTop: 0xff8a75, hemiBot: 0x351717, road: '#2c1d1d', stripe: '#f87171', ground: 0x4f2626, lamp: 0xf87171, weather: 'embers', swatch: '#ef4444', neon: '#ef4444', sign: 'QUARANTINE · NO ENTRY' },
  { id: 4, name: 'Midnight Citadel',boss: 'Overlord X',       skyTop: 0x050817, skyMid: 0x16244f, skyBot: 0x4b77b8, sunCol: 0xbae6fd, sunY: 0.34, fog: 0x192852, sun: 0xbae6fd, hemiTop: 0x7dd3fc, hemiBot: 0x18203a, road: '#1c2234', stripe: '#38bdf8', ground: 0x202a44, lamp: 0x7dd3fc, weather: 'rain',   swatch: '#38bdf8', neon: '#22d3ee', sign: 'CITADEL · FINAL LINE' }
];

const WEAPONS = {
  rifle:    { id: 'rifle',    name: 'Tactical Rifle', icon: '🔫', rate: 1.0,  dmgMul: 1.0,  pellets: 1, spread: 0.03, speed: 60, pierce: 1, color: 0xfde047, gateBonus: 1, size: 0.12 },
  smg:      { id: 'smg',      name: 'Dual SMG',       icon: '⚡', rate: 1.75, dmgMul: 0.78, pellets: 2, spread: 0.11, speed: 62, pierce: 1, color: 0xfcd34d, gateBonus: 1, size: 0.11 },
  shotgun:  { id: 'shotgun',  name: 'Riot Shotgun',   icon: '💥', rate: 0.78, dmgMul: 0.92, pellets: 5, spread: 0.28, speed: 56, pierce: 1, color: 0xfb923c, gateBonus: 2, size: 0.15 },
  minigun:  { id: 'minigun',  name: 'Vulcan Minigun', icon: '🔥', rate: 2.55, dmgMul: 0.85, pellets: 1, spread: 0.13, speed: 66, pierce: 2, color: 0xfacc15, gateBonus: 1, size: 0.12 },
  plasma:   { id: 'plasma',   name: 'Plasma Rail',    icon: '⚛️', rate: 1.15, dmgMul: 2.15, pellets: 1, spread: 0.02, speed: 76, pierce: 4, color: 0x22d3ee, gateBonus: 2, size: 0.20 },
  launcher: { id: 'launcher', name: 'Frag Launcher',  icon: '🚀', rate: 0.72, dmgMul: 2.35, pellets: 1, spread: 0.02, speed: 48, pierce: 1, splash: 3.9, color: 0xf97316, gateBonus: 3, size: 0.26 }
};

const BUILDINGS = [
  { id: 'hq',       name: 'Command HQ',      icon: '🏛️', baseCost: 80,  costMul: 1.55, maxLvl: 15, stat: l => `+${l * 12}% Scrap`, next: l => `+${(l+1)*12}% Scrap` },
  { id: 'wall',     name: 'Fortress Wall',   icon: '🧱', baseCost: 70,  costMul: 1.52, maxLvl: 15, stat: l => `${100 + l * 35} HP · +${Math.floor(l/2)} Troops`, next: l => `${100 + (l+1)*35} HP` },
  { id: 'lab',      name: 'Weapons Lab',     icon: '⚙️', baseCost: 75,  costMul: 1.54, maxLvl: 15, stat: l => `+${l * 18}% Damage`, next: l => `+${(l+1)*18}% Damage` },
  { id: 'barracks', name: 'Barracks',        icon: '⛺', baseCost: 90,  costMul: 1.58, maxLvl: 15, stat: l => `+${l} Start · +${l*6}% RoF`, next: l => `+${l+1} Start · +${(l+1)*6}% RoF` },
  { id: 'depot',    name: 'Scavenger Depot', icon: '📦', baseCost: 65,  costMul: 1.48, maxLvl: 15, stat: l => `${18 + l * 16} Scrap/min`, next: l => `${18 + (l+1)*16} Scrap/min` },
  { id: 'medbay',   name: 'Medbay',          icon: '🏥', baseCost: 100, costMul: 1.6,  maxLvl: 10, stat: l => `-${Math.min(60, l * 6)}% Hit Loss`, next: l => `-${Math.min(60, (l+1)*6)}% Loss` }
];

const HERO_DEFS = [
  {
    id: 'vance', name: 'Vance', role: 'Captain', color: 0xf59e0b, accent: '#fef08a',
    skillName: 'Airstrike', skillShort: 'Strike', skillIcon: '✈️', chargeNeeded: 26,
    skillDesc: 'Napalm carpet-bomb sweeps the highway',
    recruitCores: 0, baseAtk: 10, baseRoF: 0.05,
    portrait: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" fill="#2b1e16"/><circle cx="32" cy="40" r="24" fill="#4a3121"/><path d="M10 64 Q32 46 54 64Z" fill="#5c452d"/><rect x="25" y="42" width="14" height="12" fill="#d9a074"/><circle cx="32" cy="30" r="13" fill="#e5b085"/><path d="M18 27 Q20 12 32 12 Q44 12 46 27 Z" fill="#4b5563"/><rect x="17" y="23" width="30" height="5" rx="2" fill="#f59e0b"/><rect x="25" y="29" width="5" height="3" rx="1" fill="#1c1917"/><rect x="34" y="29" width="5" height="3" rx="1" fill="#1c1917"/><path d="M27 37 Q32 40 37 37" stroke="#7c2d12" stroke-width="2" fill="none"/><path d="M19 56 L26 48 L32 54 L38 48 L45 56" fill="#d97706"/></svg>`
  },
  {
    id: 'marcus', name: 'Marcus', role: 'Gunner', color: 0xef4444, accent: '#fca5a5',
    skillName: 'Overdrive', skillShort: 'Drive', skillIcon: '🔥', chargeNeeded: 30,
    skillDesc: 'Doubles fire rate & piercing rounds for 6s',
    recruitCores: 20, baseAtk: 14, baseRoF: 0.12,
    portrait: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" fill="#261414"/><path d="M8 64 Q32 44 56 64Z" fill="#7f1d1d"/><circle cx="32" cy="31" r="14" fill="#a16c49"/><rect x="20" y="15" width="24" height="9" rx="3" fill="#1f2937"/><rect x="18" y="20" width="28" height="4" rx="2" fill="#ef4444"/><rect x="23" y="28" width="18" height="5" rx="1.5" fill="#0f172a"/><rect x="24" y="29" width="7" height="3" fill="#f87171"/><rect x="33" y="29" width="7" height="3" fill="#f87171"/><rect x="26" y="39" width="12" height="3" rx="1" fill="#3f2010"/><rect x="15" y="51" width="34" height="7" rx="2" fill="#f59e0b" opacity="0.85"/></svg>`
  },
  {
    id: 'elena', name: 'Elena', role: 'Cryo', color: 0x22d3ee, accent: '#a5f3fc',
    skillName: 'Frost Nova', skillShort: 'Frost', skillIcon: '❄️', chargeNeeded: 28,
    skillDesc: 'Freezes all zombies for 4.5s & shatters acid',
    recruitCores: 35, baseAtk: 12, baseRoF: 0.08,
    portrait: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" fill="#0f1f26"/><path d="M10 64 Q32 45 54 64Z" fill="#155e75"/><path d="M17 36 Q16 14 32 13 Q48 14 47 36 L44 46 L20 46 Z" fill="#1e293b"/><circle cx="32" cy="31" r="12" fill="#f1c5a4"/><rect x="21" y="27" width="22" height="7" rx="3" fill="#22d3ee" opacity="0.9"/><rect x="23" y="29" width="7" height="3" fill="#ecfeff" opacity="0.75"/><path d="M28 38 Q32 41 36 38" stroke="#9a3412" stroke-width="1.8" fill="none"/><circle cx="32" cy="52" r="4" fill="#67e8f9"/></svg>`
  },
  {
    id: 'sera', name: 'Sera', role: 'Medic', color: 0x34d399, accent: '#a7f3d0',
    skillName: 'Drop Pod', skillShort: 'Drops', skillIcon: '🪂', chargeNeeded: 32,
    skillDesc: 'Drops +8 soldiers & repairs Fortress Wall',
    recruitCores: 50, baseAtk: 11, baseRoF: 0.09,
    portrait: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" fill="#10221c"/><path d="M10 64 Q32 45 54 64Z" fill="#065f46"/><path d="M17 33 Q17 12 32 12 Q47 12 47 33 Z" fill="#f3f4f6"/><rect x="29" y="15" width="6" height="12" fill="#10b981"/><rect x="26" y="18" width="12" height="6" fill="#10b981"/><circle cx="32" cy="32" r="12" fill="#e8ba96"/><circle cx="27" cy="31" r="2" fill="#0f172a"/><circle cx="37" cy="31" r="2" fill="#0f172a"/><path d="M28 38 Q32 41 36 38" stroke="#7c2d12" stroke-width="1.8" fill="none"/><rect x="22" y="51" width="20" height="8" rx="3" fill="#34d399"/></svg>`
  }
];

const ROAD_HALF = 5.4;
const SPAWN_Z = -48;
const PLAYER_Z = -1.6; // Raised forward so large squads never clip bottom edge

// =========================================================================
// PERSISTENCE & NATIVE BRIDGE
// =========================================================================

const SAVE_KEY = 'last_human_3d_save_v1';
const native = window.AndroidNative || null;

function haptic(ms = 22) {
  try {
    if (native && typeof native.vibrate === 'function') native.vibrate(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch {}
}

function defaultSave() {
  return {
    scrap: 120,
    cores: 10,
    highestStage: 0,
    selectedStage: 0,
    endlessBest: 0,
    lastCollectTs: Date.now(),
    buildings: { hq: 1, wall: 1, lab: 1, barracks: 1, depot: 1, medbay: 0 },
    heroes: {
      vance:  { unlocked: true,  lvl: 1 },
      marcus: { unlocked: false, lvl: 1 },
      elena:  { unlocked: false, lvl: 1 },
      sera:   { unlocked: false, lvl: 1 }
    },
    squad: ['vance'],
    muted: false,
    onboardingSeen: false
  };
}

let save = loadSave();
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    const d = defaultSave();
    const out = !raw ? d : (() => {
      const p = JSON.parse(raw);
      return { ...d, ...p, buildings: { ...d.buildings, ...(p.buildings || {}) }, heroes: { ...d.heroes, ...(p.heroes || {}) }, squad: (Array.isArray(p.squad) && p.squad.length) ? p.squad.slice(0, 3) : ['vance'] };
    })();
    return migrateProgressionSave(out, HERO_DEFS.map(h => h.id), Object.keys(WEAPONS));
  } catch { return migrateProgressionSave(defaultSave(), HERO_DEFS.map(h => h.id), Object.keys(WEAPONS)); }
}
function persistSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {}
}
function getDepotPending() {
  const mins = Math.min(240, Math.max(0, (Date.now() - save.lastCollectTs) / 60000));
  return Math.floor(mins * (18 + (save.buildings.depot || 0) * 16));
}
function getStats() {
  const b = save.buildings;
  let heroAtk = 0, heroRoF = 0;
  save.squad.forEach(hid => {
    const def = HERO_DEFS.find(h => h.id === hid);
    const st = save.heroes[hid];
    if (def && st && st.unlocked) {
      const starMul = getHeroStarMul(st.stars || 1);
      heroAtk += def.baseAtk * (1 + (st.lvl - 1) * 0.25) * starMul.atk;
      heroRoF += def.baseRoF * (1 + (st.lvl - 1) * 0.08) * starMul.rof;
    }
  });
  const baseDmg = (12 + heroAtk * 0.55) * (1 + b.lab * 0.18);
  const baseRoF = 4.6 * (1 + b.barracks * 0.06 + heroRoF);
  const startTroops = Math.min(20, 3 + b.barracks + Math.floor(b.wall / 2));
  const maxWallHp = 100 + b.wall * 35;
  const scrapMul = (1 + b.hq * 0.12) * getStreakBonusMul(save);
  const lossRed = Math.min(0.6, b.medbay * 0.06);
  const power = Math.round(baseDmg * 3 + startTroops * 18 + maxWallHp * 0.4 + baseRoF * 12);
  return { baseDmg, baseRoF, startTroops, maxWallHp, scrapMul, lossRed, power };
}

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function rand(a, b) { return a + Math.random() * (b - a); }
function fmtNum(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1) + 'K';
  return Math.floor(n).toString();
}

// =========================================================================
// AUDIO ENGINE (Procedural SFX + Adaptive Offline Tactical Synth Loop)
// =========================================================================

const SFX = (() => {
  let ctx = null, lastShot = 0, lastHit = 0, musicStep = 0, lastBeat = 0;
  function ensure() {
    if (save.muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(f0, f1, dur, type = 'triangle', vol = 0.08, delay = 0) {
    const c = ensure(); if (!c) return;
    const now = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, now);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g); g.connect(c.destination);
    o.start(now); o.stop(now + dur + 0.02);
  }
  function noise(dur, freq = 900, vol = 0.1, delay = 0) {
    const c = ensure(); if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = c.createGain(), now = c.currentTime + delay;
    g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(now);
  }
  function musicTick(inBattle, isBoss) {
    if (save.muted || save.musicMuted || !ctx || ctx.state !== 'running') return;
    const now = performance.now();
    const stepMs = isBoss ? 190 : inBattle ? 240 : 480;
    if (now - lastBeat < stepMs) return;
    lastBeat = now;
    const bassSeq = isBoss ? [73.4, 73.4, 87.3, 69.3, 73.4, 98.0, 82.4, 65.4] : inBattle ? [82.4, 82.4, 98.0, 73.4, 82.4, 110.0, 98.0, 73.4] : [110.0, 0, 130.8, 0, 98.0, 0, 123.5, 0];
    const note = bassSeq[musicStep % bassSeq.length];
    if (note > 0) tone(note, note * 0.99, inBattle ? 0.17 : 0.38, inBattle ? 'sawtooth' : 'sine', inBattle ? 0.018 : 0.015);
    if (inBattle && musicStep % 2 === 0) tone(110, 42, 0.09, 'sine', isBoss ? 0.05 : 0.032);
    if (inBattle && musicStep % 2 === 1) noise(0.035, 3600, isBoss ? 0.022 : 0.012);
    musicStep++;
  }
  return {
    unlock: ensure,
    musicTick,
    shoot(w) {
      const t = performance.now(); if (t - lastShot < 60) return; lastShot = t;
      if (w === 'plasma') tone(760, 220, 0.08, 'sawtooth', 0.04);
      else if (w === 'shotgun') { noise(0.09, 1400, 0.08); tone(150, 55, 0.08, 'square', 0.04); }
      else if (w === 'launcher') { tone(190, 60, 0.14, 'sawtooth', 0.07); }
      else if (w === 'minigun') tone(320 + Math.random()*60, 120, 0.04, 'square', 0.025);
      else tone(420 + Math.random()*40, 140, 0.05, 'triangle', 0.03);
    },
    hit() { const t = performance.now(); if (t - lastHit < 48) return; lastHit = t; tone(240 + Math.random()*70, 95, 0.035, 'triangle', 0.022); },
    shieldClang() { const t = performance.now(); if (t - lastHit < 65) return; lastHit = t; tone(920, 540, 0.05, 'square', 0.025); },
    gateTick(pos) { tone(pos ? 560 : 280, pos ? 740 : 340, 0.04, 'sine', 0.03); },
    gatePass(pos) { if (pos) { tone(523, 523, 0.09, 'triangle', 0.09); tone(659, 659, 0.09, 'triangle', 0.09, 0.06); tone(784, 1046, 0.18, 'triangle', 0.1, 0.12); haptic(28); } else { tone(210, 110, 0.2, 'sawtooth', 0.08); haptic(45); } },
    explode() { noise(0.32, 420, 0.2); tone(110, 32, 0.28, 'sine', 0.18); haptic(55); },
    airdrop() { tone(880, 440, 0.18, 'sine', 0.06); tone(660, 990, 0.16, 'triangle', 0.06, 0.16); },
    pickup() { tone(587, 880, 0.09, 'triangle', 0.08); tone(880, 1174, 0.16, 'triangle', 0.09, 0.07); haptic(30); },
    upgrade() { tone(440, 660, 0.08, 'triangle', 0.08); tone(660, 880, 0.13, 'triangle', 0.09, 0.06); haptic(20); },
    starUp() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.08, i * 0.055)); haptic(55); },
    missionClaim() { [659, 880, 1174].forEach((f, i) => tone(f, f, 0.14, 'triangle', 0.09, i * 0.06)); haptic(35); },
    bossWarn() { tone(180, 120, 0.26, 'sawtooth', 0.09); tone(180, 110, 0.28, 'sawtooth', 0.09, 0.3); haptic(100); },
    bossPhase() { tone(140, 290, 0.28, 'sawtooth', 0.1); noise(0.2, 1100, 0.11, 0.05); haptic(85); },
    skill() { tone(330, 990, 0.22, 'sawtooth', 0.07); noise(0.24, 1800, 0.09); haptic(65); },
    playerHit() { noise(0.14, 600, 0.12); tone(130, 50, 0.15, 'square', 0.09); haptic(50); },
    victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.1, i * 0.09)); haptic(80); },
    defeat() { [293, 246, 220, 164].forEach((f, i) => tone(f, f * 0.96, 0.26, 'sawtooth', 0.07, i * 0.12)); haptic(120); }
  };
})();

// =========================================================================
// THREE.JS SCENE, SKY DOME & LIGHTING
// =========================================================================

const glCanvas = document.getElementById('gl-canvas');
const hudCanvas = document.getElementById('hud-overlay-canvas');
const hudCtx = hudCanvas.getContext('2d');

const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, 1, 0.5, 220);
const baseCamPos = new THREE.Vector3(0, 9.2, 13.8);
camera.position.copy(baseCamPos);
camera.lookAt(0, 1.5, -15);

// 3-stop Atmospheric Gradient Sky Dome with Sun/Moon Disc
const skyUniforms = {
  uTop:    { value: new THREE.Color(ZONES[0].skyTop) },
  uMid:    { value: new THREE.Color(ZONES[0].skyMid) },
  uBot:    { value: new THREE.Color(ZONES[0].skyBot) },
  uSunCol: { value: new THREE.Color(ZONES[0].sunCol) },
  uSunDir: { value: new THREE.Vector3(0.08, ZONES[0].sunY, -1.0).normalize() },
  uTime:   { value: 0 }
};
const skyMat = new THREE.ShaderMaterial({
  uniforms: skyUniforms,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  vertexShader: `
    varying vec3 vWorldDir;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldDir = normalize(position);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uTop, uMid, uBot, uSunCol, uSunDir;
    uniform float uTime;
    varying vec3 vWorldDir;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    void main() {
      float h = clamp(vWorldDir.y, 0.0, 1.0);
      vec3 col = mix(uBot, uMid, smoothstep(0.0, 0.24, h));
      col = mix(col, uTop, smoothstep(0.22, 0.72, h));
      // Drifting apocalypse cloud/smoke wisps
      if (vWorldDir.y > 0.01) {
        vec2 cuv = vWorldDir.xz / (vWorldDir.y + 0.22) * 1.15 + vec2(uTime * 0.022, uTime * 0.008);
        float n1 = noise(cuv);
        float n2 = noise(cuv * 2.1 + vec2(3.7, -1.9));
        float cl = n1 * 0.62 + n2 * 0.38;
        float cloudMask = smoothstep(0.40, 0.72, cl) * smoothstep(0.01, 0.12, h) * (1.0 - smoothstep(0.58, 0.92, h));
        float rim = smoothstep(0.40, 0.56, cl) * (1.0 - smoothstep(0.56, 0.74, cl));
        vec3 darkCloud = mix(uTop, vec3(0.18, 0.09, 0.07), 0.45);
        col = mix(col, darkCloud, cloudMask * 0.62);
        col += uSunCol * rim * 0.36 * smoothstep(0.01, 0.14, h);
      }
      // Sun / Moon disc + atmospheric halo
      float sd = max(0.0, dot(normalize(vWorldDir), normalize(uSunDir)));
      col += uSunCol * pow(sd, 6.0) * 0.42;
      col += uSunCol * smoothstep(0.9965, 0.9988, sd) * 1.35;
      gl_FragColor = vec4(col, 1.0);
    }
  `
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 16), skyMat);
scene.add(skyDome);

const hemiLight = new THREE.HemisphereLight(ZONES[0].hemiTop, ZONES[0].hemiBot, 1.35);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(ZONES[0].sun, 2.2);
sunLight.position.set(10, 24, 14);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 1024;
sunLight.shadow.mapSize.height = 1024;
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 72;
sunLight.shadow.camera.left = -14;
sunLight.shadow.camera.right = 14;
sunLight.shadow.camera.top = 18;
sunLight.shadow.camera.bottom = -48;
scene.add(sunLight);

const squadFillLight = new THREE.DirectionalLight(0xcbe4ff, 1.15);
squadFillLight.position.set(-8, 11, 20);
scene.add(squadFillLight);

const muzzlePointLight = new THREE.PointLight(0xffb84d, 0, 14);
muzzlePointLight.position.set(0, 2.0, PLAYER_Z - 1.5);
scene.add(muzzlePointLight);

scene.fog = new THREE.FogExp2(ZONES[0].fog, 0.0155);

let W = 420, H = 760;
function resize() {
  W = window.innerWidth; H = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.fov = W / H < 0.7 ? 56 : W / H < 1.1 ? 49 : 44;
  camera.updateProjectionMatrix();
  hudCanvas.width = Math.floor(W * dpr);
  hudCanvas.height = Math.floor(H * dpr);
  hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// =========================================================================
// PROCEDURAL PBR ENVIRONMENT (ROAD, CITY FACADES, GANTRIES, LAMPS, CARS, WALL)
// =========================================================================

function makeRoadTexture(roadHex, stripeHex) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = roadHex; g.fillRect(0, 0, 512, 512);
  // Asphalt aggregate & grunge
  for (let i = 0; i < 4200; i++) {
    const v = 18 + Math.floor(Math.random() * 52);
    g.fillStyle = `rgba(${v},${v-2},${v-4},0.28)`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random()*2, 2 + Math.random()*2);
  }
  // Subtle road cracks
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 2;
  for (let cr = 0; cr < 5; cr++) {
    let cx = rand(40, 470), cy = rand(0, 512);
    g.beginPath(); g.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) { cx += rand(-24, 24); cy += rand(10, 32); g.lineTo(cx, cy); }
    g.stroke();
  }
  // Oil & tire tracks
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.fillRect(96, 0, 58, 512); g.fillRect(358, 0, 58, 512);
  // Shoulder solid stripes
  g.fillStyle = 'rgba(255,255,255,0.52)';
  g.fillRect(18, 0, 10, 512); g.fillRect(484, 0, 10, 512);
  // Center dashed line + crosswalk-style hazard ticks
  g.fillStyle = stripeHex;
  for (let y = 16; y < 512; y += 128) g.fillRect(248, y, 16, 74);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5.5); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGroundTexture(hexNum) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const col = new THREE.Color(hexNum);
  g.fillStyle = `#${col.getHexString()}`; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const shade = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.14)';
    g.fillStyle = shade; g.fillRect(Math.random()*256, Math.random()*256, 3 + Math.random()*6, 3 + Math.random()*6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBuildingFacadeTex(litHex = '#fbbf24') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#221d1c'; g.fillRect(0, 0, 256, 512);
  // Vertical architectural concrete ribs
  for (let x = 0; x < 256; x += 32) {
    g.fillStyle = x % 64 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.18)';
    g.fillRect(x, 0, 8, 512);
  }
  // Horizontal floor bands + windows
  for (let y = 18; y < 500; y += 26) {
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y - 4, 256, 3);
    for (let x = 10; x < 246; x += 28) {
      const roll = Math.random();
      if (roll > 0.78) {
        g.fillStyle = litHex; g.globalAlpha = rand(0.45, 0.92);
      } else if (roll > 0.55) {
        g.fillStyle = '#475569'; g.globalAlpha = 0.55;
      } else {
        g.fillStyle = '#0c0a09'; g.globalAlpha = 0.85;
      }
      g.fillRect(x, y, 18, 15);
    }
    g.globalAlpha = 1;
  }
  // Weathered bottom soot
  const sg = g.createLinearGradient(0, 380, 0, 512);
  sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = sg; g.fillRect(0, 380, 256, 132);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeGantrySignTex(text, accent) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#065f46'; g.fillRect(0, 0, 512, 96);
  g.strokeStyle = '#f8fafc'; g.lineWidth = 6; g.strokeRect(5, 5, 502, 86);
  g.fillStyle = accent; g.fillRect(5, 5, 16, 86);
  g.fillStyle = '#f8fafc'; g.font = '900 32px Impact, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 260, 48);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const roadMat = new THREE.MeshStandardMaterial({ map: makeRoadTexture(ZONES[0].road, ZONES[0].stripe), roughness: 0.9, metalness: 0.08 });
const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 82), roadMat);
roadMesh.rotation.x = -Math.PI / 2; roadMesh.position.set(0, 0, -26); roadMesh.receiveShadow = true;
scene.add(roadMesh);

const groundMat = new THREE.MeshStandardMaterial({ map: makeGroundTexture(ZONES[0].ground), roughness: 1.0 });
const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), groundMat);
groundMesh.rotation.x = -Math.PI / 2; groundMesh.position.set(0, -0.07, -36); groundMesh.receiveShadow = true;
scene.add(groundMesh);

// Glowing roadside defense line curb pylons (cleanly outside squad lanes)
const pylonMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
[-1, 1].forEach(side => {
  const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, 0.28), pylonMat);
  pylon.position.set(side * (ROAD_HALF + 0.12), 0.68, PLAYER_Z - 0.55);
  scene.add(pylon);
  const tick = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.03, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })
  );
  tick.position.set(side * (ROAD_HALF - 0.55), 0.03, PLAYER_Z - 0.55);
  scene.add(tick);
});

const wallGroup = new THREE.Group();
const sandMat = new THREE.MeshStandardMaterial({ color: 0x9c8566, roughness: 0.95 });
const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 });
for (let i = -5; i <= 5; i++) {
  if (Math.abs(i) < 2) continue; // Low open center lane for clean sightline
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.65), i % 2 === 0 ? sandMat : steelMat);
  block.position.set(i * 0.98, 0.27, 4.1);
  wallGroup.add(block);
}
scene.add(wallGroup);

// Scrolling Highway Environment
const envGroup = new THREE.Group();
scene.add(envGroup);
const scrollingProps = [];
const lampGlowMats = [];
const gantrySignMats = [];
const facadeMats = [
  new THREE.MeshStandardMaterial({ map: makeBuildingFacadeTex('#fbbf24'), roughness: 0.85 }),
  new THREE.MeshStandardMaterial({ map: makeBuildingFacadeTex('#fde68a'), roughness: 0.85 }),
  new THREE.MeshStandardMaterial({ map: makeBuildingFacadeTex('#7dd3fc'), roughness: 0.85 })
];

// Concrete Jersey barriers with alternating hazard stripes
const barrierA = new THREE.MeshStandardMaterial({ color: 0x736b63, roughness: 0.88 });
const barrierB = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.68 });
for (let i = 0; i < 20; i++) {
  const z = -58 + i * 3.8;
  [-1, 1].forEach(side => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.88, 3.35), i % 2 === 0 ? barrierA : barrierB);
    b.position.set(side * (ROAD_HALF + 0.36), 0.44, z);
    b.castShadow = true; b.receiveShadow = true;
    envGroup.add(b); scrollingProps.push(b);
  });
}

// Curved Streetlamp Poles + Warm Light Cones
const poleMat = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.7, roughness: 0.35 });
for (let i = 0; i < 6; i++) {
  const z = -54 + i * 12;
  [-1, 1].forEach(side => {
    const lamp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 6.2, 6), poleMat);
    pole.position.y = 3.1; lamp.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.12), poleMat);
    arm.position.set(-side * 0.75, 6.1, 0); lamp.add(arm);
    const lm = new THREE.MeshBasicMaterial({ color: ZONES[0].lamp });
    lampGlowMats.push(lm);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.28), lm);
    bulb.position.set(-side * 1.4, 5.98, 0); lamp.add(bulb);
    // Soft light cone pool on ground
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(1.75, 6.0, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: ZONES[0].lamp, transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false })
    );
    cone.position.set(-side * 1.4, 3.0, 0); lamp.add(cone);
    lampGlowMats.push(cone.material);

    lamp.position.set(side * (ROAD_HALF + 0.9), 0, z);
    envGroup.add(lamp); scrollingProps.push(lamp);
  });
}

// Overhead Highway Gantry Arches
for (let i = 0; i < 2; i++) {
  const gantry = new THREE.Group();
  gantry.userData.isGantry = true;
  const colL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 8.2, 0.45), steelMat);
  colL.position.set(-ROAD_HALF - 1.1, 4.1, 0); gantry.add(colL);
  const colR = colL.clone(); colR.position.x = ROAD_HALF + 1.1; gantry.add(colR);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF * 2 + 2.6, 0.42, 0.42), steelMat);
  beam.position.set(0, 7.8, 0); gantry.add(beam);
  const sm = new THREE.MeshBasicMaterial({ map: makeGantrySignTex(ZONES[0].sign, ZONES[0].neon) });
  gantrySignMats.push(sm);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.35), sm);
  sign.position.set(0, 7.8, 0.24); gantry.add(sign);
  gantry.position.z = i === 0 ? -24 : -60;
  envGroup.add(gantry); scrollingProps.push(gantry);
}

// Textured Skyline Skyscrapers + Rooftop Antennas/Water Towers + Multi-Part Wrecked Cars
function createWreckedCar(side) {
  const car = new THREE.Group();
  const paintCol = [0x6e473b, 0x475569, 0x5f5f57, 0x7c2d12, 0x334155][Math.floor(Math.random()*5)];
  const paint = new THREE.MeshStandardMaterial({ color: paintCol, roughness: 0.62, metalness: 0.25 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.62, 3.6), paint);
  body.position.y = 0.48; body.castShadow = true; car.add(body);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.56, 1.85), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.4 }));
  cab.position.set(0, 1.02, -0.18); cab.castShadow = true; car.add(cab);
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  [[-0.86, 1.1], [0.86, 1.1], [-0.86, -1.1], [0.86, -1.1]].forEach(([wx, wz]) => {
    const wh = new THREE.Mesh(wheelGeo, wheelMat);
    wh.rotation.z = Math.PI / 2; wh.position.set(wx, 0.32, wz); car.add(wh);
  });
  const tlMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  [-0.64, 0.64].forEach(lx => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.08), tlMat);
    tl.position.set(lx, 0.54, 1.82); car.add(tl);
  });
  car.rotation.y = side * rand(0.12, 0.42);
  return car;
}

for (let i = 0; i < 20; i++) {
  const side = i % 2 === 0 ? -1 : 1;
  const h = rand(9, 28), w = rand(4.6, 8.2), d = rand(4.6, 8.2);
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMats[i % facadeMats.length]);
  box.position.y = h * 0.5; g.add(box);
  // Rooftop AC unit / antenna spire
  const ac = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 0.9, d * 0.35), steelMat);
  ac.position.set(rand(-1, 1), h + 0.45, rand(-1, 1)); g.add(ac);
  if (Math.random() > 0.45) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 4.5, 5), poleMat);
    ant.position.set(rand(-w*0.25, w*0.25), h + 2.25, 0); g.add(ant);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    beacon.position.set(ant.position.x, h + 4.55, 0); g.add(beacon);
  }
  g.position.set(side * (ROAD_HALF + 8.5 + rand(0, 7)), 0, -64 + i * 3.8);
  envGroup.add(g); scrollingProps.push(g);

  if (i % 3 === 0) {
    const car = createWreckedCar(side);
    car.position.set(side * (ROAD_HALF + 2.65), 0, -56 + i * 3.6);
    envGroup.add(car); scrollingProps.push(car);
  }
}

// 3D Ambient Atmospheric Weather Motes (dust / spores / embers / rain)
const weatherCount = 110;
const weatherGeo = new THREE.BufferGeometry();
const weatherPos = new Float32Array(weatherCount * 3);
for (let i = 0; i < weatherCount; i++) {
  weatherPos[i * 3]     = rand(-16, 16);
  weatherPos[i * 3 + 1] = rand(0.5, 14);
  weatherPos[i * 3 + 2] = rand(-42, 12);
}
weatherGeo.setAttribute('position', new THREE.BufferAttribute(weatherPos, 3));
const weatherMat = new THREE.PointsMaterial({ color: 0xfde68a, size: 0.18, transparent: true, opacity: 0.6 });
const weatherPts = new THREE.Points(weatherGeo, weatherMat);
scene.add(weatherPts);

function applyZoneTheme(zone) {
  skyUniforms.uTop.value.setHex(zone.skyTop);
  skyUniforms.uMid.value.setHex(zone.skyMid);
  skyUniforms.uBot.value.setHex(zone.skyBot);
  skyUniforms.uSunCol.value.setHex(zone.sunCol);
  skyUniforms.uSunDir.value.set(0.08, zone.sunY, -1.0).normalize();
  scene.fog.color.setHex(zone.fog);
  sunLight.color.setHex(zone.sun);
  hemiLight.color.setHex(zone.hemiTop);
  hemiLight.groundColor.setHex(zone.hemiBot);
  if (roadMat.map) roadMat.map.dispose();
  roadMat.map = makeRoadTexture(zone.road, zone.stripe); roadMat.needsUpdate = true;
  if (groundMat.map) groundMat.map.dispose();
  groundMat.map = makeGroundTexture(zone.ground); groundMat.needsUpdate = true;
  lampGlowMats.forEach(m => m.color.setHex(zone.lamp));
  const stex = makeGantrySignTex(zone.sign, zone.neon);
  gantrySignMats.forEach(m => { if (m.map) m.map.dispose(); m.map = stex; m.needsUpdate = true; });
  weatherMat.color.setHex(zone.weather === 'spores' ? 0xa3e635 : zone.weather === 'embers' ? 0xfb923c : zone.weather === 'rain' ? 0xbae6fd : 0xfde68a);
  weatherMat.size = zone.weather === 'rain' ? 0.12 : 0.22;
}

// =========================================================================
// 3D WEAPON MODELS (HELD BY SOLDIERS, SWAPPABLE MID-BATTLE!)
// =========================================================================

const gunMetalMat = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.78, roughness: 0.3 });
const gunLightMat = new THREE.MeshStandardMaterial({ color: 0x71717a, metalness: 0.65, roughness: 0.38 });
const gunWoodMat  = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
const gunOliveMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.72 });
const gunWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.35, roughness: 0.35 });
const plasmaGlow  = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
const flashMatShared = new THREE.MeshBasicMaterial({ color: 0xfff08a, transparent: true, opacity: 0.95 });

function makeMuzzleFlash() {
  const f = new THREE.Group();
  const c1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), flashMatShared);
  c1.scale.set(1.1, 1.1, 2.2); f.add(c1);
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.08), flashMatShared); f.add(c2);
  const c3 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), flashMatShared); f.add(c3);
  f.visible = false;
  return f;
}

function createWeaponMesh(weaponId) {
  const group = new THREE.Group();
  let spinPart = null;
  let flashZ = -0.95;

  if (weaponId === 'rifle') {
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.56), gunMetalMat); group.add(rec);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.28), gunWoodMat); stock.position.set(0, -0.02, 0.38); group.add(stock);
    const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.52, 6), gunLightMat); brl.rotation.x = Math.PI/2; brl.position.set(0, 0.02, -0.48); group.add(brl);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.1), gunMetalMat); mag.position.set(0, -0.15, -0.05); mag.rotation.x = 0.25; group.add(mag);
    const scope = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.18), gunLightMat); scope.position.set(0, 0.1, 0.02); group.add(scope);
    flashZ = -0.82;
  } else if (weaponId === 'smg') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.38), gunMetalMat); group.add(body);
    const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 6), gunLightMat); brl.rotation.x = Math.PI/2; brl.position.set(0, 0.02, -0.26); group.add(brl);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.07), gunLightMat); mag.position.set(0, -0.14, -0.02); group.add(mag);
    // Second compact SMG offset to left hand side
    const left = group.clone(); left.position.set(-0.52, 0, 0); group.add(left);
    flashZ = -0.48;
  } else if (weaponId === 'shotgun') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 0.52), gunMetalMat); group.add(body);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.3), gunWoodMat); stock.position.set(0, -0.03, 0.36); group.add(stock);
    const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.56, 8), gunLightMat); brl.rotation.x = Math.PI/2; brl.position.set(0, 0.03, -0.48); group.add(brl);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.22), gunWoodMat); pump.position.set(0, -0.05, -0.32); group.add(pump);
    flashZ = -0.84;
  } else if (weaponId === 'minigun') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.48), gunMetalMat); group.add(body);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.22, 10), gunOliveMat); drum.rotation.z = Math.PI/2; drum.position.set(-0.18, -0.12, 0.05); group.add(drum);
    const cluster = new THREE.Group(); cluster.position.set(0, 0.02, -0.58);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6), gunLightMat);
      b.rotation.x = Math.PI/2; b.position.set(Math.cos(a)*0.065, Math.sin(a)*0.065, 0); cluster.add(b);
    }
    group.add(cluster); spinPart = cluster;
    flashZ = -1.04;
  } else if (weaponId === 'plasma') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.62), gunWhiteMat); group.add(body);
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.56), gunMetalMat); railL.position.set(-0.07, 0.02, -0.45); group.add(railL);
    const railR = railL.clone(); railR.position.x = 0.07; group.add(railR);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.65), plasmaGlow); core.position.set(0, 0.02, -0.35); group.add(core);
    flashZ = -0.84;
  } else {
    // Frag Launcher
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.96, 10), gunOliveMat);
    tube.rotation.x = Math.PI/2; tube.position.set(0, 0.04, -0.18); group.add(tube);
    const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.16, 10), gunMetalMat);
    flare.rotation.x = Math.PI/2; flare.position.set(0, 0.04, -0.68); group.add(flare);
    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    warhead.rotation.x = -Math.PI/2; warhead.position.set(0, 0.04, -0.82); group.add(warhead);
    flashZ = -0.96;
  }

  const flashMesh = makeMuzzleFlash();
  flashMesh.position.set(0, 0.02, flashZ);
  group.add(flashMesh);
  return { group, spinPart, flashMesh, flashZ };
}

// =========================================================================
// 3D HUMANOID GLB LOADER + NORMALIZER + HERO GEAR
// =========================================================================

const assets = {
  soldierProto: null, soldierClips: [],
  zombieProto: null, zombieClips: [],
  robotProto: null, robotClips: [],
  xbotProto: null, xbotClips: [],
  ready: false
};

const shelter3d = createShelter3D(scene);

function setHighwayVisible(v) {
  roadMesh.visible = v;
  wallGroup.visible = v;
  envGroup.visible = v;
  weatherPts.visible = v;
  scene.children.forEach(ch => {
    if (ch !== skyDome && ch !== hemiLight && ch !== sunLight && ch !== squadFillLight && ch !== muzzlePointLight && ch !== groundMesh && ch !== shelter3d.group && ch !== titleGroup && ch !== battleGroup && ch !== roadMesh && ch !== wallGroup && ch !== envGroup && ch !== weatherPts) {
      ch.visible = v;
    }
  });
}

function normalizeGltfRoot(gltf, targetHeight) {
  const wrapper = new THREE.Group();
  const inner = gltf.scene;
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = new THREE.Vector3(), center = new THREE.Vector3();
  box.getSize(size); box.getCenter(center);
  const scale = size.y > 0.001 ? targetHeight / size.y : 1;
  inner.scale.multiplyScalar(scale);
  inner.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  inner.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) o.material = o.material.clone(); } });
  wrapper.add(inner);
  return { wrapper };
}

function buildFallbackHumanoid(colorHex, isZombie = false) {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: isZombie ? 0x7ea16b : 0xe5b085, roughness: 0.7 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.65 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.34), bodyMat); body.position.y = 1.08; body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), skinMat); head.position.y = 1.66; head.castShadow = true; g.add(head);
  const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.22), new THREE.MeshStandardMaterial({ color: 0x262626 })); lLeg.position.set(-0.16, 0.35, 0); g.add(lLeg);
  const rLeg = lLeg.clone(); rLeg.position.x = 0.16; g.add(rLeg);
  const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.6, 0.18), skinMat); lArm.position.set(-0.38, isZombie ? 1.32 : 1.12, isZombie ? 0.28 : 0);
  if (isZombie) lArm.rotation.x = -Math.PI * 0.45; g.add(lArm);
  const rArm = lArm.clone(); rArm.position.x = 0.38; g.add(rArm);
  return g;
}

function loadAssets() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const fill = document.getElementById('load-fill');
  const msg = document.getElementById('load-msg');
  let done = 0;
  const step = label => { done++; fill.style.width = `${Math.min(100, 10 + done * 22)}%`; msg.textContent = label; };

  const p1 = new Promise(resolve => {
    loader.load('./models/Soldier.glb', gltf => {
      assets.soldierProto = normalizeGltfRoot(gltf, 1.88).wrapper;
      assets.soldierClips = gltf.animations || [];
      step('Soldier humanoid ready'); resolve();
    }, undefined, err => { console.warn('Soldier load failed', err); step('Fallback soldier rig'); resolve(); });
  });

  const p2 = MeshoptDecoder.ready.then(() => new Promise(resolve => {
    loader.load('./models/zombie_hazmat.glb', gltf => {
      assets.zombieProto = normalizeGltfRoot(gltf, 1.98).wrapper;
      assets.zombieClips = gltf.animations || [];
      step('Zombie hazmat humanoid ready'); resolve();
    }, undefined, err => { console.warn('Zombie load failed', err); step('Fallback zombie rig'); resolve(); });
  }));

  const p3 = new Promise(resolve => {
    loader.load('./models/RobotExpressive.glb', gltf => {
      assets.robotProto = normalizeGltfRoot(gltf, 2.08).wrapper;
      assets.robotClips = gltf.animations || [];
      shelter3d.attachSentinel(assets.robotProto, assets.robotClips);
      step('Riot bot & sentinel ready'); resolve();
    }, undefined, err => { console.warn('RobotExpressive load failed', err); step('Fallback riot rig'); resolve(); });
  });

  const p4 = new Promise(resolve => {
    loader.load('./models/Xbot.glb', gltf => {
      assets.xbotProto = normalizeGltfRoot(gltf, 1.88).wrapper;
      assets.xbotClips = gltf.animations || [];
      step('Cyber-hero rig ready'); resolve();
    }, undefined, err => { console.warn('Xbot load failed', err); step('Fallback hero rig'); resolve(); });
  });

  return Promise.all([p1, p2, p3, p4]).then(() => {
    assets.ready = true;
    fill.style.width = '100%';
    msg.textContent = 'Deploying…';
    setTimeout(() => document.getElementById('loading-screen').classList.add('done'), 240);
  });
}

function attachHeroGear(root, heroDef) {
  const accentMat = new THREE.MeshStandardMaterial({ color: heroDef.color, emissive: heroDef.color, emissiveIntensity: 0.35, metalness: 0.4, roughness: 0.4 });
  if (heroDef.id === 'vance') {
    // Sleek low-profile golden shoulder guards & radio antenna pack
    [-0.26, 0.26].forEach(x => {
      const pd = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.20), accentMat);
      pd.position.set(x, 1.44, 0.0); pd.rotation.z = x > 0 ? -0.35 : 0.35; root.add(pd);
    });
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 5), gunLightMat);
    ant.position.set(-0.20, 1.62, 0.24); root.add(ant);
  } else if (heroDef.id === 'marcus') {
    // Heavy ammo drum backpack
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.26), new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.6 }));
    pack.position.set(0, 1.24, 0.3); root.add(pack);
  } else if (heroDef.id === 'elena') {
    // Twin glowing cryo canisters on back
    [-0.12, 0.12].forEach(x => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.46, 8), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
      tank.position.set(x, 1.28, 0.28); root.add(tank);
    });
  } else if (heroDef.id === 'sera') {
    // White medpack with emerald cross
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.22), gunWhiteMat);
    pack.position.set(0, 1.26, 0.28); root.add(pack);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.04), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
    crossH.position.set(0, 1.26, 0.4); root.add(crossH);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.04), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
    crossV.position.set(0, 1.26, 0.4); root.add(crossV);
  }
}

function spawnSoldierInstance(heroDef, weaponId = 'rifle') {
  const root = new THREE.Group();
  const isHero = !!heroDef;
  const col = new THREE.Color(isHero ? heroDef.color : 0x60a5fa);
  let mixer = null;
  const bones = { rArm: null, rFore: null, lArm: null, lFore: null, spine: null };
  const useXbot = isHero && heroDef.id !== 'vance' && assets.xbotProto;
  const proto = useXbot ? assets.xbotProto : assets.soldierProto;
  const clips = useXbot ? assets.xbotClips : assets.soldierClips;

  if (proto) {
    const clonedInner = SkeletonUtils.clone(proto.children[0]);
    if (useXbot) clonedInner.rotation.y = Math.PI;
    clonedInner.traverse(o => {
      if (o.isMesh && o.material) {
        const m = o.material.clone();
        m.color = new THREE.Color(0xffffff).lerp(col, isHero ? (useXbot ? 0.72 : 0.58) : 0.62);
        m.emissive = col.clone();
        m.emissiveIntensity = isHero ? 0.18 : 0.12;
        m.roughness = useXbot ? 0.36 : 0.52; m.metalness = useXbot ? 0.48 : 0.22;
        o.material = m; o.castShadow = true;
      }
      if (o.isBone) {
        if (/RightArm$/i.test(o.name)) bones.rArm = o;
        else if (/RightForeArm$/i.test(o.name)) bones.rFore = o;
        else if (/LeftArm$/i.test(o.name)) bones.lArm = o;
        else if (/LeftForeArm$/i.test(o.name)) bones.lFore = o;
        else if (/Spine2$/i.test(o.name)) bones.spine = o;
      }
    });
    root.add(clonedInner);
    if (clips.length) {
      mixer = new THREE.AnimationMixer(clonedInner);
      const clip = clips.find(c => /^run$/i.test(c.name) || /run/i.test(c.name)) || clips[0];
      const act = mixer.clipAction(clip);
      act.timeScale = rand(0.95, 1.15);
      act.play();
    }
  } else {
    root.add(buildFallbackHumanoid(col.getHex(), false));
  }

  // Attach real 3D gun mounted cleanly at right hip/shoulder aiming dead-straight downrange (-Z)
  const weaponAnchor = new THREE.Group();
  weaponAnchor.position.set(0.26, 1.18, -0.38);
  weaponAnchor.scale.setScalar(1.22);
  const gun = createWeaponMesh(weaponId);
  weaponAnchor.add(gun.group);
  root.add(weaponAnchor);

  if (isHero) {
    attachHeroGear(root, heroDef);
    const stars = save.heroes?.[heroDef.id]?.stars || 1;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.56, 0.74 + (stars - 1) * 0.03, 24),
      new THREE.MeshBasicMaterial({ color: stars >= 3 ? 0xfef08a : heroDef.color, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
    );
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; root.add(ring);
  }

  root.scale.setScalar(isHero ? 1.16 : 0.96);
  return { root, mixer, bones, weaponAnchor, gun, isHero, heroDef, flashTimer: 0 };
}

function setSoldierWeapon(sol, weaponId) {
  sol.weaponAnchor.remove(sol.gun.group);
  sol.gun = createWeaponMesh(weaponId);
  sol.weaponAnchor.add(sol.gun.group);
}

function applySoldierAimPose(sol, recoilAmt, strafeTilt, firingSpinDt, isFiring) {
  // Let Mixamo Run animation drive natural limbs; animate gun recoil kick, strafe lean & barrel spin
  sol.weaponAnchor.position.z = -0.38 + recoilAmt * 0.14;
  sol.weaponAnchor.position.y = 1.18 + Math.sin(performance.now() * 0.015) * 0.025;
  sol.weaponAnchor.rotation.x = recoilAmt * 0.09;
  sol.root.rotation.z = lerp(sol.root.rotation.z, -strafeTilt * 0.14, 0.25);
  if (sol.gun.spinPart && isFiring) sol.gun.spinPart.rotation.z += firingSpinDt * 24;
}

function spawnZombieInstance(kind) {
  const root = new THREE.Group();
  let mixer = null;
  const tintMap = { walker: 0xb0d19a, runner: 0xf87171, brute: 0xfacc15, spitter: 0xa3e635, riot: 0x94a3b8, boss: 0xf87171 };
  const emMap   = { walker: 0x1a2614, runner: 0x450a0a, brute: 0x422006, spitter: 0x365314, riot: 0x1e293b, boss: 0x7f1d1d };
  const sizeMap = { walker: 1.02, runner: 0.96, brute: 1.48, spitter: 1.1, riot: 1.24, boss: 2.35 };
  const tint = tintMap[kind] || 0xb0d19a;
  const matRefs = [];
  const useRobot = kind === 'riot' && assets.robotProto;

  if (useRobot) {
    const clonedInner = SkeletonUtils.clone(assets.robotProto.children[0]);
    clonedInner.traverse(o => {
      if (o.isMesh && o.material) {
        const m = o.material.clone();
        m.color.multiply(new THREE.Color(0x64748b));
        m.emissive = new THREE.Color(0x7f1d1d);
        m.emissiveIntensity = 0.28;
        o.material = m; matRefs.push(m); o.castShadow = true;
      }
    });
    root.add(clonedInner);
    if (assets.robotClips.length) {
      mixer = new THREE.AnimationMixer(clonedInner);
      const clip = assets.robotClips.find(c => /running|walking/i.test(c.name)) || assets.robotClips[0];
      const act = mixer.clipAction(clip);
      act.timeScale = 1.08;
      act.play();
    }
    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 1.26, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.3 })
    );
    shield.position.set(0.18, 0.96, 0.56);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.14), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    visor.position.set(0.18, 1.32, 0.57);
    root.add(shield, visor);
  } else if (assets.zombieProto) {
    const clonedInner = SkeletonUtils.clone(assets.zombieProto.children[0]);
    clonedInner.traverse(o => {
      if (o.isMesh && o.material) {
        const m = o.material.clone();
        m.color.multiply(new THREE.Color(tint));
        m.emissive = new THREE.Color(emMap[kind] || 0x142010);
        m.emissiveIntensity = kind === 'spitter' ? 0.65 : kind === 'boss' ? 0.55 : 0.35;
        o.material = m; matRefs.push(m); o.castShadow = true;
      }
    });
    root.add(clonedInner);
    if (assets.zombieClips.length) {
      mixer = new THREE.AnimationMixer(clonedInner);
      const clipName = kind === 'boss' ? /skill|walk/i : /walk/i;
      const clip = assets.zombieClips.find(c => clipName.test(c.name)) || assets.zombieClips[0];
      const act = mixer.clipAction(clip);
      act.timeScale = kind === 'runner' ? 1.65 : kind === 'brute' ? 0.78 : kind === 'boss' ? 0.9 : rand(0.9, 1.2);
      act.play();
    }
  } else {
    const fb = buildFallbackHumanoid(tint, true);
    fb.traverse(o => { if (o.isMesh && o.material) matRefs.push(o.material); });
    root.add(fb);
  }

  // Boss glowing weakpoint core & shoulder horns
  let bossCore = null;
  if (kind === 'boss') {
    bossCore = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff3b1f }));
    bossCore.position.set(0, 1.25, 0.34); root.add(bossCore);
    const hornGeo = new THREE.ConeGeometry(0.14, 0.55, 6);
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.4 });
    [-0.42, 0.42].forEach(x => {
      const h = new THREE.Mesh(hornGeo, hornMat);
      h.position.set(x, 1.66, 0.05); h.rotation.z = x > 0 ? -0.45 : 0.45; root.add(h);
    });
  }
  root.scale.setScalar(sizeMap[kind] || 1);
  return { root, mixer, matRefs, baseTint: new THREE.Color(tint), bossCore, armored: kind === 'riot' };
}

// =========================================================================
// DYNAMIC GATES, BARRELS, CRATES, SHARED GEOMETRIES
// =========================================================================

function updateGateCanvas(ctx2d, panel) {
  const c = ctx2d.canvas;
  const pos = panel.op === 'mul' ? panel.val >= 2 : panel.val >= 0;
  ctx2d.clearRect(0, 0, c.width, c.height);
  const grad = ctx2d.createLinearGradient(0, 0, 0, c.height);
  if (pos) { grad.addColorStop(0, 'rgba(34,211,238,0.88)'); grad.addColorStop(1, 'rgba(8,145,178,0.68)'); }
  else     { grad.addColorStop(0, 'rgba(248,113,113,0.9)'); grad.addColorStop(1, 'rgba(185,28,28,0.74)'); }
  ctx2d.fillStyle = grad; ctx2d.fillRect(0, 0, c.width, c.height);
  ctx2d.strokeStyle = pos ? '#a5f3fc' : '#fecaca'; ctx2d.lineWidth = 10; ctx2d.strokeRect(5, 5, c.width - 10, c.height - 10);

  const label = panel.op === 'add' ? `${panel.val >= 0 ? '+' : ''}${panel.val}`
              : panel.op === 'mul' ? `×${panel.val}`
              : `${panel.val >= 0 ? '+' : ''}${panel.val}% ROF`;
  ctx2d.font = `900 ${panel.op === 'rof' ? 46 : 94}px Impact, 'Arial Narrow', sans-serif`;
  ctx2d.textAlign = 'center'; ctx2d.textBaseline = 'middle';
  ctx2d.lineWidth = 12; ctx2d.strokeStyle = 'rgba(0,0,0,0.78)';
  ctx2d.strokeText(label, c.width * 0.5, c.height * 0.5);
  ctx2d.fillStyle = '#fff'; ctx2d.fillText(label, c.width * 0.5, c.height * 0.5);
  if (panel.op === 'mul' && panel.val < panel.maxVal) {
    const pct = panel.multHits / panel.multNeeded;
    ctx2d.fillStyle = 'rgba(0,0,0,0.5)'; ctx2d.fillRect(28, c.height - 28, c.width - 56, 14);
    ctx2d.fillStyle = '#fde047'; ctx2d.fillRect(28, c.height - 28, (c.width - 56) * pct, 14);
  }
}

function createGatePairMesh(leftData, rightData) {
  const group = new THREE.Group();
  const panelW = ROAD_HALF - 0.16, panelH = 2.65;
  function makeSide(data, xPos) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 160;
    const g = c.getContext('2d'); updateGateCanvas(g, data);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
    mesh.position.set(xPos, panelH * 0.5 + 0.1, 0); group.add(mesh);
    data.ctx = g; data.tex = tex;
  }
  makeSide(leftData, -ROAD_HALF * 0.5); makeSide(rightData, ROAD_HALF * 0.5);
  const postMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.72, roughness: 0.3 });
  [-ROAD_HALF + 0.08, 0, ROAD_HALF - 0.08].forEach(px => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, panelH + 0.45, 0.24), postMat);
    post.position.set(px, (panelH + 0.45) * 0.5, 0); group.add(post);
  });
  return group;
}

const barrelGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.55, 14);
function makeBarrelTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#dc2626'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#fbbf24'; g.fillRect(0, 22, 128, 16); g.fillRect(0, 90, 128, 16);
  g.font = 'bold 42px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fef3c7';
  g.fillText('🔥', 64, 78);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const barrelMatShared = new THREE.MeshStandardMaterial({ map: makeBarrelTex(), roughness: 0.42, metalness: 0.28 });

function drawCrateFace(g, cr) {
  const isTroop = cr.kind === 'troops';
  g.fillStyle = isTroop ? '#047857' : '#b45309'; g.fillRect(0, 0, 160, 160);
  g.strokeStyle = '#fef3c7'; g.lineWidth = 10; g.strokeRect(5, 5, 150, 150);
  g.textAlign = 'center'; g.font = '56px sans-serif';
  g.fillText(isTroop ? '👥' : WEAPONS[cr.kind].icon, 80, 68);
  const tagMap = { smg: 'SMG', shotgun: 'SHOTGUN', minigun: 'MINIGUN', plasma: 'PLASMA', launcher: 'FRAG', troops: `+${cr.troopGain}` };
  g.font = '900 22px sans-serif'; g.fillStyle = '#fef3c7'; g.fillText(tagMap[cr.kind] || cr.kind.toUpperCase(), 80, 102);
  g.font = '900 38px Impact, sans-serif'; g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 6;
  const hpTxt = `${Math.max(1, Math.ceil(cr.hp))}`; g.strokeText(hpTxt, 80, 140); g.fillText(hpTxt, 80, 140);
}
function createCrateMesh(cr) {
  const c = document.createElement('canvas'); c.width = 160; c.height = 160;
  const g = c.getContext('2d'); drawCrateFace(g, cr);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.55, 1.55), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  mesh.position.y = 0.78; mesh.castShadow = true; cr.ctx = g; cr.tex = tex; return mesh;
}

const bulletGeo = new THREE.BoxGeometry(0.14, 0.14, 1.05);
const particleGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
const shellGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.11, 5);
const shellMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.25 });
const scorchGeo = new THREE.CircleGeometry(1.0, 14);
const scorchMat = new THREE.MeshBasicMaterial({ color: 0x090706, transparent: true, opacity: 0.55, depthWrite: false });
const acidGeo = new THREE.SphereGeometry(0.32, 10, 8);
const acidMat = new THREE.MeshBasicMaterial({ color: 0xa3e635 });

// =========================================================================
// GAME STATE
// =========================================================================

let mode = 'title', paused = false, gameOverPending = false;
let currentStageIdx = 0, currentZone = ZONES[0];
let battle = null;
const battleGroup = new THREE.Group();
scene.add(battleGroup);

let squadVisuals = [];
let floaters = [];

function rebuildSquadVisuals(count) {
  const wid = battle ? battle.weapon.id : 'rifle';
  squadVisuals.forEach(s => battleGroup.remove(s.root));
  squadVisuals = [];
  const visCount = Math.min(22, Math.max(1, count));
  const heroIds = save.squad;
  for (let i = 0; i < visCount; i++) {
    const hDef = i < heroIds.length ? HERO_DEFS.find(h => h.id === heroIds[i]) : null;
    const inst = spawnSoldierInstance(hDef, wid);
    battleGroup.add(inst.root);
    squadVisuals.push(inst);
  }
}

function layoutSquadVisuals(playerX, dt, overdrive, recoil, strafeTilt) {
  const n = squadVisuals.length;
  let row = 0, idx = 0;
  while (idx < n) {
    const inRow = Math.min(n - idx, row === 0 ? Math.min(3, Math.max(1, save.squad.length)) : 3 + row);
    for (let c = 0; c < inRow; c++) {
      const s = squadVisuals[idx++];
      const span = Math.min(2.9, 0.96 * (inRow - 1));
      const ox = inRow === 1 ? 0 : lerp(-span, span, c / (inRow - 1));
      const oz = Math.min(2.6, row * 0.68);
      s.root.position.set(clamp(playerX + ox, -ROAD_HALF + 0.92, ROAD_HALF - 0.92), 0, PLAYER_Z + oz);
      if (s.mixer) s.mixer.update(dt * (overdrive ? 1.45 : 1));
      applySoldierAimPose(s, recoil, strafeTilt, dt, true);
      if (s.flashTimer > 0) {
        s.flashTimer -= dt;
        s.gun.flashMesh.visible = s.flashTimer > 0;
        if (s.flashTimer > 0) s.gun.flashMesh.rotation.z += dt * 40;
      } else {
        s.gun.flashMesh.visible = false;
      }
    }
    row++;
  }
}

// Title Ambient Group
const titleGroup = new THREE.Group();
scene.add(titleGroup);
let titleSoldiers = [], titleZombies = [], titleBullets = [], titleShotCd = 0;

function initTitleScene() {
  while (titleGroup.children.length) titleGroup.remove(titleGroup.children[0]);
  titleSoldiers = []; titleZombies = []; titleBullets = [];
  const guns = ['rifle', 'minigun', 'plasma', 'shotgun'];
  for (let i = 0; i < 4; i++) {
    const hDef = i === 0 ? HERO_DEFS[0] : null;
    const s = spawnSoldierInstance(hDef, guns[i]);
    titleGroup.add(s.root); titleSoldiers.push(s);
  }
  for (let i = 0; i < 9; i++) {
    const zb = spawnZombieInstance(i % 4 === 0 ? 'brute' : 'walker');
    zb.root.position.set(rand(-4.0, 4.0), 0, rand(-34, -9));
    titleGroup.add(zb.root);
    titleZombies.push({ ...zb, speed: rand(2.4, 4.4) });
  }
}

function addFloater3D(x, y, z, text, color = '#fff', size = 15) {
  floaters.push({ pos: new THREE.Vector3(x, y, z), text, color, size, life: 0.78, maxLife: 0.78 });
}
function projectToScreen(vec3) {
  const v = vec3.clone().project(camera);
  if (v.z > 1) return null;
  return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H };
}

// =========================================================================
// BATTLE LOGIC
// =========================================================================

function clearBattleGroup() {
  while (battleGroup.children.length) battleGroup.remove(battleGroup.children[0]);
  squadVisuals = [];
}

function startBattle(stageIdx, isEndless = false) {
  SFX.unlock();
  titleGroup.visible = false;
  clearBattleGroup();
  floaters = [];

  currentStageIdx = isEndless ? Math.min(14, save.highestStage) : stageIdx;
  if (!isEndless) { save.selectedStage = stageIdx; persistSave(); }
  currentZone = ZONES[Math.min(ZONES.length - 1, Math.floor(currentStageIdx / 3))];
  applyZoneTheme(currentZone);

  const st = getStats();
  const stageNum = currentStageIdx + 1;
  const diffScale = isEndless ? 1.1 : (1 + (stageNum - 1) * 0.28 + Math.max(0, stageNum - 5) * 0.14);

  battle = {
    time: 0, isEndless, endlessWave: 1, stageNum, diffScale,
    duration: isEndless ? 99999 : 46 + Math.min(20, stageNum * 1.6),
    bossSpawned: false, boss: null,
    playerX: 0, targetX: 0, strafeVel: 0,
    squadCount: st.startTroops, wallHp: st.maxWallHp, maxWallHp: st.maxWallHp,
    weapon: WEAPONS.rifle, weaponTimer: 0,
    invulnTimer: 0, overdriveTimer: 0, freezeTimer: 0, airstrikeTimer: 0, airstrikeZ: -4,
    recoil: 0, muzzleLightTimer: 0,
    shotTimer: 0, spawnTimer: 0.4, gateTimer: 1.9, barrelTimer: 4.2, crateTimer: 6.8,
    barricadeTimer: 9.0, airdropTimer: 11.5,
    scrapEarned: 0, coresEarned: 0, kills: 0, combo: 0, comboTimer: 0,
    shake: 0, bannerTimer: 0, dragHintTimer: 4.0,
    skills: save.squad.map(hid => {
      const def = HERO_DEFS.find(h => h.id === hid);
      return { id: hid, def, charge: Math.floor(def.chargeNeeded * 0.4), max: def.chargeNeeded };
    }),
    bullets: [], zombies: [], corpses: [], gates: [], barrels: [], crates: [], barricades: [], airdrops: [], acids: [], particles: [], shells: [], scorches: [],
    slamMesh: null, slamMesh2: null
  };

  shelter3d.setVisible(false);
  setHighwayVisible(true);
  rebuildSquadVisuals(battle.squadCount);
  spawnGatePair(-36);
  spawnBarrel(-24, rand(-2.8, 2.8));

  paused = false; gameOverPending = false; mode = 'battle';
  document.getElementById('drag-hint').classList.remove('hide');
  renderSkillButtons(); hideModal(); syncUI();
}

function showBanner(text, color = '#fde68a') {
  const el = document.getElementById('banner-toast');
  el.textContent = text; el.style.borderColor = color; el.style.color = color;
  el.classList.add('show');
  if (battle) battle.bannerTimer = 1.65;
}

function spawnGatePair(zStart = SPAWN_Z) {
  if (!battle) return;
  const s = battle.diffScale, r = Math.random();
  let left, right;
  if (r < 0.36) {
    left = { op: 'add', val: -Math.round(rand(4, 10 + battle.stageNum * 0.5)), maxVal: 25, multHits: 0, multNeeded: 5 };
    right = { op: 'add', val: Math.round(rand(2, 6)), maxVal: 30, multHits: 0, multNeeded: 5 };
  } else if (r < 0.68) {
    left = { op: 'add', val: Math.round(rand(-3, 5)), maxVal: 35, multHits: 0, multNeeded: 5 };
    right = { op: 'mul', val: 1, maxVal: 4, multHits: 0, multNeeded: 6 + Math.floor(s) };
  } else {
    left = { op: 'rof', val: Math.random() > 0.4 ? Math.round(rand(8, 18)) : -Math.round(rand(3, 9)), maxVal: 45, multHits: 0, multNeeded: 5 };
    right = { op: 'add', val: Math.round(rand(-6, 7)), maxVal: 30, multHits: 0, multNeeded: 5 };
  }
  if (Math.random() > 0.5) [left, right] = [right, left];
  const mesh = createGatePairMesh(left, right); mesh.position.set(0, 0, zStart);
  battleGroup.add(mesh); battle.gates.push({ z: zStart, left, right, mesh, used: false });
}

function spawnBarrel(zStart = SPAWN_Z, xPos = rand(-3.6, 3.6)) {
  if (!battle) return;
  const mesh = new THREE.Mesh(barrelGeo, barrelMatShared);
  mesh.position.set(xPos, 0.78, zStart); mesh.castShadow = true;
  battleGroup.add(mesh);
  const hp = Math.round(14 * battle.diffScale);
  battle.barrels.push({ x: xPos, z: zStart, hp, maxHp: hp, mesh });
}

function spawnBarricade() {
  if (!battle) return;
  const x = rand(-3.0, 3.0);
  const hp = Math.round((44 + battle.stageNum * 12) * battle.diffScale);
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.65), new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.85 }));
  base.position.y = 0.45; base.castShadow = true; base.receiveShadow = true;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.28, 0.7), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 }));
  stripe.position.y = 0.98;
  g.add(base, stripe);
  g.position.set(x, 0, SPAWN_Z);
  battleGroup.add(g);
  battle.barricades.push({ x, z: SPAWN_Z, hp, maxHp: hp, mesh: g });
}

function spawnAirdrop() {
  if (!battle) return;
  SFX.airdrop();
  const x = rand(-3.4, 3.4);
  const z = -22 + rand(-5, 3);
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.0, 1.15), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.4, roughness: 0.3, emissive: 0xd97706, emissiveIntensity: 0.3 }));
  const chute = new THREE.Mesh(new THREE.SphereGeometry(1.25, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: 0xf8fafc, side: THREE.DoubleSide, roughness: 0.7 }));
  chute.position.y = 2.0;
  g.add(box, chute);
  g.position.set(x, 14, z);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 24), new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.78 }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.05, z);
  battleGroup.add(g, ring);
  battle.airdrops.push({ x, y: 14, z, landed: false, life: 12, mesh: g, chute, ring });
  showBanner('🪂 AIRDROP INBOUND!', '#fde047');
}

function spawnCrate() {
  if (!battle) return;
  const pool = ['smg', 'shotgun', 'minigun', 'plasma', 'launcher', 'troops', 'troops'];
  const kind = pool[Math.floor(Math.random() * pool.length)];
  const hp = Math.round((26 + battle.stageNum * 9) * (battle.isEndless ? (1 + battle.endlessWave * 0.1) : 1));
  const cr = { x: rand(-3.4, 3.4), z: SPAWN_Z, hp, maxHp: hp, kind, troopGain: Math.round(rand(4, 9)), mesh: null };
  cr.mesh = createCrateMesh(cr); cr.mesh.position.set(cr.x, 0.78, cr.z);
  battleGroup.add(cr.mesh); battle.crates.push(cr);
}

function spawnZombieWave() {
  if (!battle) return;
  const s = battle.isEndless ? (1 + (battle.endlessWave - 1) * 0.25) : battle.diffScale;
  const progress = battle.isEndless ? Math.min(1, battle.endlessWave / 10) : battle.time / battle.duration;
  const count = Math.round(3 + progress * 4.5 + Math.random() * 2);
  const laneCenter = rand(-3.2, 3.2);
  for (let i = 0; i < count; i++) {
    const x = clamp(laneCenter + rand(-2.2, 2.2), -ROAD_HALF + 0.7, ROAD_HALF - 0.7);
    const z = SPAWN_Z - rand(0, 4.5) - i * 0.3;
    const r = Math.random();
    let kind = 'walker';
    if (progress > 0.12 && r > 0.78) kind = 'runner';
    if (progress > 0.22 && r > 0.86) kind = 'brute';
    if (progress > 0.18 && r > 0.62 && r <= 0.72) kind = 'riot'; // Armored CC0 RobotExpressive mech-zombie!
    if ((battle.stageNum >= 2 || battle.isEndless) && progress > 0.22 && r < 0.14) kind = 'spitter';
    const baseHp = kind === 'brute' ? 92 : kind === 'riot' ? 76 : kind === 'spitter' ? 38 : kind === 'runner' ? 20 : 28;
    const hp = Math.round(baseHp * s * rand(0.9, 1.15));
    const inst = spawnZombieInstance(kind);
    inst.root.position.set(x, 0, z); battleGroup.add(inst.root);
    battle.zombies.push({
      ...inst, x, z, hp, maxHp: hp, kind,
      speed: kind === 'runner' ? rand(8.0, 9.8) : kind === 'brute' ? rand(3.5, 4.4) : kind === 'riot' ? rand(3.8, 4.7) : kind === 'spitter' ? rand(4.0, 4.8) : rand(4.6, 6.2),
      hitR: kind === 'brute' ? 1.1 : kind === 'riot' ? 0.96 : 0.78, hitFlash: 0, knockback: 0, spitCd: rand(1.5, 3.0)
    });
  }
}

function spawnBoss() {
  if (!battle || battle.bossSpawned) return;
  battle.bossSpawned = true;
  const s = battle.isEndless ? (1.2 + battle.endlessWave * 0.35) : battle.diffScale;
  const maxHp = Math.round(980 * s * (1 + battle.stageNum * 0.12));
  const inst = spawnZombieInstance('boss');
  inst.root.position.set(0, 0, SPAWN_Z + 4); battleGroup.add(inst.root);
  battle.boss = {
    ...inst, name: battle.isEndless ? `MUTANT LORD W${battle.endlessWave}` : currentZone.boss.toUpperCase(),
    x: 0, z: SPAWN_Z + 4, targetZ: -21, hp: maxHp, maxHp,
    dir: 1, speed: 3.1, hitR: 2.2, hitFlash: 0, attackTimer: 3.0, slam: null, phase: 1, volleyCd: 3.6
  };
  SFX.bossWarn(); battle.shake = 0.6;
  showBanner(`⚠ ${battle.boss.name} ⚠`, '#f87171');
  document.getElementById('boss-bar-wrap').classList.add('active');
  document.getElementById('boss-name').textContent = battle.boss.name;
}

function addParticles3D(x, y, z, colorHex, count = 12, speed = 8) {
  if (!battle) return;
  const mat = new THREE.MeshBasicMaterial({ color: colorHex });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(particleGeo, mat); m.position.set(x, y, z); battleGroup.add(m);
    battle.particles.push({ mesh: m, vx: rand(-speed, speed), vy: rand(2, speed * 1.15), vz: rand(-speed, speed), life: rand(0.28, 0.58), maxLife: 0.58 });
  }
}

function spawnShellCasing(x, y, z) {
  if (!battle || battle.shells.length > 26) return;
  const m = new THREE.Mesh(shellGeo, shellMat);
  m.position.set(x + 0.3, y, z - 0.2); battleGroup.add(m);
  battle.shells.push({ mesh: m, vx: rand(2.2, 4.4), vy: rand(2.6, 4.2), vz: rand(-0.6, 1.4), life: 0.55 });
}

function addScorch(x, z, r) {
  if (!battle || battle.scorches.length > 8) return;
  const sc = new THREE.Mesh(scorchGeo, scorchMat);
  sc.rotation.x = -Math.PI / 2; sc.position.set(x, 0.025, z); sc.scale.setScalar(r * 0.55);
  battleGroup.add(sc); battle.scorches.push({ mesh: sc, life: 3.4 });
}

function triggerExplosion(x, z, radius = 4.2, dmg = 170, depth = 0) {
  if (!battle || depth > 5) return;
  SFX.explode(); battle.shake = Math.min(1.1, battle.shake + 0.55);
  addScorch(x, z, radius * 0.55);
  addParticles3D(x, 1.0, z, 0xff8c2a, 18, 11);
  addParticles3D(x, 1.3, z, 0xfde047, 10, 7.5);
  addParticles3D(x, 0.8, z, 0x1c1917, 7, 5);

  for (let i = battle.zombies.length - 1; i >= 0; i--) {
    const zb = battle.zombies[i], d = Math.hypot(zb.x - x, zb.z - z);
    if (d <= radius) damageZombie(zb, i, dmg * (1 - d * 0.1), true, true);
  }
  if (battle.boss && Math.hypot(battle.boss.x - x, battle.boss.z - z) <= radius + 2.2) damageBoss(dmg * 1.1);
  const chain = [];
  for (let i = battle.barrels.length - 1; i >= 0; i--) {
    const br = battle.barrels[i];
    if (Math.hypot(br.x - x, br.z - z) <= radius * 0.95) { chain.push(br); battleGroup.remove(br.mesh); battle.barrels.splice(i, 1); }
  }
  chain.forEach(br => triggerExplosion(br.x, br.z, 4.3, dmg * 0.95, depth + 1));
}

function damageZombie(zb, idx, dmg, isCrit = false, blast = false) {
  const actualDmg = zb.armored && !blast ? dmg * 0.72 : dmg;
  zb.hp -= actualDmg; zb.hitFlash = 0.08; zb.knockback = Math.min(1.0, zb.knockback + (blast ? 0.9 : zb.armored ? 0.08 : 0.25));
  if (zb.armored && !blast) SFX.shieldClang();
  zb.matRefs.forEach(m => m.color.setHex(0xffffff));
  if (zb.hp <= 0) {
    const sg = Math.round((zb.kind === 'brute' ? 14 : zb.kind === 'riot' ? 12 : zb.kind === 'spitter' ? 9 : 4) * getStats().scrapMul);
    battle.scrapEarned += sg; battle.kills++; battle.combo++; battle.comboTimer = 2.4;
    if (zb.kind === 'brute' || zb.kind === 'riot') battle.coresEarned += 1;
    trackMission(save, 'kills', 1);
    if (addMasteryXp(save, battle.weapon.id, zb.kind === 'brute' || zb.kind === 'riot' ? 3 : 1)) {
      addFloater3D(battle.playerX, 3.0, PLAYER_Z, `${battle.weapon.name.toUpperCase()} LV UP!`, '#fde047', 16);
    }
    battle.skills.forEach(sk => { if (sk.charge < sk.max) sk.charge++; });
    addParticles3D(zb.x, 1.0, zb.z, zb.kind === 'spitter' ? 0x84cc16 : zb.armored ? 0x94a3b8 : 0x6b8e4e, 8, 6);
    if (zb.kind === 'brute' || zb.kind === 'riot') addFloater3D(zb.x, 2.5, zb.z, `+${sg} ⚙`, '#fde047', 16);
    zb.matRefs.forEach(m => m.color.copy(zb.baseTint));
    battle.corpses.push({ root: zb.root, life: 0.58, maxLife: 0.58, vz: blast ? -8 : -3.2, spin: rand(-2, 2) });
    battle.zombies.splice(idx, 1);
    return;
  }
  if (isCrit) addFloater3D(zb.x, 2.1, zb.z, Math.round(actualDmg).toString(), '#fde047', 13);
}

function damageBoss(dmg) {
  if (!battle || !battle.boss) return;
  const b = battle.boss;
  b.hp -= dmg; b.hitFlash = 0.07; b.matRefs.forEach(m => m.color.setHex(0xffffff));
  const hpPct = b.hp / b.maxHp;
  if (hpPct < 0.60 && b.phase === 1) {
    b.phase = 2; b.speed = 4.1; SFX.bossPhase(); battle.shake = 0.7;
    showBanner('⚠ PHASE 2: ACID VOLLEY!', '#fb923c');
  } else if (hpPct < 0.30 && b.phase === 2) {
    b.phase = 3; b.speed = 5.4; SFX.bossPhase(); battle.shake = 0.9;
    showBanner('🔥 PHASE 3: ENRAGED!', '#ef4444');
  }
  if (b.hp <= 0) {
    triggerExplosion(b.x, b.z, 7.2, 260);
    battle.scrapEarned += Math.round((130 + battle.stageNum * 42) * getStats().scrapMul);
    battle.coresEarned += 12 + Math.floor(battle.stageNum * 2.2);
    battleGroup.remove(b.root);
    if (battle.slamMesh) { battleGroup.remove(battle.slamMesh); battle.slamMesh = null; }
    if (battle.slamMesh2) { battleGroup.remove(battle.slamMesh2); battle.slamMesh2 = null; }
    battle.boss = null;
    document.getElementById('boss-bar-wrap').classList.remove('active');
    if (battle.isEndless) {
      battle.endlessWave++;
      trackMission(save, 'stages', 1);
      save.streak = (save.streak || 0) + 1;
      if (save.streak > (save.bestStreak || 0)) save.bestStreak = save.streak;
      if (battle.endlessWave - 1 > save.endlessBest) save.endlessBest = battle.endlessWave - 1;
      persistSave();
      battle.bossSpawned = false; battle.time = 0; battle.diffScale += 0.3;
      battle.squadCount = Math.min(400, battle.squadCount + 4);
      rebuildSquadVisuals(battle.squadCount);
      showBanner(`WAVE ${battle.endlessWave}! +4 TROOPS`, '#34d399');
    } else endBattle(true);
  }
}

function activateSkill(slot) {
  if (!battle || paused || gameOverPending) return;
  const sk = battle.skills[slot]; if (!sk || sk.charge < sk.max) return;
  sk.charge = 0; SFX.skill();
  if (sk.id === 'vance') {
    battle.airstrikeTimer = 1.6; battle.airstrikeZ = -4; showBanner('✈ NAPALM AIRSTRIKE!', '#fbbf24'); battle.shake = 0.7;
  } else if (sk.id === 'marcus') {
    battle.overdriveTimer = 6.2; showBanner('🔥 BULLET OVERDRIVE!', '#fca5a5');
  } else if (sk.id === 'elena') {
    battle.freezeTimer = 4.6; battle.acids.forEach(a => battleGroup.remove(a.mesh)); battle.acids = []; showBanner('❄ FROST NOVA!', '#a5f3fc');
  } else if (sk.id === 'sera') {
    const gain = 7 + Math.floor((save.heroes.sera?.lvl || 1) * 1.5);
    battle.squadCount += gain; rebuildSquadVisuals(battle.squadCount);
    battle.wallHp = Math.min(battle.maxWallHp, battle.wallHp + Math.round(battle.maxWallHp * 0.35));
    showBanner(`🪂 +${gain} REINFORCEMENTS!`, '#6ee7b7');
  }
  renderSkillButtons();
}

function applyGate(panel) {
  trackMission(save, 'gates', 1);
  let pos = true;
  if (panel.op === 'add') {
    pos = panel.val >= 0; battle.squadCount = Math.max(1, battle.squadCount + panel.val);
    addFloater3D(battle.playerX, 2.8, PLAYER_Z, `${panel.val >= 0 ? '+' : ''}${panel.val} TROOPS`, pos ? '#67e8f9' : '#f87171', 18);
  } else if (panel.op === 'mul') {
    pos = panel.val >= 2; battle.squadCount = Math.min(500, Math.max(1, Math.round(battle.squadCount * panel.val)));
    addFloater3D(battle.playerX, 2.8, PLAYER_Z, `×${panel.val} SQUAD!`, pos ? '#34d399' : '#fbbf24', 19);
  } else {
    pos = panel.val >= 0;
    if (pos) battle.overdriveTimer = Math.max(battle.overdriveTimer, 3.0 + panel.val * 0.1);
    addFloater3D(battle.playerX, 2.8, PLAYER_Z, `${panel.val >= 0 ? '+' : ''}${panel.val}% ROF`, pos ? '#fde047' : '#f87171', 17);
  }
  rebuildSquadVisuals(battle.squadCount);
  SFX.gatePass(pos);
  addParticles3D(battle.playerX, 1.2, PLAYER_Z - 0.5, pos ? 0x22d3ee : 0xef4444, 14, 7);
}

function hitSquad(loss, x, z) {
  if (!battle || battle.invulnTimer > 0) return;
  battle.squadCount = Math.max(0, battle.squadCount - loss);
  battle.invulnTimer = 0.18; battle.shake = 0.45; SFX.playerHit();
  addFloater3D(x, 2.4, z, `-${loss}`, '#f87171', 17);
  addParticles3D(x, 1.0, z, 0xef4444, 10, 6);
  if (battle.squadCount <= 0) endBattle(false);
  else rebuildSquadVisuals(battle.squadCount);
}

function endBattle(win) {
  if (!battle || gameOverPending) return;
  gameOverPending = true; paused = true;
  if (win) {
    SFX.victory();
    save.streak = (save.streak || 0) + 1;
    if (save.streak > (save.bestStreak || 0)) save.bestStreak = save.streak;
    trackMission(save, 'stages', 1);
    const first = !battle.isEndless && currentStageIdx >= save.highestStage;
    const totalScrap = battle.scrapEarned + (first ? 65 + currentStageIdx * 20 : 0);
    const totalCores = battle.coresEarned + (first ? 8 : 0);
    save.scrap += totalScrap; save.cores += totalCores;
    if (!battle.isEndless && currentStageIdx + 1 > save.highestStage && currentStageIdx < 14) { save.highestStage = currentStageIdx + 1; save.selectedStage = save.highestStage; }
    persistSave();
    showModal({
      title: 'Victory!', cls: 'win', sub: `Cleared ${currentZone.name} · ${battle.kills} Kills · Streak ×${save.streak}`,
      scrap: `+${fmtNum(totalScrap)}`, cores: `+${fmtNum(totalCores)}`,
      buttons: [
        currentStageIdx < 14
          ? { text: 'Next Stage ▶', cls: 'btn-primary', onClick: () => startBattle(currentStageIdx + 1, false) }
          : { text: 'Endless Horde ▶', cls: 'btn-primary', onClick: () => startBattle(14, true) },
        { text: 'Return to Shelter', cls: 'btn-secondary', onClick: () => switchMode('shelter') }
      ]
    });
  } else {
    SFX.defeat();
    save.streak = 0;
    const cs = Math.floor(battle.scrapEarned * 0.7), cc = Math.floor(battle.coresEarned * 0.5);
    save.scrap += cs; save.cores += cc;
    if (battle.isEndless && battle.endlessWave > save.endlessBest) save.endlessBest = battle.endlessWave;
    persistSave();
    showModal({
      title: 'Overrun', cls: 'lose', sub: battle.isEndless ? `Reached Wave ${battle.endlessWave}` : `${battle.kills} kills before the line fell`,
      scrap: `+${fmtNum(cs)}`, cores: `+${fmtNum(cc)}`,
      buttons: [
        { text: 'Retry Stage', cls: 'btn-primary', onClick: () => startBattle(currentStageIdx, battle.isEndless) },
        { text: 'Upgrade Shelter', cls: 'btn-secondary', onClick: () => switchMode('shelter') }
      ]
    });
  }
  syncUI();
}

// =========================================================================
// UPDATE & RENDER LOOP
// =========================================================================

const keys = { left: false, right: false };
let lastT = performance.now();

function scrollEnvironment(dt, spd = 9.5) {
  if (roadMat.map) roadMat.map.offset.y = (roadMat.map.offset.y - dt * spd * 0.068) % 1;
  scrollingProps.forEach(p => {
    p.position.z += spd * dt;
    if (p.userData && p.userData.isGantry) {
      // Keep overhead gantries hidden on Title screen so sky behind LAST HUMAN stays clean!
      p.visible = (mode === 'battle');
      if (p.position.z > 1.5) p.position.z = -70;
    } else if (p.position.z > 14) {
      p.position.z -= 76;
    }
  });
  // Weather drift
  const arr = weatherGeo.attributes.position.array;
  const isRain = currentZone.weather === 'rain';
  for (let i = 0; i < weatherCount; i++) {
    arr[i * 3 + 1] -= (isRain ? 22 : currentZone.weather === 'embers' ? -2.2 : 1.4) * dt;
    arr[i * 3 + 2] += (isRain ? 8 : spd * 0.55) * dt;
    if (arr[i * 3 + 1] < 0.2 || arr[i * 3 + 1] > 15 || arr[i * 3 + 2] > 13) {
      arr[i * 3] = rand(-16, 16);
      arr[i * 3 + 1] = currentZone.weather === 'embers' ? rand(0.5, 2) : rand(8, 14);
      arr[i * 3 + 2] = rand(-40, -2);
    }
  }
  weatherGeo.attributes.position.needsUpdate = true;
}

function updateBattle(dt) {
  if (!battle || paused || gameOverPending) return;
  battle.time += dt;
  skyUniforms.uTime.value = battle.time;
  scrollEnvironment(dt, 9.4);

  if (battle.shake > 0) battle.shake = Math.max(0, battle.shake - dt * 2.4);
  if (battle.recoil > 0) battle.recoil = Math.max(0, battle.recoil - dt * 11);
  if (battle.muzzleLightTimer > 0) {
    battle.muzzleLightTimer -= dt;
    muzzlePointLight.intensity = battle.muzzleLightTimer > 0 ? 4.5 : 0;
  } else muzzlePointLight.intensity = 0;

  if (battle.invulnTimer > 0) battle.invulnTimer -= dt;
  if (battle.overdriveTimer > 0) battle.overdriveTimer -= dt;
  if (battle.freezeTimer > 0) battle.freezeTimer -= dt;
  if (battle.comboTimer > 0) { battle.comboTimer -= dt; if (battle.comboTimer <= 0) battle.combo = 0; }
  if (battle.bannerTimer > 0) { battle.bannerTimer -= dt; if (battle.bannerTimer <= 0) document.getElementById('banner-toast').classList.remove('show'); }
  if (battle.dragHintTimer > 0) { battle.dragHintTimer -= dt; if (battle.dragHintTimer <= 0) document.getElementById('drag-hint').classList.add('hide'); }
  if (battle.weaponTimer > 0) {
    battle.weaponTimer -= dt;
    if (battle.weaponTimer <= 0 && battle.weapon.id !== 'rifle') {
      battle.weapon = WEAPONS.rifle;
      squadVisuals.forEach(s => setSoldierWeapon(s, 'rifle'));
    }
  }

  const prevX = battle.playerX;
  if (keys.left) battle.targetX = clamp(battle.targetX - 11.5 * dt, -ROAD_HALF + 0.75, ROAD_HALF - 0.75);
  if (keys.right) battle.targetX = clamp(battle.targetX + 11.5 * dt, -ROAD_HALF + 0.75, ROAD_HALF - 0.75);
  battle.playerX = lerp(battle.playerX, battle.targetX, clamp(dt * 15, 0, 1));
  battle.strafeVel = clamp((battle.playerX - prevX) / Math.max(dt, 0.008) / 8, -1, 1);

  layoutSquadVisuals(battle.playerX, dt, battle.overdriveTimer > 0, battle.recoil, battle.strafeVel);

  // Dynamic camera pull-back so even large armies fit cleanly above bottom HUD!
  const squadZoom = Math.min(3.8, Math.sqrt(Math.max(0, battle.squadCount - 4)) * 0.5);
  camera.position.set(
    battle.playerX * 0.22 + (Math.random() - 0.5) * battle.shake,
    baseCamPos.y + squadZoom * 0.42 + (Math.random() - 0.5) * battle.shake * 0.7,
    baseCamPos.z + squadZoom
  );
  camera.lookAt(battle.playerX * 0.14, 1.4, -14);
  muzzlePointLight.position.set(battle.playerX, 2.0, PLAYER_Z - 1.2);

  // Airstrike
  if (battle.airstrikeTimer > 0) {
    battle.airstrikeTimer -= dt; battle.airstrikeZ -= 26 * dt;
    if (Math.random() < 0.6) triggerExplosion(rand(-4.2, 4.2), clamp(battle.airstrikeZ, -40, -2), 4.0, getStats().baseDmg * 10);
  }

  // Spawners
  const prog = battle.isEndless ? Math.min(0.95, (battle.time % 40) / 40) : battle.time / battle.duration;
  if (!battle.bossSpawned) {
    battle.spawnTimer -= dt; if (battle.spawnTimer <= 0) { spawnZombieWave(); battle.spawnTimer = Math.max(1.25, 2.5 - prog * 1.0); }
    battle.gateTimer -= dt; if (battle.gateTimer <= 0) { spawnGatePair(SPAWN_Z); battle.gateTimer = rand(5.2, 6.8); }
    battle.barrelTimer -= dt; if (battle.barrelTimer <= 0) { spawnBarrel(SPAWN_Z); battle.barrelTimer = rand(4.8, 7.2); }
    battle.crateTimer -= dt; if (battle.crateTimer <= 0) { spawnCrate(); battle.crateTimer = rand(7.8, 11.2); }
    battle.barricadeTimer -= dt; if (battle.barricadeTimer <= 0) { spawnBarricade(); battle.barricadeTimer = rand(10.5, 14.5); }
    battle.airdropTimer -= dt; if (battle.airdropTimer <= 0) { spawnAirdrop(); battle.airdropTimer = rand(14, 19); }
    if ((!battle.isEndless && battle.time >= battle.duration * 0.84) || (battle.isEndless && battle.time >= 38)) spawnBoss();
  } else {
    battle.spawnTimer -= dt; if (battle.spawnTimer <= 0 && battle.zombies.length < 12) { spawnZombieWave(); battle.spawnTimer = 4.6; }
  }

  // Squad Shooting (with Weapon Mastery multipliers, muzzle flashes & brass casings!)
  const st = getStats(), w = battle.weapon, mast = getMasteryMul(save, w.id);
  const effRoF = st.baseRoF * w.rate * mast.rof * (battle.overdriveTimer > 0 ? 1.95 : 1) * (1 + Math.min(0.75, (battle.squadCount - 1) * 0.025));
  battle.shotTimer -= dt;
  if (battle.shotTimer <= 0) {
    battle.shotTimer = 1 / Math.min(20, effRoF);
    battle.recoil = 1.0;
    battle.muzzleLightTimer = 0.055;
    squadVisuals.forEach((s, i) => { if (i % 2 === 0 || i === 0) s.flashTimer = 0.06; });
    spawnShellCasing(battle.playerX, 1.35, PLAYER_Z - 0.1);

    const sqMul = 1 + Math.log2(Math.max(1, battle.squadCount)) * 0.72 + Math.min(6, battle.squadCount * 0.045);
    const dmg = st.baseDmg * w.dmgMul * mast.dmg * sqMul * (battle.overdriveTimer > 0 ? 1.4 : 1) / (w.pellets > 1 ? Math.pow(w.pellets, 0.45) : 1);
    const streams = Math.min(4, 1 + Math.floor(battle.squadCount / 8));
    const bMat = new THREE.MeshBasicMaterial({ color: battle.overdriveTimer > 0 ? 0xf87171 : w.color });
    for (let s = 0; s < streams; s++) {
      const ox = streams === 1 ? 0.22 : lerp(-1.4, 1.4, s / (streams - 1));
      for (let p = 0; p < w.pellets; p++) {
        const ang = (Math.random() - 0.5) * w.spread;
        const m = new THREE.Mesh(bulletGeo, bMat);
        const bx = clamp(battle.playerX + ox, -ROAD_HALF + 0.3, ROAD_HALF - 0.3);
        m.position.set(bx, 1.25, PLAYER_Z - 1.0);
        m.scale.setScalar(w.size / 0.12);
        battleGroup.add(m);
        battle.bullets.push({
          mesh: m, x: bx, z: PLAYER_Z - 1.0, prevZ: PLAYER_Z,
          vx: Math.sin(ang) * w.speed, vz: -Math.cos(ang) * w.speed,
          dmg: dmg / Math.pow(streams, 0.45), pierce: w.pierce + (battle.overdriveTimer > 0 ? 1 : 0),
          splash: w.splash || 0, gateBonus: w.gateBonus, hitSet: new Set()
        });
      }
    }
    SFX.shoot(w.id);
  }

  // Bullets
  for (let i = battle.bullets.length - 1; i >= 0; i--) {
    const bl = battle.bullets[i];
    bl.prevZ = bl.z; bl.x += bl.vx * dt; bl.z += bl.vz * dt;
    bl.mesh.position.set(bl.x, 1.25, bl.z);
    if (bl.z < SPAWN_Z - 4 || Math.abs(bl.x) > ROAD_HALF + 1) { battleGroup.remove(bl.mesh); battle.bullets.splice(i, 1); continue; }
    let consumed = false;

    for (let g = 0; g < battle.gates.length; g++) {
      const gt = battle.gates[g];
      if (!gt.used && bl.prevZ >= gt.z && bl.z <= gt.z + 1.0) {
        const panel = bl.x < 0 ? gt.left : gt.right;
        if (panel.op === 'add' || panel.op === 'rof') { if (panel.val < panel.maxVal) panel.val = Math.min(panel.maxVal, panel.val + bl.gateBonus); }
        else { panel.multHits += bl.gateBonus; if (panel.multHits >= panel.multNeeded && panel.val < panel.maxVal) { panel.multHits = 0; panel.val++; } }
        updateGateCanvas(panel.ctx, panel); panel.tex.needsUpdate = true;
        SFX.gateTick(panel.op === 'mul' ? panel.val >= 2 : panel.val >= 0);
        consumed = true; break;
      }
    }
    if (consumed) { battleGroup.remove(bl.mesh); battle.bullets.splice(i, 1); continue; }

    for (let b = battle.barrels.length - 1; b >= 0; b--) {
      const br = battle.barrels[b];
      if (Math.abs(bl.x - br.x) < 0.78 && Math.abs(bl.z - br.z) < 1.1) {
        br.hp -= bl.dmg; consumed = true;
        if (br.hp <= 0) { battleGroup.remove(br.mesh); battle.barrels.splice(b, 1); triggerExplosion(br.x, br.z, 4.4, Math.max(150, st.baseDmg * 12)); }
        break;
      }
    }
    if (consumed) { battleGroup.remove(bl.mesh); battle.bullets.splice(i, 1); continue; }

    for (let c = battle.crates.length - 1; c >= 0; c--) {
      const cr = battle.crates[c];
      if (Math.abs(bl.x - cr.x) < 0.95 && Math.abs(bl.z - cr.z) < 1.15) {
        cr.hp -= bl.dmg; consumed = true;
        if (cr.hp <= 0) {
          SFX.pickup(); addParticles3D(cr.x, 1.0, cr.z, 0xfbbf24, 14, 7);
          if (cr.kind === 'troops') { battle.squadCount += cr.troopGain; rebuildSquadVisuals(battle.squadCount); showBanner(`+${cr.troopGain} REINFORCEMENTS`, '#34d399'); }
          else {
            battle.weapon = WEAPONS[cr.kind]; battle.weaponTimer = 18;
            squadVisuals.forEach(s => setSoldierWeapon(s, cr.kind)); // Live 3D weapon swap in every soldier's hands!
            showBanner(`${battle.weapon.icon} ${battle.weapon.name}`, '#fde047');
          }
          battleGroup.remove(cr.mesh); battle.crates.splice(c, 1);
        } else { drawCrateFace(cr.ctx, cr); cr.tex.needsUpdate = true; }
        break;
      }
    }
    if (consumed) { battleGroup.remove(bl.mesh); battle.bullets.splice(i, 1); continue; }

    for (let k = battle.barricades.length - 1; k >= 0; k--) {
      const bc = battle.barricades[k];
      if (Math.abs(bl.x - bc.x) < 1.35 && Math.abs(bl.z - bc.z) < 0.85) {
        bc.hp -= bl.dmg; consumed = true; SFX.hit();
        if (bc.hp <= 0) {
          addParticles3D(bc.x, 0.7, bc.z, 0xf59e0b, 14, 7);
          const sg = Math.round(28 * st.scrapMul);
          battle.scrapEarned += sg;
          addFloater3D(bc.x, 1.8, bc.z, `CLEAR +${sg} ⚙`, '#fde047', 15);
          battleGroup.remove(bc.mesh); battle.barricades.splice(k, 1);
        } else {
          bc.mesh.position.x = bc.x + (Math.random() - 0.5) * 0.14;
        }
        break;
      }
    }
    if (consumed) { battleGroup.remove(bl.mesh); battle.bullets.splice(i, 1); continue; }

    for (let z = battle.zombies.length - 1; z >= 0; z--) {
      const zb = battle.zombies[z]; if (bl.hitSet.has(zb)) continue;
      if (Math.abs(bl.x - zb.x) <= zb.hitR + 0.18 && Math.abs(bl.z - zb.z) <= 1.25) {
        bl.hitSet.add(zb); SFX.hit();
        const isCrit = Math.random() < (battle.freezeTimer > 0 ? 0.45 : 0.14);
        const d = bl.dmg * (isCrit ? 1.85 : 1);
        if (bl.splash > 0) { triggerExplosion(bl.x, zb.z, bl.splash, d * 0.9); bl.pierce = 0; }
        else { damageZombie(zb, z, d, isCrit); bl.pierce--; }
        if (bl.pierce <= 0) { consumed = true; break; }
      }
    }
    if (consumed) { battleGroup.remove(bl.mesh); battle.bullets.splice(i, 1); continue; }

    if (battle.boss && Math.abs(bl.x - battle.boss.x) <= battle.boss.hitR && Math.abs(bl.z - battle.boss.z) <= 1.9) {
      SFX.hit(); damageBoss(bl.dmg);
      if (bl.splash > 0) triggerExplosion(bl.x, bl.z, bl.splash * 0.85, bl.dmg * 0.6);
      battleGroup.remove(bl.mesh); battle.bullets.splice(i, 1);
    }
  }

  // Advance Gates, Barrels, Crates, Barricades & Airborne Supply Drops
  for (let i = battle.gates.length - 1; i >= 0; i--) {
    const gt = battle.gates[i]; gt.z += 7.8 * dt; gt.mesh.position.z = gt.z;
    if (!gt.used && gt.z >= PLAYER_Z - 0.35) {
      gt.used = true; applyGate(battle.playerX < 0 ? gt.left : gt.right);
      battleGroup.remove(gt.mesh); battle.gates.splice(i, 1);
    }
  }
  for (let i = battle.barrels.length - 1; i >= 0; i--) {
    const br = battle.barrels[i]; br.z += 7.4 * dt; br.mesh.position.z = br.z;
    if (br.z > 6) { battleGroup.remove(br.mesh); battle.barrels.splice(i, 1); }
  }
  for (let i = battle.crates.length - 1; i >= 0; i--) {
    const cr = battle.crates[i]; cr.z += 6.8 * dt; cr.mesh.position.z = cr.z;
    if (cr.z > 6) { battleGroup.remove(cr.mesh); battle.crates.splice(i, 1); }
  }
  for (let i = battle.barricades.length - 1; i >= 0; i--) {
    const bc = battle.barricades[i]; bc.z += 7.0 * dt; bc.mesh.position.z = bc.z;
    if (bc.z >= PLAYER_Z - 0.7 && bc.z <= PLAYER_Z + 1.1 && Math.abs(bc.x - battle.playerX) < 1.9) {
      hitSquad(Math.max(1, Math.round(3 * (1 - st.lossRed))), bc.x, bc.z);
      battleGroup.remove(bc.mesh); battle.barricades.splice(i, 1);
    } else if (bc.z > 6) {
      battleGroup.remove(bc.mesh); battle.barricades.splice(i, 1);
    }
  }
  for (let i = battle.airdrops.length - 1; i >= 0; i--) {
    const ad = battle.airdrops[i];
    if (!ad.landed) {
      ad.y -= 4.8 * dt;
      ad.mesh.rotation.z = Math.sin(battle.time * 3.5 + i) * 0.16;
      if (ad.y <= 0.55) { ad.y = 0.55; ad.landed = true; ad.chute.visible = false; ad.mesh.rotation.z = 0; }
      ad.mesh.position.set(ad.x, ad.y, ad.z);
    } else {
      ad.z += 6.8 * dt; ad.mesh.position.set(ad.x, 0.55 + Math.sin(battle.time * 6) * 0.08, ad.z);
      ad.ring.position.set(ad.x, 0.05, ad.z);
      ad.ring.scale.setScalar(1 + Math.sin(battle.time * 6) * 0.12);
      if (ad.z >= PLAYER_Z - 1.1 && ad.z <= PLAYER_Z + 1.5 && Math.abs(ad.x - battle.playerX) <= 2.2) {
        SFX.pickup(); trackMission(save, 'drops', 1);
        battle.squadCount += 5; battle.coresEarned += 2; rebuildSquadVisuals(battle.squadCount);
        const wPool = ['smg', 'shotgun', 'minigun', 'plasma', 'launcher'];
        const pick = wPool[Math.floor(Math.random() * wPool.length)];
        battle.weapon = WEAPONS[pick]; battle.weaponTimer = 18;
        squadVisuals.forEach(s => setSoldierWeapon(s, pick));
        showBanner(`🪂 +5 TROOPS · +2 CORES · ${WEAPONS[pick].name.toUpperCase()}`, '#34d399');
        addParticles3D(ad.x, 1.0, ad.z, 0xfbbf24, 18, 8);
        battleGroup.remove(ad.mesh, ad.ring); battle.airdrops.splice(i, 1); continue;
      } else if (ad.z > 6) {
        battleGroup.remove(ad.mesh, ad.ring); battle.airdrops.splice(i, 1);
      }
    }
  }

  // Advance Zombies (with knockback stagger!)
  const zMul = battle.freezeTimer > 0 ? 0.1 : 1;
  const squadW = Math.min(2.5, 0.72 + Math.sqrt(battle.squadCount) * 0.25);
  for (let i = battle.zombies.length - 1; i >= 0; i--) {
    const zb = battle.zombies[i];
    if (zb.mixer) zb.mixer.update(dt * zMul);
    if (zb.hitFlash > 0) { zb.hitFlash -= dt; if (zb.hitFlash <= 0) zb.matRefs.forEach(m => m.color.copy(zb.baseTint)); }
    if (zb.knockback > 0) {
      zb.knockback = Math.max(0, zb.knockback - dt * 3.5);
      zb.z -= zb.knockback * 3.8 * dt;
      zb.root.rotation.x = -zb.knockback * 0.28;
    } else zb.root.rotation.x = 0.08;
    zb.z += zb.speed * zMul * dt;
    if (zb.z > -24 && zb.z < PLAYER_Z && battle.freezeTimer <= 0) zb.x = lerp(zb.x, battle.playerX, dt * (zb.kind === 'runner' ? 0.85 : 0.32));
    zb.root.position.set(zb.x, 0, zb.z);

    if (zb.kind === 'spitter' && zb.z > -34 && zb.z < -9 && battle.freezeTimer <= 0) {
      zb.spitCd -= dt;
      if (zb.spitCd <= 0) {
        zb.spitCd = 2.9;
        const m = new THREE.Mesh(acidGeo, acidMat); m.position.set(zb.x, 1.3, zb.z); battleGroup.add(m);
        battle.acids.push({ mesh: m, x: zb.x, z: zb.z, targetX: battle.playerX, speed: 16 });
      }
    }
    if (zb.z >= PLAYER_Z - 0.65 && zb.z <= PLAYER_Z + 1.8 && Math.abs(zb.x - battle.playerX) <= squadW + zb.hitR * 0.5) {
      hitSquad(Math.max(1, Math.round((zb.kind === 'brute' ? 4 : 1) * (1 - st.lossRed))), zb.x, zb.z);
      battleGroup.remove(zb.root); battle.zombies.splice(i, 1); continue;
    }
    if (zb.z > 4.2) {
      const wd = Math.round((zb.kind === 'brute' ? 28 : 11) * (1 - st.lossRed * 0.5));
      battle.wallHp = Math.max(0, battle.wallHp - wd); SFX.playerHit();
      addFloater3D(zb.x, 2.0, 0.5, `-${wd} WALL`, '#f87171', 15);
      battleGroup.remove(zb.root); battle.zombies.splice(i, 1);
      if (battle.wallHp <= 0) endBattle(false);
    }
  }

  // Dramatic Falling Zombie Corpses
  for (let i = battle.corpses.length - 1; i >= 0; i--) {
    const cp = battle.corpses[i]; cp.life -= dt;
    const t = 1 - cp.life / cp.maxLife;
    cp.root.rotation.x = -Math.min(Math.PI * 0.48, t * 2.8);
    cp.root.position.z += cp.vz * dt * (1 - t);
    cp.root.position.y = Math.max(-0.35, -t * 0.45);
    cp.root.rotation.y += cp.spin * dt;
    if (cp.life <= 0) { battleGroup.remove(cp.root); battle.corpses.splice(i, 1); }
  }

  // Acid Projectiles
  for (let i = battle.acids.length - 1; i >= 0; i--) {
    const a = battle.acids[i]; a.z += a.speed * dt; a.x = lerp(a.x, a.targetX, dt * 1.4);
    a.mesh.position.set(a.x, 1.2, a.z);
    if (a.z >= PLAYER_Z - 0.6 && a.z <= PLAYER_Z + 1.5 && Math.abs(a.x - battle.playerX) <= squadW) {
      hitSquad(Math.max(1, Math.round(2 * (1 - st.lossRed))), a.x, a.z);
      battleGroup.remove(a.mesh); battle.acids.splice(i, 1);
    } else if (a.z > 5) { battleGroup.remove(a.mesh); battle.acids.splice(i, 1); }
  }

  // Multi-Phase Boss AI (P1 Slam, P2 Acid Volley, P3 Enraged Twin-Lane Slam)
  if (battle.boss) {
    const b = battle.boss;
    if (b.mixer) b.mixer.update(dt * zMul);
    if (b.bossCore) b.bossCore.scale.setScalar(1 + Math.sin(battle.time * (b.phase >= 3 ? 16 : 10)) * (b.phase >= 3 ? 0.34 : 0.22));
    if (b.hitFlash > 0) { b.hitFlash -= dt; if (b.hitFlash <= 0) b.matRefs.forEach(m => m.color.copy(b.baseTint)); }
    if (b.z < b.targetZ) b.z = Math.min(b.targetZ, b.z + 7.5 * dt);
    if (battle.freezeTimer <= 0) {
      b.x += b.dir * b.speed * dt;
      if (b.x > 3.2) b.dir = -1; if (b.x < -3.2) b.dir = 1;
      if (b.phase >= 2) {
        b.volleyCd -= dt;
        if (b.volleyCd <= 0) {
          b.volleyCd = b.phase >= 3 ? 2.4 : 3.4;
          [-2.0, 0, 2.0].forEach(ox => {
            const m = new THREE.Mesh(acidGeo, acidMat); m.position.set(b.x, 1.8, b.z + 0.6); battleGroup.add(m);
            battle.acids.push({ mesh: m, x: b.x, z: b.z + 0.6, targetX: clamp(battle.playerX + ox, -ROAD_HALF + 0.5, ROAD_HALF - 0.5), speed: b.phase >= 3 ? 19 : 16 });
          });
        }
      }
      if (b.slam) {
        b.slam.timer -= dt;
        const pct = 1 - b.slam.timer / b.slam.maxTimer;
        if (battle.slamMesh) battle.slamMesh.material.opacity = 0.22 + pct * 0.45;
        if (battle.slamMesh2) battle.slamMesh2.material.opacity = 0.22 + pct * 0.45;
        if (b.slam.timer <= 0) {
          SFX.explode(); battle.shake = b.phase >= 3 ? 1.05 : 0.85;
          addParticles3D(b.slam.x, 0.8, PLAYER_Z, 0xef4444, 18, 9);
          const hitMain = Math.abs(battle.playerX - b.slam.x) <= 2.3;
          const hitAlt = b.slam.x2 !== null && Math.abs(battle.playerX - b.slam.x2) <= 2.0;
          if (hitMain || hitAlt) {
            hitSquad(Math.max(2, Math.round((b.phase >= 3 ? 6 : 5) * (1 - st.lossRed))), battle.playerX, PLAYER_Z);
            battle.wallHp = Math.max(0, battle.wallHp - (b.phase >= 3 ? 24 : 18));
            if (battle.wallHp <= 0) endBattle(false);
          }
          if (battle.slamMesh) { battleGroup.remove(battle.slamMesh); battle.slamMesh = null; }
          if (battle.slamMesh2) { battleGroup.remove(battle.slamMesh2); battle.slamMesh2 = null; }
          b.slam = null;
        }
      } else {
        b.attackTimer -= dt;
        if (b.attackTimer <= 0) {
          b.attackTimer = b.phase >= 3 ? 2.2 : 3.0;
          const sx = clamp(battle.playerX, -3.5, 3.5);
          const sx2 = b.phase >= 3 ? (sx > 0 ? -2.8 : 2.8) : null;
          b.slam = { x: sx, x2: sx2, timer: b.phase >= 3 ? 1.1 : 1.25, maxTimer: b.phase >= 3 ? 1.1 : 1.25 };
          battle.slamMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(3.8, Math.abs(b.z - PLAYER_Z) + 2.5),
            new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
          );
          battle.slamMesh.rotation.x = -Math.PI / 2;
          battle.slamMesh.position.set(sx, 0.06, (b.z + PLAYER_Z) * 0.5);
          battleGroup.add(battle.slamMesh);
          if (sx2 !== null) {
            battle.slamMesh2 = battle.slamMesh.clone();
            battle.slamMesh2.material = battle.slamMesh.material.clone();
            battle.slamMesh2.position.set(sx2, 0.06, (b.z + PLAYER_Z) * 0.5);
            battleGroup.add(battle.slamMesh2);
          }
        }
      }
    }
    b.root.position.set(b.x, 0, b.z);
  }

  // Particles, Shells & Scorch Marks
  for (let i = battle.particles.length - 1; i >= 0; i--) {
    const p = battle.particles[i]; p.life -= dt; p.vy -= 22 * dt;
    p.mesh.position.x += p.vx * dt; p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * dt); p.mesh.position.z += p.vz * dt;
    p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
    if (p.life <= 0) { battleGroup.remove(p.mesh); battle.particles.splice(i, 1); }
  }
  for (let i = battle.shells.length - 1; i >= 0; i--) {
    const sh = battle.shells[i]; sh.life -= dt; sh.vy -= 18 * dt;
    sh.mesh.position.x += sh.vx * dt; sh.mesh.position.y = Math.max(0.05, sh.mesh.position.y + sh.vy * dt); sh.mesh.position.z += sh.vz * dt;
    sh.mesh.rotation.x += dt * 16; sh.mesh.rotation.z += dt * 12;
    if (sh.life <= 0) { battleGroup.remove(sh.mesh); battle.shells.splice(i, 1); }
  }
  for (let i = battle.scorches.length - 1; i >= 0; i--) {
    const sc = battle.scorches[i]; sc.life -= dt; sc.mesh.position.z += 7.8 * dt;
    if (sc.life <= 0 || sc.mesh.position.z > 6) { battleGroup.remove(sc.mesh); battle.scorches.splice(i, 1); }
  }

  updateBattleHUD();
}

function updateTitle(dt, now) {
  skyUniforms.uTime.value = now * 0.001;
  scrollEnvironment(dt, 7.2);
  const px = Math.sin(now * 0.00085) * 1.4;
  const portrait = W / H < 0.78;
  // Slightly lower eye height pitched slightly down keeps sunset sky clean behind LAST HUMAN!
  camera.position.set(px * 0.14, portrait ? 3.8 : 3.2, portrait ? 4.4 : 3.0);
  camera.lookAt(0, 1.35, -18);
  const rec = (Math.sin(now * 0.022) + 1) * 0.22;
  titleSoldiers.forEach((s, i) => {
    const ox = (i - 1.5) * (portrait ? 1.25 : 1.55);
    s.root.position.set(px + ox, 0, -6.2 + (i % 2) * 0.65);
    if (s.mixer) s.mixer.update(dt);
    applySoldierAimPose(s, rec, Math.cos(now * 0.00085) * 0.2, dt, true);
    s.gun.flashMesh.visible = Math.random() > 0.72;
  });
  titleZombies.forEach(z => {
    z.root.position.z += z.speed * dt;
    if (z.root.position.z > -10) { z.root.position.z = -40; z.root.position.x = rand(-4.0, 4.0); }
    if (z.mixer) z.mixer.update(dt);
  });
  titleShotCd -= dt;
  if (titleShotCd <= 0) {
    titleShotCd = 0.14;
    const m = new THREE.Mesh(bulletGeo, new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    m.position.set(px + rand(-1.9, 1.9), 1.25, -7.2);
    titleGroup.add(m); titleBullets.push(m);
  }
  for (let i = titleBullets.length - 1; i >= 0; i--) {
    const b = titleBullets[i]; b.position.z -= 52 * dt;
    if (b.position.z < -42) { titleGroup.remove(b); titleBullets.splice(i, 1); }
  }
}

function drawOverlayHUD(dt) {
  hudCtx.clearRect(0, 0, W, H);
  if (mode === 'shelter' && shelterSubtab === 'camp' && shelter3d.group.visible) {
    const labels = shelter3d.getLabelPositions(camera, W, H);
    labels.forEach(lb => {
      const lvl = save.buildings[lb.id] || 0;
      const txt = `${lb.label} · LV ${lvl}`;
      hudCtx.font = '800 10.5px sans-serif';
      const tw = hudCtx.measureText(txt).width + 18;
      const lx = clamp(lb.x, tw * 0.5 + 8, W - tw * 0.5 - 8);
      const ly = clamp(lb.y, 148, H - 180);
      hudCtx.fillStyle = lb.selected ? 'rgba(245, 166, 35, 0.94)' : 'rgba(20, 15, 11, 0.78)';
      hudCtx.strokeStyle = lb.selected ? '#fffbeb' : 'rgba(255,255,255,0.42)';
      hudCtx.lineWidth = lb.selected ? 2 : 1;
      hudCtx.beginPath(); hudCtx.roundRect(lx - tw * 0.5, ly - 11, tw, 22, 11); hudCtx.fill(); hudCtx.stroke();
      hudCtx.fillStyle = lb.selected ? '#2c1403' : '#fffdf9';
      hudCtx.textAlign = 'center'; hudCtx.textBaseline = 'middle';
      hudCtx.fillText(txt, lx, ly);
    });
  }
  if (mode === 'battle' && battle) {
    const lead = projectToScreen(new THREE.Vector3(battle.playerX, 2.7, PLAYER_Z));
    if (lead) {
      const txt = `×${battle.squadCount}`;
      hudCtx.font = '900 14px Impact, sans-serif';
      const tw = hudCtx.measureText(txt).width + 20;
      const lx = clamp(lead.x, tw * 0.5 + 8, W - tw * 0.5 - 8);
      hudCtx.fillStyle = 'rgba(12,10,8,0.88)';
      hudCtx.strokeStyle = battle.overdriveTimer > 0 ? '#ef4444' : '#38bdf8';
      hudCtx.lineWidth = 2.2;
      hudCtx.beginPath(); hudCtx.roundRect(lx - tw * 0.5, lead.y - 12, tw, 24, 12); hudCtx.fill(); hudCtx.stroke();
      hudCtx.fillStyle = battle.overdriveTimer > 0 ? '#fca5a5' : '#e0f2fe';
      hudCtx.textAlign = 'center'; hudCtx.textBaseline = 'middle';
      hudCtx.fillText(txt, lx, lead.y);
    }
    battle.barricades.forEach(bc => {
      if (bc.hp < bc.maxHp) {
        const sp = projectToScreen(new THREE.Vector3(bc.x, 1.5, bc.z));
        if (!sp) return;
        const bx = clamp(sp.x, 26, W - 26);
        hudCtx.fillStyle = 'rgba(0,0,0,0.72)'; hudCtx.fillRect(bx - 22, sp.y - 3, 44, 5);
        hudCtx.fillStyle = '#f59e0b'; hudCtx.fillRect(bx - 22, sp.y - 3, 44 * clamp(bc.hp / bc.maxHp, 0, 1), 5);
      }
    });
    battle.zombies.forEach(zb => {
      if (zb.hp < zb.maxHp && zb.kind !== 'walker') {
        const sp = projectToScreen(new THREE.Vector3(zb.x, zb.kind === 'brute' ? 3.1 : 2.35, zb.z));
        if (!sp) return;
        const bw = zb.kind === 'brute' || zb.kind === 'riot' ? 42 : 28;
        const bx = clamp(sp.x, bw / 2 + 6, W - bw / 2 - 6);
        hudCtx.fillStyle = 'rgba(0,0,0,0.72)'; hudCtx.fillRect(bx - bw/2, sp.y - 4, bw, 5);
        hudCtx.fillStyle = zb.armored ? '#38bdf8' : '#ef4444'; hudCtx.fillRect(bx - bw/2, sp.y - 4, bw * clamp(zb.hp / zb.maxHp, 0, 1), 5);
      }
    });
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const fl = floaters[i]; fl.life -= dt; fl.pos.y += dt * 2.2;
    const sp = projectToScreen(fl.pos);
    if (sp) {
      hudCtx.save(); hudCtx.globalAlpha = Math.max(0, fl.life / fl.maxLife);
      hudCtx.font = `900 ${fl.size}px Impact, sans-serif`; hudCtx.textAlign = 'center';
      const halfW = hudCtx.measureText(fl.text).width * 0.5 + 10;
      const fx = clamp(sp.x, halfW, Math.max(halfW, W - halfW));
      const fy = clamp(sp.y, 68, H - 96);
      hudCtx.lineWidth = 3.5; hudCtx.strokeStyle = '#000';
      hudCtx.strokeText(fl.text, fx, fy); hudCtx.fillStyle = fl.color; hudCtx.fillText(fl.text, fx, fy);
      hudCtx.restore();
    }
    if (fl.life <= 0) floaters.splice(i, 1);
  }
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
  lastT = now;
  if (mode === 'battle') updateBattle(dt);
  else if (mode === 'shelter' && shelterSubtab === 'camp') {
    skyUniforms.uTime.value = now * 0.001;
    shelter3d.update(dt, now, camera, W / H < 0.78);
  } else updateTitle(dt, now);
  SFX.musicTick(mode === 'battle', !!(battle && battle.boss));
  renderer.render(scene, camera);
  drawOverlayHUD(dt);
}

// =========================================================================
// UI BINDING
// =========================================================================

function renderSkillButtons() {
  const bar = document.getElementById('skill-bar'); bar.innerHTML = '';
  if (!battle) return;
  battle.skills.forEach((sk, i) => {
    const btn = document.createElement('button'); btn.className = 'skill-btn';
    btn.innerHTML = `<span class="skill-key">${i+1}</span><div class="skill-cd"></div><span class="skill-icon">${sk.def.skillIcon}</span><span class="skill-name">${sk.def.skillShort}</span>`;
    btn.addEventListener('pointerdown', e => { e.stopPropagation(); activateSkill(i); });
    bar.appendChild(btn);
  });
}

function updateBattleHUD() {
  if (!battle) return;
  const pct = battle.isEndless ? Math.min(100, Math.round((battle.time / 38) * 100)) : Math.min(100, Math.round((battle.time / (battle.duration * 0.84)) * 100));
  document.getElementById('hud-zone-label').textContent = battle.isEndless ? `Endless · Wave ${battle.endlessWave}` : `${currentZone.name} · ${Math.floor(currentStageIdx / 3) + 1}-${(currentStageIdx % 3) + 1}`;
  document.getElementById('hud-wave-pct').textContent = battle.boss ? 'BOSS' : `${pct}%`;
  document.getElementById('hud-progress-fill').style.width = `${battle.boss ? 100 : pct}%`;
  document.getElementById('hud-wall-fill').style.width = `${clamp((battle.wallHp / battle.maxWallHp) * 100, 0, 100)}%`;
  document.getElementById('hud-wall-text').textContent = `${Math.ceil(battle.wallHp)}/${battle.maxWallHp}`;
  document.getElementById('weapon-chip').textContent = `${battle.weapon.icon} ${battle.weapon.name.toUpperCase()}${battle.weaponTimer > 0 ? ` (${Math.ceil(battle.weaponTimer)}s)` : ''}`;
  const cc = document.getElementById('combo-chip');
  if (battle.combo >= 5) { cc.textContent = `${battle.combo} HIT`; cc.classList.add('show'); } else cc.classList.remove('show');
  if (battle.boss) {
    document.getElementById('boss-bar-wrap').classList.add('active');
    document.getElementById('boss-fill').style.width = `${clamp((battle.boss.hp / battle.boss.maxHp) * 100, 0, 100)}%`;
  }
  const btns = document.querySelectorAll('#skill-bar .skill-btn');
  battle.skills.forEach((sk, i) => {
    if (!btns[i]) return;
    btns[i].classList.toggle('ready', sk.charge >= sk.max);
    btns[i].querySelector('.skill-cd').style.transform = `scaleY(${Math.max(0, 1 - sk.charge / sk.max)})`;
  });
  document.getElementById('ui-scrap').textContent = fmtNum(save.scrap + battle.scrapEarned);
  document.getElementById('ui-cores').textContent = fmtNum(save.cores + battle.coresEarned);
  observeResources(save.scrap + battle.scrapEarned, save.cores + battle.coresEarned);
}

let shelterSubtab = 'camp';
let heroesSubtab = 'squad';

function syncShelterSubtabs() {
  const sc = document.getElementById('screen-shelter');
  const cards = document.getElementById('shelter-cards-pane');
  const miss = document.getElementById('shelter-missions-pane');
  const sub = document.getElementById('shelter-mode-sub');
  const isCamp = shelterSubtab === 'camp';
  sc.classList.toggle('camp-mode', isCamp);
  if (cards) cards.hidden = shelterSubtab !== 'cards';
  if (miss) miss.hidden = shelterSubtab !== 'missions';
  if (sub) sub.textContent = isCamp ? 'Tap any 3D building to inspect & upgrade · Drag to orbit' : shelterSubtab === 'cards' ? 'Manage outpost modules & supply drops' : 'Complete daily ops for Scrap & Bio-Cores';
  document.querySelectorAll('#shelter-subtabs .subtab-btn').forEach(b => {
    const on = b.dataset.subtab === shelterSubtab;
    b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  const show3d = mode === 'shelter' && isCamp;
  shelter3d.setVisible(show3d);
  setHighwayVisible(!show3d);
  if (show3d) { titleGroup.visible = false; shelter3d.syncLevels(save.buildings); renderCampPopover(); }
  else if (mode !== 'battle') titleGroup.visible = true;
}

function syncHeroesSubtabs() {
  const sq = document.getElementById('heroes-squad-pane');
  const ar = document.getElementById('heroes-armory-pane');
  if (sq) sq.hidden = heroesSubtab !== 'squad';
  if (ar) ar.hidden = heroesSubtab !== 'armory';
  document.querySelectorAll('#heroes-subtabs .subtab-btn').forEach(b => {
    const on = b.dataset.subtab === heroesSubtab;
    b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  if (heroesSubtab === 'armory') renderArmory();
}

function renderCampPopover() {
  const id = shelter3d.getSelected();
  const b = BUILDINGS.find(x => x.id === id) || BUILDINGS[0];
  const lvl = save.buildings[b.id] || 0;
  const cost = Math.round(b.baseCost * Math.pow(b.costMul, lvl));
  const isMax = lvl >= b.maxLvl;
  const icon = document.getElementById('camp-pop-icon'); if (icon) icon.textContent = b.icon;
  const name = document.getElementById('camp-pop-name'); if (name) name.textContent = b.name;
  const lv = document.getElementById('camp-pop-lvl'); if (lv) lv.textContent = `LV ${lvl}`;
  const st = document.getElementById('camp-pop-stat'); if (st) st.textContent = b.stat(lvl);
  const nx = document.getElementById('camp-pop-next'); if (nx) nx.textContent = isMax ? 'MAX LEVEL' : `Next: ${b.next(lvl)}`;
  const btn = document.getElementById('btn-3d-upgrade');
  if (btn) {
    btn.textContent = isMax ? 'MAXED' : `⚙ ${fmtNum(cost)}`;
    btn.disabled = isMax || save.scrap < cost;
    btn.onclick = () => {
      if (isMax || save.scrap < cost) return;
      save.scrap -= cost; save.buildings[b.id] = lvl + 1;
      trackMission(save, 'upgrades', 1);
      SFX.upgrade(); persistSave(); syncUI();
    };
  }
}

function renderMissions() {
  const stTitle = document.getElementById('ui-streak-title');
  const stSub = document.getElementById('ui-streak-sub');
  const stBest = document.getElementById('ui-streak-best');
  const bonusPct = Math.round((getStreakBonusMul(save) - 1) * 100);
  if (stTitle) stTitle.textContent = `🔥 Win Streak: ${save.streak || 0}`;
  if (stSub) stSub.textContent = bonusPct > 0 ? `+${bonusPct}% Scrap bonus active across all stages!` : 'Clear consecutive stages for up to +50% Scrap bonus';
  if (stBest) stBest.textContent = `BEST ${save.bestStreak || 0}`;
  const list = document.getElementById('mission-list'); if (!list) return;
  list.innerHTML = '';
  (save.missions?.items || []).forEach(it => {
    const def = getMissionDef(it.id);
    const done = it.prog >= def.target;
    const pct = Math.min(100, Math.round((it.prog / def.target) * 100));
    const card = document.createElement('div'); card.className = 'mission-card';
    card.innerHTML = `<div class="b-icon">${def.icon}</div><div class="mission-body"><div class="mission-title"><span>${def.label}</span><span class="b-lvl">${it.prog}/${def.target}</span></div><div class="mission-reward">Reward: +${def.rewardScrap} Scrap · +${def.rewardCores} Cores</div><div class="mini-track"><div class="mini-fill ${done ? 'emerald' : ''}" style="width:${pct}%"></div></div></div>`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn-sm ${it.claimed ? 'neutral' : done ? 'emerald' : ''}`;
    btn.textContent = it.claimed ? 'Done' : done ? 'Claim' : `${pct}%`;
    btn.disabled = it.claimed || !done;
    btn.onclick = () => {
      if (it.claimed || !done) return;
      it.claimed = true; save.scrap += def.rewardScrap; save.cores += def.rewardCores;
      SFX.missionClaim(); persistSave(); syncUI();
    };
    card.appendChild(btn);
    list.appendChild(card);
  });
}

function renderArmory() {
  const list = document.getElementById('armory-list'); if (!list) return;
  list.innerHTML = '';
  Object.values(WEAPONS).forEach(w => {
    const m = save.mastery?.[w.id] || { lvl: 1, xp: 0 };
    const need = getMasteryXpNeeded(m.lvl);
    const isMax = m.lvl >= MASTERY_MAX_LVL;
    const pct = isMax ? 100 : Math.min(100, Math.round((m.xp / need) * 100));
    const mul = getMasteryMul(save, w.id);
    const card = document.createElement('div'); card.className = 'armory-card';
    card.innerHTML = `<div class="b-icon">${w.icon}</div><div class="armory-body"><div class="armory-title"><span>${w.name}</span><span class="b-lvl">MASTERY LV ${m.lvl}</span></div><div class="mission-reward">+${Math.round((mul.dmg - 1) * 100)}% DMG · +${Math.round((mul.rof - 1) * 100)}% RoF</div><div class="mini-track"><div class="mini-fill cyan" style="width:${pct}%"></div></div><div class="b-next" style="margin-top:3px;">${isMax ? 'MAX MASTERY' : `${m.xp} / ${need} XP`}</div></div>`;
    list.appendChild(card);
  });
}

function syncUI() {
  const st = getStats();
  document.getElementById('ui-scrap').textContent = fmtNum(save.scrap);
  document.getElementById('ui-cores').textContent = fmtNum(save.cores);
  observeResources(save.scrap, save.cores);
  document.getElementById('ui-stage-pill').textContent = mode === 'battle' && battle?.isEndless ? `ENDLESS W${battle.endlessWave}` : `STG ${Math.floor((mode === 'battle' ? currentStageIdx : save.selectedStage) / 3) + 1}-${((mode === 'battle' ? currentStageIdx : save.selectedStage) % 3) + 1}`;
  document.getElementById('ui-power-badge').textContent = `PWR ${st.power}`;
  document.getElementById('btn-pause').style.display = mode === 'battle' ? 'grid' : 'none';
  ['btn-top-guide', 'btn-help'].forEach(id => {
    const g = document.getElementById(id);
    if (g) g.style.display = mode === 'battle' ? 'none' : 'grid';
  });
  document.getElementById('battle-hud').classList.toggle('active', mode === 'battle');
  if (mode !== 'battle') {
    document.getElementById('boss-bar-wrap').classList.remove('active');
    document.getElementById('banner-toast').classList.remove('show');
    document.getElementById('combo-chip').classList.remove('show');
  }
  const isMeta = ['shelter', 'heroes', 'map'].includes(mode);
  document.getElementById('bottom-nav').classList.toggle('active', isMeta);
  ['title', 'shelter', 'heroes', 'map'].forEach(id => document.getElementById(`screen-${id}`).classList.toggle('active', mode === id));
  document.querySelectorAll('#bottom-nav .nav-btn[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === mode));
  if (isMeta) {
    updateNavIndicator(mode);
    requestAnimationFrame(() => updateNavIndicator(mode));
    setTimeout(() => { if (['shelter', 'heroes', 'map'].includes(mode)) updateNavIndicator(mode); }, 60);
  } else updateNavIndicator(mode);

  const unclaimedM = getUnclaimedMissionCount(save);
  const dotM = document.getElementById('dot-missions'); if (dotM) dotM.classList.toggle('show', unclaimedM > 0);
  const canBuild = BUILDINGS.some(b => { const l = save.buildings[b.id] || 0; return l < b.maxLvl && save.scrap >= Math.round(b.baseCost * Math.pow(b.costMul, l)); }) || getDepotPending() >= 15 || unclaimedM > 0;
  const canHero = HERO_DEFS.some(h => { const hs = save.heroes[h.id]; return !hs.unlocked ? save.cores >= h.recruitCores : (save.scrap >= Math.round(90 * Math.pow(1.48, hs.lvl - 1)) || ((hs.stars || 1) < MAX_HERO_STARS && save.cores >= getStarUpCostCores(hs.stars || 1))); });
  document.getElementById('dot-shelter').classList.toggle('show', canBuild);
  document.getElementById('dot-heroes').classList.toggle('show', canHero);
  const mBtn = document.getElementById('btn-music');
  if (mBtn) { mBtn.textContent = save.musicMuted ? '🔕' : '🎵'; mBtn.classList.toggle('btn-music-off', !!save.musicMuted); }
  if (mode === 'shelter') { syncShelterSubtabs(); renderShelter(); renderMissions(); }
  else { shelter3d.setVisible(false); setHighwayVisible(true); }
  if (mode === 'heroes') { syncHeroesSubtabs(); renderHeroes(); }
  if (mode === 'map') renderMap();
}

function switchMode(newMode) {
  if (newMode !== 'battle') { clearBattleGroup(); battle = null; titleGroup.visible = !(newMode === 'shelter' && shelterSubtab === 'camp'); floaters = []; muzzlePointLight.intensity = 0; }
  mode = newMode; paused = false; gameOverPending = false; hideModal(); syncUI();
}

function refreshDepotBanner() {
  const pend = getDepotPending();
  const txt = document.getElementById('ui-depot-text');
  const btn = document.getElementById('btn-collect-depot');
  if (txt) txt.textContent = pend > 0 ? `+${fmtNum(pend)} Scrap ready` : `Producing ${18 + (save.buildings.depot || 0) * 16} Scrap/min`;
  if (btn) btn.disabled = pend < 1;
  updateDepotIncomeKPI();
  updateShelterCallout();
}

function renderShelter() {
  refreshDepotBanner();
  updateShelterKPIs();
  renderCampPopover();
  const visible = filterBuildings(BUILDINGS, save);
  updateResultCount('shelter', visible.length, BUILDINGS.length);
  const grid = document.getElementById('building-grid'); grid.innerHTML = '';
  visible.forEach((b, i) => {
    const lvl = save.buildings[b.id] || 0, cost = Math.round(b.baseCost * Math.pow(b.costMul, lvl)), isMax = lvl >= b.maxLvl;
    const cat = BUILDING_CATEGORIES[b.id] || 'economy';
    const card = document.createElement('div'); card.className = 'b-card';
    card.style.setProperty('--i', i);
    card.innerHTML = `<div><div class="b-top"><div class="b-icon">${b.icon}</div><div class="b-lvl">LV ${lvl}</div></div><div class="b-cat-tag">${cat}</div><div class="b-name">${b.name}</div><div class="b-stat">${b.stat(lvl)}</div><div class="b-next">${isMax ? 'MAX' : `Next: ${b.next(lvl)}`}</div></div><button type="button" class="btn-sm" ${isMax || save.scrap < cost ? 'disabled' : ''}>${isMax ? 'MAXED' : `⚙ ${fmtNum(cost)}`}</button>`;
    card.querySelector('button').onclick = () => { if (isMax || save.scrap < cost) return; save.scrap -= cost; save.buildings[b.id] = lvl + 1; trackMission(save, 'upgrades', 1); SFX.upgrade(); persistSave(); syncUI(); };
    grid.appendChild(card);
  });
}

function renderHeroes() {
  document.getElementById('ui-squad-count').textContent = `${save.squad.length} / 3`;
  const visible = filterHeroes(HERO_DEFS, save);
  updateResultCount('heroes', visible.length, HERO_DEFS.length);
  const list = document.getElementById('hero-list'); list.innerHTML = '';
  visible.forEach((h, i) => {
    const hs = save.heroes[h.id], dep = save.squad.includes(h.id), upCost = Math.round(90 * Math.pow(1.48, hs.lvl - 1));
    const stars = hs.stars || 1, starCost = getStarUpCostCores(stars), starMul = getHeroStarMul(stars);
    const starTxt = '★'.repeat(stars) + '☆'.repeat(Math.max(0, MAX_HERO_STARS - stars));
    const card = document.createElement('div'); card.className = `h-card ${dep ? 'deployed' : ''}`;
    card.style.setProperty('--i', i);
    card.innerHTML = `<div class="h-avatar">${h.portrait}</div><div class="h-body"><div class="h-name-row"><span class="h-name">${h.name}</span><span class="h-role">${h.role}</span>${hs.unlocked ? `<span class="h-role" style="color:var(--amber)">LV ${hs.lvl}</span>` : ''}</div>${hs.unlocked ? `<div class="hero-stars">${starTxt}</div>` : ''}<div class="h-skill">${h.skillIcon} ${h.skillName}: ${h.skillDesc}</div><div class="h-stats">ATK +${Math.round(h.baseAtk*(1+(hs.lvl-1)*0.25)*starMul.atk)} · RoF +${Math.round(h.baseRoF*100*(1+(hs.lvl-1)*0.08)*starMul.rof)}%</div></div><div class="h-actions"></div>`;
    const acts = card.querySelector('.h-actions');
    if (!hs.unlocked) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn-sm cyan'; b.textContent = `💎 ${h.recruitCores}`; b.disabled = save.cores < h.recruitCores;
      b.onclick = () => { if (save.cores < h.recruitCores) return; save.cores -= h.recruitCores; hs.unlocked = true; hs.stars = 1; if (save.squad.length < 3) save.squad.push(h.id); SFX.pickup(); persistSave(); syncUI(); };
      acts.appendChild(b);
    } else {
      const up = document.createElement('button'); up.type = 'button'; up.className = 'btn-sm'; up.textContent = `⚙ ${fmtNum(upCost)}`; up.disabled = save.scrap < upCost;
      up.onclick = () => { if (save.scrap < upCost) return; save.scrap -= upCost; hs.lvl++; SFX.upgrade(); persistSave(); syncUI(); };
      acts.appendChild(up);
      if (stars < MAX_HERO_STARS) {
        const stBtn = document.createElement('button'); stBtn.type = 'button'; stBtn.className = 'btn-sm cyan'; stBtn.style.padding = '5px 9px'; stBtn.textContent = `★ 💎${starCost}`; stBtn.disabled = save.cores < starCost;
        stBtn.onclick = () => { if (save.cores < starCost) return; save.cores -= starCost; hs.stars = stars + 1; SFX.starUp(); persistSave(); syncUI(); };
        acts.appendChild(stBtn);
      }
      const dp = document.createElement('button'); dp.type = 'button'; dp.className = `btn-sm ${dep ? 'emerald' : 'neutral'}`; dp.style.padding = '5px 10px'; dp.textContent = dep ? 'In Squad' : 'Deploy';
      dp.onclick = () => {
        if (dep) { if (save.squad.length > 1) save.squad = save.squad.filter(id => id !== h.id); }
        else { if (save.squad.length >= 3) save.squad.shift(); save.squad.push(h.id); }
        persistSave(); syncUI();
      };
      acts.appendChild(dp);
    }
    list.appendChild(card);
  });
}

function renderMap() {
  updateMapProgress(save);
  const visible = filterZones(ZONES, save);
  updateResultCount('map', visible.length, ZONES.length);
  const list = document.getElementById('zone-list'); list.innerHTML = '';
  visible.forEach((z, i) => {
    const zi = z.id;
    const card = document.createElement('div'); card.className = 'zone-card';
    card.style.setProperty('--i', i);
    card.innerHTML = `<div class="zone-card-head"><div class="zone-title"><span class="zone-swatch" style="background:${z.swatch}"></span>${z.name}</div><span style="font-size:11px;color:var(--text-muted)">Boss: ${z.boss}</span></div><div class="stage-nodes"></div>`;
    const nodes = card.querySelector('.stage-nodes');
    for (let s = 0; s < 3; s++) {
      const idx = zi * 3 + s, unlocked = idx <= save.highestStage, cleared = idx < save.highestStage;
      const b = document.createElement('button'); b.type = 'button'; b.className = `stage-node ${cleared ? 'cleared' : idx === save.highestStage ? 'current' : ''}`;
      b.disabled = !unlocked; b.textContent = `${zi+1}-${s+1} ${cleared ? '✓' : unlocked ? '▶' : '🔒'}`;
      b.onclick = () => startBattle(idx, false);
      nodes.appendChild(b);
    }
    list.appendChild(card);
  });
}

function showModal({ title, cls, sub, scrap, cores, buttons }) {
  const m = document.getElementById('modal-backdrop');
  const mt = document.getElementById('modal-title'); mt.textContent = title; mt.className = `modal-title ${cls}`;
  document.getElementById('modal-sub').textContent = sub;
  const rr = document.getElementById('modal-rewards');
  if (scrap !== null) { rr.style.display = 'grid'; document.getElementById('rew-scrap').textContent = scrap; document.getElementById('rew-cores').textContent = cores; }
  else rr.style.display = 'none';
  const mb = document.getElementById('modal-btns'); mb.innerHTML = '';
  buttons.forEach(b => { const el = document.createElement('button'); el.type = 'button'; el.className = b.cls; el.textContent = b.text; el.onclick = b.onClick; mb.appendChild(el); });
  m.classList.add('active');
}
function hideModal() { document.getElementById('modal-backdrop').classList.remove('active'); }

function togglePause() {
  if (mode !== 'battle' || gameOverPending) return;
  paused = !paused;
  if (paused) {
    showModal({
      title: 'Paused', cls: 'win', sub: `${currentZone.name} · Stage ${currentStageIdx + 1}`, scrap: null, cores: null,
      buttons: [
        { text: 'Resume', cls: 'btn-primary', onClick: () => { paused = false; hideModal(); } },
        { text: 'Restart Stage', cls: 'btn-secondary', onClick: () => startBattle(currentStageIdx, battle.isEndless) },
        { text: 'Retreat to Shelter', cls: 'btn-secondary', onClick: () => switchMode('shelter') }
      ]
    });
  } else hideModal();
}

function handleOverlayBack() {
  if (isOnboardingOpen()) { closeOnboarding(true); return true; }
  const modal = document.getElementById('modal-backdrop');
  if (modal && modal.classList.contains('active')) {
    if (mode === 'battle' && paused && !gameOverPending) { paused = false; hideModal(); }
    else if (mode === 'battle' && gameOverPending) { switchMode('shelter'); }
    else hideModal();
    return true;
  }
  return false;
}

window.onAndroidBack = () => {
  if (handleOverlayBack()) return true;
  if (mode === 'battle') { togglePause(); return true; }
  if (mode !== 'title') { switchMode('title'); return true; }
  return false;
};

let dragging = false, campDragging = false, campLastX = 0, campDragDist = 0;
function pointerToWorldX(clientX) {
  return clamp((clientX / W) * 2 - 1, -0.95, 0.95) * (ROAD_HALF - 0.5);
}
glCanvas.addEventListener('pointerdown', e => {
  SFX.unlock();
  if (mode === 'shelter' && shelterSubtab === 'camp') {
    campDragging = true; campLastX = e.clientX; campDragDist = 0;
    return;
  }
  if (mode !== 'battle' || paused) return;
  dragging = true; battle.targetX = pointerToWorldX(e.clientX);
  battle.dragHintTimer = 0; document.getElementById('drag-hint').classList.add('hide');
});
window.addEventListener('pointermove', e => {
  if (campDragging && mode === 'shelter' && shelterSubtab === 'camp') {
    const dx = e.clientX - campLastX;
    campLastX = e.clientX; campDragDist += Math.abs(dx);
    shelter3d.orbitBy(dx);
    return;
  }
  if (mode !== 'battle' || paused || !battle) return;
  if (dragging || e.pointerType === 'mouse') battle.targetX = pointerToWorldX(e.clientX);
});
window.addEventListener('pointerup', e => {
  if (campDragging) {
    if (campDragDist < 10 && mode === 'shelter' && shelterSubtab === 'camp') {
      const hitLabel = lastCampLabels.find(r => e.clientX >= r.x0 && e.clientX <= r.x1 && e.clientY >= r.y0 && e.clientY <= r.y1);
      if (hitLabel) {
        shelter3d.setSelected(hitLabel.id);
        SFX.gateTick(true); renderCampPopover();
      } else {
        const ndcX = (e.clientX / W) * 2 - 1;
        const ndcY = -(e.clientY / H) * 2 + 1;
        if (shelter3d.pickBuilding(ndcX, ndcY, camera)) { SFX.gateTick(true); renderCampPopover(); }
      }
    }
    campDragging = false;
  }
  dragging = false;
});

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (handleOverlayBack()) return;
    if (mode === 'battle') togglePause();
    return;
  }
  if (isTypingInInput(e.target)) return;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
  if (mode === 'battle') {
    if (e.key === '1') activateSkill(0);
    if (e.key === '2') activateSkill(1);
    if (e.key === '3') activateSkill(2);
    if (e.key === 'p' || e.key === 'P') togglePause();
  }
});
window.addEventListener('keyup', e => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
});

document.getElementById('btn-title-play').onclick = () => startBattle(save.selectedStage, false);
document.getElementById('btn-title-shelter').onclick = () => switchMode('shelter');
document.getElementById('btn-nav-deploy').onclick = () => startBattle(save.selectedStage, false);
document.getElementById('btn-endless').onclick = () => startBattle(Math.min(14, save.highestStage), true);
document.getElementById('btn-pause').onclick = togglePause;
document.getElementById('btn-mute').onclick = () => { save.muted = !save.muted; document.getElementById('btn-mute').textContent = save.muted ? '🔇' : '🔊'; persistSave(); };
const btnMusic = document.getElementById('btn-music');
if (btnMusic) btnMusic.onclick = () => { save.musicMuted = !save.musicMuted; btnMusic.textContent = save.musicMuted ? '🔕' : '🎵'; btnMusic.classList.toggle('btn-music-off', !!save.musicMuted); persistSave(); };
document.getElementById('btn-collect-depot').onclick = () => { const p = getDepotPending(); if (p < 1) return; save.scrap += p; save.lastCollectTs = Date.now(); SFX.pickup(); persistSave(); syncUI(); };
document.querySelectorAll('#bottom-nav .nav-btn[data-tab]').forEach(btn => { btn.onclick = () => switchMode(btn.dataset.tab); });
document.querySelectorAll('#shelter-subtabs .subtab-btn').forEach(btn => { btn.onclick = () => { shelterSubtab = btn.dataset.subtab; syncShelterSubtabs(); if (shelterSubtab === 'missions') renderMissions(); else if (shelterSubtab === 'cards') renderShelter(); }; });
document.querySelectorAll('#heroes-subtabs .subtab-btn').forEach(btn => { btn.onclick = () => { heroesSubtab = btn.dataset.subtab; syncHeroesSubtabs(); }; });
document.getElementById('btn-reset-save').onclick = () => { if (!confirm('Reset all progress?')) return; save = migrateProgressionSave(defaultSave(), HERO_DEFS.map(h => h.id), Object.keys(WEAPONS)); persistSave(); switchMode('title'); };
document.getElementById('btn-mute').textContent = save.muted ? '🔇' : '🔊';

setInterval(() => { if (mode === 'shelter') refreshDepotBanner(); }, 4000);

initUIEnhancements({
  getSave: () => save,
  persistSave,
  getStats,
  getDepotPending,
  getMode: () => mode,
  getBuildings: () => BUILDINGS,
  getHeroDefs: () => HERO_DEFS,
  getZones: () => ZONES,
  rerenderShelter: renderShelter,
  rerenderHeroes: renderHeroes,
  rerenderMap: renderMap,
  haptic
});

syncUI();
loadAssets().then(() => {
  initTitleScene();
  requestAnimationFrame(animate);
  maybeAutoShowOnboarding();
});
