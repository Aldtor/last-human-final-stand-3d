// =========================================================================
// UI ENHANCEMENTS MODULE (Zero External Dependencies · 100% Offline)
// Owns: 3-step Onboarding, In-memory Search & Filter State, Shelter KPIs &
// Callout, Map Progress, Sliding Dock Indicator, Resource Pulses & Ripples.
// =========================================================================

export const BUILDING_CATEGORIES = {
  hq: 'economy',
  depot: 'economy',
  lab: 'combat',
  barracks: 'combat',
  wall: 'defense',
  medbay: 'defense'
};

const ONBOARDING_STEPS = [
  {
    icon: '🎯',
    title: 'Drag & Multiply',
    desc: 'Move your squad across the highway (Drag or A / D). Shoot glowing gates to multiply troops before zombies break the line.'
  },
  {
    icon: '⚡',
    title: 'Crates & Hero Skills',
    desc: 'Shatter supply crates for miniguns, plasma rails, and reinforcements. When a hero button glows gold, tap it (1 / 2 / 3) to unleash their ultimate.'
  },
  {
    icon: '🏰',
    title: 'Upgrade & Conquer',
    desc: 'Spend Scrap in the Shelter and Bio-Cores on Heroes to boost every 3D run. Collect offline Supply Drops and clear all 5 Wasteland districts.'
  }
];

const SCOPE_LABELS = {
  shelter: ['building', 'buildings'],
  heroes: ['hero', 'heroes'],
  map: ['district', 'districts']
};

const FILTER_GROUPS = {
  shelter: {
    inputId: 'shelter-search',
    clearId: 'shelter-search-clear',
    chipsId: 'shelter-filters',
    emptyId: 'shelter-empty',
    resetId: 'btn-shelter-reset-filters',
    countIds: ['shelter-result-count', 'shelter-count']
  },
  heroes: {
    inputId: 'heroes-search',
    clearId: 'heroes-search-clear',
    chipsId: 'heroes-filters',
    emptyId: 'heroes-empty',
    resetId: 'btn-heroes-reset-filters',
    countIds: ['heroes-result-count', 'heroes-count']
  },
  map: {
    inputId: 'map-search',
    clearId: 'map-search-clear',
    chipsId: 'map-filters',
    emptyId: 'map-empty',
    resetId: 'btn-map-reset-filters',
    countIds: ['map-result-count', 'map-count']
  }
};

// In-memory filter state (never persisted to localStorage)
const uiState = {
  shelter: { query: '', filter: 'all' },
  heroes: { query: '', filter: 'all' },
  map: { query: '', filter: 'all' }
};

let deps = {
  getSave: null,
  persistSave: null,
  getStats: null,
  getDepotPending: null,
  getMode: null,
  getBuildings: null,
  getHeroDefs: null,
  getZones: null,
  rerenderShelter: null,
  rerenderHeroes: null,
  rerenderMap: null,
  haptic: null
};

let onboardingStep = 0;
let onboardingCloseTimer = null;
let autoShowTimer = null;
let lastFocusedBeforeOnboarding = null;
let onOnboardingComplete = null;
let isOnboardingSeenFn = null;
let prevScrap = null;
let prevCores = null;
let lastScrapPulseAt = 0;
let lastCoresPulseAt = 0;
let lastCalloutText = '';
let resizeRaf = 0;
let listenersBound = false;

function byId(id) {
  return document.getElementById(id);
}

function firstByIds(ids) {
  for (let i = 0; i < ids.length; i++) {
    const el = byId(ids[i]);
    if (el) return el;
  }
  return null;
}

function fmtNum(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1) + 'K';
  return Math.floor(n).toString();
}

function prefersReducedMotion() {
  try {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return false;
  }
}

function supportsDiscreteDisplayTransition() {
  try {
    return !!(window.CSS && CSS.supports && CSS.supports('transition-behavior', 'allow-discrete'));
  } catch {
    return false;
  }
}

function buildingCost(b, lvl) {
  return Math.round(b.baseCost * Math.pow(b.costMul, lvl));
}

// =========================================================================
// INPUT SAFETY
// =========================================================================

export function isTypingInInput(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = (target.tagName || '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable === true;
}

// =========================================================================
// STATE & FILTERS
// =========================================================================

export function getUIState() {
  return {
    shelter: { ...uiState.shelter },
    heroes: { ...uiState.heroes },
    map: { ...uiState.map }
  };
}

export function getFilterState() {
  return getUIState();
}

export function matchesBuilding(b, save) {
  const s = save || (deps.getSave ? deps.getSave() : null);
  if (!b || !s) return true;
  const { query, filter } = uiState.shelter;
  const lvl = (s.buildings && s.buildings[b.id]) || 0;
  const cat = BUILDING_CATEGORIES[b.id] || 'economy';

  if (filter && filter !== 'all') {
    if (filter === 'affordable') {
      if (lvl >= b.maxLvl || s.scrap < buildingCost(b, lvl)) return false;
    } else if (cat !== filter) {
      return false;
    }
  }

  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    b.name,
    b.id,
    cat,
    typeof b.stat === 'function' ? b.stat(lvl) : '',
    typeof b.next === 'function' ? b.next(lvl) : ''
  ].join(' ').toLowerCase();
  return haystack.includes(q);
}

export function filterBuildings(buildings, save) {
  return (buildings || []).filter(b => matchesBuilding(b, save));
}

export function matchesHero(h, save) {
  const s = save || (deps.getSave ? deps.getSave() : null);
  if (!h || !s) return true;
  const { query, filter } = uiState.heroes;
  const hs = (s.heroes && s.heroes[h.id]) || { unlocked: false, lvl: 1 };
  const dep = Array.isArray(s.squad) && s.squad.includes(h.id);
  const role = (h.role || '').toLowerCase();

  if (filter && filter !== 'all') {
    if ((filter === 'deployed' || filter === 'squad') && !dep) return false;
    else if (filter === 'unlocked' && !hs.unlocked) return false;
    else if (filter === 'locked' && hs.unlocked) return false;
    else if (filter !== 'deployed' && filter !== 'squad' && filter !== 'unlocked' && filter !== 'locked' && role !== filter) {
      return false;
    }
  }

  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [h.name, h.id, h.role, h.skillName, h.skillShort, h.skillDesc].join(' ').toLowerCase();
  return haystack.includes(q);
}

export function filterHeroes(heroDefs, save) {
  return (heroDefs || []).filter(h => matchesHero(h, save));
}

export function matchesZone(z, zi, save) {
  const s = save || (deps.getSave ? deps.getSave() : null);
  if (!z || !s) return true;
  const { query, filter } = uiState.map;
  const zoneIdx = typeof zi === 'number' ? zi : (typeof z.id === 'number' ? z.id : 0);
  const highest = s.highestStage || 0;

  if (filter && filter !== 'all') {
    let statusMatch = false;
    for (let st = 0; st < 3; st++) {
      const idx = zoneIdx * 3 + st;
      if (filter === 'cleared' && idx < highest) statusMatch = true;
      else if (filter === 'current' && idx === highest) statusMatch = true;
      else if (filter === 'locked' && idx > highest) statusMatch = true;
    }
    if (!statusMatch) return false;
  }

  const q = query.trim().toLowerCase();
  if (!q) return true;
  const stageLabels = [`${zoneIdx + 1}-1`, `${zoneIdx + 1}-2`, `${zoneIdx + 1}-3`];
  const haystack = [z.name, z.boss, z.sign || '', ...stageLabels].join(' ').toLowerCase();
  return haystack.includes(q);
}

export function filterZones(zones, save) {
  return (zones || []).filter((z, i) => matchesZone(z, typeof z.id === 'number' ? z.id : i, save));
}

function syncFilterControls(scope) {
  const cfg = FILTER_GROUPS[scope];
  const st = uiState[scope];
  if (!cfg || !st) return;

  const input = byId(cfg.inputId);
  if (input && input.value !== st.query) input.value = st.query;

  const clearBtn = byId(cfg.clearId);
  if (clearBtn) {
    const hasQuery = st.query.length > 0;
    clearBtn.hidden = !hasQuery;
    clearBtn.classList.toggle('show', hasQuery);
  }

  const chipsWrap = byId(cfg.chipsId);
  if (chipsWrap) {
    chipsWrap.querySelectorAll('[data-filter]').forEach(btn => {
      const active = btn.dataset.filter === st.filter;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }
}

function rerenderScope(scope) {
  if (scope === 'shelter' && deps.rerenderShelter) deps.rerenderShelter();
  else if (scope === 'heroes' && deps.rerenderHeroes) deps.rerenderHeroes();
  else if (scope === 'map' && deps.rerenderMap) deps.rerenderMap();
}

export function resetFilter(scope) {
  if (!uiState[scope]) return;
  uiState[scope].query = '';
  uiState[scope].filter = 'all';
  syncFilterControls(scope);
  rerenderScope(scope);
}

export function resetFilters(scope) {
  if (scope) {
    resetFilter(scope);
    return;
  }
  ['shelter', 'heroes', 'map'].forEach(resetFilter);
}

export function updateResultCount(scope, visibleCount, totalCount) {
  const cfg = FILTER_GROUPS[scope];
  const st = uiState[scope];
  if (!cfg || !st) return;

  const filtered = st.query.trim().length > 0 || st.filter !== 'all';
  const countEl = firstByIds(cfg.countIds);
  if (countEl) {
    if (scope === 'map' && !filtered && countEl.id === 'map-count') {
      updateMapProgress();
    } else {
      const [singular, plural] = SCOPE_LABELS[scope] || ['item', 'items'];
      const word = totalCount === 1 ? singular : plural;
      countEl.textContent = filtered
        ? `${visibleCount} of ${totalCount} ${word}`
        : `${totalCount} ${word}`;
    }
  }

  const emptyEl = byId(cfg.emptyId);
  if (emptyEl) {
    emptyEl.hidden = visibleCount > 0;
  }
}

// =========================================================================
// NOTION-STYLE SHELTER KPIs, CALLOUT & MAP PROGRESS
// =========================================================================

export function updateShelterKPIs() {
  const s = deps.getSave ? deps.getSave() : null;
  if (!s) return;
  const st = deps.getStats ? deps.getStats() : null;

  const pwrEl = byId('kpi-power');
  if (pwrEl && st) pwrEl.textContent = fmtNum(st.power);

  const incEl = byId('kpi-income');
  if (incEl) incEl.textContent = `${18 + ((s.buildings && s.buildings.depot) || 0) * 16}/m`;

  const sqEl = byId('kpi-squad');
  if (sqEl) sqEl.textContent = `${(s.squad ? s.squad.length : 0)}/3`;

  const clEl = byId('kpi-cleared');
  if (clEl) clEl.textContent = `${Math.min(15, s.highestStage || 0)}/15`;
}

export function updateDepotIncomeKPI() {
  const s = deps.getSave ? deps.getSave() : null;
  if (!s) return;
  const incEl = byId('kpi-income');
  if (incEl) incEl.textContent = `${18 + ((s.buildings && s.buildings.depot) || 0) * 16}/m`;
}

export function updateShelterCallout() {
  const el = byId('shelter-callout');
  const s = deps.getSave ? deps.getSave() : null;
  if (!el || !s) return;

  const pending = deps.getDepotPending ? deps.getDepotPending() : 0;
  const buildings = deps.getBuildings ? deps.getBuildings() : [];

  let text = '';
  let tone = 'info';

  if (pending >= 15) {
    text = `Supply Drop ready: +${fmtNum(pending)} Scrap waiting above.`;
    tone = 'amber';
  } else {
    let cheapestAff = null;
    let cheapestAffCost = Infinity;
    let cheapestNext = null;
    let cheapestNextCost = Infinity;

    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      const lvl = (s.buildings && s.buildings[b.id]) || 0;
      if (lvl >= b.maxLvl) continue;
      const cost = buildingCost(b, lvl);
      if (s.scrap >= cost && cost < cheapestAffCost) {
        cheapestAff = b;
        cheapestAffCost = cost;
      }
      if (cost < cheapestNextCost) {
        cheapestNext = b;
        cheapestNextCost = cost;
      }
    }

    if (cheapestAff) {
      text = `Upgrade ready: ${cheapestAff.name} (⚙ ${fmtNum(cheapestAffCost)} Scrap).`;
      tone = 'emerald';
    } else if (cheapestNext) {
      text = `Next upgrade: ${cheapestNext.name} in ${fmtNum(cheapestNextCost - s.scrap)} more Scrap.`;
    } else {
      text = 'All outpost buildings are maxed. Dominate Endless Horde!';
    }
  }

  if (text === lastCalloutText && el.dataset.tone === tone) return;
  lastCalloutText = text;
  el.dataset.tone = tone;
  const textSlot = el.querySelector('.callout-text');
  if (textSlot) textSlot.textContent = text;
  else el.textContent = text;
}

export function updateMapProgress(save) {
  const s = save || (deps.getSave ? deps.getSave() : null);
  const el = firstByIds(['map-progress-count', 'map-count']);
  if (!el || !s) return;

  const highest = s.highestStage || 0;
  const clearedStages = Math.min(15, highest);
  let clearedDistricts = 0;
  for (let zi = 0; zi < 5; zi++) {
    if (highest > zi * 3 + 2) clearedDistricts++;
  }
  el.textContent = `${clearedDistricts} / 5 districts · ${clearedStages} / 15 stages`;
}

// =========================================================================
// DUOLINGO-STYLE 3-STEP ONBOARDING CONTROLLER
// =========================================================================

function renderOnboardingStep() {
  const step = ONBOARDING_STEPS[onboardingStep] || ONBOARDING_STEPS[0];

  const labelEl = byId('onboarding-step-label');
  if (labelEl) labelEl.textContent = `STEP ${onboardingStep + 1} OF ${ONBOARDING_STEPS.length}`;

  const iconEl = byId('onboarding-icon');
  if (iconEl) iconEl.textContent = step.icon;

  const titleEl = byId('onboarding-title');
  if (titleEl) titleEl.textContent = step.title;

  const descEl = byId('onboarding-desc');
  if (descEl) descEl.textContent = step.desc;

  const dotsWrap = byId('onboarding-dots');
  if (dotsWrap) {
    dotsWrap.querySelectorAll('.ob-dot').forEach((dot, idx) => {
      const ds = Number(dot.dataset.step);
      const stepIdx = Number.isNaN(ds) ? idx : ds;
      const isActive = stepIdx === onboardingStep;
      dot.classList.toggle('active', isActive);
      dot.classList.toggle('done', stepIdx < onboardingStep);
      dot.setAttribute('aria-current', isActive ? 'step' : 'false');
    });
  }

  const backBtn = byId('btn-ob-back');
  if (backBtn) {
    const isFirst = onboardingStep === 0;
    backBtn.disabled = isFirst;
    backBtn.style.visibility = isFirst ? 'hidden' : 'visible';
  }

  const nextBtn = byId('btn-ob-next');
  if (nextBtn) {
    nextBtn.textContent = onboardingStep >= ONBOARDING_STEPS.length - 1 ? "Let's Go!" : 'Next';
  }
}

export function isOnboardingOpen() {
  const backdrop = byId('onboarding-backdrop');
  if (!backdrop) return false;
  return backdrop.classList.contains('active') && !backdrop.hasAttribute('data-closing');
}

export function closeWithTransition(el, activeClass = 'active') {
  if (!el) return;
  if (prefersReducedMotion()) {
    el.removeAttribute('data-closing');
    el.classList.remove(activeClass);
    return;
  }

  if (el.id === 'onboarding-backdrop' && onboardingCloseTimer) {
    clearTimeout(onboardingCloseTimer);
    onboardingCloseTimer = null;
  }

  const useDiscrete = supportsDiscreteDisplayTransition();
  el.setAttribute('data-closing', 'true');

  const finish = () => {
    el.removeEventListener('transitionend', onEnd);
    if (el.id === 'onboarding-backdrop') onboardingCloseTimer = null;
    if (el.hasAttribute('data-closing')) {
      el.removeAttribute('data-closing');
      el.classList.remove(activeClass);
    }
  };

  const onEnd = e => {
    if (e.target === el) finish();
  };

  if (useDiscrete) {
    el.classList.remove(activeClass);
    el.addEventListener('transitionend', onEnd);
    const t = setTimeout(finish, 260);
    if (el.id === 'onboarding-backdrop') onboardingCloseTimer = t;
  } else {
    el.addEventListener('transitionend', onEnd);
    const t = setTimeout(finish, 220);
    if (el.id === 'onboarding-backdrop') onboardingCloseTimer = t;
  }
}

export function openOnboarding(stepIndex = 0) {
  const backdrop = byId('onboarding-backdrop');
  if (!backdrop) return;

  if (autoShowTimer) {
    clearTimeout(autoShowTimer);
    autoShowTimer = null;
  }
  if (onboardingCloseTimer) {
    clearTimeout(onboardingCloseTimer);
    onboardingCloseTimer = null;
  }

  if (stepIndex === true || typeof stepIndex !== 'number' || Number.isNaN(stepIndex)) {
    onboardingStep = 0;
  } else {
    onboardingStep = Math.max(0, Math.min(ONBOARDING_STEPS.length - 1, Math.floor(stepIndex)));
  }

  if (!isOnboardingOpen()) {
    lastFocusedBeforeOnboarding = document.activeElement;
  }

  renderOnboardingStep();
  backdrop.removeAttribute('data-closing');
  backdrop.classList.add('active');

  const nextBtn = byId('btn-ob-next');
  if (nextBtn) {
    requestAnimationFrame(() => {
      try {
        nextBtn.focus({ preventScroll: true });
      } catch {
        // Older WebViews ignore preventScroll
      }
    });
  }
}

export function closeOnboarding(markSeen = true) {
  const backdrop = byId('onboarding-backdrop');
  if (autoShowTimer) {
    clearTimeout(autoShowTimer);
    autoShowTimer = null;
  }

  if (markSeen && typeof onOnboardingComplete === 'function') {
    onOnboardingComplete();
  }

  if (!backdrop || !backdrop.classList.contains('active')) return;

  closeWithTransition(backdrop, 'active');

  if (lastFocusedBeforeOnboarding && lastFocusedBeforeOnboarding.isConnected) {
    try {
      lastFocusedBeforeOnboarding.focus({ preventScroll: true });
    } catch {}
  }
  lastFocusedBeforeOnboarding = null;
}

export function initOnboarding({ isSeen, onComplete } = {}) {
  isOnboardingSeenFn = typeof isSeen === 'function' ? isSeen : null;
  onOnboardingComplete = typeof onComplete === 'function' ? onComplete : null;

  const skipBtn = byId('btn-ob-skip');
  if (skipBtn && !skipBtn.dataset.obBound) {
    skipBtn.dataset.obBound = '1';
    skipBtn.addEventListener('click', () => closeOnboarding(true));
  }

  const backBtn = byId('btn-ob-back');
  if (backBtn && !backBtn.dataset.obBound) {
    backBtn.dataset.obBound = '1';
    backBtn.addEventListener('click', () => {
      if (onboardingStep > 0) {
        onboardingStep--;
        renderOnboardingStep();
        if (deps.haptic) deps.haptic(12);
      }
    });
  }

  const nextBtn = byId('btn-ob-next');
  if (nextBtn && !nextBtn.dataset.obBound) {
    nextBtn.dataset.obBound = '1';
    nextBtn.addEventListener('click', () => {
      if (onboardingStep < ONBOARDING_STEPS.length - 1) {
        onboardingStep++;
        renderOnboardingStep();
        if (deps.haptic) deps.haptic(14);
      } else {
        if (deps.haptic) deps.haptic(20);
        closeOnboarding(true);
      }
    });
  }

  const dotsWrap = byId('onboarding-dots');
  if (dotsWrap && !dotsWrap.dataset.obBound) {
    dotsWrap.dataset.obBound = '1';
    dotsWrap.addEventListener('click', e => {
      const dot = e.target.closest('.ob-dot');
      if (!dot) return;
      const idx = Number(dot.dataset.step);
      if (!Number.isNaN(idx) && idx >= 0 && idx < ONBOARDING_STEPS.length) {
        onboardingStep = idx;
        renderOnboardingStep();
      }
    });
  }

  renderOnboardingStep();
}

export function maybeAutoShowOnboarding(delayMs = 480) {
  if (autoShowTimer) {
    clearTimeout(autoShowTimer);
    autoShowTimer = null;
  }
  const seen = isOnboardingSeenFn
    ? isOnboardingSeenFn()
    : !!(deps.getSave && deps.getSave().onboardingSeen);
  if (seen) return;

  autoShowTimer = setTimeout(() => {
    autoShowTimer = null;
    const mode = deps.getMode ? deps.getMode() : 'title';
    const modal = byId('modal-backdrop');
    const modalOpen = !!(modal && modal.classList.contains('active'));
    const nowSeen = isOnboardingSeenFn
      ? isOnboardingSeenFn()
      : !!(deps.getSave && deps.getSave().onboardingSeen);
    if (mode === 'title' && !nowSeen && !modalOpen && !isOnboardingOpen()) {
      openOnboarding(0);
    }
  }, delayMs);
}

// =========================================================================
// FRAMER-STYLE SLIDING DOCK INDICATOR & MICRO-INTERACTIONS
// =========================================================================

export function updateNavIndicator(activeMode) {
  const nav = byId('bottom-nav');
  const indicator = byId('nav-indicator');
  if (!nav || !indicator) return;

  const isMeta = activeMode === 'shelter' || activeMode === 'heroes' || activeMode === 'map';
  if (!isMeta || !nav.classList.contains('active')) {
    indicator.classList.remove('ready');
    nav.classList.remove('has-indicator');
    indicator.style.opacity = '0';
    return;
  }

  const activeBtn = nav.querySelector(`.nav-btn[data-tab="${activeMode}"]`);
  if (!activeBtn || activeBtn.offsetWidth === 0) {
    indicator.classList.remove('ready');
    nav.classList.remove('has-indicator');
    indicator.style.opacity = '0';
    return;
  }

  indicator.style.width = `${activeBtn.offsetWidth}px`;
  indicator.style.transform = `translate3d(${activeBtn.offsetLeft}px, 0, 0)`;
  indicator.style.opacity = '1';
  indicator.classList.add('ready');
  nav.classList.add('has-indicator');
}

export function syncNavIndicator(activeTab) {
  updateNavIndicator(activeTab);
}

export function pulseResource(el) {
  if (!el || prefersReducedMotion()) return;
  el.classList.remove('res-pulse', 'res-pop');
  void el.offsetWidth;
  el.classList.add('res-pulse');

  const clear = () => {
    el.removeEventListener('animationend', clear);
    el.classList.remove('res-pulse', 'res-pop');
  };
  el.addEventListener('animationend', clear);
  setTimeout(clear, 460);
}

export function observeResources(scrapValue, coresValue) {
  const now = (window.performance && performance.now) ? performance.now() : Date.now();
  const scrapNum = Math.floor(Number(scrapValue) || 0);
  const coresNum = Math.floor(Number(coresValue) || 0);

  if (prevScrap !== null && scrapNum > prevScrap && now - lastScrapPulseAt >= 280) {
    lastScrapPulseAt = now;
    const scrapPill = byId('ui-scrap') ? byId('ui-scrap').closest('.res-pill') : null;
    if (scrapPill) pulseResource(scrapPill);
  }
  if (prevCores !== null && coresNum > prevCores && now - lastCoresPulseAt >= 280) {
    lastCoresPulseAt = now;
    const coresPill = byId('ui-cores') ? byId('ui-cores').closest('.res-pill') : null;
    if (coresPill) pulseResource(coresPill);
  }

  prevScrap = scrapNum;
  prevCores = coresNum;
}

function initChipScrollAffordances() {
  const supportsScrollTimeline = (() => {
    try {
      return !!(window.CSS && CSS.supports && CSS.supports('animation-timeline', 'scroll()'));
    } catch {
      return false;
    }
  })();

  if (supportsScrollTimeline) return;

  const rows = document.querySelectorAll('.chip-row, .filter-chips, #shelter-filters, #heroes-filters, #map-filters');
  rows.forEach(row => {
    if (row.dataset.scrollFadeBound) return;
    row.dataset.scrollFadeBound = '1';

    const updateEdges = () => {
      const maxScroll = row.scrollWidth - row.clientWidth;
      row.classList.toggle('more-start', row.scrollLeft > 2);
      row.classList.toggle('more-end', maxScroll > 2 && row.scrollLeft < maxScroll - 2);
    };

    if (typeof IntersectionObserver === 'function' && row.children.length >= 2) {
      const first = row.firstElementChild;
      const last = row.lastElementChild;
      const io = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.target === first) row.classList.toggle('more-start', entry.intersectionRatio < 0.99);
          if (entry.target === last) row.classList.toggle('more-end', entry.intersectionRatio < 0.99);
        });
      }, { root: row, threshold: [0, 0.99, 1] });
      io.observe(first);
      io.observe(last);
    }

    row.addEventListener('scroll', updateEdges, { passive: true });
    requestAnimationFrame(updateEdges);
  });
}

function bindFilterScope(scope) {
  const cfg = FILTER_GROUPS[scope];
  if (!cfg) return;

  const input = byId(cfg.inputId);
  const clearBtn = byId(cfg.clearId);
  const chipsWrap = byId(cfg.chipsId);
  const resetBtn = byId(cfg.resetId);

  if (input && !input.dataset.filterBound) {
    input.dataset.filterBound = '1';
    input.addEventListener('input', () => {
      uiState[scope].query = input.value;
      if (clearBtn) {
        const hasQuery = input.value.length > 0;
        clearBtn.hidden = !hasQuery;
        clearBtn.classList.toggle('show', hasQuery);
      }
      rerenderScope(scope);
    });
  }

  if (clearBtn && !clearBtn.dataset.filterBound) {
    clearBtn.dataset.filterBound = '1';
    clearBtn.addEventListener('click', () => {
      uiState[scope].query = '';
      if (input) {
        input.value = '';
        input.focus();
      }
      clearBtn.hidden = true;
      clearBtn.classList.remove('show');
      rerenderScope(scope);
    });
  }

  if (chipsWrap && !chipsWrap.dataset.filterBound) {
    chipsWrap.dataset.filterBound = '1';
    chipsWrap.addEventListener('click', e => {
      const chip = e.target.closest('[data-filter]');
      if (!chip) return;
      const val = chip.dataset.filter || 'all';
      uiState[scope].filter = val;
      syncFilterControls(scope);
      if (deps.haptic) deps.haptic(10);
      rerenderScope(scope);
    });
  }

  if (resetBtn && !resetBtn.dataset.filterBound) {
    resetBtn.dataset.filterBound = '1';
    resetBtn.addEventListener('click', () => {
      resetFilter(scope);
      if (deps.haptic) deps.haptic(12);
    });
  }

  syncFilterControls(scope);
}

export function initFilters(callbacks = {}) {
  if (callbacks.onShelterChange) deps.rerenderShelter = callbacks.onShelterChange;
  if (callbacks.onHeroChange) deps.rerenderHeroes = callbacks.onHeroChange;
  if (callbacks.onMapChange) deps.rerenderMap = callbacks.onMapChange;

  ['shelter', 'heroes', 'map'].forEach(bindFilterScope);
  initChipScrollAffordances();
}

function bindTapRipples() {
  const app = byId('app');
  if (!app || app.dataset.rippleBound) return;
  app.dataset.rippleBound = '1';

  app.addEventListener('pointerdown', e => {
    if (prefersReducedMotion()) return;
    const btn = e.target.closest('.btn-primary, .btn-secondary, .btn-sm, .stage-node, .filter-chip, .nav-btn');
    if (!btn || btn.disabled) return;

    const rect = btn.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const size = Math.max(rect.width, rect.height) * 1.4;
    const ripple = document.createElement('span');
    ripple.className = 'tap-ripple';
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${e.clientX - rect.left - size * 0.5}px`;
    ripple.style.top = `${e.clientY - rect.top - size * 0.5}px`;

    btn.appendChild(ripple);
    const cleanup = () => {
      ripple.removeEventListener('animationend', cleanup);
      if (ripple.parentNode) ripple.parentNode.removeChild(ripple);
    };
    ripple.addEventListener('animationend', cleanup);
    setTimeout(cleanup, 460);
  }, { passive: true });
}

// =========================================================================
// UNIFIED INIT
// =========================================================================

export function initUIEnhancements(options = {}) {
  deps = { ...deps, ...options };

  initOnboarding({
    isSeen: () => !!(deps.getSave && deps.getSave().onboardingSeen),
    onComplete: () => {
      const s = deps.getSave ? deps.getSave() : null;
      if (s && !s.onboardingSeen) {
        s.onboardingSeen = true;
        if (deps.persistSave) deps.persistSave();
      }
    }
  });

  initFilters({
    onShelterChange: deps.rerenderShelter,
    onHeroChange: deps.rerenderHeroes,
    onMapChange: deps.rerenderMap
  });

  // Wire all guide trigger buttons across doc & prompt naming
  ['btn-open-guide', 'btn-top-guide', 'btn-help'].forEach(id => {
    const el = byId(id);
    if (el && !el.dataset.guideBound) {
      el.dataset.guideBound = '1';
      el.addEventListener('click', () => openOnboarding(0));
    }
  });

  bindTapRipples();

  if (!listenersBound) {
    listenersBound = true;
    window.addEventListener('resize', () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        const m = deps.getMode ? deps.getMode() : '';
        if (m === 'shelter' || m === 'heroes' || m === 'map') {
          updateNavIndicator(m);
        }
      });
    }, { passive: true });
  }
}
