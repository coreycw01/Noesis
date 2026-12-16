const fs = require('fs');
const { THEMES, SCREENS, S, N, st, vars, topbar, dock, r } = require('./pages.cjs');

const APP_CSS = `
.app{position:relative;background:var(--bg);color:var(--ink);font-family:var(--f-body);overflow:hidden;isolation:isolate;
  border:1px solid color-mix(in srgb,var(--line) 40%,transparent);border-radius:7px}
.app::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:5;opacity:.12;
  background:radial-gradient(ellipse at 50% 42%,transparent 54%,color-mix(in srgb,var(--bg) 70%,#000) 100%)}
.app[data-stars="on"]::before{content:"";position:absolute;inset:0;pointer-events:none;z-index:0;
  background-image:
    radial-gradient(1.4px 1.4px at 12% 18%, color-mix(in srgb,var(--accent) 85%,#fff) 50%, transparent 100%),
    radial-gradient(1px 1px at 31% 64%, color-mix(in srgb,var(--ink) 70%,transparent) 50%, transparent 100%),
    radial-gradient(1.6px 1.6px at 54% 12%, color-mix(in srgb,var(--accent2) 80%,#fff) 50%, transparent 100%),
    radial-gradient(1px 1px at 72% 41%, color-mix(in srgb,var(--ink) 55%,transparent) 50%, transparent 100%),
    radial-gradient(1.2px 1.2px at 88% 73%, color-mix(in srgb,var(--accent) 70%,#fff) 50%, transparent 100%),
    radial-gradient(1px 1px at 22% 87%, color-mix(in srgb,var(--ink) 45%,transparent) 50%, transparent 100%),
    radial-gradient(1.3px 1.3px at 64% 92%, color-mix(in srgb,var(--accent2) 60%,#fff) 50%, transparent 100%),
    radial-gradient(900px 420px at 78% -8%, color-mix(in srgb,var(--accent) 13%,transparent) 0%, transparent 70%);
  opacity:.75}
.bd2{--b:color-mix(in srgb,var(--line) calc(var(--bw)*100%),transparent)}
.tb{display:flex;align-items:center;gap:12px;padding:10px 16px;background:color-mix(in srgb,var(--surface) 55%,var(--bg));
  border-bottom:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*100%),transparent)}
.mk{width:26px;height:26px;border-radius:calc(var(--pill)*.006 + 5px);display:grid;place-items:center;background:var(--accent);
  color:var(--on-accent);font-family:var(--f-title);font-weight:700;font-size:15px;flex:none}
.wm{font-family:var(--f-title);font-size:18px;font-weight:600}
.crumb{font-size:11.5px;color:var(--muted);padding:3px 9px;border-radius:var(--pill);
  border:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*100%),transparent)}
.tb .sp{margin-left:auto}
.ib{width:27px;height:27px;border-radius:999px;display:grid;place-items:center;font-size:12px;color:var(--muted);
  border:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*100%),transparent)}
.ph{text-align:center;padding:26px 22px 18px}
.eb{font-size:10px;font-weight:600;letter-spacing:var(--track);text-transform:uppercase;color:var(--t,var(--stage-encounter));
  display:inline-flex;align-items:center;gap:7px}
.eb::before{content:"";width:14px;height:2px;background:currentColor}
.ph h2{font-family:var(--f-title);font-weight:600;font-size:31px;line-height:1.08;margin:9px 0 5px}
.ph .sub{color:var(--muted);font-size:13.5px;margin:0 auto;max-width:52ch}
.insts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;padding:0 16px 14px}
.inst{background:var(--surface);border:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*100%),transparent);
  border-radius:var(--rad);border-top:2px solid var(--t);padding:10px 11px 11px}
.inst .k{font-size:9px;font-weight:600;letter-spacing:var(--track);text-transform:uppercase;color:var(--muted)}
.inst .v{font-family:var(--f-title);font-size:25px;line-height:1.1;margin-top:4px;font-weight:600}
.inst .d{font-size:11px;color:var(--muted);margin-top:2px}
.inst .bar{height:3px;margin-top:8px;background:color-mix(in srgb,var(--line) 28%,transparent);border-radius:2px;overflow:hidden}
.inst .bar i{display:block;height:100%;background:var(--t)}
.grid2{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:12px;padding:0 16px 12px}
.grid2.wide-left{grid-template-columns:minmax(0,1.75fr) minmax(0,1fr)}
.grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:0 16px 12px}
.card{background:var(--surface);border:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*100%),transparent);
  border-radius:var(--rad);padding:13px 14px 14px;margin-bottom:12px}
.grid3 .card,.card.col{margin-bottom:0;border-top:2px solid var(--t)}
.card>header{display:flex;align-items:baseline;gap:9px;margin-bottom:10px}
.card>header .t{font-size:10px;font-weight:600;letter-spacing:var(--track);text-transform:uppercase;color:var(--muted)}
.card>header .more{margin-left:auto;font-size:11px;color:var(--accent2)}
.card .body{font-size:13.5px}
.note{font-size:11.5px;color:var(--muted);margin:10px 0 0}
.empty{font-size:12.5px;color:var(--muted);font-style:italic}
.rec{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-top:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*70%),transparent)}
.rec:first-of-type{border-top:0;padding-top:0}
.rec.tight{padding:7px 0}
.dot{width:8px;height:8px;border-radius:999px;background:var(--t);margin-top:5px;flex:none}
[data-kit="stoa"] .dot{border-radius:0;transform:rotate(45deg)}
.bd{min-width:0;flex:1}
.kind{font-size:9px;font-weight:600;letter-spacing:var(--track);text-transform:uppercase;color:var(--t)}
.ttl{font-family:var(--f-title);font-size:16.5px;font-weight:600;line-height:1.2;margin:2px 0 1px}
.ttl.sm{font-size:14.5px;margin-top:1px}.ttl.big{font-size:22px}
.meta{font-size:11.5px;color:var(--muted)}
.btn{font-size:10px;font-weight:600;letter-spacing:var(--track);text-transform:uppercase;font-family:var(--f-body);
  padding:5px 11px;border-radius:var(--pill);border:1px solid var(--t,var(--accent));color:var(--t,var(--accent));
  background:transparent;white-space:nowrap;flex:none;margin-top:2px;cursor:default}
.btn.solid{background:var(--accent);color:var(--on-accent);border-color:var(--accent)}
.card.col .btn{margin-top:9px}
.row{display:flex;gap:7px;margin-top:10px;flex-wrap:wrap}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{font-size:11px;padding:3px 9px;border-radius:var(--pill);border:1px solid color-mix(in srgb,var(--t) 55%,transparent);
  color:color-mix(in srgb,var(--t) 85%,var(--ink));background:color-mix(in srgb,var(--t) 13%,transparent)}
.status{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}
.status span{font-size:9px;font-weight:600;letter-spacing:var(--track);text-transform:uppercase;padding:4px 9px;border-radius:var(--pill)}
.s-ok{color:var(--good);background:color-mix(in srgb,var(--good) 14%,transparent);border:1px solid color-mix(in srgb,var(--good) 45%,transparent)}
.s-warn{color:var(--warn);background:color-mix(in srgb,var(--warn) 14%,transparent);border:1px solid color-mix(in srgb,var(--warn) 45%,transparent)}
.s-info{color:var(--accent2);background:color-mix(in srgb,var(--accent2) 14%,transparent);border:1px solid color-mix(in srgb,var(--accent2) 45%,transparent)}
.starter{border:1px dashed color-mix(in srgb,var(--line) calc(var(--bw)*130%),transparent);border-radius:var(--rad);
  padding:13px 14px;margin-bottom:12px;background:color-mix(in srgb,var(--accent) 7%,var(--bg))}
.starter q{font-family:var(--f-title);font-size:18px;line-height:1.3;display:block;font-weight:500;margin-top:8px}
.m{display:grid;grid-template-columns:92px 1fr 32px;gap:8px;align-items:center;font-size:11.5px;margin-bottom:7px}
.m>span:first-child{color:var(--muted)}.m b{font-family:var(--f-title);font-weight:600;text-align:right}
.m.wide{grid-template-columns:62px 1fr 34px;margin-top:8px}
.trk{height:6px;background:color-mix(in srgb,var(--line) 26%,transparent);border-radius:3px;overflow:hidden;display:block}
.trk.sm{height:4px;width:66px;flex:none}.trk.wide{height:7px;margin-top:5px}
.trk i{display:block;height:100%;background:var(--t,var(--accent))}
[data-kit="stoa"] .trk{border-radius:0}
.dockpad{height:74px}
.dock{position:absolute;left:50%;bottom:13px;transform:translateX(-50%);z-index:6;display:flex;align-items:center;gap:1px;
  padding:5px 7px;border-radius:var(--pill);background:color-mix(in srgb,var(--surface) 90%,var(--bg));
  border:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*140%),transparent);max-width:calc(100% - 24px);flex-wrap:wrap;justify-content:center}
.dock .st{display:inline-flex;align-items:center;gap:5px;padding:4px 8px;border-radius:var(--pill);font-size:11.5px;color:var(--muted);white-space:nowrap}
.dock .st i{width:8px;height:8px;border-radius:999px;border:2px solid var(--t)}
[data-kit="stoa"] .dock .st i{border-radius:0;transform:rotate(45deg)}
.dock .st.on{background:color-mix(in srgb,var(--t) 16%,transparent);color:var(--ink)}
.dock .st.on i{background:var(--t)}
.dock .sep{width:1px;height:16px;background:color-mix(in srgb,var(--line) 40%,transparent);margin:0 4px}
/* library */
.srchead{display:flex;gap:13px;align-items:flex-start}
.cover{width:58px;height:82px;flex:none;border-radius:calc(var(--pill)*.004 + 2px);background:linear-gradient(150deg,var(--t),color-mix(in srgb,var(--t) 45%,var(--surface)));
  border:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*100%),transparent)}
.ann{display:flex;gap:10px;padding:9px 0;border-top:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*70%),transparent)}
.ann:first-of-type{border-top:0;padding-top:0}
.ann .mark{width:3px;flex:none;background:var(--t);border-radius:2px}
.atext{font-size:13px;margin-top:2px;line-height:1.4}
/* positions */
.claimbar{display:flex;gap:16px;align-items:flex-start;margin:0 16px 12px;padding:13px 14px;background:var(--surface);
  border:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*100%),transparent);border-left:3px solid var(--t);border-radius:var(--rad)}
.claimbar>div:first-child{flex:1}
.dial{flex:0 0 190px;max-width:190px;text-align:right}
.dial .k{font-size:9px;font-weight:600;letter-spacing:var(--track);text-transform:uppercase;color:var(--muted)}
.dial .v{font-family:var(--f-title);font-size:27px;font-weight:600;line-height:1.1}
.dial .d{font-size:10.5px;color:var(--muted);margin-top:4px}
.dial .trk{--t:var(--stage-claim)}
.pt{display:flex;gap:8px;padding:7px 0;font-size:12.5px;line-height:1.4}
.pt .pd{width:5px;height:5px;border-radius:999px;background:var(--t);margin-top:6px;flex:none}
.pt p{margin:0}
.tst{display:flex;align-items:center;gap:8px;padding:6px 0;font-size:12.5px;border-top:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*60%),transparent)}
.tst:first-of-type{border-top:0}
.tst>span:first-child{flex:1;color:var(--muted)}
.tst .s-ok,.tst .s-warn,.tst .s-info{font-size:9px;font-weight:600;letter-spacing:var(--track);text-transform:uppercase;padding:3px 8px;border-radius:var(--pill)}
.tl{padding-top:2px}
.tli{display:flex;gap:10px;padding:8px 0;border-top:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*60%),transparent);font-size:12.5px;line-height:1.4}
.tli:first-child{border-top:0}
.tli .tld{width:9px;height:9px;border-radius:999px;border:2px solid var(--t);margin-top:4px;flex:none}
[data-kit="stoa"] .tli .tld{border-radius:0;transform:rotate(45deg)}
.tli b{font-family:var(--f-body);font-size:10px;font-weight:600;letter-spacing:var(--track);text-transform:uppercase;color:var(--muted);flex:none;width:52px;margin-top:2px}
.tli p{margin:2px 0 0}
.tl.big .tli{padding:11px 0}
/* atlas */
.canvas{margin:0 16px 12px;background:var(--canvas);border:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*100%),transparent);
  border-radius:var(--rad);padding:8px 10px 10px;color:var(--muted)}
.canvas svg{width:100%;max-width:820px;height:auto;display:block;margin:0 auto;font-family:var(--f-body)}
.cvlegend{display:flex;gap:16px;justify-content:center;margin-top:4px}
.lg{font-size:10px;color:var(--muted)}
.terr{display:flex;gap:9px;align-items:center;padding:8px 0;border-top:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*60%),transparent)}
.terr:first-of-type{border-top:0}
.terr .dot{margin-top:0}
/* works */
.sheet{background:color-mix(in srgb,var(--surface) 55%,#fff 0%);border:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*100%),transparent);
  border-radius:var(--rad);padding:14px 20px 20px;font-size:13.5px;line-height:1.62}
.sheettools{display:flex;gap:8px;align-items:center;margin:-2px -4px 12px;padding-bottom:9px;
  border-bottom:1px solid color-mix(in srgb,var(--line) calc(var(--bw)*70%),transparent)}
.sheettools span{font-size:9.5px;font-weight:600;letter-spacing:var(--track);text-transform:uppercase;color:var(--muted)}
.sheettools .sp{margin-left:auto}
.sheeth{font-family:var(--f-title);font-size:24px;font-weight:600;margin:0 0 10px;line-height:1.15}
.sheet p{margin:0 0 11px}
.hl{background:color-mix(in srgb,var(--accent) 38%,transparent);padding:0 2px}
.ghost{color:var(--muted);font-style:italic}
@media(max-width:860px){.grid2,.grid2.wide-left,.grid3,.insts{grid-template-columns:minmax(0,1fr)}}
`;

const screensFor = (t) => SCREENS.map(sc => `
<div class="screen" data-screen="${sc.id}">
  <p class="scr-label"><b>${sc.label}</b><span>${t.name}</span></p>
  <div class="app bd2" data-kit="${t.id.startsWith('stoa') ? 'stoa' : 'noesis'}"${t.stars ? ' data-stars="on"' : ''} style="${vars(t)}">
    ${topbar(sc.crumb)}
    ${sc.render()}
    <div class="dockpad"></div>
    ${dock(sc.dock)}
  </div>
</div>`).join('');

const themeCols = THEMES.map(t => `<div class="tcol" data-theme="${t.id}">${screensFor(t)}</div>`).join('\n');

const swatchRow = (t) => ['bg','surface','ink','accent','accent2','good','warn']
  .map(k => `<i style="background:${t.c[k]}"></i>`).join('');

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Noesis workspace · theme kit looks</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;600;700&family=Work+Sans:wght@400;500;600&family=Cormorant+Garamond:wght@500;600;700&family=EB+Garamond:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
*,*::before,*::after{box-sizing:border-box}
body{margin:0;background:#14131a;color:#e9e6df;font-family:"Work Sans",system-ui,sans-serif;font-size:14px;line-height:1.5}
.page{max-width:1700px;margin:0 auto;padding:28px 20px 70px}
h1{font-family:"Playfair Display",serif;font-weight:600;font-size:26px;margin:0 0 5px}
.lede{color:#9a93a8;max-width:84ch;margin:0 0 16px;font-size:13px}
code{font-family:"JetBrains Mono",monospace;font-size:11.5px;background:#262231;color:#ded6ee;padding:1px 5px;border-radius:3px}
.chrome-bar{position:sticky;top:0;z-index:40;background:#14131aee;backdrop-filter:blur(8px);padding:11px 0 12px;margin-bottom:4px;border-bottom:1px solid #2a2635}
.grp{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin-bottom:7px}
.grp>em{font-style:normal;font-size:9.5px;letter-spacing:.14em;text-transform:uppercase;color:#7d7690;font-family:"JetBrains Mono",monospace;width:58px;flex:none}
button{font:inherit;cursor:pointer;background:#221f2b;color:#cfc9dd;border:1px solid #38334a;border-radius:7px;padding:6px 11px;font-size:12.5px;display:inline-flex;align-items:center;gap:8px}
button[aria-pressed="true"]{background:#cfc9dd;color:#1a1822;border-color:#cfc9dd}
button .sws{display:inline-flex;gap:2px}
button .sws i{width:7px;height:13px;border-radius:1px;display:block;border:1px solid rgba(0,0,0,.25)}
button small{opacity:.62;font-size:11px}
.tcol{display:none}.tcol.on{display:block}
.wrap.compare .tcol{display:block}
.wrap.compare{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;align-items:start}
.wrap.compare .scr-label span{display:none}
.screen{margin-bottom:26px}
.screen[hidden]{display:none}
.scr-label{display:flex;align-items:baseline;gap:9px;margin:0 0 8px}
.scr-label b{font-family:"Playfair Display",serif;font-size:16px;font-weight:600}
.scr-label span{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#837d93;font-family:"JetBrains Mono",monospace}
footer{margin-top:30px;border-top:1px solid #2c2838;padding-top:16px;color:#948da4;font-size:12.5px;max-width:94ch}
footer b{color:#d5cee4}
footer p{margin:0 0 9px}
${APP_CSS}
</style></head><body><div class="page">
<h1>Noesis workspace · four theme-kit looks</h1>
<p class="lede">Six screens, each rendered with colours and type read straight from the kit. Three Noesis looks
(<code>noesis</code>, <code>noesis_paper</code>, <code>noesis_thinking_room</code>) and <code>marble</code> for Stoa.
Stage hues come from <code>prototypes/theme-kit-stage-ramps.css</code>, not invented per screen.
Nothing under <code>src/</code> is wired to this.</p>

<div class="chrome-bar">
  <div class="grp"><em>Look</em>
    ${THEMES.map((t,i)=>`<button class="tbtn" data-t="${t.id}" aria-pressed="${t.id==='noesis-night'}">
      <span class="sws">${swatchRow(t)}</span>${t.name} <small>${t.sub}</small></button>`).join('')}
    <button id="cmp" aria-pressed="false">Compare all four</button>
  </div>
  <div class="grp"><em>Screen</em>
    <button class="sbtn" data-s="all" aria-pressed="true">All six</button>
    ${SCREENS.map(s=>`<button class="sbtn" data-s="${s.id}" aria-pressed="false">${s.label}</button>`).join('')}
  </div>
</div>

<div class="wrap" id="wrap">
${themeCols}
</div>

<footer>
<p><b>One system, two expressions — not two brands.</b> What stays the same is the bones: the grid, the type
scale, the seven-stage colour logic, purple as the thinking colour, and marble as the material. What changes is
the light and the ornament. Noesis is marble at night — cool grey stone, lilac, a sparse star field. Stoa is
marble in daylight — the same stone, square corners, classical type, hard ink rules, no stars.</p>
<p><b>Purple is the figure, never the ground.</b> That is the rule that fixes what went wrong with the plum look:
there, purple was the field, the surface and the accent at once. Here the ground is stone in both expressions and
purple only marks the things you act on — accent, Review, links. The ink itself carries a purple cast
(<code>#211927</code> by day) so the brand is present without being loud.</p>
<p><b>On the two marks.</b> Book-and-star and the interlocking-book N are not two identities, they are two jobs.
One mark leads everywhere — product, favicon, app icon — and the other is a secondary for editorial and print
lockups, in the same palette and type. Two peer identities for one product splits recognition and doubles the
upkeep; a master mark with a secondary does not. The star is the stronger lead: it survives 16px, it carries the
wonder, and it is already the app icon. An interlocking monogram muddies at small sizes.</p>
<p><b>Not done:</b> the star field is CSS, not the real mark; Stoa night is invented (the kit has no dark marble);
nothing here is wired to real data; and none of it has been used for a working day. Contrast is measured, not
judged on a calibrated display.</p>
</footer>
</div>
<script>
const wrap = document.getElementById('wrap');
const tbtns = [...document.querySelectorAll('.tbtn')];
const sbtns = [...document.querySelectorAll('.sbtn')];
const cmp = document.getElementById('cmp');
let theme = 'noesis-night', screen = 'all', compare = false;
function paint(){
  wrap.classList.toggle('compare', compare);
  [...wrap.children].forEach(c => c.classList.toggle('on', compare || c.dataset.theme === theme));
  wrap.querySelectorAll('.screen').forEach(s => { s.hidden = screen !== 'all' && s.dataset.screen !== screen; });
  tbtns.forEach(b => b.setAttribute('aria-pressed', String(!compare && b.dataset.t === theme)));
  sbtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === screen)));
  cmp.setAttribute('aria-pressed', String(compare));
}
tbtns.forEach(b => b.addEventListener('click', () => { theme = b.dataset.t; compare = false; paint(); }));
sbtns.forEach(b => b.addEventListener('click', () => { screen = b.dataset.s; paint(); }));
cmp.addEventListener('click', () => { compare = !compare; if (compare) screen = screen === 'all' ? 'desk' : screen; paint(); });
paint();
</script>
</body></html>`;
fs.writeFileSync('/home/user/Noesis/prototypes/theme-kit-workspace-mockup.html', html);
console.log('written', (html.length/1024).toFixed(0)+'KB');
