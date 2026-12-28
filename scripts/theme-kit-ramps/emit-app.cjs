/* Generates src/app/theme-kit.css: the Noesis Study theme pair.
   Light = kit palette "noesis_paper" (Paper Study).
   Dark  = kit palette "noesis_thinking_room" (Thinking Room).
   Stage ramps come from ramps.json so the app and the audit page agree. */
const fs = require('fs');
const { hex2hslStr, contrast, hex2oklch, oklch2hex } = require('./color.cjs');
const r = require('./ramps.json');
const S = ['encounter','outline','examine','claim','act','integrate','more'];
const NAME = { encounter:'Encounter', outline:'Define', examine:'Question', claim:'Claim', act:'Enact', integrate:'Review', more:'Express' };

const hex2rgb = h => { h = h.replace('#',''); return [0,2,4].map(i => parseInt(h.slice(i,i+2),16)); };
const rgb2hex = c => '#' + c.map(v => Math.round(Math.min(255,Math.max(0,v))).toString(16).padStart(2,'0')).join('');
const mix = (a, b, t) => rgb2hex(hex2rgb(a).map((v,i) => v*t + hex2rgb(b)[i]*(1-t)));
const H = h => hex2hslStr(h);

/* Status colours are badge TEXT, so they must clear 4.5:1 on the card they sit
   on. Keep the kit's hue and chroma; move lightness only, and only if needed. */
function fit(hex, against, dir) {
  if (contrast(hex, against) >= 4.5) return { hex, moved: false };
  const [, C, Hh] = hex2oklch(hex);
  let lo = dir === 'down' ? 0.05 : 0.45, hi = dir === 'down' ? 0.85 : 0.98, best = null;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2, c = oklch2hex([mid, C, Hh]);
    if (contrast(c, against) >= 4.5) { best = c; if (dir === 'down') lo = mid; else hi = mid; }
    else { if (dir === 'down') hi = mid; else lo = mid; }
  }
  return { hex: best || hex, moved: Boolean(best) };
}

const LOOKS = {
  light: { key:'noesis-paper', label:'Paper Study', palette:'noesis_paper',
    bg:'#F4ECDC', surface:'#EADFC9', ink:'#211927', muted:'#5E5266',
    accent:'#674482', accent2:'#C99A3E', good:'#3F7A55', warn:'#B2452A', line:'#302339',
    borderT:.17, mutedBgT:.07 },
  dark:  { key:'noesis-thinkingroom', label:'Thinking Room', palette:'noesis_thinking_room',
    bg:'#1C1A19', surface:'#2F2A25', ink:'#FBEDDA', muted:'#BEB2A3',
    accent:'#E9BA72', accent2:'#B99BD4', good:'#9DDEAE', warn:'#EE926D', line:'#6A5B49',
    borderT:.50, mutedBgT:.55 },
};

function block(mode, set = LOOKS) {
  const L = set[mode];
  const ramp = r[L.key].stages;
  const border = mix(L.line, L.bg, L.borderT);
  const mutedBg = mode === 'light' ? mix(L.line, L.surface, L.mutedBgT) : mix(L.surface, L.bg, L.mutedBgT + .45);
  const onAccent = contrast(L.accent, L.bg) >= 4.5 ? L.bg : L.ink;
  const lines = [
    ['background', L.bg, 'page'],
    ['foreground', L.ink, 'body text'],
    ['card', L.surface, 'kit surface — note: in Paper Study this is DARKER than the page'],
    ['card-foreground', L.ink, ''],
    ['popover', L.surface, ''],
    ['popover-foreground', L.ink, ''],
    ['surface', L.surface, ''],
    ['primary', L.ink, ''],
    ['primary-foreground', L.bg, ''],
    ['secondary', mutedBg, ''],
    ['secondary-foreground', L.ink, ''],
    ['muted', mutedBg, ''],
    ['muted-foreground', L.muted, `${contrast(L.muted, L.bg).toFixed(2)}:1 on page`],
    ['border', border, `kit line at ${Math.round(L.borderT*100)}% — the raw line is near-${mode==='light'?'black':'full'} and reads as a ledger rule`],
    ['input', border, ''],
    ['accent', L.accent, `${contrast(L.accent, L.bg).toFixed(2)}:1 on page`],
    ['accent-foreground', onAccent, ''],
    ['ring', L.accent, ''],
    ['workspace-accent', L.accent, ''],
  ];
  const dir = mode === 'light' ? 'down' : 'up';
  const ok = fit(L.good, L.surface, dir), problem = fit(L.warn, L.surface, dir);
  const status = [
    ['ok', ok.hex, `${contrast(ok.hex, L.surface).toFixed(2)}:1 on card${ok.moved ? ` · kit ${L.good} deepened; it read ${contrast(L.good, L.surface).toFixed(2)}:1 as a badge` : ''}`],
    ['caution', ramp.encounter.hex, 'the ramp gold/bronze, so caution and Encounter agree'],
    ['problem', problem.hex, `${contrast(problem.hex, L.surface).toFixed(2)}:1 on card${problem.moved ? ` · kit ${L.warn} deepened; it read ${contrast(L.warn, L.surface).toFixed(2)}:1 as a badge` : ''}`],
    ['info', ramp.examine.hex, 'the ramp blue, so info and Question agree'],
    ['neutral', L.muted, ''],
  ];
  // The colon belongs to the property name, then pad — otherwise the
  // declaration is `--background 40 52% 91%` and PostCSS rejects the file.
  const pad = (n) => `--${n}:`.padEnd(24);
  const fmt = ([n,h,c]) => `  ${pad(n)} ${H(h)};`.padEnd(46) + (c ? ` /* ${h} · ${c} */` : ` /* ${h} */`);
  const stageLines = S.map(s => {
    const o = ramp[s];
    return `  ${pad('stage-'+s)} ${o.hsl};`.padEnd(46) +
      ` /* ${o.hex} · ${NAME[s].padEnd(9)} · ${String(o.vsSurface).padStart(5)}:1 on card${o.kept?' · kit value':''} */`;
  }).join('\n');
  // The sidebar is always dark, so both modes take the dark look's ramp.
  const sbLines = S.map(s => {
    const o = r[set.dark.key].stages[s];
    return `  ${pad('sidebar-stage-'+s)} ${o.hsl};`.padEnd(50) + ` /* ${o.hex} */`;
  }).join('\n');

  return { lines: lines.map(fmt).join('\n'), status: status.map(fmt).join('\n'), stageLines, sbLines, L, ramp };
}

module.exports = { block, LOOKS };
if (require.main === module) {
const lo = block('light'), da = block('dark');
const sel = ':root[data-theme-kit="noesis-study"][data-theme]';
const selDark = ':root[data-theme-kit="noesis-study"].dark[data-theme]';

const css = `/*
 * Noesis Study — one theme pair built from the video theme kit.
 *
 *   light  Paper Study     (kit palette "noesis_paper")
 *   dark   Thinking Room   (kit palette "noesis_thinking_room")
 *
 * Generated. Do not hand-edit; re-run
 *   node scripts/theme-kit-ramps/build.cjs && node scripts/theme-kit-ramps/emit-app.cjs
 * The same ramps.json drives prototypes/theme-kit-stage-ramps.{css,html}, so
 * the app and the audit page cannot disagree.
 *
 * Opt in per browser: Settings → Appearance → Theme kit. That sets
 * data-theme-kit="noesis-study" on <html>; with no attribute nothing here
 * applies and the workspace looks exactly as it does today.
 *
 * Both selectors carry [data-theme] so they outrank theme.css and
 * prototype-skin.css whichever order the bundler emits them in.
 *
 * COLOUR ONLY. Type is untouched — the app still runs Spectral and
 * JetBrains Mono. The kit asks for Playfair Display and Work Sans, but the
 * app CSS holds 119 hardcoded font-family rules, so that is its own change.
 *
 * Stage separation, CIEDE2000 across all 21 pairs, worst pair:
 *   light  ${r['noesis-paper'].minDE}  (${r['noesis-paper'].minPair})   app today 10.4
 *   dark   ${r['noesis-thinkingroom'].minDE}  (${r['noesis-thinkingroom'].minPair})   app today 9.4
 * Every stage hue clears 4.5:1 against its own card.
 */

/* ============================================================
   LIGHT — Paper Study. Warm ivory, deep ink, purple, gold.
   ============================================================ */
${sel} {
${lo.lines}

  /* Semantic status. */
${lo.status}

  /* Thinking-loop stages. */
${lo.stageLines}

  /* The sidebar is always dark, so it takes the Thinking Room ramp. */
${lo.sbLines}
}

/* ============================================================
   DARK — Thinking Room. Warm charcoal, cream, gold, lilac.
   ============================================================ */
${selDark} {
${da.lines}

${da.status}

${da.stageLines}

${da.sbLines}
}
`;
fs.writeFileSync('/home/user/Noesis/src/app/theme-kit.css', css);
console.log('wrote src/app/theme-kit.css,', css.split('\n').length, 'lines');
console.log('light accent on page', contrast(LOOKS.light.accent, LOOKS.light.bg).toFixed(2));
console.log('dark  accent on page', contrast(LOOKS.dark.accent, LOOKS.dark.bg).toFixed(2));
}
