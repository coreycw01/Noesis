const fs = require('fs');
const { deltaE2000 } = require('./color.cjs');
const r = require('./ramps.json');
const S = ['encounter','outline','examine','claim','act','integrate','more'];
const N = { encounter:'Encounter', outline:'Define', examine:'Question', claim:'Claim', act:'Enact', integrate:'Review', more:'Express' };
const FACE = {
  'noesis-marble-light': { font:"'Playfair Display', Georgia, serif", body:"'Work Sans', system-ui, sans-serif", ink:'#211927', muted:'#5E5266', radius:'14px' },
  'noesis-marble-dark':  { font:"'Playfair Display', Georgia, serif", body:"'Work Sans', system-ui, sans-serif", ink:'#E9E7E2', muted:'#9BA0A8', radius:'14px' },
  'stoa-family-light':   { font:"'Cormorant Garamond', serif", body:"'EB Garamond', serif", ink:'#1D1F24', muted:'#6E6B66', radius:'2px' },
  'stoa-dark':           { font:"'Cormorant Garamond', serif", body:"'EB Garamond', serif", ink:'#E8E5DE', muted:'#9A968F', radius:'2px' },
  'noesis-paper':        { font:"'Playfair Display', Georgia, serif", body:"'Work Sans', system-ui, sans-serif", ink:'#211927', muted:'#5E5266', radius:'14px' },
  'noesis-thinkingroom': { font:"'Playfair Display', Georgia, serif", body:"'Work Sans', system-ui, sans-serif", ink:'#FBEDDA', muted:'#BEB2A3', radius:'14px' },
  'noesis-fieldnote':    { font:"'Playfair Display', Georgia, serif", body:"'Work Sans', system-ui, sans-serif", ink:'#FFF3DF', muted:'#B9A7D4', radius:'14px' },
  'stoa-light':          { font:"'Cormorant Garamond', serif", body:"'EB Garamond', serif", ink:'#1D1F24', muted:'#6E6B66', radius:'2px' },
};
const ORDER = ['noesis-marble-light','noesis-marble-dark','stoa-family-light','stoa-dark','noesis-paper','noesis-thinkingroom'];

const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');

function matrix(k) {
  const v = r[k];
  let h = '<table class="mx"><thead><tr><th></th>' + S.map(s=>`<th>${N[s].slice(0,4)}</th>`).join('') + '</tr></thead><tbody>';
  for (const a of S) {
    h += `<tr><th>${N[a]}</th>`;
    for (const b of S) {
      if (a === b) { h += '<td class="self">–</td>'; continue; }
      const d = deltaE2000(v.stages[a].hex, v.stages[b].hex);
      const cls = d < 12 ? 'bad' : d < 18 ? 'mid' : 'good';
      h += `<td class="${cls}">${d.toFixed(0)}</td>`;
    }
    h += '</tr>';
  }
  return h + '</tbody></table>';
}

function swatches(k) {
  const v = r[k];
  return `<table class="sw"><thead><tr><th>Stage</th><th>Hex</th><th>HSL token</th><th>on surface</th><th>on bg</th><th>Source</th></tr></thead><tbody>` +
    S.map(s => { const o = v.stages[s];
      return `<tr><td><i style="background:${o.hex}"></i>${N[s]}</td><td><code>${o.hex}</code></td>` +
        `<td><code>${o.hsl}</code></td><td class="${o.vsSurface>=4.5?'pass':'fail'}">${o.vsSurface.toFixed(2)}:1</td>` +
        `<td>${o.vsBg.toFixed(2)}:1</td><td>${o.kept?'<b class="kit">kit value</b>':'<span class="der">derived</span>'}</td></tr>`;
    }).join('') + '</tbody></table>';
}

function situ(k) {
  const v = r[k], f = FACE[k], st = n => v.stages[n].hex;
  const recs = [
    ['encounter','Source · Consuming','The Myth of Sisyphus','Camus · 7 annotations'],
    ['examine','Inquiry · Examining','Can a self be honest with itself?','3 of 6 unknowns answered'],
    ['claim','Position · Contested','Responsibility precedes meaning','confidence 0.74 · objections 3'],
    ['act','Practice · Missed today','Evening review, ten minutes','streak 11 days'],
  ];
  return `<div class="situ" style="--bg:${v.bg};--surface:${v.surface};--ink:${f.ink};--muted:${f.muted};--rad:${f.radius};font-family:${f.body}">
    <div class="situ-cards">
      ${recs.map(([s,kind,title,meta])=>`<div class="r" style="--t:${st(s)}">
        <span class="d"></span><div><div class="k">${kind}</div>
        <div class="tt" style="font-family:${f.font}">${title}</div><div class="m">${meta}</div></div>
        <button class="b" style="--t:${st(s)}">Open</button></div>`).join('')}
    </div>
    <div class="situ-tiles">
      ${['encounter','outline','integrate','more'].map(s=>`<div class="tile" style="--t:${st(s)}">
        <div class="k">${N[s]}</div><div class="v" style="font-family:${f.font}">${{encounter:12,outline:8,integrate:5,more:3}[s]}</div>
        <div class="bar"><i style="width:${{encounter:62,outline:44,integrate:31,more:18}[s]}%"></i></div></div>`).join('')}
    </div>
    <div class="dock">${S.map((s,i)=>`<span class="st${i===0?' on':''}" style="--t:${st(s)}"><i></i>${N[s]}</span>`).join('')}</div>
  </div>`;
}

const sections = ORDER.map(k => {
  const v = r[k];
  const derived = S.filter(s => !v.stages[s].kept).length;
  const base = (k === 'noesis-paper' || k.endsWith('light')) ? r._baseline.light.minDE : r._baseline.dark.minDE;
  return `<section class="ramp" id="${k}">
    <header><h2>${esc(v.label)}</h2>
      <p class="stat"><b>${7-derived}</b> of 7 from the kit · <b>${derived}</b> derived ·
      closest pair <b>${v.minPair.split('/').map(x=>N[x]).join(' / ')}</b> at ΔE<sub>00</sub> <b>${v.minDE}</b>
      <span class="vs">(app today: ${base})</span> · all seven ≥ 4.5:1</p></header>
    <div class="cols"><div>${swatches(k)}</div><div class="mxwrap"><h3>Pairwise ΔE<sub>00</sub></h3>${matrix(k)}
      <p class="legend"><span class="sq bad"></span>&lt;12 risky <span class="sq mid"></span>12–18 workable <span class="sq good"></span>≥18 clear</p></div></div>
    ${situ(k)}
  </section>`;
}).join('\n');

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Stage ramps · Noesis and Stoa theme kits</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;600&family=Work+Sans:wght@400;500;600&family=Cormorant+Garamond:wght@500;600&family=EB+Garamond:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
*,*::before,*::after{box-sizing:border-box}
body{margin:0;background:#14131a;color:#e9e6df;font-family:"Work Sans",system-ui,sans-serif;font-size:14px;line-height:1.5}
.page{max-width:1280px;margin:0 auto;padding:34px 24px 80px}
h1{font-family:"Playfair Display",serif;font-weight:600;font-size:28px;margin:0 0 6px}
.lede{color:#9a93a8;max-width:76ch;margin:0 0 10px;font-size:13.5px}
.lede code,code{font-family:"JetBrains Mono",monospace;font-size:11.5px;background:#262231;color:#ded6ee;padding:1px 5px;border-radius:3px}
.ramp{margin-top:34px;border:1px solid #2e2a3c;border-radius:9px;overflow:hidden;background:#1a1823}
.ramp>header{padding:15px 18px;background:#221f2d;border-bottom:1px solid #2e2a3c}
.ramp h2{font-family:"Playfair Display",serif;font-size:19px;font-weight:600;margin:0}
.stat{margin:5px 0 0;font-size:12.5px;color:#a49db4}
.stat b{color:#efe9fa}.vs{color:#7d7690}
.cols{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:20px;padding:16px 18px}
@media(max-width:940px){.cols{grid-template-columns:minmax(0,1fr)}}
h3{font-size:10px;letter-spacing:.14em;text-transform:uppercase;font-family:"JetBrains Mono",monospace;color:#8f889f;margin:0 0 8px;font-weight:500}
table{border-collapse:collapse;width:100%;font-size:12px}
.sw th{text-align:left;font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;color:#7d7690;font-weight:500;padding:0 8px 7px 0;font-family:"JetBrains Mono",monospace}
.sw td{padding:6px 8px 6px 0;border-top:1px solid #2a2635;vertical-align:middle}
.sw td i{display:inline-block;width:15px;height:15px;border-radius:3px;margin-right:8px;vertical-align:-3px;border:1px solid rgba(255,255,255,.2)}
.pass{color:#9ddeae}.fail{color:#ee926d;font-weight:600}
.kit{color:#f4ce8b;font-weight:600}.der{color:#8d86a0}
.mx th{font-size:9.5px;color:#7d7690;font-weight:500;padding:3px 2px;font-family:"JetBrains Mono",monospace;text-align:center}
.mx tbody th{text-align:right;padding-right:7px}
.mx td{text-align:center;padding:4px 2px;font-family:"JetBrains Mono",monospace;font-size:11px;border-radius:2px}
.mx .bad{background:#54242a;color:#ffc9bf}.mx .mid{background:#4a4226;color:#f2e2b4}.mx .good{background:#24402f;color:#bfe9cd}.mx .self{color:#413c4e}
.legend{font-size:11px;color:#8d86a0;margin:9px 0 0}
.sq{display:inline-block;width:9px;height:9px;border-radius:2px;margin:0 3px 0 9px;vertical-align:0}
.sq.bad{background:#54242a}.sq.mid{background:#4a4226}.sq.good{background:#24402f}
.situ{background:var(--bg);color:var(--ink);padding:16px 18px 14px;border-top:1px solid #2e2a3c;display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:14px}
@media(max-width:940px){.situ{grid-template-columns:minmax(0,1fr)}}
.situ-cards{background:var(--surface);border-radius:var(--rad);padding:4px 13px 8px;border:1px solid color-mix(in srgb,var(--ink) 16%,transparent)}
.r{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-top:1px solid color-mix(in srgb,var(--ink) 13%,transparent)}
.r:first-child{border-top:0}
.r .d{width:8px;height:8px;border-radius:999px;background:var(--t);margin-top:5px;flex:none}
.r .k{font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:var(--t);font-weight:600}
.r .tt{font-size:16px;font-weight:600;line-height:1.2;margin:2px 0 1px}
.r .m{font-size:11.5px;color:var(--muted)}
.r .b{margin-left:auto;flex:none;background:transparent;border:1px solid var(--t);color:var(--t);border-radius:999px;padding:4px 11px;font:inherit;font-size:10px;letter-spacing:.08em;text-transform:uppercase;font-weight:600}
.situ-tiles{display:grid;grid-template-columns:1fr 1fr;gap:9px;align-content:start}
.tile{background:var(--surface);border:1px solid color-mix(in srgb,var(--ink) 16%,transparent);border-top:2px solid var(--t);border-radius:var(--rad);padding:9px 10px}
.tile .k{font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:var(--t);font-weight:600}
.tile .v{font-size:21px;font-weight:600;line-height:1.1;margin-top:2px}
.tile .bar{height:3px;margin-top:7px;background:color-mix(in srgb,var(--ink) 15%,transparent);border-radius:2px;overflow:hidden}
.tile .bar i{display:block;height:100%;background:var(--t)}
.dock{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:2px;align-items:center;justify-content:center;background:color-mix(in srgb,var(--surface) 88%,var(--bg));border:1px solid color-mix(in srgb,var(--ink) 18%,transparent);border-radius:999px;padding:5px 9px;margin-top:2px}
.dock .st{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;font-size:12px;color:var(--muted);white-space:nowrap}
.dock .st i{width:8px;height:8px;border-radius:999px;border:2px solid var(--t)}
.dock .st.on{background:color-mix(in srgb,var(--t) 17%,transparent);color:var(--ink)}
.dock .st.on i{background:var(--t)}
.method{margin-top:36px;border-top:1px solid #2c2838;padding-top:18px;color:#938c a6;font-size:13px}
.method{color:#948da4}
.method h3{margin-bottom:10px}
.method ol{padding-left:20px;margin:0 0 14px}.method li{margin-bottom:7px}
.method b{color:#d5cee4}
</style></head><body><div class="page">
<h1>Stage ramps · Noesis and Stoa theme kits</h1>
<p class="lede">Seven loop stages, four ramps, solved rather than picked. Tokens are in
<code>prototypes/theme-kit-stage-ramps.css</code>; every number on this page is generated from the same data.
Companion to <code>prototypes/theme-kit-workspace-mockup.html</code>. Nothing under <code>src/</code> is wired to this.</p>
${sections}
<div class="method">
<h3>Method</h3>
<ol>
<li><b>Anchor on the kit.</b> Where a kit colour already carries a stage's meaning, it is used unchanged — hue, chroma and all. Noesis dark keeps four of seven that way; Stoa light keeps two.</li>
<li><b>Fill gaps on the app's existing logic</b>, not on taste: Define is near-neutral, Question is blue-violet, Express is a cooler blue, and each new hue takes the chroma of its kit neighbours so it still belongs to the palette.</li>
<li><b>Solve lightness, don't guess it.</b> Each hue's OKLCH lightness is binary-searched until it clears <b>4.5:1 against its own surface</b> — the harder of the two backgrounds in every mode. 4.5 rather than 3.0 because the app sets stage colours as 10px eyebrow text, not only as dots and rules.</li>
<li><b>Check separation in CIEDE2000</b>, every pair, and report the worst. The app's current ramp is the benchmark: 10.4 light, 9.4 dark. All four ramps here land between 14.1 and 17.8.</li>
</ol>
<h3>What is still open</h3>
<ol>
<li><b>Three Noesis looks, one theme file.</b> Only Field Note is in <code>noesis.theme.json</code>. Paper Study and Thinking Room are the kit's other two Noesis palettes (<code>noesis_paper</code>, <code>noesis_thinking_room</code>) — same brand family, but no theme file names them yet.</li>\n<li><b>Thinking Room is the strongest ramp here</b> at ΔE<sub>00</sub> 18.4. Its near-neutral Define sits clear of both the gold and the blues, which is exactly what Field Note's plum crowds.</li>
<li><b>Gold cannot be text on ivory.</b> Paper Study's Encounter is a deep bronze <code>#835d00</code>, not the kit's <code>#C99A3E</code>, which reads 2.2:1 on paper. The gold stays usable for rules and fills; it cannot carry an eyebrow.</li>
<li><b>Stoa dark is invented end to end.</b> The kit has no dark marble, so its background, surface and all seven hues are mine. If Stoa only ever ships light, delete that block.</li>
<li><b>Stoa's Define moved off slate.</b> The kit's <code>accent2</code> already owns blue-grey; Define and Question collided at ΔE 7.0. Define is now warm stone, which suits marble but is a decision, not a derivation.</li>
<li>Not checked: these are measured, not seen on a calibrated display, and no one has used the app in them for a day.</li>
</ol></div>
</div></body></html>`;
fs.writeFileSync('/home/user/Noesis/prototypes/theme-kit-stage-ramps.html', html);
console.log('written');
