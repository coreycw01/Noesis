/**
 * Card-material specimen.
 *
 * Corey's note: the cards are fine structurally, the top colour strip is
 * generic, and the app "doesn't feel like an experience". So this page
 * changes nothing about layout, markup shape or function. Every treatment
 * below is background, border, box-shadow, a pseudo-element or a sub-degree
 * transform on the card box that already exists.
 *
 * The vocabulary is not invented. The app already has it, quarantined in the
 * Context Desk (.noesis-desk, .noesis-drawer, .noesis-folder) and the game
 * cards (.noesis-gcard, with --tilt). This promotes that language to the
 * ordinary record card.
 */
const fs = require('fs');
const path = require('path');
const R = require('./ramps.json');

const OUT = path.join(__dirname, '..', '..', 'prototypes', 'card-materials.html');

// ---------------------------------------------------------------- themes
const THEMES = [
  {
    id: 'noesis-night', name: 'Noesis · night', ramp: 'noesis-marble-dark',
    bg: '#1D1F24', card: '#282B31', line: '#3A3E46', ink: '#E9E7E2', muted: '#9BA0A8',
    accent: '#B99BD4', rule: '#4A4F58', shade: '0,0,0', stars: true, mat: 'on',
    radius: '14px', title: "'Playfair Display', Georgia, serif", body: "'Work Sans', system-ui, sans-serif",
    mark: 'star',
  },
  {
    id: 'noesis-day', name: 'Noesis · day', ramp: 'noesis-marble-light',
    bg: '#F2EFE8', card: '#FBFAF6', line: '#DCD8CE', ink: '#211927', muted: '#5E5266',
    accent: '#674482', rule: '#CFC9BC', shade: '40,32,20', stars: false, mat: 'on',
    radius: '14px', title: "'Playfair Display', Georgia, serif", body: "'Work Sans', system-ui, sans-serif",
    mark: 'star',
  },
  {
    id: 'stoa-day', name: 'Stoa · day', ramp: 'stoa-family-light',
    bg: '#F2F0EC', card: '#FAF9F6', line: '#1D1F24', ink: '#1D1F24', muted: '#6E6B66',
    accent: '#674482', rule: '#CBC8C1', shade: '29,31,36', stars: false, mat: 'off',
    radius: '2px', title: "'Cormorant Garamond', serif", body: "'EB Garamond', serif",
    mark: 'word',
  },
  {
    id: 'stoa-night', name: 'Stoa · night', ramp: 'stoa-dark',
    bg: '#1D1F24', card: '#24272D', line: '#5A5E66', ink: '#E8E5DE', muted: '#9A968F',
    accent: '#B99BD4', rule: '#464A52', shade: '0,0,0', stars: false, mat: 'off',
    radius: '2px', title: "'Cormorant Garamond', serif", body: "'EB Garamond', serif",
    mark: 'word',
  },
];

const stageVars = (key) => {
  const s = R[key].stages;
  return Object.entries(s).map(([k, v]) => `--stage-${k}:${v.hsl}`).join(';');
};

// Only single quotes inside style attributes. A double quote silently
// truncates the attribute and drops every custom property after it.
const vars = (t) => [
  stageVars(t.ramp),
  `--bg:${t.bg}`, `--card:${t.card}`, `--line:${t.line}`, `--ink:${t.ink}`,
  `--muted:${t.muted}`, `--accent:${t.accent}`, `--rule:${t.rule}`,
  `--shade:${t.shade}`, `--radius:${t.radius}`,
  `--f-title:${t.title}`, `--f-body:${t.body}`,
].join(';');

// ---------------------------------------------------------------- marks
const STAR = `<svg class="mark-star" viewBox="0 0 64 64" aria-hidden="true">
  <path fill="currentColor" d="M32 9c1.6 6.9 4.2 9.5 11 11-6.8 1.6-9.4 4.2-11 11-1.5-6.8-4.1-9.4-11-11 6.9-1.5 9.5-4.1 11-11Z"/>
  <path fill="currentColor" opacity=".72" d="M11 34c7.5-1.6 14.1.6 19 5.7V54c-5.8-4.4-12-5.9-19-4.5V34Zm42 0c-7.5-1.6-14.1.6-19 5.7V54c5.8-4.4 12-5.9 19-4.5V34Z"/>
</svg>`;

// The approved unified wordmark (Brand Assets, Dec 14): interlocking-book N,
// Playfair letterforms, four-point star as the dot over the i. Its ink is
// hardcoded plum #342243, which vanishes on a dark ground, so ink becomes
// currentColor and the star takes the accent. Book pages keep their paper
// colour; on night they read as lit pages, which is the point.
// Ids are suffixed per instance: the mark uses <use href="#left-book">, and
// two inlined copies would otherwise share an id.
const WORD_SRC = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'noesis-wordmark.svg'), 'utf8');
let wordN = 0;
const WORD = () => {
  const k = 'wm' + (++wordN);
  return '<span class="mark-word">' + WORD_SRC
    .replace(/<\?xml[^>]*>/, '')
    .replace(/fill="#342243"/g, 'fill="currentColor"')
    .replace(/stroke="#342243"/g, 'stroke="currentColor"')
    .replace(/fill="#8968A1"/g, 'class="wm-star"')
    .replace(/id="left-book"/g, `id="${k}-book"`)
    .replace(/#left-book/g, `#${k}-book`)
    .replace(/id="interlocking-covers"/g, `id="${k}-covers"`)
    .replace(/id="wordmark-letterforms"/g, `id="${k}-letters"`) + '</span>';
};

const brand = (t) => `<div class="brand">${t.mark === 'star' ? STAR + '<span class="brand__name">Noesis</span>' : WORD()}</div>`;

// ---------------------------------------------------------------- cards
const tag = (tone, txt) => `<span class="tag" data-t="${tone}">${txt}</span>`;
const meta = (txt) => `<div class="meta">${txt}</div>`;

/** The baseline: what ships today. Top wash + 3px coloured top border. */
const baselineCard = () => `
<article class="c c--today" style="--tint:hsl(var(--stage-claim))">
  <div class="c__strip"></div>
  <div class="c__in">
    ${tag('claim', 'Position')}
    <h3>Testimony is a basic source of knowledge</h3>
    <p>Held since March. Revised twice after the Lackey objection.</p>
    ${meta('confidence 0.72 · 3 challenges open')}
  </div>
</article>`;

/** 1. Ruled leaf — a page out of a notebook. Ruling is what makes the margin
 *  rule read as a margin and not as a status strip. They ship together. */
const ruledCard = () => `
<article class="c c--ruled" style="--tint:hsl(var(--stage-examine))">
  <div class="c__in">
    ${tag('examine', 'Inquiry')}
    <h3>Can testimony transmit warrant it never had?</h3>
    <p>Opened against the reductionist account. Two positions depend on how this resolves.</p>
    ${meta('7 notes · last worked Tuesday')}
  </div>
</article>`;

/** 2. Pinned slip — for things you put on the board on purpose. Sub-degree
 *  tilt, pin head in the kind colour, shadow tight at the pin and loose at
 *  the far corner, because that is where the paper lifts. */
const pinnedCard = (tilt, tone, label, title, body, m) => `
<article class="c c--pinned" style="--tint:hsl(var(--stage-${tone}));--tilt:${tilt}deg">
  <div class="c__in">
    ${tag(tone, label)}
    <h3>${title}</h3>
    <p>${body}</p>
    ${meta(m)}
  </div>
</article>`;

/** 3. Laid sheet — two sheets offset behind the card. A position with
 *  revisions is literally a stack; the shape says so without a badge. */
const stackCard = () => `
<article class="c c--stack" style="--tint:hsl(var(--stage-claim))">
  <div class="c__in">
    ${tag('claim', 'Position')}
    <h3>Testimony is a basic source of knowledge</h3>
    <p>Held since March. Revised twice after the Lackey objection.</p>
    ${meta('confidence 0.72 · 3 challenges open')}
  </div>
</article>`;

/** 4. Card stock — heavier board, for the things you pick up and run.
 *  Lifts on hover only; at rest it is flat, so a list of them still scans. */
const stockCard = () => `
<article class="c c--stock" style="--tint:hsl(var(--stage-act))">
  <div class="c__in">
    ${tag('act', 'Practice')}
    <h3>Steelman before you object</h3>
    <p>Run against any position carrying an open challenge.</p>
    ${meta('say/do 0.81 · 12-day streak')}
  </div>
</article>`;

const specimen = (title, note, inner) => `
<section class="spec">
  <h4 class="spec__h">${title}</h4>
  <p class="spec__n">${note}</p>
  <div class="spec__b">${inner}</div>
</section>`;

const deskStrip = () => `
<div class="desk is-arriving">
  ${pinnedCard(-0.6, 'examine', 'Inquiry', 'Can testimony transmit warrant it never had?', 'Two positions depend on how this resolves.', 'pinned Monday')}
  ${pinnedCard(0.45, 'encounter', 'Encounter', 'Lackey, <i>Learning from Words</i>, ch. 4', 'Marked three passages against the basic-source claim.', 'pinned Monday')}
  ${pinnedCard(-0.3, 'claim', 'Position', 'Testimony is a basic source', 'Revised twice. Confidence slipping.', 'pinned last week')}
</div>`;

/** Marks of use. The same card at three ages. Paper you worked today is
 *  warm, lifted, dog-eared at the corner where you last turned it. Paper
 *  nobody has touched in months has gone cool and flat. Nothing else in the
 *  app tells you, at a glance and without a number, what you have been
 *  living with and what you have left. This is the one treatment that needs
 *  something beyond CSS: one data attribute per card, computed from the
 *  record's own updatedAt. No markup restructuring. */
const handledCard = (age, when) => `
<article class="c c--handled" data-handled="${age}" style="--tint:hsl(var(--stage-claim))">
  <div class="c__in">
    ${tag('claim', 'Position')}
    <h3>Testimony is a basic source of knowledge</h3>
    <p>Held since March.</p>
    ${meta(when)}
  </div>
</article>`;

const page = (t) => `
<div class="screen" data-mat="${t.mat}" data-stars="${t.stars ? 'on' : 'off'}" style="${vars(t)}">
  <div class="sheet">
    <header class="top">
      ${brand(t)}
      <div class="top__r"><span class="dot"></span><span class="dot"></span></div>
    </header>

    ${specimen('What ships today', 'Top wash fading to transparent, plus a 3px coloured top border on praxis cards. The colour is doing all the work and it is the one convention every tool uses.', baselineCard())}

    ${specimen('1 · Ruled leaf — inquiries, annotations', 'Faint ruling on the card surface with a margin rule in the kind colour. The ruling is load-bearing: without it the margin rule is just the top strip turned sideways.', ruledCard())}

    ${specimen('2 · Pinned slip — anything you put on the board', 'Pin head in the kind colour, sub-degree tilt, shadow tight at the pin and loose at the opposite corner. Earned, not ambient: only pinned things get it.', pinnedCard(-0.5, 'examine', 'Inquiry', 'Can testimony transmit warrant it never had?', 'Opened against the reductionist account.', '7 notes · last worked Tuesday'))}

    ${specimen('3 · Laid sheet — positions with history', 'Two sheets offset behind the card. A revised position is a stack; the silhouette says it without a badge.', stackCard())}

    ${specimen('4 · Card stock — practices', 'Heavier board, flat at rest, lifts on hover. Flat at rest is deliberate — a list of lifted cards stops scanning.', stockCard())}

    ${specimen('My Desk', 'The same card component, pinned. The desk is a surface now, and things on it were put there. Hit replay to watch them land.', deskStrip())}

    ${specimen('Marks of use — paper remembers', 'Worked today: warm, lifted, the corner turned. Last month: ordinary. Untouched since spring: cool and flat. You read what you have been living with before you read a word.', handledCard('fresh','worked today') + handledCard('recent','worked 3 weeks ago') + handledCard('cold','untouched since May'))}
  </div>
</div>`;

const CSS = `
*{box-sizing:border-box}
body{margin:0;background:#15161a;font-family:'Work Sans',system-ui,sans-serif;color:#d8d5cf}
.wrap{max-width:1500px;margin:0 auto;padding:28px 20px 60px}
.lede{max-width:760px;margin:0 0 26px;font-size:14px;line-height:1.65;color:#a6a29a}
.lede b{color:#e4e1da;font-weight:600}
.grid{display:grid;gap:20px;grid-template-columns:repeat(auto-fit,minmax(340px,1fr))}

.screen{position:relative;border-radius:14px;overflow:hidden;background:var(--bg);color:var(--ink);
  font-family:var(--f-body);border:1px solid rgba(255,255,255,.07)}
.screen[data-stars='on']::before{content:'';position:absolute;inset:0;pointer-events:none;opacity:.75;
  background:
    radial-gradient(900px 420px at 78% -8%, color-mix(in srgb, var(--accent) 16%, transparent), transparent 70%),
    radial-gradient(1.4px 1.4px at 14% 12%, var(--accent), transparent),
    radial-gradient(1px 1px at 62% 7%, var(--ink), transparent),
    radial-gradient(1.6px 1.6px at 86% 22%, var(--accent), transparent),
    radial-gradient(1px 1px at 33% 30%, var(--ink), transparent),
    radial-gradient(1.2px 1.2px at 91% 54%, var(--accent), transparent),
    radial-gradient(1px 1px at 7% 62%, var(--ink), transparent),
    radial-gradient(1.3px 1.3px at 47% 84%, var(--accent), transparent)}
.sheet{position:relative;padding:18px 18px 24px}

.top{display:flex;align-items:center;justify-content:space-between;padding-bottom:14px;margin-bottom:16px;
  border-bottom:1px solid color-mix(in srgb, var(--line) 55%, transparent)}
.brand{display:flex;align-items:center;gap:9px}
.mark-star{width:26px;height:26px;color:var(--accent);flex:none}
.brand__name{font-family:var(--f-title);font-size:19px;font-weight:600;letter-spacing:.01em}
.mark-word{display:block;width:118px;color:var(--ink);line-height:0}
.mark-word svg{width:100%;height:auto;display:block}
.wm-star{fill:var(--accent)}
.top__r{display:flex;gap:6px}
.dot{width:7px;height:7px;border-radius:50%;background:color-mix(in srgb, var(--muted) 45%, transparent)}

.spec{margin-bottom:22px}
.spec__h{margin:0 0 3px;font-family:var(--f-title);font-size:14px;font-weight:600;letter-spacing:.02em}
.spec__n{margin:0 0 11px;font-size:11.5px;line-height:1.55;color:var(--muted);max-width:52ch}
.spec__b{display:grid;gap:14px}

/* ---- the card box. Identical geometry in every treatment. ---- */
.c{position:relative;border:1px solid color-mix(in srgb, var(--line) 62%, transparent);
  border-radius:var(--radius);background:var(--card);color:var(--ink)}
.c__in{padding:14px 16px 15px}
.c h3{margin:5px 0 4px;font-family:var(--f-title);font-size:16px;font-weight:600;line-height:1.28;font-style:italic}
.c p{margin:0;font-size:12.5px;line-height:1.5;color:color-mix(in srgb, var(--ink) 78%, transparent)}
.meta{margin-top:9px;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:9.5px;letter-spacing:.11em;
  text-transform:uppercase;color:var(--muted)}
.tag{display:inline-block;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:9px;letter-spacing:.13em;
  text-transform:uppercase;color:var(--tint)}

/* baseline: today */
.c--today{overflow:hidden;background:linear-gradient(180deg, color-mix(in srgb, var(--tint) 7%, transparent), transparent 55%), var(--card)}
.c__strip{height:3px;background:var(--tint)}

/* ---- Noesis materials. All of it switches off wholesale for Stoa. ---- */
/* Ruling only works if the text sits ON the lines. That means a real 24px
   baseline grid inside the card: every line box 24px, every margin 0 or a
   multiple of 24. Ruling that ignores the grid crosses the words and the
   card reads as a table instead of a page. */
[data-mat='on'] .c--ruled{
  background:
    repeating-linear-gradient(transparent 0 23px, color-mix(in srgb, var(--rule) 38%, transparent) 23px 24px),
    var(--card);
  background-position:0 16px}
[data-mat='on'] .c--ruled::before{content:'';position:absolute;left:12px;top:0;bottom:0;width:1px;
  background:color-mix(in srgb, var(--tint) 45%, transparent)}
[data-mat='on'] .c--ruled .c__in{padding:16px 16px 16px 22px}
[data-mat='on'] .c--ruled :is(h3,p,.tag,.meta){line-height:24px;margin:0}

[data-mat='on'] .c--pinned{transform:rotate(var(--tilt,0deg));
  box-shadow:1px 2px 3px -1px rgba(var(--shade),.16), 6px 12px 20px -10px rgba(var(--shade),.30)}
[data-mat='on'] .c--pinned::before{content:'';position:absolute;top:-5px;left:17px;width:11px;height:11px;
  border-radius:50%;z-index:2;
  background:radial-gradient(circle at 34% 28%, rgba(255,255,255,.85), transparent 48%), var(--tint);
  box-shadow:0 2px 3px rgba(var(--shade),.45)}
[data-mat='on'] .c--pinned .c__in{padding-top:17px}

/* The sheets beneath show only as the edges that stick out at bottom-right.
   Full rectangles behind the card cannot work: a negative-z-index child
   paints above its parent's background, so their inner borders would draw
   lines across the card face. Slivers outside the box have no such problem,
   and the silhouette is the whole point. No colour strip here — the kind
   colour lives in the tag, and the shape carries the history. */
[data-mat='on'] .c--stack{box-shadow:3px 4px 10px -6px rgba(var(--shade),.28)}
[data-mat='on'] .c--stack::before{content:'';position:absolute;top:7px;bottom:-4px;right:-4px;width:4px;
  border:1px solid color-mix(in srgb, var(--line) 55%, transparent);border-left:0;
  border-radius:0 var(--radius) var(--radius) 0;background:var(--card)}
[data-mat='on'] .c--stack::after{content:'';position:absolute;left:7px;right:-8px;bottom:-8px;height:4px;
  border:1px solid color-mix(in srgb, var(--line) 40%, transparent);border-top:0;
  border-radius:0 0 var(--radius) var(--radius);background:var(--card)}

[data-mat='on'] .c--stock{border-width:1.5px;
  background:linear-gradient(158deg, color-mix(in srgb, var(--tint) 9%, transparent), var(--card) 58%);
  transition:transform .16s ease, box-shadow .16s ease}
[data-mat='on'] .c--stock:hover{transform:translateY(-3px) rotate(-.4deg);
  box-shadow:0 10px 20px -10px rgba(var(--shade),.4)}

/* The desk is a surface. Day: linen board, a faint weave you feel more
   than see. Night: dark felt, one notch lighter than the page so the board
   reads as an object on the stone. Pins need something to go into. */
[data-mat='on'] .desk{display:grid;gap:20px;padding:20px 16px 18px;border-radius:calc(var(--radius) + 4px);
  background:
    repeating-linear-gradient(90deg, rgba(var(--shade),.025) 0 1px, transparent 1px 3px),
    repeating-linear-gradient(0deg, rgba(var(--shade),.02) 0 1px, transparent 1px 3px),
    color-mix(in srgb, var(--card) 55%, var(--bg));
  box-shadow:inset 0 1px 3px rgba(var(--shade),.14), inset 0 0 0 1px color-mix(in srgb, var(--line) 40%, transparent)}

/* Arrival: a pinned card is placed, not painted in. It comes down a few
   pixels from slightly more tilted, the pin presses, it settles. Staggered,
   so the desk fills like someone laying things out. 260ms each. */
@keyframes place{
  0%{opacity:0;transform:translateY(-10px) rotate(calc(var(--tilt,0deg) * 3))}
  70%{opacity:1;transform:translateY(1px) rotate(var(--tilt,0deg))}
  100%{opacity:1;transform:translateY(0) rotate(var(--tilt,0deg))}}
@keyframes press{0%,60%{transform:scale(1.35)}100%{transform:scale(1)}}
[data-mat='on'] .desk.is-arriving .c--pinned{animation:place .26s cubic-bezier(.2,.8,.3,1) both}
[data-mat='on'] .desk.is-arriving .c--pinned::before{animation:press .26s ease-out both}
[data-mat='on'] .desk.is-arriving .c--pinned:nth-child(2),
[data-mat='on'] .desk.is-arriving .c--pinned:nth-child(2)::before{animation-delay:.09s}
[data-mat='on'] .desk.is-arriving .c--pinned:nth-child(3),
[data-mat='on'] .desk.is-arriving .c--pinned:nth-child(3)::before{animation-delay:.18s}

/* Marks of use. */
[data-mat='on'] .c--handled{transition:box-shadow .2s ease}
[data-mat='on'] .c--handled[data-handled='fresh']{
  background:linear-gradient(170deg, color-mix(in srgb, hsl(var(--stage-encounter)) 8%, var(--card)), var(--card) 70%);
  box-shadow:0 1px 2px rgba(var(--shade),.10), 0 8px 16px -10px rgba(var(--shade),.32)}
/* The turned corner. No clip-path: it clips the element's own shadow too,
   which would kill the lift. Instead the pseudo-element paints the ground
   colour over the corner and the back of the page beneath the fold line. */
[data-mat='on'] .c--handled[data-handled='fresh']::after{content:'';position:absolute;top:-1px;right:-1px;width:16px;height:16px;
  background:linear-gradient(225deg, var(--bg) 50%, color-mix(in srgb, var(--card) 82%, var(--ink) 10%) 50%);
  border-bottom-left-radius:3px;box-shadow:-1px 1px 2px rgba(var(--shade),.20)}
[data-mat='on'] .c--handled[data-handled='cold']{
  background:color-mix(in srgb, var(--card) 70%, var(--bg));
  border-color:color-mix(in srgb, var(--line) 38%, transparent);
  filter:saturate(.45)}
[data-mat='on'] .c--handled[data-handled='cold'] :is(h3,p){opacity:.68}

.replay{margin:0 0 18px;padding:7px 14px;border-radius:999px;border:1px solid #3a3d45;background:#1f2126;
  color:#d8d5cf;font:500 12px/1 'Work Sans',system-ui,sans-serif;cursor:pointer}
.replay:hover{border-color:#B99BD4;color:#fff}

/* ---- Stoa: rule, not material. Thin top line is welcome here. ---- */
[data-mat='off'] .c{border-radius:2px}
[data-mat='off'] .c::before{content:'';position:absolute;inset:0 0 auto 0;height:2px;background:var(--tint)}
[data-mat='off'] .c__in{padding-top:16px}
[data-mat='off'] .desk{display:grid;gap:12px}
/* Stoa keeps one honest signal for age, and it is typographic: cold records
   go to secondary ink. No warmth, no fold, no lift. A document, not a desk. */
[data-mat='off'] .c--handled[data-handled='cold'] :is(h3,p){opacity:.62}

@media (prefers-reduced-motion: reduce){
  [data-mat='on'] .desk.is-arriving .c--pinned,
  [data-mat='on'] .desk.is-arriving .c--pinned::before{animation:none}
  [data-mat='on'] .c--pinned{transform:none}
  [data-mat='on'] .c--stock{transition:none}
  [data-mat='on'] .c--stock:hover{transform:none}
}
`;

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Noesis — card materials</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;1,500;1,600&family=Work+Sans:wght@400;500;600&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500;1,600&family=EB+Garamond:ital,wght@0,400;0,500;1,400&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>${CSS}</style></head>
<body><div class="wrap">
<p class="lede"><b>Style only.</b> Same components, same grid, same markup shape, same flows. Every treatment here is background, border, box-shadow, a pseudo-element or a sub-degree rotate on the card box that already exists. None of it moves anything.<br><br>
<b>The split:</b> Noesis is material — paper, pins, stacks. Stoa is rule — hairlines, square corners, the thin top strip, no shadow. Same bones, different ornament.<br><br>
<b>The constraint:</b> material is earned, not ambient. Pinned things get the pin. Everything else gets ruling or nothing. If every card is special, none of them is, and a dense index stops scanning.</p>
<button class="replay" type="button" onclick="document.querySelectorAll('.desk').forEach(d=>{d.classList.remove('is-arriving');void d.offsetWidth;d.classList.add('is-arriving')})">Replay arrival</button>
<div class="grid">${THEMES.map(page).join('')}</div>
</div></body></html>`;

// A double quote inside a style attribute truncates it and silently drops
// every custom property after that point. Catch it here, not in the browser.
const styleAttrs = html.match(/style="[^"]*"/g) || [];
for (const a of styleAttrs) {
  if (a.slice(7, -1).includes('"')) throw new Error('double quote inside style attribute: ' + a.slice(0, 80));
}

fs.writeFileSync(OUT, html);
console.log('written', OUT, (html.length / 1024).toFixed(1) + 'kb', 'themes', THEMES.length);
