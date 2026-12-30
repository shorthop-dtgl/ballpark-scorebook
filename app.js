/* ==========================================================================
   Ballpark Scorebook — Offline-First iPad Scorekeeping PWA
   ========================================================================== */

const STORAGE_KEY = 'ballpark_scorebook_v1';
const DEFAULT_INNINGS = 9;
const MAX_INNINGS = 20;
const DEFAULT_BATTERS = 9;
const MAX_BATTERS = 18;
const DEFAULT_PITCHERS = 3;
const MAX_PITCHERS = 12;
const PRINT_MIN_PITCHERS = 7;

const NON_AB_OUTCOMES = new Set(['BB', 'IBB', 'HBP', 'SF', 'SH']);
const HIT_OUTCOMES = new Set(['1B', '2B', '3B', 'HR']);
const OUT_OUTCOMES = new Set(['K', 'ꓘ', 'F', 'L', 'P', 'G', 'DP', 'SF', 'SH']);
const POS_CODES = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH', 'PH', 'PR'];

/* ---- Data Factories ---- */
function makeEmptyBatterSlot() {
  return [
    { name: '', num: '', pos: '' },
    { name: '', num: '', pos: '' },
    { name: '', num: '', pos: '' },
  ];
}

function makeEmptyPitcher() {
  return { name: '', hand: 'R', outs: 0, h: 0, r: 0, er: 0, w: 0, k: 0, balls: 0, strikes: 0, note: '' };
}

function makeEmptyTeam() {
  return {
    name: '',
    batters: Array.from({ length: DEFAULT_BATTERS }, makeEmptyBatterSlot),
    cells: {}, // key: "slot-inning" (0-indexed slot, 1-indexed inning) -> play object
    pitchers: Array.from({ length: DEFAULT_PITCHERS }, makeEmptyPitcher),
    overrides: {}, // key: "e-1" or "lob-1" -> number
  };
}

function makeEmptyGame(id = 'g_' + Date.now()) {
  const today = new Date();
  const dateStr = `${today.getMonth() + 1}/${today.getDate()}/${today.getFullYear()}`;
  return {
    id,
    schemaVersion: 2,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    innings: DEFAULT_INNINGS,
    date: dateStr,
    stadium: '',
    umps: { hp: '', b1: '', b2: '', b3: '' },
    wp: '',
    lp: '',
    sv: '',
    time: '',
    attendance: '',
    weather: '',
    notes: '',
    visitor: makeEmptyTeam(),
    home: makeEmptyTeam(),
  };
}

function makeSampleGame() {
  const g = makeEmptyGame('g_demo_' + Date.now());
  g.innings = DEFAULT_INNINGS;
  g.date = '7/4/2026';
  g.stadium = 'Harborview Field, Seattle';
  g.umps = { hp: 'M. Rivera', b1: 'K. Chen', b2: 'D. Brooks', b3: 'J. Patel' };
  g.weather = '74° Clear, Wind out RF';
  g.time = '2:42';
  g.attendance = '38,410';
  g.notes = 'Great afternoon game! Practice sheet for teaching scorekeeping.';

  g.visitor.name = 'Pineapples';
  const vLineup = [
    ['Maya Chen', '7', 'CF'],
    ['T. Morales', '12', 'SS'],
    ['Samir Patel', '24', '1B'],
    ['Elena Cruz', '33', 'RF'],
    ['D. Brooks', '19', '3B'],
    ['K. Tanaka', '5', '2B'],
    ['R. Gomez', '42', 'DH'],
    ['H. Miller', '8', 'LF'],
    ['J. Carter', '15', 'C'],
  ];
  vLineup.forEach(([name, num, pos], i) => {
    g.visitor.batters[i][0] = { name, num, pos };
  });
  // Example substitution in slot 8
  g.visitor.batters[7][1] = { name: 'L. Park', num: '22', pos: 'PH' };

  // Visitor Inning 1: 1B, 6-3, 2B (RBI), F8, K -> 1 R, 2 H, 0 E, 1 LOB
  g.visitor.cells['0-1'] = { outcome: '1B', positions: ['8'], custom: '', baseReached: 4, scored: true, earned: true, outNum: 0, rbi: 0, tags: ['SB'], balls: 2, strikes: 1 };
  g.visitor.cells['1-1'] = { outcome: 'G', positions: ['6', '3'], custom: '', baseReached: 0, scored: false, earned: true, outNum: 1, rbi: 0, tags: [], balls: 1, strikes: 2 };
  g.visitor.cells['2-1'] = { outcome: '2B', positions: ['7'], custom: '', baseReached: 2, scored: false, earned: true, outNum: 0, rbi: 1, tags: [], balls: 0, strikes: 1 };
  g.visitor.cells['3-1'] = { outcome: 'F', positions: ['8'], custom: '', baseReached: 0, scored: false, earned: true, outNum: 2, rbi: 0, tags: [], balls: 2, strikes: 2 };
  g.visitor.cells['4-1'] = { outcome: 'K', positions: [], custom: '', baseReached: 0, scored: false, earned: true, outNum: 3, rbi: 0, tags: [], balls: 1, strikes: 3 };

  // Visitor Inning 2: BB, E6, DP 6-4-3, ꓘ -> 0 R, 0 H, 1 E, 1 LOB
  g.visitor.cells['5-2'] = { outcome: 'BB', positions: [], custom: '', baseReached: 1, scored: false, earned: true, outNum: 0, rbi: 0, tags: [], balls: 4, strikes: 1 };
  g.visitor.cells['6-2'] = { outcome: 'E', positions: ['6'], custom: '', baseReached: 1, scored: false, earned: true, outNum: 0, rbi: 0, tags: [], balls: 1, strikes: 0 };
  g.visitor.cells['7-2'] = { outcome: 'DP', positions: ['6', '4', '3'], custom: '', baseReached: 0, scored: false, earned: true, outNum: 2, rbi: 0, tags: [], balls: 0, strikes: 1 };
  g.visitor.cells['8-2'] = { outcome: 'ꓘ', positions: [], custom: '', baseReached: 0, scored: false, earned: true, outNum: 3, rbi: 0, tags: [], balls: 2, strikes: 3 };

  // Visitor Inning 3: 1B, HR (2 RBI), L5, G 4-3, P3 -> 2 R, 2 H, 0 E, 0 LOB
  g.visitor.cells['0-3'] = { outcome: '1B', positions: ['9'], custom: '', baseReached: 4, scored: true, earned: true, outNum: 0, rbi: 0, tags: [], balls: 1, strikes: 1 };
  g.visitor.cells['1-3'] = { outcome: 'HR', positions: [], custom: '', baseReached: 4, scored: true, earned: true, outNum: 0, rbi: 2, tags: [], balls: 3, strikes: 1 };
  g.visitor.cells['2-3'] = { outcome: 'L', positions: ['5'], custom: '', baseReached: 0, scored: false, earned: true, outNum: 1, rbi: 0, tags: [], balls: 0, strikes: 2 };
  g.visitor.cells['3-3'] = { outcome: 'G', positions: ['4', '3'], custom: '', baseReached: 0, scored: false, earned: true, outNum: 2, rbi: 0, tags: [], balls: 2, strikes: 1 };
  g.visitor.cells['4-3'] = { outcome: 'P', positions: ['3'], custom: '', baseReached: 0, scored: false, earned: true, outNum: 3, rbi: 0, tags: [], balls: 1, strikes: 0 };

  g.visitor.pitchers[0] = { name: 'R. Alvarez', hand: 'R', outs: 9, h: 3, r: 2, er: 2, w: 1, k: 4, balls: 18, strikes: 31, note: 'Starter' };

  // Home Team
  g.home.name = 'Evergreens';
  const hLineup = [
    ['A. Nguyen', '3', '2B'],
    ['C. Reyes', '14', 'LF'],
    ['B. Hayes', '27', 'CF'],
    ['M. Foster', '44', '1B'],
    ['S. Kim', '9', '3B'],
    ['P. Ortiz', '18', 'RF'],
    ['N. Grant', '2', 'C'],
    ['K. Diaz', '11', 'SS'],
    ['T. Bell', '29', 'DH'],
  ];
  hLineup.forEach(([name, num, pos], i) => {
    g.home.batters[i][0] = { name, num, pos };
  });

  // Home Inning 1: K, F9, 2B, G 5-3 -> 0 R, 1 H, 0 E, 1 LOB
  g.home.cells['0-1'] = { outcome: 'K', positions: [], custom: '', baseReached: 0, scored: false, earned: true, outNum: 1, rbi: 0, tags: [], balls: 1, strikes: 3 };
  g.home.cells['1-1'] = { outcome: 'F', positions: ['9'], custom: '', baseReached: 0, scored: false, earned: true, outNum: 2, rbi: 0, tags: [], balls: 2, strikes: 1 };
  g.home.cells['2-1'] = { outcome: '2B', positions: ['8'], custom: '', baseReached: 2, scored: false, earned: true, outNum: 0, rbi: 0, tags: [], balls: 1, strikes: 0 };
  g.home.cells['3-1'] = { outcome: 'G', positions: ['5', '3'], custom: '', baseReached: 0, scored: false, earned: true, outNum: 3, rbi: 0, tags: [], balls: 0, strikes: 2 };

  // Home Inning 2: 3B, SF8 (1 RBI), BB, K, G 1-3 -> 1 R, 1 H, 0 E, 1 LOB
  g.home.cells['4-2'] = { outcome: '3B', positions: ['9'], custom: '', baseReached: 4, scored: true, earned: true, outNum: 0, rbi: 0, tags: [], balls: 2, strikes: 1 };
  g.home.cells['5-2'] = { outcome: 'SF', positions: ['8'], custom: '', baseReached: 0, scored: false, earned: true, outNum: 1, rbi: 1, tags: [], balls: 1, strikes: 1 };
  g.home.cells['6-2'] = { outcome: 'BB', positions: [], custom: '', baseReached: 1, scored: false, earned: true, outNum: 0, rbi: 0, tags: [], balls: 4, strikes: 2 };
  g.home.cells['7-2'] = { outcome: 'K', positions: [], custom: '', baseReached: 0, scored: false, earned: true, outNum: 2, rbi: 0, tags: [], balls: 2, strikes: 3 };
  g.home.cells['8-2'] = { outcome: 'G', positions: ['1', '3'], custom: '', baseReached: 0, scored: false, earned: true, outNum: 3, rbi: 0, tags: [], balls: 0, strikes: 1 };

  // Home Inning 3: HR, K, F7, ꓘ -> 1 R, 1 H, 0 E, 0 LOB
  g.home.cells['0-3'] = { outcome: 'HR', positions: [], custom: '', baseReached: 4, scored: true, earned: true, outNum: 0, rbi: 1, tags: [], balls: 1, strikes: 2 };
  g.home.cells['1-3'] = { outcome: 'K', positions: [], custom: '', baseReached: 0, scored: false, earned: true, outNum: 1, rbi: 0, tags: [], balls: 0, strikes: 3 };
  g.home.cells['2-3'] = { outcome: 'F', positions: ['7'], custom: '', baseReached: 0, scored: false, earned: true, outNum: 2, rbi: 0, tags: [], balls: 1, strikes: 0 };
  g.home.cells['3-3'] = { outcome: 'ꓘ', positions: [], custom: '', baseReached: 0, scored: false, earned: true, outNum: 3, rbi: 0, tags: [], balls: 2, strikes: 3 };

  g.home.pitchers[0] = { name: 'L. Dawson', hand: 'L', outs: 9, h: 4, r: 3, er: 2, w: 3, k: 2, balls: 22, strikes: 35, note: 'Starter' };
  return g;
}

/* ---- State ---- */
let state = {
  games: [],
  activeGameId: null,
  activeSide: 'visitor',
  theme: 'light',
  upperExpanded: true,
};

let undoStack = [];
let editingPlay = null;     // { side, slot, inn, draft }
let editingBatter = null;   // { side, slot, draft }
let editingPitcher = null;  // { side, idx, draft }
let confirmResolver = null;
let toastTimer = null;

/* ---- Migration / Normalization ---- */
function isBatterSlotEmpty(subs, cells, slotIdx) {
  const hasBatter = subs.some((b) => (b.name && b.name.trim()) || (b.num && b.num.trim()) || (b.pos && b.pos.trim()));
  if (hasBatter) return false;
  const prefix = `${slotIdx}-`;
  return !Object.keys(cells).some((k) => k.startsWith(prefix) && !isEmptyCell(cells[k]));
}

function isPitcherEmpty(p) {
  if (!p) return true;
  return !(p.name && p.name.trim()) && !p.outs && !p.h && !p.r && !p.er && !p.w && !p.k && !p.balls && !p.strikes && !(p.note && p.note.trim());
}

function normalizeGame(g) {
  const needsV2Trim = (g.schemaVersion || 1) < 2;
  let maxInn = DEFAULT_INNINGS;
  ['visitor', 'home'].forEach((side) => {
    const t = g[side];
    if (!t.batters || !Array.isArray(t.batters) || !t.batters.length) {
      t.batters = Array.from({ length: DEFAULT_BATTERS }, makeEmptyBatterSlot);
    }
    if (!t.pitchers || !Array.isArray(t.pitchers) || !t.pitchers.length) {
      t.pitchers = Array.from({ length: DEFAULT_PITCHERS }, makeEmptyPitcher);
    }
    if (!t.cells) t.cells = {};
    if (!t.overrides) t.overrides = {};
    if (needsV2Trim) {
      while (t.batters.length > DEFAULT_BATTERS && isBatterSlotEmpty(t.batters[t.batters.length - 1], t.cells, t.batters.length - 1)) {
        t.batters.pop();
      }
      while (t.pitchers.length > DEFAULT_PITCHERS && isPitcherEmpty(t.pitchers[t.pitchers.length - 1])) {
        t.pitchers.pop();
      }
    }
    Object.keys(t.cells).forEach((k) => {
      const inn = parseInt(k.split('-')[1], 10);
      if (inn > maxInn && !isEmptyCell(t.cells[k])) maxInn = inn;
    });
  });
  if (typeof g.innings !== 'number' || g.innings < DEFAULT_INNINGS) {
    g.innings = maxInn;
  } else if (maxInn > g.innings) {
    g.innings = maxInn;
  }
  g.schemaVersion = 2;
  return g;
}

/* ---- Persistence ---- */
function loadState() {
  let migrated = false;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.games) && parsed.games.length) {
        migrated = parsed.games.some((g) => (g.schemaVersion || 1) < 2);
        state = {
          games: parsed.games.map(normalizeGame),
          activeGameId: parsed.activeGameId,
          activeSide: parsed.activeSide === 'home' ? 'home' : 'visitor',
          theme: parsed.theme === 'dark' ? 'dark' : 'light',
          upperExpanded: parsed.upperExpanded !== false,
        };
      }
    }
  } catch (err) {
    console.warn('Could not read saved games:', err);
  }
  if (migrated) saveState();

  const params = new URLSearchParams(location.search);
  if (params.get('demo') === '1') {
    const existingDemo = state.games.find((g) => g.id.startsWith('g_demo_'));
    if (existingDemo) {
      state.activeGameId = existingDemo.id;
    } else {
      const demo = makeSampleGame();
      state.games.unshift(demo);
      state.activeGameId = demo.id;
      saveState();
    }
  }

  if (!state.games.length) {
    const first = makeEmptyGame();
    state.games.push(first);
    state.activeGameId = first.id;
    saveState();
  }

  if (!state.games.some((g) => g.id === state.activeGameId)) {
    state.activeGameId = state.games[0].id;
  }
}

function saveState() {
  try {
    const g = getGame();
    if (g) g.updatedAt = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Could not save state:', err);
  }
}

function getGame() {
  return state.games.find((g) => g.id === state.activeGameId) || state.games[0];
}

function getTeam(side = state.activeSide) {
  return getGame()[side];
}

function getInnings(game = getGame()) {
  return Math.max(DEFAULT_INNINGS, Number(game.innings) || DEFAULT_INNINGS);
}

function pushUndo() {
  const g = getGame();
  undoStack.push(JSON.stringify(g));
  if (undoStack.length > 40) undoStack.shift();
  document.getElementById('btn-undo').disabled = false;
}

function performUndo() {
  if (!undoStack.length) return;
  const prev = normalizeGame(JSON.parse(undoStack.pop()));
  const idx = state.games.findIndex((g) => g.id === state.activeGameId);
  if (idx !== -1) state.games[idx] = prev;
  document.getElementById('btn-undo').disabled = undoStack.length === 0;
  saveState();
  renderAll();
  showToast('Undid last change');
}

/* ---- Dynamic Add Actions ---- */
function addExtraInning() {
  const g = getGame();
  const cur = getInnings(g);
  if (cur >= MAX_INNINGS) {
    showToast(`Maximum ${MAX_INNINGS} innings reached`);
    return;
  }
  pushUndo();
  g.innings = cur + 1;
  saveState();
  renderAll();
  // Smoothly scroll the newly added inning into view
  const bScroll = document.getElementById('batting-scroll');
  if (bScroll) bScroll.scrollLeft = bScroll.scrollWidth;
  showToast(`Added Inning ${g.innings}`);
}

function addExtraBatter() {
  const team = getTeam();
  if (team.batters.length >= MAX_BATTERS) {
    showToast(`Maximum ${MAX_BATTERS} batters reached`);
    return;
  }
  pushUndo();
  team.batters.push(makeEmptyBatterSlot());
  saveState();
  renderAll();
  showToast(`Added Batter #${team.batters.length}`);
}

function addExtraPitcher() {
  const team = getTeam();
  if (team.pitchers.length >= MAX_PITCHERS) {
    showToast(`Maximum ${MAX_PITCHERS} pitchers reached`);
    return;
  }
  pushUndo();
  team.pitchers.push(makeEmptyPitcher());
  saveState();
  renderAll();
  showToast(`Added Pitcher #${team.pitchers.length}`);
}

/* ---- Helpers ---- */
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2200);
}

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatIP(outs) {
  const full = Math.floor(outs / 3);
  const rem = outs % 3;
  return `${full}.${rem}`;
}

function formatCellCode(cell) {
  if (!cell) return '';
  if (cell.custom && !cell.outcome) return cell.custom.trim();
  const out = cell.outcome || '';
  const pos = Array.isArray(cell.positions) ? cell.positions : [];
  if (!out && pos.length) return pos.join('-');
  if (out === 'G' || out === 'DP') {
    if (pos.length) return `${pos.join('-')}${out === 'DP' ? ' DP' : ''}`;
    return out;
  }
  if (out === 'F' || out === 'L' || out === 'P' || out === 'E' || out === 'SF' || out === 'SH' || out === 'FC') {
    return pos.length ? `${out}${pos.join('-')}` : out;
  }
  if (cell.custom) return `${out} ${cell.custom.trim()}`;
  return out;
}

function isEmptyCell(cell) {
  if (!cell) return true;
  return !cell.outcome && !(cell.positions && cell.positions.length) && !cell.custom && !cell.baseReached && !cell.scored && !cell.outNum && !(cell.tags && cell.tags.length);
}

function computeBatterStats(team, slot, totalInnings) {
  let ab = 0, r = 0, h = 0, rbi = 0;
  for (let inn = 1; inn <= totalInnings; inn++) {
    const c = team.cells[`${slot}-${inn}`];
    if (!c || isEmptyCell(c)) continue;
    const isScored = !!(c.scored || c.outcome === 'HR');
    if (isScored) r++;
    if (HIT_OUTCOMES.has(c.outcome)) h++;
    if (c.outcome && !NON_AB_OUTCOMES.has(c.outcome)) ab++;
    rbi += Number(c.rbi) || 0;
  }
  return { ab, r, h, rbi };
}

function computeInningStats(team, inn) {
  let r = 0, er = 0, h = 0, e = 0, lob = 0;
  const numSlots = team.batters.length;
  for (let slot = 0; slot < numSlots; slot++) {
    const c = team.cells[`${slot}-${inn}`];
    if (!c || isEmptyCell(c)) continue;
    const isScored = !!(c.scored || c.outcome === 'HR');
    if (isScored) {
      r++;
      if (c.earned !== false) er++;
    }
    if (HIT_OUTCOMES.has(c.outcome)) h++;
    if (c.outcome === 'E') e++;
    if ((c.baseReached || 0) > 0 && !isScored && !(c.outNum > 0)) lob++;
  }
  const hasAnyCell = Object.keys(team.cells).some((k) => k.endsWith(`-${inn}`) && !isEmptyCell(team.cells[k]));
  const finalE = team.overrides[`e-${inn}`] !== undefined ? team.overrides[`e-${inn}`] : e;
  const finalLob = team.overrides[`lob-${inn}`] !== undefined ? team.overrides[`lob-${inn}`] : lob;
  return {
    r,
    er,
    h,
    e: finalE,
    lob: finalLob,
    hasAnyCell,
    eManual: team.overrides[`e-${inn}`] !== undefined,
    lobManual: team.overrides[`lob-${inn}`] !== undefined,
  };
}

function computeTeamTotals(team, totalInnings) {
  let r = 0, h = 0, e = 0, lob = 0;
  for (let inn = 1; inn <= totalInnings; inn++) {
    const st = computeInningStats(team, inn);
    r += st.r;
    h += st.h;
    e += st.e;
    lob += st.lob;
  }
  return { r, h, e, lob };
}

/* ---- Mini Diamond SVG Generator (Screen + Print) ---- */
function makeMiniDiamondSvg(cell, forPrint = false) {
  const base = cell?.scored || cell?.outcome === 'HR' ? 4 : (cell?.baseReached || 0);
  const isHit = HIT_OUTCOMES.has(cell?.outcome);
  const clsPrefix = forPrint ? 'pr-ab' : 'ab';
  const strokeMain = forPrint ? '#000' : (isHit ? 'var(--hit-border)' : 'var(--border-strong)');
  const bgStroke = forPrint ? '#bbb' : 'var(--border-light)';
  const fillRun = forPrint ? '#d8d8d8' : 'var(--run-fill)';

  const paths = [];
  if (base >= 1) paths.push(`<line x1="25" y1="45" x2="45" y2="25" stroke="${strokeMain}" stroke-width="${forPrint ? 1.8 : 2.4}" stroke-linecap="round" />`);
  if (base >= 2) paths.push(`<line x1="45" y1="25" x2="25" y2="5" stroke="${strokeMain}" stroke-width="${forPrint ? 1.8 : 2.4}" stroke-linecap="round" />`);
  if (base >= 3) paths.push(`<line x1="25" y1="5" x2="5" y2="25" stroke="${strokeMain}" stroke-width="${forPrint ? 1.8 : 2.4}" stroke-linecap="round" />`);
  if (base >= 4) paths.push(`<line x1="5" y1="25" x2="25" y2="45" stroke="${strokeMain}" stroke-width="${forPrint ? 1.8 : 2.4}" stroke-linecap="round" />`);

  return `<svg class="${clsPrefix}-svg" viewBox="0 0 50 50" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <polygon points="25,5 45,25 25,45 5,25" fill="${base === 4 ? fillRun : 'none'}" stroke="${base === 4 ? strokeMain : bgStroke}" stroke-width="${base === 4 ? (forPrint ? 1.5 : 1.9) : 1.1}" opacity="${base === 4 ? 1 : 0.6}" />
    ${paths.join('')}
  </svg>`;
}

/* ---- Rendering ---- */
function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  const btn = document.getElementById('btn-theme');
  btn.setAttribute('aria-pressed', String(state.theme === 'dark'));
}

function renderToolbar() {
  const g = getGame();
  const totalInnings = getInnings(g);
  const vTot = computeTeamTotals(g.visitor, totalInnings);
  const hTot = computeTeamTotals(g.home, totalInnings);
  const vShort = (g.visitor.name || 'VIS').trim().slice(0, 12).toUpperCase();
  const hShort = (g.home.name || 'HOM').trim().slice(0, 12).toUpperCase();

  document.getElementById('lbl-side-visitor').textContent = vShort;
  document.getElementById('score-side-visitor').textContent = vTot.r;
  document.getElementById('lbl-side-home').textContent = hShort;
  document.getElementById('score-side-home').textContent = hTot.r;

  const bv = document.getElementById('btn-side-visitor');
  const bh = document.getElementById('btn-side-home');
  bv.classList.toggle('is-active', state.activeSide === 'visitor');
  bh.classList.toggle('is-active', state.activeSide === 'home');
  bv.setAttribute('aria-pressed', String(state.activeSide === 'visitor'));
  bh.setAttribute('aria-pressed', String(state.activeSide === 'home'));

  const hint = document.getElementById('hint-mode');
  if (hint) {
    hint.textContent = `${totalInnings} innings · ${getTeam().batters.length} batters · Dedicated AB / R / H / RBI.`;
  }
}

function renderTopSections() {
  const g = getGame();
  const totalInnings = getInnings(g);
  const isVisitor = state.activeSide === 'visitor';
  document.getElementById('top-visitor').classList.toggle('is-hidden', !isVisitor);
  document.getElementById('top-home').classList.toggle('is-hidden', isVisitor);
  document.getElementById('panel-decisions').classList.toggle('is-hidden', !isVisitor);
  document.getElementById('panel-notes').classList.toggle('is-hidden', isVisitor);

  const vTot = computeTeamTotals(g.visitor, totalInnings);
  const hTot = computeTeamTotals(g.home, totalInnings);
  const grid = document.getElementById('linescore-grid');
  grid.style.gridTemplateColumns = `minmax(168px, 26%) repeat(${totalInnings}, minmax(34px, 1fr)) repeat(4, minmax(36px, 1.08fr))`;
  grid.style.minWidth = totalInnings > 9 ? `${168 + totalInnings * 40 + 4 * 38}px` : '0px';

  const parts = [];
  parts.push(`<div class="ls-cell ls-date"><span class="ls-date-lbl">DATE</span><input id="inp-date" class="ls-inline-input" type="text" value="${escHtml(g.date)}" aria-label="Game date" autocomplete="off" /></div>`);
  for (let i = 1; i <= totalInnings; i++) {
    const isLast = i === totalInnings;
    parts.push(`<div class="ls-cell ls-hdr">${isLast
      ? `<div class="inn-hdr-wrap has-add"><span>${i}</span><button type="button" class="inline-add-btn in-inn-hdr" data-add-inning aria-label="Add extra inning" title="Add extra inning">+</button></div>`
      : i}</div>`);
  }
  parts.push(`<div class="ls-cell ls-hdr tot ls-first-tot">R</div>`);
  parts.push(`<div class="ls-cell ls-hdr tot">H</div>`);
  parts.push(`<div class="ls-cell ls-hdr tot">E</div>`);
  parts.push(`<div class="ls-cell ls-hdr tot ls-last-col">LOB</div>`);

  // Visitor row
  parts.push(`<div class="ls-cell ls-team"><span class="ls-team-tag">VIS</span><input id="inp-vis-name" class="ls-inline-input" type="text" value="${escHtml(g.visitor.name)}" placeholder="Visitor team" aria-label="Visitor team name" autocomplete="off" /></div>`);
  for (let i = 1; i <= totalInnings; i++) {
    const st = computeInningStats(g.visitor, i);
    parts.push(`<div class="ls-cell ${st.hasAnyCell ? '' : 'ls-val-zero'}">${st.hasAnyCell ? st.r : ''}</div>`);
  }
  parts.push(`<div class="ls-cell ls-val-tot ls-first-tot">${vTot.r}</div>`);
  parts.push(`<div class="ls-cell ls-val-tot">${vTot.h}</div>`);
  parts.push(`<div class="ls-cell ls-val-tot">${hTot.e}</div>`);
  parts.push(`<div class="ls-cell ls-val-tot ls-last-col">${vTot.lob}</div>`);

  // Home row
  parts.push(`<div class="ls-cell ls-team ls-last-row"><span class="ls-team-tag">HOM</span><input id="inp-hom-name" class="ls-inline-input" type="text" value="${escHtml(g.home.name)}" placeholder="Home team" aria-label="Home team name" autocomplete="off" /></div>`);
  for (let i = 1; i <= totalInnings; i++) {
    const st = computeInningStats(g.home, i);
    parts.push(`<div class="ls-cell ls-last-row ${st.hasAnyCell ? '' : 'ls-val-zero'}">${st.hasAnyCell ? st.r : ''}</div>`);
  }
  parts.push(`<div class="ls-cell ls-val-tot ls-first-tot ls-last-row">${hTot.r}</div>`);
  parts.push(`<div class="ls-cell ls-val-tot ls-last-row">${hTot.h}</div>`);
  parts.push(`<div class="ls-cell ls-val-tot ls-last-row">${vTot.e}</div>`);
  parts.push(`<div class="ls-cell ls-val-tot ls-last-col ls-last-row">${hTot.lob}</div>`);

  grid.innerHTML = parts.join('');

  document.getElementById('inp-date').addEventListener('input', (e) => { g.date = e.target.value; saveState(); });
  document.getElementById('inp-vis-name').addEventListener('input', (e) => { g.visitor.name = e.target.value; saveState(); renderToolbar(); });
  document.getElementById('inp-hom-name').addEventListener('input', (e) => { g.home.name = e.target.value; saveState(); renderToolbar(); });

  document.getElementById('inp-stadium').value = g.stadium || '';
  document.getElementById('inp-ump-hp').value = g.umps?.hp || '';
  document.getElementById('inp-ump-1b').value = g.umps?.b1 || '';
  document.getElementById('inp-ump-2b').value = g.umps?.b2 || '';
  document.getElementById('inp-ump-3b').value = g.umps?.b3 || '';
  document.getElementById('inp-wp').value = g.wp || '';
  document.getElementById('inp-lp').value = g.lp || '';
  document.getElementById('inp-sv').value = g.sv || '';
  document.getElementById('inp-time').value = g.time || '';
  document.getElementById('inp-attendance').value = g.attendance || '';
  document.getElementById('inp-weather').value = g.weather || '';
  document.getElementById('inp-notes').value = g.notes || '';

  const upperBody = document.getElementById('upper-body');
  const toggleBtn = document.getElementById('btn-toggle-upper');
  upperBody.classList.toggle('is-collapsed', !state.upperExpanded);
  toggleBtn.setAttribute('aria-expanded', String(state.upperExpanded));
  document.getElementById('upper-toggle-title').textContent = isVisitor ? 'Pitchers & Game Info' : 'Pitchers & Game Notes';
}

function renderPitchers() {
  const team = getTeam();
  const tbody = document.getElementById('pitchers-tbody');
  tbody.innerHTML = team.pitchers.map((p, idx) => {
    const hasData = p.name || p.outs || p.h || p.r || p.er || p.w || p.k || p.balls || p.strikes || p.note;
    const totalP = (p.balls || 0) + (p.strikes || 0);
    const pitchSummary = totalP > 0 ? `${p.strikes}/${totalP}` : '';
    const noteText = [pitchSummary, p.note].filter(Boolean).join(' · ');
    return `<tr>
      <td><button type="button" class="pitcher-row-btn is-left" data-pitcher-idx="${idx}" aria-label="Edit pitcher ${idx + 1}">
        ${p.name ? `<span>${escHtml(p.name)}</span><span class="pitcher-hand">${escHtml(p.hand || 'R')}</span>` : `<span style="opacity:.35;font-weight:400;">Tap to add</span>`}
      </button></td>
      <td><button type="button" class="pitcher-row-btn" data-pitcher-idx="${idx}">${hasData ? formatIP(p.outs) : ''}</button></td>
      <td><button type="button" class="pitcher-row-btn" data-pitcher-idx="${idx}">${hasData ? p.h : ''}</button></td>
      <td class="p-shaded"><button type="button" class="pitcher-row-btn" data-pitcher-idx="${idx}">${hasData ? p.r : ''}</button></td>
      <td class="p-shaded"><button type="button" class="pitcher-row-btn" data-pitcher-idx="${idx}">${hasData ? p.er : ''}</button></td>
      <td><button type="button" class="pitcher-row-btn" data-pitcher-idx="${idx}">${hasData ? p.w : ''}</button></td>
      <td><button type="button" class="pitcher-row-btn" data-pitcher-idx="${idx}">${hasData ? p.k : ''}</button></td>
      <td><button type="button" class="pitcher-row-btn is-note" data-pitcher-idx="${idx}">${escHtml(noteText)}</button></td>
    </tr>`;
  }).join('');
}

function renderBattingGrid() {
  const g = getGame();
  const team = getTeam();
  const totalInnings = getInnings(g);
  const numSlots = team.batters.length;
  const teamTitle = state.activeSide === 'visitor' ? 'VISITOR BATTERS' : 'HOME BATTERS';

  const table = document.getElementById('batting-table');
  // Fits 9 innings + 4 stats comfortably inside 820px Portrait with zero horizontal scroll; scrolls smoothly for extras
  table.style.minWidth = totalInnings > 9 ? `${208 + 152 + totalInnings * 52}px` : '0px';

  const colgroup = document.getElementById('batting-colgroup');
  colgroup.innerHTML = `<col class="col-slot"><col class="col-name"><col class="col-pos">${'<col class="col-inn">'.repeat(totalInnings)}${'<col class="col-stat">'.repeat(4)}`;

  const thead = document.getElementById('batting-thead');
  const tbody = document.getElementById('batting-tbody');

  const headerCols = [
    `<th class="gray-hdr sticky-col-1">#</th>`,
    `<th class="gray-hdr name-hdr sticky-col-2">${teamTitle}</th>`,
    `<th class="gray-hdr pos-hdr sticky-col-3">POS</th>`,
  ];
  for (let i = 1; i <= totalInnings; i++) {
    const isLast = i === totalInnings;
    headerCols.push(`<th>${isLast
      ? `<div class="inn-hdr-wrap has-add"><span>${i}</span><button type="button" class="inline-add-btn in-inn-hdr" data-add-inning aria-label="Add extra inning" title="Add extra inning">+</button></div>`
      : i}</th>`);
  }
  ['AB', 'R', 'H', 'RBI'].forEach((s, idx) => {
    headerCols.push(`<th class="stat-hdr ${idx === 0 ? 'first-stat-col' : ''}">${s}</th>`);
  });

  thead.innerHTML = `<tr>${headerCols.join('')}</tr>`;

  const rows = [];
  for (let slot = 0; slot < numSlots; slot++) {
    const subs = team.batters[slot];
    const bStats = computeBatterStats(team, slot, totalInnings);

    const nameLines = subs.map((b, subIdx) => {
      if (b.name) {
        return `<span class="sub-line">${b.num ? `<span class="sub-jersey">${escHtml(b.num)}</span>` : ''}${escHtml(b.name)}</span>`;
      }
      return `<span class="sub-line is-empty">${subIdx === 0 && slot < DEFAULT_BATTERS ? 'Tap to add' : ''}</span>`;
    }).join('');

    const posLines = subs.map((b) => `<span class="sub-line is-pos">${escHtml(b.pos || '')}</span>`).join('');

    const cellsHtml = [];
    for (let inn = 1; inn <= totalInnings; inn++) {
      cellsHtml.push(`<td>${renderAtBatCell(team.cells[`${slot}-${inn}`], slot, inn)}</td>`);
    }
    const hasPlayed = bStats.ab > 0 || bStats.r > 0 || bStats.h > 0 || bStats.rbi > 0;
    [bStats.ab, bStats.r, bStats.h, bStats.rbi].forEach((val, idx) => {
      cellsHtml.push(`<td class="${idx === 0 ? 'first-stat-col' : ''}"><div class="tot-stat-cell ${hasPlayed && val > 0 ? '' : 'is-zero'}">${hasPlayed ? val : ''}</div></td>`);
    });

    rows.push(`<tr class="batter-row">
      <td class="slot-cell sticky-col-1">${slot + 1}</td>
      <td class="sticky-col-2"><button type="button" class="batter-trigger" data-batter-slot="${slot}" aria-label="Edit lineup slot ${slot + 1}">${nameLines}</button></td>
      <td class="pos-cell sticky-col-3"><button type="button" class="batter-trigger" data-batter-slot="${slot}" aria-label="Edit positions for slot ${slot + 1}">${posLines}</button></td>
      ${cellsHtml.join('')}
    </tr>`);
  }

  // Bottom 4 summary rows (R/ER, H, E, LOB) with unobtrusive "+ Batter" button in open left corner
  const sumDefs = [
    { key: 'r', label: 'R/ER' },
    { key: 'h', label: 'H' },
    { key: 'e', label: 'E' },
    { key: 'lob', label: 'LOB' },
  ];

  sumDefs.forEach((def, idx) => {
    const corner = idx === 0
      ? `<td colspan="2" rowspan="4" class="open-corner sticky-corner">
          <button type="button" class="add-batter-btn" id="btn-add-batter" aria-label="Add extra batter slot">+ Batter</button>
        </td>`
      : '';
    const cells = [];
    for (let inn = 1; inn <= totalInnings; inn++) {
      const st = computeInningStats(team, inn);
      if (def.key === 'r') {
        cells.push(`<td>${st.hasAnyCell ? `${st.r}/${st.er}` : ''}</td>`);
      } else if (def.key === 'h') {
        cells.push(`<td>${st.hasAnyCell ? st.h : ''}</td>`);
      } else if (def.key === 'e') {
        cells.push(`<td><button type="button" class="sum-override-btn ${st.eManual ? 'is-manual' : ''}" data-override="e" data-inn="${inn}" aria-label="Errors in inning ${inn}">${st.hasAnyCell || st.eManual ? st.e : ''}</button></td>`);
      } else {
        cells.push(`<td><button type="button" class="sum-override-btn ${st.lobManual ? 'is-manual' : ''}" data-override="lob" data-inn="${inn}" aria-label="Left on base in inning ${inn}">${st.hasAnyCell || st.lobManual ? st.lob : ''}</button></td>`);
      }
    }
    // Empty shaded stat-column cells aligned under AB / R / H / RBI
    for (let s = 0; s < 4; s++) {
      cells.push(`<td class="${s === 0 ? 'first-stat-col' : ''}" style="opacity:.35;"></td>`);
    }
    rows.push(`<tr class="sum-row">${corner}<td class="sum-lbl sticky-col-3">${def.label}</td>${cells.join('')}</tr>`);
  });

  tbody.innerHTML = rows.join('');
}

function renderAtBatCell(cell, slot, inn) {
  if (!cell || isEmptyCell(cell)) {
    return `<button type="button" class="ab-cell" data-slot="${slot}" data-inn="${inn}" aria-label="Batter ${slot + 1}, inning ${inn}, empty"></button>`;
  }
  const code = formatCellCode(cell);
  const isHit = HIT_OUTCOMES.has(cell.outcome);
  const isHr = cell.outcome === 'HR';
  const isOut = OUT_OUTCOMES.has(cell.outcome) || cell.outNum > 0;
  const scored = !!(cell.scored || isHr);
  const codeCls = isHr ? 'is-hr' : isHit ? 'is-hit' : isOut ? 'is-out' : '';
  const rbiCount = Math.min(4, Number(cell.rbi) || 0);
  const tagsText = Array.isArray(cell.tags) ? cell.tags.join(' ') : '';
  const pitchText = (cell.balls || cell.strikes) ? `${cell.balls || 0}-${cell.strikes || 0}` : '';

  return `<button type="button" class="ab-cell ${scored ? 'has-run' : ''}" data-slot="${slot}" data-inn="${inn}" aria-label="Batter ${slot + 1}, inning ${inn}: ${escHtml(code)}">
    ${makeMiniDiamondSvg(cell, false)}
    ${tagsText ? `<span class="ab-tag">${escHtml(tagsText)}</span>` : ''}
    ${cell.outNum ? `<span class="ab-out-badge">${cell.outNum}</span>` : ''}
    <span class="ab-code ${codeCls}">${escHtml(code)}</span>
    ${rbiCount > 0 ? `<span class="ab-rbi-dots">${'<span class="ab-rbi-dot"></span>'.repeat(rbiCount)}</span>` : ''}
    ${pitchText ? `<span class="ab-pitch-mini">${pitchText}</span>` : ''}
  </button>`;
}

function renderAll() {
  applyTheme();
  renderToolbar();
  renderTopSections();
  renderPitchers();
  renderBattingGrid();
}

/* ---- Play Composer Modal ---- */
function openPlayDialog(slot, inn) {
  const team = getTeam();
  const key = `${slot}-${inn}`;
  const existing = team.cells[key];
  const draft = existing
    ? {
        outcome: existing.outcome || '',
        positions: [...(existing.positions || [])],
        custom: existing.custom || '',
        baseReached: existing.baseReached || 0,
        scored: !!existing.scored,
        earned: existing.earned !== false,
        outNum: existing.outNum || 0,
        rbi: existing.rbi || 0,
        tags: [...(existing.tags || [])],
        balls: existing.balls || 0,
        strikes: existing.strikes || 0,
      }
    : { outcome: '', positions: [], custom: '', baseReached: 0, scored: false, earned: true, outNum: 0, rbi: 0, tags: [], balls: 0, strikes: 0 };

  editingPlay = { side: state.activeSide, slot, inn, draft };

  const activeBatter = [...team.batters[slot]].reverse().find((b) => b.name)?.name || `Slot #${slot + 1}`;
  document.getElementById('play-dialog-title').textContent = activeBatter;
  document.getElementById('play-dialog-subtitle').textContent = `${state.activeSide === 'visitor' ? 'Visitor' : 'Home'} · Inning ${inn}`;
  document.getElementById('inp-play-custom').value = draft.custom;

  syncPlayComposerUI();
  const dlg = document.getElementById('play-dialog');
  if (!dlg.open) dlg.showModal();
}

function syncPlayComposerUI() {
  if (!editingPlay) return;
  const d = editingPlay.draft;
  const code = formatCellCode(d);
  document.getElementById('pd-code-text').textContent = code || '';

  const base = d.scored || d.outcome === 'HR' ? 4 : (d.baseReached || 0);
  for (let b = 1; b <= 4; b++) {
    document.getElementById(`pd-path-${b}`).classList.toggle('is-active', base >= b);
    document.getElementById(`pd-base-${b}`).classList.toggle('is-active', base >= b);
  }
  document.getElementById('pd-scored-fill').classList.toggle('is-active', base === 4);

  document.getElementById('earned-toggle').classList.toggle('is-hidden', base !== 4);
  document.getElementById('btn-run-earned').classList.toggle('is-selected', d.earned !== false);
  document.getElementById('btn-run-unearned').classList.toggle('is-selected', d.earned === false);

  document.querySelectorAll('.outcome-pill').forEach((btn) => {
    btn.classList.toggle('is-selected', btn.dataset.outcome === d.outcome);
  });
  document.querySelectorAll('#out-num-row .choice-pill').forEach((btn) => {
    btn.classList.toggle('is-selected', Number(btn.dataset.out) === (d.outNum || 0));
  });
  document.querySelectorAll('#rbi-row .choice-pill').forEach((btn) => {
    btn.classList.toggle('is-selected', Number(btn.dataset.rbi) === (d.rbi || 0));
  });
  document.querySelectorAll('#tags-row .tag-pill').forEach((btn) => {
    btn.classList.toggle('is-selected', d.tags.includes(btn.dataset.tag));
  });
  document.querySelectorAll('#balls-row .count-pill').forEach((btn) => {
    btn.classList.toggle('is-selected', Number(btn.dataset.balls) === (d.balls || 0));
  });
  document.querySelectorAll('#strikes-row .count-pill').forEach((btn) => {
    btn.classList.toggle('is-selected', Number(btn.dataset.strikes) === (d.strikes || 0));
  });
}

function commitEditingPlay() {
  if (!editingPlay) return;
  const { side, slot, inn, draft } = editingPlay;
  draft.custom = document.getElementById('inp-play-custom').value.trim();
  const team = getGame()[side];
  const key = `${slot}-${inn}`;
  const prevJson = JSON.stringify(team.cells[key] || null);
  const nextObj = isEmptyCell(draft) ? null : { ...draft };
  const nextJson = JSON.stringify(nextObj);

  if (prevJson !== nextJson) {
    pushUndo();
    if (nextObj) team.cells[key] = nextObj;
    else delete team.cells[key];
    saveState();
    renderAll();
  }
}

/* ---- Batter Editor Modal ---- */
function openBatterDialog(slot) {
  const team = getTeam();
  const draft = team.batters[slot].map((b) => ({ ...b }));
  editingBatter = { side: state.activeSide, slot, draft };
  document.getElementById('batter-dialog-title').textContent = `Lineup Slot #${slot + 1}`;
  const body = document.getElementById('batter-editor-body');
  const titles = ['Starter', 'Substitution 1', 'Substitution 2'];

  body.innerHTML = draft.map((b, i) => `
    <div class="sub-card" data-sub-idx="${i}">
      <div class="sub-card-title">${titles[i]}</div>
      <div class="sub-inputs-row">
        <input type="text" class="text-field sub-num-inp" data-sub="${i}" value="${escHtml(b.num)}" placeholder="#" inputmode="numeric" aria-label="${titles[i]} jersey number" />
        <input type="text" class="text-field sub-name-inp" data-sub="${i}" value="${escHtml(b.name)}" placeholder="Player name" aria-label="${titles[i]} name" autocomplete="off" ${i === 0 ? 'autofocus' : ''} />
      </div>
      <div class="pos-pills-row">
        ${POS_CODES.map((p) => `<button type="button" class="pos-pill ${b.pos === p ? 'is-selected' : ''}" data-sub="${i}" data-pos-val="${p}">${p}</button>`).join('')}
      </div>
    </div>
  `).join('');

  body.querySelectorAll('.sub-num-inp').forEach((inp) => {
    inp.addEventListener('input', () => { editingBatter.draft[Number(inp.dataset.sub)].num = inp.value; });
  });
  body.querySelectorAll('.sub-name-inp').forEach((inp) => {
    inp.addEventListener('input', () => { editingBatter.draft[Number(inp.dataset.sub)].name = inp.value; });
  });
  body.querySelectorAll('.pos-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subIdx = Number(btn.dataset.sub);
      const val = btn.dataset.posVal;
      editingBatter.draft[subIdx].pos = editingBatter.draft[subIdx].pos === val ? '' : val;
      body.querySelectorAll(`.pos-pill[data-sub="${subIdx}"]`).forEach((el) => {
        el.classList.toggle('is-selected', el.dataset.posVal === editingBatter.draft[subIdx].pos);
      });
    });
  });

  document.getElementById('batter-dialog').showModal();
}

/* ---- Pitcher Modal ---- */
function openPitcherDialog(idx) {
  const team = getTeam();
  editingPitcher = { side: state.activeSide, idx, draft: { ...team.pitchers[idx] } };
  document.getElementById('pitcher-dialog-subtitle').textContent = `${state.activeSide === 'visitor' ? 'Visitor' : 'Home'} · Pitcher ${idx + 1}`;
  document.getElementById('inp-pitcher-name').value = editingPitcher.draft.name || '';
  document.getElementById('inp-pitcher-note').value = editingPitcher.draft.note || '';
  syncPitcherUI();
  document.getElementById('pitcher-dialog').showModal();
}

function syncPitcherUI() {
  if (!editingPitcher) return;
  const d = editingPitcher.draft;
  document.getElementById('btn-hand-r').classList.toggle('is-selected', (d.hand || 'R') === 'R');
  document.getElementById('btn-hand-l').classList.toggle('is-selected', d.hand === 'L');

  const balls = d.balls || 0;
  const strikes = d.strikes || 0;
  document.getElementById('cnt-balls').textContent = balls;
  document.getElementById('cnt-strikes').textContent = strikes;
  document.getElementById('pitcher-count-display').textContent = `${strikes} / ${balls + strikes}`;

  const defs = [
    { key: 'outs', label: 'IP', display: formatIP(d.outs || 0) },
    { key: 'h', label: 'H', display: d.h || 0 },
    { key: 'r', label: 'R', display: d.r || 0 },
    { key: 'er', label: 'ER', display: d.er || 0 },
    { key: 'w', label: 'W (BB)', display: d.w || 0 },
    { key: 'k', label: 'K (SO)', display: d.k || 0 },
  ];

  const wrap = document.getElementById('pitcher-steppers');
  wrap.innerHTML = defs.map((def) => `
    <div class="stepper-card">
      <span class="stepper-lbl">${def.label}</span>
      <div class="stepper-ctrl">
        <button type="button" class="stepper-btn" data-pkey="${def.key}" data-delta="-1" aria-label="Decrease ${def.label}">−</button>
        <span class="stepper-val">${def.display}</span>
        <button type="button" class="stepper-btn" data-pkey="${def.key}" data-delta="1" aria-label="Increase ${def.label}">+</button>
      </div>
    </div>
  `).join('');
}

/* ---- Games Manager Modal ---- */
function renderGamesList() {
  const list = document.getElementById('games-list');
  list.innerHTML = state.games
    .slice()
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .map((g) => {
      const inn = getInnings(g);
      const vt = computeTeamTotals(g.visitor, inn);
      const ht = computeTeamTotals(g.home, inn);
      const vName = g.visitor.name || 'Visitor';
      const hName = g.home.name || 'Home';
      const isAct = g.id === state.activeGameId;
      return `<div class="game-item ${isAct ? 'is-active' : ''}">
        <div class="game-item-main" data-switch-game="${escHtml(g.id)}">
          <div class="game-item-title">${escHtml(vName)} ${vt.r} – ${ht.r} ${escHtml(hName)}</div>
          <div class="game-item-meta">${escHtml(g.date || 'No date')}${g.stadium ? ` · ${escHtml(g.stadium)}` : ''}${isAct ? ' · Active' : ''}</div>
        </div>
        <div class="game-item-btns">
          <button type="button" class="action-btn btn-danger-ghost" style="min-inline-size:auto;" data-del-game="${escHtml(g.id)}" aria-label="Delete game">Delete</button>
        </div>
      </div>`;
    }).join('');
}

/* ---- Confirm Dialog ---- */
function askConfirm(title, message, okLabel = 'Delete') {
  const dlg = document.getElementById('confirm-dialog');
  document.getElementById('confirm-dialog-title').textContent = title;
  document.getElementById('confirm-dialog-message').textContent = message;
  document.getElementById('btn-confirm-ok').textContent = okLabel;
  dlg.returnValue = '';
  return new Promise((resolve) => {
    confirmResolver = resolve;
    dlg.showModal();
  });
}

/* ---- Print View Builder (2 Pages: Visitor Front, Home Back) ---- */
function renderPrintView() {
  const g = getGame();
  const totalInnings = getInnings(g);

  const buildSheet = (side) => {
    const team = g[side];
    const isVis = side === 'visitor';
    const vTot = computeTeamTotals(g.visitor, totalInnings);
    const hTot = computeTeamTotals(g.home, totalInnings);

    const lsInnPct = +(53.4 / totalInnings).toFixed(3);
    const lsTotPct = +(17.1 / 4).toFixed(3);
    const lsCols = `29.5% repeat(${totalInnings}, ${lsInnPct}%) repeat(4, ${lsTotPct}%)`;

    let topHtml = '';
    if (isVis) {
      topHtml = `<div class="pr-top-p1" style="grid-template-columns:${lsCols};">
        <div class="pr-ls date">DATE: ${escHtml(g.date)}</div>
        ${Array.from({ length: totalInnings }, (_, i) => `<div class="pr-ls hdr">${i + 1}</div>`).join('')}
        <div class="pr-ls hdr tot ftot">R</div><div class="pr-ls hdr tot">H</div><div class="pr-ls hdr tot">E</div><div class="pr-ls hdr tot lcol">LOB</div>
        <div class="pr-ls team">${escHtml(g.visitor.name || 'VISITOR')}</div>
        ${Array.from({ length: totalInnings }, (_, i) => { const st = computeInningStats(g.visitor, i + 1); return `<div class="pr-ls">${st.hasAnyCell ? st.r : ''}</div>`; }).join('')}
        <div class="pr-ls ftot">${vTot.r}</div><div class="pr-ls">${vTot.h}</div><div class="pr-ls">${hTot.e}</div><div class="pr-ls lcol">${vTot.lob}</div>
        <div class="pr-ls team bot">${escHtml(g.home.name || 'HOME')}</div>
        ${Array.from({ length: totalInnings }, (_, i) => { const st = computeInningStats(g.home, i + 1); return `<div class="pr-ls bot">${st.hasAnyCell ? st.r : ''}</div>`; }).join('')}
        <div class="pr-ls ftot bot">${hTot.r}</div><div class="pr-ls bot">${hTot.h}</div><div class="pr-ls bot">${vTot.e}</div><div class="pr-ls lcol bot">${hTot.lob}</div>
      </div>`;
    } else {
      topHtml = `<div class="pr-top-p2">
        <div class="pr-p2-row"><span>STADIUM / CITY</span><span class="pr-p2-line">${escHtml(g.stadium)}</span></div>
        <div class="pr-p2-row"><span>UMPIRES</span><div class="pr-ump-bar">
          <div>HP <span>${escHtml(g.umps?.hp)}</span></div>
          <div>1B <span>${escHtml(g.umps?.b1)}</span></div>
          <div>2B <span>${escHtml(g.umps?.b2)}</span></div>
          <div>3B <span>${escHtml(g.umps?.b3)}</span></div>
        </div></div>
      </div>`;
    }

    const pitcherList = [...team.pitchers];
    while (pitcherList.length < PRINT_MIN_PITCHERS) pitcherList.push(makeEmptyPitcher());
    const pitcherRows = pitcherList.map((p) => {
      const hasData = p.name || p.outs || p.h || p.r || p.er || p.w || p.k || p.balls || p.strikes || p.note;
      const totP = (p.balls || 0) + (p.strikes || 0);
      const noteStr = [totP > 0 ? `${p.strikes}/${totP}` : '', p.note].filter(Boolean).join(' · ');
      return `<tr>
        <td class="pr-pname">${escHtml(p.name)}${p.name ? ` (${escHtml(p.hand || 'R')})` : ''}</td>
        <td>${hasData ? formatIP(p.outs) : ''}</td>
        <td>${hasData ? p.h : ''}</td>
        <td class="pr-shaded">${hasData ? p.r : ''}</td>
        <td class="pr-shaded">${hasData ? p.er : ''}</td>
        <td>${hasData ? p.w : ''}</td>
        <td>${hasData ? p.k : ''}</td>
        <td class="pr-pnote">${escHtml(noteStr)}</td>
      </tr>`;
    }).join('');

    const rightPanel = isVis
      ? `<div class="pr-dec">
          <div class="pr-dec-half top">
            <div>WP <span class="pr-dec-val">${escHtml(g.wp)}</span></div>
            <div>LP <span class="pr-dec-val">${escHtml(g.lp)}</span></div>
            <div>SV <span class="pr-dec-val">${escHtml(g.sv)}</span></div>
          </div>
          <div class="pr-dec-half">
            <div>TIME <span class="pr-dec-val">${escHtml(g.time)}</span></div>
            <div>ATTEND. <span class="pr-dec-val">${escHtml(g.attendance)}</span></div>
            <div>WEATHER <span class="pr-dec-val">${escHtml(g.weather)}</span></div>
          </div>
        </div>`
      : `<div class="pr-notes"><div class="pr-notes-lbl">NOTES</div><div class="pr-notes-text">${escHtml(g.notes)}</div></div>`;

    const statLbls = ['AB', 'R', 'H', 'RBI'];
    const statW = 4.2;
    const batInnW = +((100 - 29.5 - 4 * statW) / totalInnings).toFixed(3);
    const numSlots = team.batters.length;

    const batRows = [];
    for (let slot = 0; slot < numSlots; slot++) {
      const subs = team.batters[slot];
      const bStats = computeBatterStats(team, slot, totalInnings);
      const nameHtml = `<div class="pr-subs">${subs.map((b) => `<div class="pr-sub-row">${b.num ? `${escHtml(b.num)} ` : ''}${escHtml(b.name)}</div>`).join('')}</div>`;
      const posHtml = `<div class="pr-subs">${subs.map((b) => `<div class="pr-sub-row pr-sub-pos">${escHtml(b.pos)}</div>`).join('')}</div>`;
      const tds = [];
      for (let inn = 1; inn <= totalInnings; inn++) {
        const c = team.cells[`${slot}-${inn}`];
        if (!c || isEmptyCell(c)) {
          tds.push(`<td></td>`);
        } else {
          const tags = (c.tags || []).join(' ');
          tds.push(`<td><div class="pr-ab-cell">
            ${makeMiniDiamondSvg(c, true)}
            ${tags ? `<span class="pr-ab-tag">${escHtml(tags)}</span>` : ''}
            ${c.outNum ? `<span class="pr-ab-out">${c.outNum}</span>` : ''}
            <span class="pr-ab-code">${escHtml(formatCellCode(c))}</span>
          </div></td>`);
        }
      }
      const played = bStats.ab > 0 || bStats.r > 0 || bStats.h > 0 || bStats.rbi > 0;
      [bStats.ab, bStats.r, bStats.h, bStats.rbi].forEach((val, i) => {
        tds.push(`<td class="${i === 0 ? 'pr-fstat' : ''}"><div class="pr-tot-val">${played ? val : ''}</div></td>`);
      });
      batRows.push(`<tr class="pr-brow"><td class="pr-slot">${slot + 1}</td><td>${nameHtml}</td><td class="pr-pos-col">${posHtml}</td>${tds.join('')}</tr>`);
    }

    const sumDefs = [
      { key: 'r', lbl: 'R/ER' },
      { key: 'h', lbl: 'H' },
      { key: 'e', lbl: 'E' },
      { key: 'lob', lbl: 'LOB' },
    ];
    sumDefs.forEach((def, idx) => {
      const corner = idx === 0 ? `<td colspan="2" rowspan="4" class="pr-open-corner"></td>` : '';
      const cells = [];
      for (let inn = 1; inn <= totalInnings; inn++) {
        const st = computeInningStats(team, inn);
        if (def.key === 'r') cells.push(`<td>${st.hasAnyCell ? `${st.r}/${st.er}` : ''}</td>`);
        else if (def.key === 'h') cells.push(`<td>${st.hasAnyCell ? st.h : ''}</td>`);
        else if (def.key === 'e') cells.push(`<td>${st.hasAnyCell || st.eManual ? st.e : ''}</td>`);
        else cells.push(`<td>${st.hasAnyCell || st.lobManual ? st.lob : ''}</td>`);
      }
      for (let s = 0; s < 4; s++) cells.push(`<td class="${s === 0 ? 'pr-fstat' : ''}"></td>`);
      batRows.push(`<tr class="pr-sum-row">${corner}<td class="pr-sum-lbl">${def.lbl}</td>${cells.join('')}</tr>`);
    });

    return `<section class="pr-sheet ${isVis ? '' : 'pr-break'}">
      ${topHtml}
      <div class="pr-mid ${isVis ? '' : 'p2'}">
        <table class="pr-pitchers">
          <colgroup><col style="width:37%"><col style="width:6.8%"><col style="width:6.8%"><col style="width:6.8%"><col style="width:6.8%"><col style="width:6.8%"><col style="width:6.8%"><col style="width:22.2%"></colgroup>
          <thead><tr>
            <th class="pr-gray">PITCHERS</th><th>IP</th><th>H</th><th class="pr-gray">R</th><th class="pr-gray">ER</th><th>W</th><th>K</th><th class="pr-pnote">NOTES</th>
          </tr></thead>
          <tbody>${pitcherRows}</tbody>
        </table>
        ${rightPanel}
      </div>
      <div class="pr-bat-wrap">
        <table class="pr-batting">
          <colgroup><col style="width:2.5%"><col style="width:22.7%"><col style="width:4.3%">${`<col style="width:${batInnW}%">`.repeat(totalInnings)}${`<col style="width:${statW}%">`.repeat(4)}</colgroup>
          <thead><tr>
            <th class="pr-gray">#</th>
            <th class="pr-gray pr-name-hdr">${isVis ? 'VISITOR BATTERS' : 'HOME BATTERS'}</th>
            <th class="pr-gray pr-pos-hdr">POS</th>
            ${Array.from({ length: totalInnings }, (_, i) => `<th>${i + 1}</th>`).join('')}
            ${statLbls.map((s, i) => `<th class="pr-stat-hdr ${i === 0 ? 'pr-fstat' : ''}">${s}</th>`).join('')}
          </tr></thead>
          <tbody>${batRows.join('')}</tbody>
        </table>
      </div>
      <div class="pr-foot">
        <span>Positions: 1 P · 2 C · 3 1B · 4 2B · 5 3B · 6 SS · 7 LF · 8 CF · 9 RF · DH</span>
        <span>${totalInnings} Innings · ${numSlots} Batters · Ballpark Scorebook</span>
      </div>
    </section>`;
  };

  document.getElementById('print-view').innerHTML = buildSheet('visitor') + buildSheet('home');
}

/* ---- Event Wiring ---- */
function wireEvents() {
  // Side switcher
  document.getElementById('btn-side-visitor').addEventListener('click', () => { state.activeSide = 'visitor'; saveState(); renderAll(); });
  document.getElementById('btn-side-home').addEventListener('click', () => { state.activeSide = 'home'; saveState(); renderAll(); });

  // Toolbar controls
  document.getElementById('btn-undo').addEventListener('click', performUndo);
  document.getElementById('btn-theme').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    saveState();
    applyTheme();
  });
  document.getElementById('btn-help').addEventListener('click', () => document.getElementById('help-dialog').showModal());
  document.getElementById('btn-games').addEventListener('click', () => {
    renderGamesList();
    document.getElementById('games-dialog').showModal();
  });
  document.getElementById('btn-print').addEventListener('click', () => {
    renderPrintView();
    window.print();
  });
  window.addEventListener('beforeprint', renderPrintView);

  // Collapsible Pitchers section
  document.getElementById('btn-toggle-upper').addEventListener('click', () => {
    state.upperExpanded = !state.upperExpanded;
    saveState();
    renderTopSections();
  });

  // Add Extra Pitcher (+) button inside Pitchers header
  document.getElementById('btn-add-pitcher').addEventListener('click', addExtraPitcher);

  // Delegated "+" extra inning buttons (in Line Score and Batting Grid header)
  document.getElementById('linescore-grid').addEventListener('click', (e) => {
    if (e.target.closest('[data-add-inning]')) addExtraInning();
  });
  document.getElementById('batting-thead').addEventListener('click', (e) => {
    if (e.target.closest('[data-add-inning]')) addExtraInning();
  });

  // Static game meta fields
  const bindField = (id, setter) => {
    document.getElementById(id).addEventListener('input', (e) => {
      setter(getGame(), e.target.value);
      saveState();
    });
  };
  bindField('inp-stadium', (g, v) => { g.stadium = v; });
  bindField('inp-ump-hp', (g, v) => { g.umps.hp = v; });
  bindField('inp-ump-1b', (g, v) => { g.umps.b1 = v; });
  bindField('inp-ump-2b', (g, v) => { g.umps.b2 = v; });
  bindField('inp-ump-3b', (g, v) => { g.umps.b3 = v; });
  bindField('inp-wp', (g, v) => { g.wp = v; });
  bindField('inp-lp', (g, v) => { g.lp = v; });
  bindField('inp-sv', (g, v) => { g.sv = v; });
  bindField('inp-time', (g, v) => { g.time = v; });
  bindField('inp-attendance', (g, v) => { g.attendance = v; });
  bindField('inp-weather', (g, v) => { g.weather = v; });
  bindField('inp-notes', (g, v) => { g.notes = v; });

  // Pitcher row click delegation
  document.getElementById('pitchers-tbody').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pitcher-idx]');
    if (btn) openPitcherDialog(Number(btn.dataset.pitcherIdx));
  });

  // Batting grid click delegation (at-bat cell, batter trigger, summary override, + Batter)
  document.getElementById('batting-tbody').addEventListener('click', (e) => {
    if (e.target.closest('#btn-add-batter')) {
      addExtraBatter();
      return;
    }
    const ab = e.target.closest('.ab-cell');
    if (ab) {
      openPlayDialog(Number(ab.dataset.slot), Number(ab.dataset.inn));
      return;
    }
    const bat = e.target.closest('.batter-trigger');
    if (bat) {
      openBatterDialog(Number(bat.dataset.batterSlot));
      return;
    }
    const ov = e.target.closest('.sum-override-btn');
    if (ov) {
      const kind = ov.dataset.override;
      const inn = Number(ov.dataset.inn);
      const team = getTeam();
      const key = `${kind}-${inn}`;
      const st = computeInningStats(team, inn);
      const current = kind === 'e' ? st.e : st.lob;
      const label = kind === 'e' ? 'Errors (E)' : 'Left on Base (LOB)';
      const ans = window.prompt(`Inning ${inn} ${label} (leave blank for auto):`, String(current));
      if (ans === null) return;
      pushUndo();
      if (ans.trim() === '') delete team.overrides[key];
      else {
        const n = Math.max(0, parseInt(ans, 10) || 0);
        team.overrides[key] = n;
      }
      saveState();
      renderAll();
    }
  });

  // Close buttons on dialogs
  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.closeDialog).close();
    });
  });

  // Reset returnValue on close + handle confirm dialog
  document.querySelectorAll('dialog').forEach((dlg) => {
    dlg.addEventListener('close', () => {
      const val = dlg.returnValue;
      dlg.returnValue = '';
      if (dlg.id === 'confirm-dialog' && confirmResolver) {
        const res = confirmResolver;
        confirmResolver = null;
        res(val === 'confirm');
      }
      if (dlg.id === 'play-dialog') {
        editingPlay = null;
      }
    });
  });

  // Safari fallback for <dialog closedby="any">
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    });
  }

  // Play Composer interactions
  document.querySelectorAll('.pd-base-btn').forEach((gEl) => {
    const activate = () => {
      if (!editingPlay) return;
      const b = Number(gEl.dataset.base);
      const d = editingPlay.draft;
      if (b === 4) {
        if (d.scored) {
          d.scored = false;
          d.baseReached = 3;
        } else {
          d.scored = true;
          d.baseReached = 4;
          d.outNum = 0;
        }
      } else {
        d.scored = false;
        d.baseReached = d.baseReached === b ? 0 : b;
      }
      syncPlayComposerUI();
    };
    gEl.addEventListener('click', activate);
    gEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); }
    });
  });

  document.getElementById('btn-run-earned').addEventListener('click', () => {
    if (!editingPlay) return;
    editingPlay.draft.earned = true;
    syncPlayComposerUI();
  });
  document.getElementById('btn-run-unearned').addEventListener('click', () => {
    if (!editingPlay) return;
    editingPlay.draft.earned = false;
    syncPlayComposerUI();
  });

  document.querySelectorAll('.outcome-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!editingPlay) return;
      const out = btn.dataset.outcome;
      const d = editingPlay.draft;
      if (d.outcome === out) {
        d.outcome = '';
        syncPlayComposerUI();
        return;
      }
      d.outcome = out;
      if (out === '1B' || out === 'BB' || out === 'IBB' || out === 'HBP' || out === 'FC' || out === 'E' || out === 'D3K') {
        if (!d.scored) d.baseReached = 1;
        d.outNum = 0;
        if (out === 'BB') d.balls = Math.max(d.balls || 0, 4);
      } else if (out === '2B') {
        if (!d.scored) d.baseReached = 2;
        d.outNum = 0;
      } else if (out === '3B') {
        if (!d.scored) d.baseReached = 3;
        d.outNum = 0;
      } else if (out === 'HR') {
        d.baseReached = 4;
        d.scored = true;
        d.earned = true;
        d.outNum = 0;
        if ((d.rbi || 0) === 0) d.rbi = 1;
      } else if (OUT_OUTCOMES.has(out)) {
        d.baseReached = 0;
        d.scored = false;
        if (out === 'K' || out === 'ꓘ') d.strikes = 3;
        if (out === 'SF' && (d.rbi || 0) === 0) d.rbi = 1;
        if (!d.outNum) d.outNum = autoNextOutNum(editingPlay.side, editingPlay.inn);
      }
      syncPlayComposerUI();
    });
  });

  document.querySelectorAll('.fp-btn[data-pos]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!editingPlay) return;
      if (editingPlay.draft.positions.length < 5) {
        editingPlay.draft.positions.push(btn.dataset.pos);
        syncPlayComposerUI();
      }
    });
  });

  document.getElementById('btn-pos-back').addEventListener('click', () => {
    if (!editingPlay) return;
    editingPlay.draft.positions.pop();
    syncPlayComposerUI();
  });

  document.querySelectorAll('#out-num-row .choice-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!editingPlay) return;
      editingPlay.draft.outNum = Number(btn.dataset.out);
      syncPlayComposerUI();
    });
  });

  document.querySelectorAll('#rbi-row .choice-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!editingPlay) return;
      editingPlay.draft.rbi = Number(btn.dataset.rbi);
      syncPlayComposerUI();
    });
  });

  document.querySelectorAll('#tags-row .tag-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!editingPlay) return;
      const t = btn.dataset.tag;
      const idx = editingPlay.draft.tags.indexOf(t);
      if (idx === -1) editingPlay.draft.tags.push(t);
      else editingPlay.draft.tags.splice(idx, 1);
      syncPlayComposerUI();
    });
  });

  document.querySelectorAll('#balls-row .count-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!editingPlay) return;
      editingPlay.draft.balls = Number(btn.dataset.balls);
      syncPlayComposerUI();
    });
  });

  document.querySelectorAll('#strikes-row .count-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!editingPlay) return;
      editingPlay.draft.strikes = Number(btn.dataset.strikes);
      syncPlayComposerUI();
    });
  });

  document.getElementById('inp-play-custom').addEventListener('input', (e) => {
    if (!editingPlay) return;
    editingPlay.draft.custom = e.target.value;
    document.getElementById('pd-code-text').textContent = formatCellCode(editingPlay.draft);
  });

  document.getElementById('btn-play-prev').addEventListener('click', () => {
    if (!editingPlay) return;
    const { side, slot, inn } = editingPlay;
    const len = getGame()[side].batters.length;
    commitEditingPlay();
    openPlayDialog((slot - 1 + len) % len, inn);
  });

  document.getElementById('btn-play-next').addEventListener('click', () => {
    if (!editingPlay) return;
    const { side, slot, inn } = editingPlay;
    const len = getGame()[side].batters.length;
    commitEditingPlay();
    openPlayDialog((slot + 1) % len, inn);
  });

  document.getElementById('btn-play-clear').addEventListener('click', () => {
    if (!editingPlay) return;
    editingPlay.draft = { outcome: '', positions: [], custom: '', baseReached: 0, scored: false, earned: true, outNum: 0, rbi: 0, tags: [], balls: 0, strikes: 0 };
    document.getElementById('inp-play-custom').value = '';
    syncPlayComposerUI();
  });

  document.getElementById('btn-play-done').addEventListener('click', () => {
    commitEditingPlay();
    document.getElementById('play-dialog').close();
  });

  // Batter dialog buttons
  document.getElementById('btn-batter-clear').addEventListener('click', () => {
    if (!editingBatter) return;
    pushUndo();
    getGame()[editingBatter.side].batters[editingBatter.slot] = makeEmptyBatterSlot();
    saveState();
    renderAll();
    document.getElementById('batter-dialog').close();
  });
  document.getElementById('btn-batter-save').addEventListener('click', () => {
    if (!editingBatter) return;
    pushUndo();
    getGame()[editingBatter.side].batters[editingBatter.slot] = editingBatter.draft;
    saveState();
    renderAll();
    document.getElementById('batter-dialog').close();
  });

  // Pitcher dialog controls
  document.getElementById('inp-pitcher-name').addEventListener('input', (e) => {
    if (editingPitcher) editingPitcher.draft.name = e.target.value;
  });
  document.getElementById('inp-pitcher-note').addEventListener('input', (e) => {
    if (editingPitcher) editingPitcher.draft.note = e.target.value;
  });
  document.getElementById('btn-hand-r').addEventListener('click', () => {
    if (!editingPitcher) return;
    editingPitcher.draft.hand = 'R';
    syncPitcherUI();
  });
  document.getElementById('btn-hand-l').addEventListener('click', () => {
    if (!editingPitcher) return;
    editingPitcher.draft.hand = 'L';
    syncPitcherUI();
  });
  document.getElementById('btn-add-ball').addEventListener('click', () => {
    if (!editingPitcher) return;
    editingPitcher.draft.balls = (editingPitcher.draft.balls || 0) + 1;
    syncPitcherUI();
  });
  document.getElementById('btn-add-strike').addEventListener('click', () => {
    if (!editingPitcher) return;
    editingPitcher.draft.strikes = (editingPitcher.draft.strikes || 0) + 1;
    syncPitcherUI();
  });
  document.getElementById('btn-reset-pitches').addEventListener('click', () => {
    if (!editingPitcher) return;
    editingPitcher.draft.balls = 0;
    editingPitcher.draft.strikes = 0;
    syncPitcherUI();
  });
  document.getElementById('pitcher-steppers').addEventListener('click', (e) => {
    const btn = e.target.closest('.stepper-btn');
    if (!btn || !editingPitcher) return;
    const key = btn.dataset.pkey;
    const delta = Number(btn.dataset.delta);
    editingPitcher.draft[key] = Math.max(0, (editingPitcher.draft[key] || 0) + delta);
    syncPitcherUI();
  });
  document.getElementById('btn-pitcher-clear').addEventListener('click', () => {
    if (!editingPitcher) return;
    pushUndo();
    getGame()[editingPitcher.side].pitchers[editingPitcher.idx] = makeEmptyPitcher();
    saveState();
    renderAll();
    document.getElementById('pitcher-dialog').close();
  });
  document.getElementById('btn-pitcher-save').addEventListener('click', () => {
    if (!editingPitcher) return;
    pushUndo();
    getGame()[editingPitcher.side].pitchers[editingPitcher.idx] = editingPitcher.draft;
    saveState();
    renderAll();
    document.getElementById('pitcher-dialog').close();
  });

  // Games manager controls
  document.getElementById('btn-new-game').addEventListener('click', () => {
    const ng = makeEmptyGame();
    state.games.unshift(ng);
    state.activeGameId = ng.id;
    state.activeSide = 'visitor';
    undoStack = [];
    document.getElementById('btn-undo').disabled = true;
    saveState();
    renderAll();
    renderGamesList();
    document.getElementById('games-dialog').close();
    showToast('Started a new blank game');
  });

  document.getElementById('btn-load-demo').addEventListener('click', () => {
    const demo = makeSampleGame();
    state.games.unshift(demo);
    state.activeGameId = demo.id;
    state.activeSide = 'visitor';
    undoStack = [];
    document.getElementById('btn-undo').disabled = true;
    saveState();
    renderAll();
    renderGamesList();
    document.getElementById('games-dialog').close();
    showToast('Loaded 3-inning practice game');
  });

  document.getElementById('games-list').addEventListener('click', async (e) => {
    const sw = e.target.closest('[data-switch-game]');
    if (sw) {
      state.activeGameId = sw.dataset.switchGame;
      undoStack = [];
      document.getElementById('btn-undo').disabled = true;
      saveState();
      renderAll();
      document.getElementById('games-dialog').close();
      return;
    }
    const del = e.target.closest('[data-del-game]');
    if (del) {
      const id = del.dataset.delGame;
      const ok = await askConfirm('Delete Game?', 'This removes the saved game from this device permanently.', 'Delete');
      if (!ok) return;
      state.games = state.games.filter((g) => g.id !== id);
      if (!state.games.length) {
        const fresh = makeEmptyGame();
        state.games.push(fresh);
        state.activeGameId = fresh.id;
      } else if (state.activeGameId === id) {
        state.activeGameId = state.games[0].id;
      }
      saveState();
      renderAll();
      renderGamesList();
      showToast('Game deleted');
    }
  });

  document.getElementById('btn-export-json').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), games: state.games }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ballpark-scorebook-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Backup exported');
  });

  document.getElementById('inp-import-json').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const incoming = Array.isArray(data.games) ? data.games : (Array.isArray(data) ? data : null);
      if (!incoming || !incoming.length) {
        showToast('No games found in backup file');
        return;
      }
      state.games = incoming.map(normalizeGame);
      state.activeGameId = incoming[0].id;
      saveState();
      renderAll();
      renderGamesList();
      showToast(`Imported ${incoming.length} game(s)`);
    } catch {
      showToast('Could not read backup file');
    }
  });
}

function autoNextOutNum(side, inn) {
  const team = getGame()[side];
  let maxOut = 0;
  for (let slot = 0; slot < team.batters.length; slot++) {
    const c = team.cells[`${slot}-${inn}`];
    if (c && (c.outNum || 0) > maxOut) maxOut = c.outNum;
  }
  return maxOut < 3 ? maxOut + 1 : 0;
}

/* ---- Register Service Worker for Offline Use ---- */
function registerSW() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch((err) => console.warn('SW registration skipped:', err));
  }
}

/* ---- Init ---- */
loadState();
wireEvents();
renderAll();
registerSW();
