const fs = require('fs');
const r = require('./ramps.json');
const S = ['encounter','outline','examine','claim','act','integrate','more'];
const N = { encounter:'Encounter', outline:'Define', examine:'Question', claim:'Claim', act:'Enact', integrate:'Review', more:'Express' };

/* ---- the four looks. Colours are the kit palettes verbatim. ---- */
const THEMES = [
  { id:'noesis-day', ramp:'noesis-marble-light', name:'Noesis · day', sub:'warm-lit marble, purple figure',
    c:{bg:'#F2EFE8',surface:'#E6E2D9',ink:'#211927',muted:'#5E5266',accent:'#674482',accent2:'#C99A3E',good:'#3F7A55',warn:'#B2452A',line:'#302339'},
    onAccent:'#F2EFE8', title:"'Playfair Display', Georgia, serif", body:"'Work Sans', system-ui, sans-serif",
    rad:'14px', pill:'999px', border:.22, track:'.08em', canvas:'#E6E2D9', stars:false },
  { id:'noesis-night', ramp:'noesis-marble-dark', name:'Noesis · night', sub:'cool grey marble, lilac, star field',
    c:{bg:'#1D1F24',surface:'#282B31',ink:'#E9E7E2',muted:'#9BA0A8',accent:'#B99BD4',accent2:'#E9BA72',good:'#9DDEAE',warn:'#EE926D',line:'#454B55'},
    onAccent:'#1D1F24', title:"'Playfair Display', Georgia, serif", body:"'Work Sans', system-ui, sans-serif",
    rad:'14px', pill:'999px', border:.70, track:'.08em', canvas:'#15171B', stars:true },
  { id:'stoa-day', ramp:'stoa-family-light', name:'Stoa · day', sub:'marble, classical form, purple accent',
    c:{bg:'#F2F0EC',surface:'#E4E1DA',ink:'#1D1F24',muted:'#6E6B66',accent:'#674482',accent2:'#3C5A73',good:'#5E7D5A',warn:'#8C2F39',line:'#1D1F24'},
    onAccent:'#F2F0EC', title:"'Cormorant Garamond', Garamond, serif", body:"'EB Garamond', Garamond, serif",
    rad:'2px', pill:'2px', border:.22, track:'.10em', canvas:'#DCD8D0', stars:false },
  { id:'stoa-night', ramp:'stoa-dark', name:'Stoa · night', sub:'dark marble, classical form',
    c:{bg:'#1D1F24',surface:'#282B31',ink:'#E8E5DE',muted:'#9A968F',accent:'#A98BC8',accent2:'#6E9BBF',good:'#8FB38B',warn:'#C97C7F',line:'#4A4F57'},
    onAccent:'#1D1F24', title:"'Cormorant Garamond', Garamond, serif", body:"'EB Garamond', Garamond, serif",
    rad:'2px', pill:'2px', border:.60, track:'.10em', canvas:'#15171B', stars:false },
];

const st = (t, s) => r[t.ramp].stages[s].hex;

function vars(t) {
  const q = S.map(s => `--stage-${s}:${st(t,s)};`).join('');
  return `${q}--bg:${t.c.bg};--surface:${t.c.surface};--ink:${t.c.ink};--muted:${t.c.muted};--accent:${t.c.accent};`
    + `--accent2:${t.c.accent2};--good:${t.c.good};--warn:${t.c.warn};--line:${t.c.line};--on-accent:${t.onAccent};`
    + `--rad:${t.rad};--pill:${t.pill};--bw:${t.border};--track:${t.track};--canvas:${t.canvas};`
    + `--f-title:${t.title};--f-body:${t.body};--stars:${t.stars ? 1 : 0};`;
}

/* ---------- shared bits ---------- */
const head = (t, tone, eyebrow, title, sub) => `
<div class="ph" style="--t:var(--stage-${tone})">
  <div class="eb">${eyebrow}</div><h2>${title}</h2><p class="sub">${sub}</p>
</div>`;

const dock = (active) => `<div class="dock">
  <span class="st${active==='home'?' on':''}" style="--t:var(--stage-encounter)"><i></i>My Desk</span><span class="sep"></span>
  ${S.map(s=>`<span class="st${active===s?' on':''}" style="--t:var(--stage-${s})"><i></i>${N[s]}</span>`).join('')}
</div>`;

const topbar = (crumb) => `<div class="tb">
  <div class="mk">N</div><div class="wm">Noesis</div>
  <div class="crumb">${crumb}</div><div class="sp"></div>
  <div class="ib">⌕</div><div class="ib">◐</div></div>`;

/* ---------- the six screens ---------- */
function deskScreen() { return `
${head(null,'encounter','My Desk','What deserves attention now','Four sources in motion, two positions short of grounds, and a practice not logged since Thursday.')}
<div class="insts">
  ${[['encounter','Annotations to process',12,'from 3 sources',62],['examine','Open inquiries',5,'2 with no evidence',40],
     ['claim','Positions needing grounds',2,'confidence mismatch',28],['act','Active practices',4,'1 missed today',75]]
    .map(([s,k,v,d,w])=>`<div class="inst" style="--t:var(--stage-${s})"><div class="k">${k}</div><div class="v">${v}</div><div class="d">${d}</div><div class="bar"><i style="width:${w}%"></i></div></div>`).join('')}
</div>
<div class="grid2">
 <div>
  <div class="starter"><div class="eb" style="--t:var(--accent)">Start with a thought</div>
   <q>If freedom is the condition and not the reward, what does a practice owe to a day that goes badly?</q>
   <div class="row"><button class="btn solid">Think on this</button><button class="btn" style="--t:var(--muted)">Open as inquiry</button></div></div>
  <div class="card"><header><span class="t">In the middle of</span><span class="more">Workspace at a glance →</span></header>
   ${[['encounter','Source · Consuming','The Myth of Sisyphus','Camus · 7 annotations · opened 2 days ago','Open source'],
      ['examine','Inquiry · Examining','Can a self be honest with itself?','3 of 6 unknowns answered · 2 sources','Investigate'],
      ['claim','Position · Contested','Responsibility precedes meaning','confidence 0.74 · grounds 2 · objections 3','Build grounds'],
      ['act','Practice · Missed today','Evening review, ten minutes','streak 11 days · last logged Thursday','Log today']]
     .map(([s,k,ttl,m,b])=>`<div class="rec" style="--t:var(--stage-${s})"><span class="dot"></span><div class="bd">
       <div class="kind">${k}</div><div class="ttl">${ttl}</div><div class="meta">${m}</div></div>
       <button class="btn" style="--t:var(--stage-${s})">${b}</button></div>`).join('')}
  </div></div>
 <div>
  <div class="card"><header><span class="t">Measured judgment</span></header>
   ${[['claim','Self-mastery',78],['examine','Meaning',54],['act','Practice',66],['more','Community',21]]
     .map(([s,l,v])=>`<div class="m" style="--t:var(--stage-${s})"><span>${l}</span><span class="trk"><i style="width:${v}%"></i></span><b>${v}</b></div>`).join('')}
   <p class="note">Community and accountability remain less developed than the self-mastery themes.</p></div>
  <div class="card"><header><span class="t">AI suggestion</span></header>
   <div class="body">Three of your positions lean on the same two sources. Reading one counter-source would move <em>Responsibility precedes meaning</em> off a single foundation.</div>
   <div class="row"><button class="btn solid">Explore</button><button class="btn" style="--t:var(--muted)">Dismiss</button></div></div>
  <div class="card"><header><span class="t">Concepts to define</span></header>
   <div class="chips">${['Authenticity','Accountability','Equanimity','Attention'].map(c=>`<span class="chip" style="--t:var(--stage-outline)">${c}</span>`).join('')}</div></div>
 </div></div>`; }

function libraryScreen() { return `
${head(null,'encounter','Library · Encounter','The Myth of Sisyphus','An active reading desk: capture, annotate, extract claims, then reflect.')}
<div class="grid2">
 <div>
  <div class="card reading" style="--t:var(--stage-encounter)">
   <div class="srchead"><div class="cover"></div><div>
     <div class="kind">Source · Essay · Consuming</div><div class="ttl big">The Myth of Sisyphus</div>
     <div class="meta">Albert Camus · 1942 · 212 pages</div>
     <div class="m wide"><span>Progress</span><span class="trk"><i style="width:68%"></i></span><b>68%</b></div>
   </div></div>
   <div class="status"><span class="s-ok">7 annotations</span><span class="s-info">3 claims pulled</span><span class="s-warn">No reflection yet</span></div>
  </div>
  <div class="card"><header><span class="t">Annotations</span><span class="more">Process all →</span></header>
   ${[['Highlight','p. 51','“One must imagine Sisyphus happy.”','encounter'],
      ['Claim','p. 54','Revolt is the only coherent response to absurdity.','claim'],
      ['Question','p. 63','Does revolt require an audience to mean anything?','examine'],
      ['Note','p. 78','Compare with Frankl — meaning found vs meaning refused.','outline']]
     .map(([k,p,txt,s])=>`<div class="ann" style="--t:var(--stage-${s})"><span class="mark"></span><div class="bd">
       <div class="kind">${k} · ${p}</div><div class="atext">${txt}</div></div></div>`).join('')}
  </div></div>
 <div>
  <div class="card"><header><span class="t">Concepts here</span></header>
   <div class="chips">${['Absurdity','Revolt','Freedom','Suicide','Hope'].map(c=>`<span class="chip" style="--t:var(--stage-outline)">${c}</span>`).join('')}</div></div>
  <div class="card"><header><span class="t">Feeds into</span></header>
   ${[['claim','Position','Responsibility precedes meaning'],['examine','Inquiry','Can a self be honest with itself?'],['more','Work','Essay — On carrying on']]
     .map(([s,k,ttl])=>`<div class="rec tight" style="--t:var(--stage-${s})"><span class="dot"></span><div class="bd">
       <div class="kind">${k}</div><div class="ttl sm">${ttl}</div></div></div>`).join('')}</div>
  <div class="card"><header><span class="t">Reflection</span></header>
   <div class="empty">Nothing written yet. A finished source without reflection is the most common gap in this workspace.</div>
   <div class="row"><button class="btn solid">Write a response</button></div></div>
 </div></div>`; }

function positionsScreen() { return `
${head(null,'claim','Positions · Claim','Responsibility precedes meaning','A belief workbench: grounds, counterpositions, stress tests, and the history of the claim.')}
<div class="claimbar" style="--t:var(--stage-claim)">
  <div><div class="kind">Position · Contested</div><div class="ttl big">Responsibility precedes meaning</div></div>
  <div class="dial"><div class="k">Confidence</div><div class="v">0.74</div>
    <div class="trk wide"><i style="width:74%"></i></div><div class="d">held since Mar · revised twice</div></div>
</div>
<div class="grid3">
  <div class="card col" style="--t:var(--good)"><header><span class="t">Grounds · 2</span></header>
    ${['Camus, The Myth of Sisyphus — revolt precedes any assigned meaning.','Lived test: the evening review held through a month with no felt purpose.']
      .map(x=>`<div class="pt"><span class="pd"></span><p>${x}</p></div>`).join('')}
    <button class="btn" style="--t:var(--good)">Add ground</button></div>
  <div class="card col" style="--t:var(--warn)"><header><span class="t">Counterpositions · 3</span></header>
    ${['Frankl: meaning is discovered, and responsibility follows from it.','A duty with no why is obedience, not responsibility.','Two of three grounds trace to one author.']
      .map(x=>`<div class="pt"><span class="pd"></span><p>${x}</p></div>`).join('')}
    <button class="btn" style="--t:var(--warn)">Add objection</button></div>
  <div class="card col" style="--t:var(--stage-act)"><header><span class="t">Stress tests</span></header>
    ${[['Steelman','passed','ok'],['Source diversity','failed','warn'],['Reversal test','not run','info']]
      .map(([k,v,c])=>`<div class="tst"><span>${k}</span><span class="s-${c}">${v}</span></div>`).join('')}
    <button class="btn" style="--t:var(--stage-act)">Run a test</button></div>
</div>
<div class="card"><header><span class="t">Belief biography</span></header>
  <div class="tl">${[['Mar','Stated after a first reading of Camus','encounter'],['Jun','Revised — narrowed from “all meaning” to “assigned meaning”','integrate'],
    ['Oct','Challenged by Frankl; confidence dropped 0.86 → 0.74','warn-stage'],['Dec','Two objections still unanswered','claim']]
    .map(([d,txt,s])=>`<div class="tli" style="--t:var(--stage-${s==='warn-stage'?'claim':s})"><span class="tld"></span><b>${d}</b><p>${txt}</p></div>`).join('')}</div>
</div>`; }

function atlasScreen() { return `
${head(null,'more','Atlas · Express','The shape of the whole','Region and relationship maps: where the thinking is dense, where it is thin, and what leans on what.')}
<div class="canvas">
  <svg viewBox="0 0 760 300" preserveAspectRatio="xMidYMid meet">
    <g stroke="currentColor" opacity=".35" stroke-width="1.2">
      <line x1="150" y1="90" x2="330" y2="60"/><line x1="330" y1="60" x2="520" y2="110"/>
      <line x1="150" y1="90" x2="250" y2="200"/><line x1="250" y1="200" x2="430" y2="225"/>
      <line x1="430" y1="225" x2="520" y2="110"/><line x1="330" y1="60" x2="430" y2="225"/>
      <line x1="520" y1="110" x2="650" y2="190" stroke-dasharray="4 4"/>
    </g>
    ${[[150,90,30,'encounter','Sources'],[330,60,26,'outline','Concepts'],[520,110,32,'claim','Positions'],
       [250,200,22,'examine','Inquiries'],[430,225,24,'act','Practices'],[650,190,13,'more','Community']]
      .map(([x,y,rr,s,l])=>`<g><circle cx="${x}" cy="${y}" r="${rr}" fill="var(--stage-${s})" opacity=".82"/>
        <text x="${x}" y="${y+rr+15}" text-anchor="middle" fill="currentColor" font-size="11" opacity=".78">${l}</text></g>`).join('')}
  </svg>
  <div class="cvlegend"><span class="lg">Solid — supported by</span><span class="lg dash">Dashed — asserted, unsupported</span></div>
</div>
<div class="grid2">
  <div class="card"><header><span class="t">Territories</span></header>
    ${[['claim','Self-mastery','dense · 14 records',88],['examine','Meaning','active · 9 records',62],
       ['act','Practice','steady · 11 records',70],['more','Community','thin · 2 records',18]]
      .map(([s,l,d,w])=>`<div class="terr" style="--t:var(--stage-${s})"><span class="dot"></span>
        <div class="bd"><div class="ttl sm">${l}</div><div class="meta">${d}</div></div>
        <span class="trk sm"><i style="width:${w}%"></i></span></div>`).join('')}</div>
  <div class="card"><header><span class="t">Tensions</span></header>
    ${['Positions outnumber the inquiries that produced them, 3 to 1.',
       'One author supplies the grounds for three separate positions.',
       'Community is asserted in two positions and practised in none.']
      .map(x=>`<div class="pt" style="--t:var(--warn)"><span class="pd"></span><p>${x}</p></div>`).join('')}</div>
</div>`; }

function worksScreen() { return `
${head(null,'more','Works · Express','On carrying on','A creation studio: the draft, what it draws on, and what it is still missing.')}
<div class="grid2 wide-left">
 <div class="sheet">
   <div class="sheettools">${['Essay','Draft 3','2,140 words'].map(x=>`<span>${x}</span>`).join('')}<span class="sp"></span><button class="btn solid">Continue</button></div>
   <h3 class="sheeth">On carrying on</h3>
   <p>There is a particular kind of morning that arrives without argument. Nothing has gone wrong, and nothing is owed. The question is not whether the day has meaning but whether the next hour has a shape.</p>
   <p>Camus answers this by refusing the question. <span class="hl">One must imagine Sisyphus happy</span> is not consolation; it is a refusal to let the absence of an answer become an excuse.</p>
   <p class="ghost">The counter-case — that responsibility without a why is only obedience — is still unanswered here. Two paragraphs, at least, before this holds.</p>
 </div>
 <div>
  <div class="card"><header><span class="t">Draws on</span></header>
   ${[['encounter','Source','The Myth of Sisyphus'],['claim','Position','Responsibility precedes meaning'],
      ['outline','Concept','Absurdity'],['act','Practice','Evening review']]
     .map(([s,k,ttl])=>`<div class="rec tight" style="--t:var(--stage-${s})"><span class="dot"></span><div class="bd">
       <div class="kind">${k}</div><div class="ttl sm">${ttl}</div></div></div>`).join('')}</div>
  <div class="card"><header><span class="t">Still missing</span></header>
   <div class="status"><span class="s-warn">Counter-case unanswered</span><span class="s-info">One source only</span></div>
   <p class="note">The draft states a position it has not yet earned. Two objections in Positions are unanswered.</p></div>
 </div></div>`; }

function evolutionScreen() { return `
${head(null,'integrate','Evolution · Review','What changed, and when','A time-lapse of thought: every event that moved a concept, inquiry, position, work or practice.')}
<div class="insts">
  ${[['integrate','Events this season',34,'up from 21',80],['claim','Positions revised',5,'2 reversed',45],
     ['outline','Concepts sharpened',9,'3 still vague',60],['act','Practices held',4,'1 lapsed',72]]
    .map(([s,k,v,d,w])=>`<div class="inst" style="--t:var(--stage-${s})"><div class="k">${k}</div><div class="v">${v}</div><div class="d">${d}</div><div class="bar"><i style="width:${w}%"></i></div></div>`).join('')}
</div>
<div class="card"><header><span class="t">Thinking events</span><span class="more">Filter by stage →</span></header>
 <div class="tl big">${[
   ['Dec 11','claim','Position challenged','Frankl counter-case lowered confidence on <em>Responsibility precedes meaning</em> from 0.86 to 0.74.'],
   ['Dec 04','encounter','Source finished','<em>The Myth of Sisyphus</em> reached the end without a reflection.'],
   ['Nov 28','outline','Concept expanded','<em>Absurdity</em> gained a distinction from <em>Meaninglessness</em>.'],
   ['Nov 19','act','Practice lapsed','Evening review missed four days; streak reset from 23.'],
   ['Nov 06','integrate','Season reviewed','Practice named as the season; Community marked as the open gap.']]
   .map(([d,s,k,txt])=>`<div class="tli" style="--t:var(--stage-${s})"><span class="tld"></span>
     <b>${d}</b><div><div class="kind">${k}</div><p>${txt}</p></div></div>`).join('')}</div>
</div>`; }

const SCREENS = [
  { id:'desk',       label:'My Desk',    crumb:'My Desk',                 dock:'home',      render: deskScreen },
  { id:'library',    label:'Library',    crumb:'Library · The Myth of Sisyphus', dock:'encounter', render: libraryScreen },
  { id:'positions',  label:'Positions',  crumb:'Positions · Responsibility precedes meaning', dock:'claim', render: positionsScreen },
  { id:'atlas',      label:'Atlas',      crumb:'Atlas',                   dock:'more',      render: atlasScreen },
  { id:'works',      label:'Works',      crumb:'Works · On carrying on',  dock:'more',      render: worksScreen },
  { id:'evolution',  label:'Evolution',  crumb:'Evolution',               dock:'integrate', render: evolutionScreen },
];
module.exports = { THEMES, SCREENS, S, N, st, vars, topbar, dock, r };
