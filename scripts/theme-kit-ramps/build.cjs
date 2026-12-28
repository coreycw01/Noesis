const { hex2oklch, oklch2hex, contrast, deltaE2000, hex2hslStr } = require('./color.cjs');
const STAGES = ['encounter','outline','examine','claim','act','integrate','more'];

// Solve lightness so the hue clears `target`:1 against `against`, in the given direction.
function solveL(H, C, against, target, dir) {
  let lo = dir === 'down' ? 0.05 : 0.40, hi = dir === 'down' ? 0.80 : 0.98, best = null;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2, hex = oklch2hex([mid, C, H]);
    if (contrast(hex, against) >= target) { best = mid; if (dir === 'down') lo = mid; else hi = mid; }
    else { if (dir === 'down') hi = mid; else lo = mid; }
  }
  // best = the L closest to mid-range that still passes; fall back to the extreme
  return best ?? (dir === 'down' ? 0.25 : 0.90);
}

function buildRamp(spec) {
  const { bg, surface, ink, dir, target, hues } = spec;
  const out = {};
  for (const s of STAGES) {
    const { H, C, lockHex, target: own } = hues[s];
    const want = own || target;
    let hex;
    if (lockHex && contrast(lockHex, surface) >= want) hex = lockHex;        // kit value passes as-is
    else hex = oklch2hex([solveL(H, C, surface, want, dir), C, H]);
    const onFill = contrast(hex, ink) >= 4.5 ? ink : (contrast(hex, bg) >= 4.5 ? bg : (dir === 'down' ? '#ffffff' : '#000000'));
    out[s] = {
      hex, hsl: hex2hslStr(hex),
      vsSurface: +contrast(hex, surface).toFixed(2),
      vsBg: +contrast(hex, bg).toFixed(2),
      kept: hex.toLowerCase() === (lockHex || '').toLowerCase(),
      onFill, onFillRatio: +contrast(hex, onFill).toFixed(2),
    };
  }
  // pairwise separation
  let min = Infinity, minPair = '';
  for (let i = 0; i < STAGES.length; i++) for (let j = i + 1; j < STAGES.length; j++) {
    const d = deltaE2000(out[STAGES[i]].hex, out[STAGES[j]].hex);
    if (d < min) { min = d; minPair = `${STAGES[i]}/${STAGES[j]}`; }
  }
  return { stages: out, minDE: +min.toFixed(1), minPair };
}

/* ---------- hue plans ----------
   Kit anchors are locked where the kit supplies one (lockHex).
   Gap hues sit on the app's existing logic: outline = low-chroma slate,
   more = plain blue, examine = blue-violet. */
const PLANS = {
  'noesis-fieldnote': {
    label: 'Noesis · Field Note (kit palette "noesis" — plum, as shipped)',
    bg: '#261D38', surface: '#33284A', ink: '#261D38', dir: 'up', target: 4.5,
    hues: {
      encounter: { H: 81.1,  C: 0.095, lockHex: '#F4CE8B' },
      outline:   { H: 95,    C: 0.020 },
      examine:   { H: 274,   C: 0.095 },
      claim:     { H: 42.5,  C: 0.123, lockHex: '#EE926D' },
      act:       { H: 152.2, C: 0.094, lockHex: '#9DDEAE' },
      integrate: { H: 302.3, C: 0.088, lockHex: '#D9C1FF' },
      more:      { H: 225,   C: 0.090 },
    },
  },
  'noesis-paper': {
    label: 'Noesis · Paper Study (kit palette "noesis_paper" — ivory, as shipped)',
    bg: '#F4ECDC', surface: '#EADFC9', ink: '#F4ECDC', dir: 'down', target: 4.5,
    hues: {
      encounter: { H: 81.2,  C: 0.121 },                       // accent2 gold, deepened
      outline:   { H: 95,    C: 0.020 },
      examine:   { H: 262,   C: 0.105 },
      claim:     { H: 35.1,  C: 0.148, lockHex: '#B2452A' },
      act:       { H: 154.7, C: 0.086, lockHex: '#3F7A55' },
      integrate: { H: 308.8, C: 0.105, lockHex: '#674482' },
      more:      { H: 225,   C: 0.105 },
    },
  },
  'noesis-thinkingroom': {
    label: 'Noesis · Thinking Room (kit palette "noesis_thinking_room" — charcoal and cream, as shipped)',
    bg: '#1C1A19', surface: '#2F2A25', ink: '#1C1A19', dir: 'up', target: 4.5,
    hues: {
      encounter: { H: 79,    C: 0.090, lockHex: '#E9BA72' },   // accent gold
      outline:   { H: 70,    C: 0.022 },                       // warm stone, off the cream
      examine:   { H: 258,   C: 0.095 },
      claim:     { H: 42.5,  C: 0.123, lockHex: '#EE926D' },   // warn
      act:       { H: 152.2, C: 0.094, lockHex: '#9DDEAE' },   // good
      integrate: { H: 310,   C: 0.075, lockHex: '#B99BD4' },   // accent2 lilac
      more:      { H: 205,   C: 0.095 },
    },
  },
  'noesis-marble-light': {
    label: 'Noesis Marble · day (warm-lit marble, purple figure)',
    bg: '#F2EFE8', surface: '#E6E2D9', ink: '#F2EFE8', dir: 'down', target: 4.5,
    hues: {
      encounter: { H: 81.2,  C: 0.121 },
      outline:   { H: 95,    C: 0.020 },
      examine:   { H: 262,   C: 0.105 },
      claim:     { H: 35.1,  C: 0.148 },
      act:       { H: 154.7, C: 0.086 },
      integrate: { H: 308.8, C: 0.105, lockHex: '#674482' },
      more:      { H: 225,   C: 0.105 },
    },
  },
  'noesis-marble-dark': {
    label: 'Noesis Marble · night (cool grey marble, lilac figure, star field)',
    /* Stoa's own ink #1D1F24 as the ground: cool grey-blue stone, not warm
       charcoal. Same material as the day ramp, different light. */
    bg: '#1D1F24', surface: '#282B31', ink: '#1D1F24', dir: 'up', target: 4.5,
    hues: {
      encounter: { H: 79,    C: 0.090, lockHex: '#E9BA72' },
      /* Define is the only near-neutral. Lifted above the 4.5 floor so it does
         not share a lightness with Question, which is what made the two
         collide at dE 13 when both solved to the same ratio. */
      outline:   { H: 232,   C: 0.014, target: 8.2 },
      examine:   { H: 272,   C: 0.105 },
      claim:     { H: 42.5,  C: 0.123, lockHex: '#EE926D' },
      act:       { H: 152.2, C: 0.094, lockHex: '#9DDEAE' },
      integrate: { H: 310,   C: 0.075, lockHex: '#B99BD4' },
      more:      { H: 200,   C: 0.095 },
    },
  },
  'stoa-family-light': {
    label: 'Stoa · day (marble, classical form, Noesis purple accent)',
    bg: '#F2F0EC', surface: '#E4E1DA', ink: '#F2F0EC', dir: 'down', target: 4.5,
    hues: {
      encounter: { H: 75,    C: 0.105 },
      outline:   { H: 110,   C: 0.018 },
      examine:   { H: 244.5, C: 0.075, lockHex: '#3C5A73' },
      claim:     { H: 17.6,  C: 0.126, lockHex: '#8C2F39' },
      act:       { H: 141.8, C: 0.070 },
      integrate: { H: 308.8, C: 0.105, lockHex: '#674482' },
      more:      { H: 196,   C: 0.080 },
    },
  },
  'stoa-light': {
    label: 'Stoa · light (kit palette "marble", as shipped)',
    bg: '#F2F0EC', surface: '#E4E1DA', ink: '#F2F0EC', dir: 'down', target: 4.5,
    hues: {
      encounter: { H: 75,    C: 0.105 },
      outline:   { H: 110,   C: 0.018 },
      examine:   { H: 244.5, C: 0.075, lockHex: '#3C5A73' },
      claim:     { H: 17.6,  C: 0.126, lockHex: '#8C2F39' },
      act:       { H: 141.8, C: 0.070 },                       // good, deepened to clear 4.5
      integrate: { H: 312,   C: 0.085 },
      more:      { H: 196,   C: 0.080 },
    },
  },
  'stoa-dark': {
    label: 'Stoa · dark (NO kit source — ink-mode inversion, invented here)',
    bg: '#1D1F24', surface: '#282B31', ink: '#1D1F24', dir: 'up', target: 4.5,
    hues: {
      encounter: { H: 75,    C: 0.105 },
      outline:   { H: 110,   C: 0.018 },
      examine:   { H: 244.5, C: 0.085 },
      claim:     { H: 17.6,  C: 0.095 },
      act:       { H: 141.8, C: 0.080 },
      integrate: { H: 312,   C: 0.085 },
      more:      { H: 196,   C: 0.085 },
    },
  },
};

// Baseline: the app's ramp today.
const CURRENT = {
  light: { bg: '#F7F7F2', surface: '#FFFFFF',
    v: { encounter:'#8E6E06', outline:'#596B7D', examine:'#4541A4', claim:'#B25334', act:'#206B45', integrate:'#955193', more:'#2F5E94' } },
  dark:  { bg: '#171412', surface: '#1E1B19',
    v: { encounter:'#F2D34A', outline:'#BCC6D6', examine:'#A8A3E8', claim:'#E08B62', act:'#41B97E', integrate:'#CF9ACC', more:'#8BAAD3' } },
};
function auditCurrent(key) {
  const c = CURRENT[key]; let min = Infinity, minPair = '';
  for (let i = 0; i < STAGES.length; i++) for (let j = i + 1; j < STAGES.length; j++) {
    const d = deltaE2000(c.v[STAGES[i]], c.v[STAGES[j]]);
    if (d < min) { min = d; minPair = `${STAGES[i]}/${STAGES[j]}`; }
  }
  const fails = STAGES.filter(s => contrast(c.v[s], c.surface) < 4.5)
    .map(s => `${s} ${contrast(c.v[s], c.surface).toFixed(2)}:1`);
  return { minDE: +min.toFixed(1), minPair, fails };
}

const result = {};
for (const [k, p] of Object.entries(PLANS)) result[k] = { label: p.label, bg: p.bg, surface: p.surface, ...buildRamp(p) };
result._baseline = { light: auditCurrent('light'), dark: auditCurrent('dark') };


for (const [k, v] of Object.entries(result)) {
  if (k === '_baseline') continue;
  v.pairs = [];
  for (let i = 0; i < STAGES.length; i++) for (let j = i + 1; j < STAGES.length; j++)
    v.pairs.push({ p: STAGES[i] + '/' + STAGES[j], de: +deltaE2000(v.stages[STAGES[i]].hex, v.stages[STAGES[j]].hex).toFixed(1) });
  v.pairs.sort((a, b) => a.de - b.de);
  v.weakest = v.pairs.slice(0, 3);
}
require('fs').writeFileSync(__dirname + '/ramps.json', JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1));

