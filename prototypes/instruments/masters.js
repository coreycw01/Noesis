/* Noesis instruments: shared masters.
   One drawing per instrument. Room, opened, icon and video versions are all cut from here.
   Canvas 1000 x 1000, longest side about 900, outline 10.5 (1.17% of the longest side).
   draw(name, { p, night, icon, shadow, ink, ...}) returns SVG markup. p runs 0..1: rest, act, settle. */
(function (root) {
  const INK = '#211927', PALE = '#ECE6DA';
  const C = { steel: '#AEB7C1', steelLt: '#D3D9DF', steelDk: '#87919C', paper: '#FBF6EA', paperDim: '#E6DBC6',
    plum: '#674482', red: '#B6553A', blue: '#3F6A9C', wood: '#6B4A2E', water: '#BFDCE4', glass: '#EAF3F5', ivory: '#EFE6D2',
    skin: '#F2CFA4', sleeve: '#8A8B62', hair: '#4A3428', scarf: '#D3922F', trousers: '#5B5063', water2: '#D6E8EC', hot: '#E07F60' };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => (t = clamp(t), t * t * (3 - 2 * t));
  const seg = (p, a, b) => ease((p - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const f1 = n => (+n).toFixed(1);

  function kit(o) {
    const ink = o.night ? PALE : INK, W = o.ink || (o.icon ? 24 : 10.5), w = o.ink ? o.ink * .55 : o.icon ? 14 : 5.5;
    const st = (fill, sw = W, col = ink) => `fill="${fill}" stroke="${col}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"`;
    return { ink, W, w, st,
      path: (d, fill = 'none', sw, col, x = '') => `<path d="${d}" ${st(fill, sw, col)} ${x}/>`,
      rect: (x, y, a, b, r, fill, sw, col, e = '') => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(a)}" height="${f1(b)}" rx="${r}" ${st(fill, sw, col)} ${e}/>`,
      circ: (x, y, r, fill, sw, col) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" ${st(fill, sw, col)}/>`,
      ell: (x, y, a, b, fill, sw, col) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${a}" ry="${b}" ${st(fill, sw, col)}/>`,
      line: (a, b, c, d, sw = w, col = ink) => `<path d="M${f1(a)} ${f1(b)}L${f1(c)} ${f1(d)}" ${st('none', sw, col)}/>`,
      shade: (x, y, a, b) => o.shadow === false || o.icon ? '' : `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${o.night ? '#000' : INK}" opacity="${o.night ? .35 : .12}"/>` };
  }

  /* ---- the caliper: every word that isn't doing work gets cut, and the jaws close on what's left ---- */
  // width, the word, and when it is cut. One block is one word, so the readout is always the true count.
  const WORDS = [[88, 'Do', 1], [156, 'what’s', 0], [124, 'right', 2], [172, 'anyway', -1]], GAP = 10, X0 = 172, FLOOR = 866;
  const font = (px, fam, fill, w = 600) => `style="font:${w} ${px}px ${fam === 's' ? 'Playfair Display,Georgia,serif' : 'Work Sans,Arial,sans-serif'};font-variant-numeric:lining-nums;fill:${fill}"`;
  function caliper(o) {
    const k = kit(o), p = o.p ?? 1, say = o.say, Y = 420, H = 150;
    let g = k.shade(500, 880, 440, 18), left = 0;
    const gone = i => { const c = WORDS[i][2]; return c < 0 ? 0 : seg(p, .05 + c * .3, .05 + c * .3 + .28); };
    // the jaw presses first: every gap tightens, then the word gives way
    const press = Math.max(...WORDS.map((_, i) => { const q = gone(i); return clamp(q / .1) * (1 - seg(q, .3, .56)); })), gap = GAP - 9 * press;
    let w = 0; WORDS.forEach(([a], i) => { const q = gone(i); w += (a + gap) * (1 - seg(q, .16, .56)); if (q < .3) left++; });
    const X = say ? say.x : X0 + w + 2;
    g += k.path('M50 200H160V866L50 716Z', C.steel);
    g += k.rect(50, 150, 900, 100, 16, C.steel);
    if (!o.icon) { g += `<path d="M66 172H934" stroke="${C.steelLt}" stroke-width="14" stroke-linecap="round"/>`;
      for (let i = 0; i < 12; i++) g += k.line(206 + i * 62, 250, 206 + i * 62, i % 3 ? 222 : 200, i % 3 ? k.w : 8, INK); }
    // the words. The jaw presses in, a word is squeezed out below, and the rest close up between the jaws.
    if (say) g += k.rect(168, 304, X - 176, 412, 14, C.paperDim) + say.lines.map((t, i) => `<text x="${f1((160 + X) / 2)}" y="${f1(524 + (i - (say.lines.length - 1) / 2) * (say.size || 46) * 1.32)}" text-anchor="middle" ${font(say.size || 46, 's', INK)}>${t}</text>`).join('');
    else { let x = X0; const still = [], moving = []; const slide = i => WORDS[i][2] < 0 ? 0 : seg(gone(i), .46, 1);
      // cut words line up from the far right, still in sentence order
      const to = WORDS.map(([a], i) => 948 - a - WORDS.reduce((t, [b], j) => t + (j > i ? (b + 20) * slide(j) : 0), 0));
      WORDS.forEach(([a, t, c], i) => { const q = gone(i), d = clamp((q - .1) / .36), sl = slide(i), core = c < 0;
        if (!(o.icon && q > 0)) (q > 0 && q < 1 ? moving : still).push(`<g transform="translate(${f1(lerp(x, to[i], sl))} ${f1(lerp(Y, FLOOR - H, ease(d)))})">${k.rect(0, 0, a, H, 14, core ? C.plum : C.paperDim)}${o.icon ? '' : `<text x="${a / 2}" y="${H / 2 + 12}" text-anchor="middle" ${font(38, 'w', core ? C.paper : INK)}>${t}</text>`}</g>`);
        x += (a + gap) * (1 - seg(q, .16, .56)); });
      g += moving.join('') + still.join(''); }
    // jaws
    g += k.path('M60 150V92L118 60H132V150Z', C.steel);
    g += k.path(`M${f1(X)} 250H${f1(X + 110)}V716L${f1(X)} 866Z`, C.steel) + k.path(`M${f1(X + 28)} 130V60H${f1(X + 42)}L${f1(X + 100)} 92V130Z`, C.steel);
    if (!o.icon) g += `<path d="M76 290V690M${f1(X + 88)} 340V690" stroke="${C.steelLt}" stroke-width="14" stroke-linecap="round"/>`;
    g += k.circ(X + 146, 312, 36, C.steelDk) + k.rect(X - 14, 122, 196, 168, 20, C.steelLt);
    if (!o.icon) g += k.rect(X + 14, 152, 140, 108, 10, C.paper, k.w, INK) + `<text x="${f1(X + 84)}" y="234" text-anchor="middle" ${font(84, 's', INK)}>${say ? say.count : left}</text>`;
    return g;
  }

  /* ---- two chairs: same wingbacks as the room, one ink, no upholstery noise ---- */
  // layer 0 is everything behind a sitter, layer 1 is the near arm and rail in front of them
  function chair(k, o, x0, fy, s, dir, fill, layer) {
    const P = (a, h) => `${f1(x0 + dir * a * s)} ${f1(fy - h * s)}`;
    const mix = { [C.red]: ['#8A412E', '#D08D72'], [C.blue]: ['#2F4F74', '#7F9FC2'] }[fill], d = (t, f) => k.path(t, f);
    return layer === 0 ? d(`M${P(2.2, 12.6)}L${P(5.6, 12.6)}Q${P(4, 6)} ${P(3, 0)}L${P(.2, 0)}Q${P(1.2, 6)} ${P(2.2, 12.6)}Z`, C.wood)
      + d(`M${P(25.4, 12.6)}L${P(30.6, 12.6)}C${P(31.6, 10)} ${P(30.8, 7.4)} ${P(29.2, 5.4)}C${P(28.4, 4)} ${P(28.4, 2.6)} ${P(29, 1.4)}Q${P(31.4, 1.2)} ${P(31.4, 0)}L${P(26, 0)}Q${P(26.2, 1.4)} ${P(26.6, 2.4)}C${P(27, 4.2)} ${P(26.2, 7)} ${P(25.6, 9)}Q${P(25, 11)} ${P(25.4, 12.6)}Z`, C.wood)
      + d(`M${P(2, 14.5)}L${P(.4, 40)}Q${P(0, 44.6)} ${P(3.6, 44.6)}Q${P(6.4, 44.4)} ${P(6.6, 41.5)}L${P(6.6, 15)}Z`, mix[0])
      + d(`M${P(24, 15.6)}L${P(30.2, 15.6)}Q${P(32, 15.6)} ${P(32, 17.6)}Q${P(32, 19.8)} ${P(30.2, 19.8)}L${P(24, 19.8)}Z`, mix[1])
      + d(`M${P(5, 43.2)}C${P(10.5, 43.8)} ${P(16, 42.4)} ${P(16, 36.2)}C${P(16, 31.4)} ${P(12.4, 29.6)} ${P(12.8, 25.4)}L${P(6.6, 25.4)}L${P(6.6, 42)}Z`, fill)
      : d(`M${P(6.6, 25.4)}L${P(26, 25.4)}Q${P(29.8, 25.4)} ${P(29.8, 22.8)}Q${P(29.8, 20.4)} ${P(27.6, 20.6)}L${P(28.2, 15.6)}L${P(6.6, 15.6)}Z`, fill)
      + d(`M${P(1, 15.8)}L${P(30.4, 15.8)}Q${P(31.4, 15.8)} ${P(31.4, 14.2)}Q${P(31.4, 12.2)} ${P(30.2, 12.2)}L${P(1.6, 12.2)}Z`, mix[0])
      + (o.icon ? '' : `<circle cx="${f1(x0 + dir * 26.8 * s)}" cy="${f1(fy - 22.9 * s)}" r="${f1(s * .75)}" fill="${INK}"/>`);
  }
  function bubble(k, o, cx, cy, dir, fill, s, dots) {
    const a = 118, b = 74, X = v => f1(cx + dir * v * s), Y = v => f1(cy + v * s);
    const d = `M${X(-a + 34)} ${Y(-b)}H${X(a - 34)}Q${X(a)} ${Y(-b)} ${X(a)} ${Y(-b + 34)}V${Y(b - 34)}Q${X(a)} ${Y(b)} ${X(a - 34)} ${Y(b)}H${X(-20)}L${X(-62)} ${Y(b + 56)}V${Y(b)}H${X(-a + 34)}Q${X(-a)} ${Y(b)} ${X(-a)} ${Y(b - 34)}V${Y(-b + 34)}Q${X(-a)} ${Y(-b)} ${X(-a + 34)} ${Y(-b)}Z`;
    return s < .02 ? '' : k.path(d, fill, k.W, k.ink) + (dots ? [-52, 0, 52].map(v => `<circle cx="${X(v)}" cy="${Y(0)}" r="${(o.icon ? 20 : 15) * s}" fill="${dots}"/>`).join('') : '');
  }
  // sit runs 0 (standing) to 1 (seated). Feet stay on the floor at `foot` the whole time.
  function person(k, foot, fy, s, dir, sit) {
    const L = (a, b) => lerp(a, b, sit), P = (a, h) => `${f1(foot + dir * a * s)} ${f1(fy - h * s)}`;
    const limb = (d, w, c) => `<path d="${d}" fill="none" stroke="${k.ink}" stroke-width="${f1(w * s + 2 * k.W)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${f1(w * s)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const hx = L(-1, -20), hh = L(26, 20.6), kx = L(.6, .4), kh = L(14, 20.4), T = (a, h) => P(hx + a, hh + h);
    return limb(`M${P(-.4, 1.6)}L${P(2.6, 1.6)}`, 2.6, C.wood)
      + limb(`M${T(0, 0)}L${P(kx, kh)}L${P(0, 4)}`, 3.6, C.trousers)
      + k.path(`M${T(-4, -1.4)}C${T(-5.4, 8)} ${T(-4.6, 15)} ${T(.4, 15)}C${T(5, 15)} ${T(5.2, 8)} ${T(4, -1.4)}Q${T(0, -2.8)} ${T(-4, -1.4)}Z`, C.sleeve)
      + limb(`M${T(.4, 11)}L${T(2.4, 6)}L${T(L(3.4, 7.4), L(1, 5.6))}`, 2.4, C.sleeve) + k.circ(foot + dir * (hx + L(3.6, 8)) * s, fy - (hh + L(-.6, 5.6)) * s, f1(1.5 * s), C.skin)
      + k.circ(foot + dir * (hx + 1.2) * s, fy - (hh + 19) * s, f1(4.1 * s), C.skin) + `<circle cx="${f1(foot + dir * (hx + 3.4) * s)}" cy="${f1(fy - (hh + 18.8) * s)}" r="${f1(.6 * s)}" fill="${INK}"/>` + limb(`M${T(-2.6, 14)}Q${T(.4, 12.4)} ${T(3.2, 14.2)}`, 2, C.scarf)
      + k.path(`M${T(3.4, 21.6)}C${T(4.4, 24.6)} ${T(-1, 25)} ${T(-2.6, 22.6)}C${T(-4.6, 20.4)} ${T(-3.8, 16.4)} ${T(-1.6, 15.8)}C${T(-.6, 17.4)} ${T(-1.2, 19)} ${T(.2, 20.6)}Q${T(1.8, 21.6)} ${T(3.4, 21.6)}Z`, C.hair);
  }
  // At rest each side speaks for itself. In play, you stand, turn, sit in the other chair and speak in its colour.
  function chairs(o) {
    const k = kit(o), p = o.p ?? 0, s = 12.4, fy = 935, e = o.spread || 0, L = 50 - e, R = 950 + e, bs = o.bubble || 1, cy = o.icon ? 215 : 205 + (1 - bs) * 120;
    const both = l => chair(k, o, L, fy, s, 1, C.red, l) + chair(k, o, R, fy, s, -1, C.blue, l);
    let g = k.shade(250 - e, fy, 202, 16) + k.shade(750 + e, fy, 202, 16) + both(0);
    if (o.people) { const up = seg(p, .2, .4), go = seg(p, .4, .56), down = seg(p, .58, .78), dir = p < .5 ? 1 : -1;
      g += person(k, lerp(L + 34 * s, R - 34 * s, go), fy, s, dir, p < .5 ? 1 - up : down) + both(1)
        + bubble(k, o, 262, 165, 1, C.red, 1 - seg(p, .1, .2), C.paper) + bubble(k, o, 738, 165, -1, C.blue, seg(p, .8, .95), C.paper); }
    else g += both(1) + bubble(k, o, 262 - e, cy, 1, C.red, bs, C.paper) + bubble(k, o, 738 + e, cy, -1, C.blue, bs, C.paper);
    return g;
  }

  /* ---- the order trap: three bowls. The middle one never changes. ---- */
  function bowl(k, o, cx, y, a, h, glaze, inside) {
    const b = a * .2, foot = a * .42;
    return { back: k.ell(cx, y, a, b, inside),
      front: k.path(`M${f1(cx - a)} ${y}A${a} ${f1(b)} 0 0 0 ${f1(cx + a)} ${y}C${f1(cx + a)} ${f1(y + h * .62)} ${f1(cx + foot)} ${f1(y + h * .92)} ${f1(cx + foot)} ${y + h}H${f1(cx - foot)}C${f1(cx - foot)} ${f1(y + h * .92)} ${f1(cx - a)} ${f1(y + h * .62)} ${f1(cx - a)} ${y}Z`, glaze) };
  }
  // Points down, thumb toward dir. Drawn at .85, leaning away from the thermometer.
  function hand(k, x, y, dir) {
    const z = .85, W = k.W / z, st = (f, w = W, c = k.ink) => `fill="${f}" stroke="${c}" stroke-width="${f1(w)}" stroke-linejoin="round" stroke-linecap="round"`;
    const d = [[-57, 84], [-20, 112], [17, 108], [53, 76]].map(([a, l]) => `M${a} -30V${l}`).join('') + 'M54 -84L84 -20';
    return `<g transform="translate(${f1(x)} ${f1(y)}) scale(${dir * z} ${z}) rotate(${-9})"><path d="${d}" ${st('none', 31 + 2 * W)}/><rect x="-74" y="-150" width="146" height="150" rx="40" ${st(C.skin)}/><path d="${d}" ${st('none', 31, C.skin)}/><rect x="-66" y="-120" width="130" height="108" rx="26" fill="${C.skin}"/>`
      + `<path d="M-70 -138H70L80 -314Q81 -342 53 -342H-53Q-81 -342 -80 -314Z" ${st(C.sleeve)}/><path d="M-78 -138H78V-176H-78Z" ${st(C.sleeve)}/></g>`;
  }
  // The middle bowl is clear glass on purpose: you can see that nothing in it changes.
  function bowls(o) {
    const k = kit(o), from = o.from || 'hot', p = o.p, side = from === 'cold' ? -1 : 1, both = from === 'both';
    const hx = 196, cx = 804, mx = 500, sy = 690, my = 600, ma = 246, mh = 300, base = 900;
    const A = bowl(k, o, hx, sy, 158, base - sy, C.red, C.water), B = bowl(k, o, cx, sy, 158, base - sy, C.blue, C.water), M = bowl(k, o, mx, my, ma, mh, 'none', C.water2);
    const body = `M${mx - ma} ${my}A${ma} ${f1(ma * .2)} 0 0 0 ${mx + ma} ${my}C${mx + ma} ${f1(my + mh * .62)} ${f1(mx + ma * .42)} ${f1(my + mh * .92)} ${f1(mx + ma * .42)} ${my + mh}H${f1(mx - ma * .42)}C${f1(mx - ma * .42)} ${f1(my + mh * .92)} ${mx - ma} ${f1(my + mh * .62)} ${mx - ma} ${my}Z`;
    let g = k.shade(500, 904, 430, 18), H = '', q = 0, feel = 0;
    // the hand dips in the first bowl, lifts over, and settles in the middle one
    if (p !== undefined && o.hand) { q = seg(p, .3, .6); feel = seg(p, .62, .82);
      H = d => hand(k, lerp(d > 0 ? hx : cx, mx - 142 * d, q), lerp(sy - 40, my + 10, q) - Math.sin(q * Math.PI) * 230 - (1 - seg(p, 0, .15)) * 200, d); }
    const L = H && (both || side > 0) ? H(1) : '', R = H && (both || side < 0) ? H(-1) : '';
    const early = q <= .5;
    // steam clears while the hand is in it, so no scraps show round the cuff
    const steam = L ? 1 - seg(p, .02, .13) * (1 - seg(q, .1, .45)) : 1;
    g += `<g opacity="${f1(steam)}">` + [hx - 86, hx - 26, hx + 34].map(x => k.path(`M${x} 616C${x - 42} 568 ${x + 42} 530 ${x} 478`, 'none', o.icon ? k.W : 14, o.night ? C.hot : C.red)).join('') + '</g>';
    g += A.back + (early ? L : '') + A.front + B.back;
    g += [[cx - 80, 598, -10], [cx + 6, 582, 9]].map(([x, y, r]) => `<g transform="rotate(${r} ${x + 40} ${y + 40})">${k.rect(x, y, 82, 100, 14, o.night ? '#C6DCE5' : C.glass)}${o.icon ? '' : `<path d="M${x + 24} ${y + 24}v32" stroke="${C.blue}" stroke-width="8" stroke-linecap="round" opacity=".5"/>`}</g>`).join('');
    g += (early ? R : '') + B.front;
    // clear bowl: solid backing first so the side bowls don't show through, then what's in it, then a wash of water
    g += `<path d="${body}" fill="${C.water}"/>` + M.back;
    const tw = o.icon ? 96 : 76, top = o.icon ? 150 : 130, br = o.icon ? 70 : 56, by = my + 168;
    g += k.path(`M${mx - tw / 2} ${top + tw / 2}A${tw / 2} ${tw / 2} 0 0 1 ${mx + tw / 2} ${top + tw / 2}V${by - br * .72}A${br} ${br} 0 1 1 ${mx - tw / 2} ${by - br * .72}Z`, C.paper, undefined, o.night ? undefined : INK)
      + `<path d="M${mx} ${by}V360" stroke="${C.plum}" stroke-width="${o.icon ? 42 : 28}" stroke-linecap="round"/><circle cx="${mx}" cy="${by}" r="${br - (o.icon ? 24 : 20)}" fill="${C.plum}"/>`
      + (o.icon ? '' : [230, 310, 390].map(y => k.line(mx + 20, y, mx + 38, y, 7, INK)).join(''));
    g += (early ? '' : L + R) + `<path d="${body}" fill="${C.water}" opacity=".42"/>` + M.front;
    if (!o.icon) g += `<path d="M${mx - ma + 34} ${my + 62}Q${mx - ma + 48} ${my + 150} ${mx - ma + 104} ${my + 204}" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity=".75"/>`;
    if (feel > 0) (both ? [1, -1] : [side]).forEach(d => { const bx = 500 - 350 * d; g += bubble(k, o, bx, 150, -d, d > 0 ? C.blue : C.red, feel) + (feel > .9 ? `<text x="${bx}" y="171" text-anchor="middle" ${font(60, 'w', C.paper)}>${d > 0 ? 'Cold' : 'Warm'}</text>` : ''); });
    // stills need the order spelled out: from the first bowl to the middle one
    if (!o.icon && !o.hand && !o.ink) g += k.path('M150 430C170 330 300 330 356 508', 'none', 10) + k.path('M312 480L358 514L380 462', 'none', 10);
    if (o.labels) g += [186, 500, 814].map((x, i) => (o.labels[i] || []).map((t, j) => `<text x="${x}" y="${954 + j * 35}" text-anchor="middle" ${font(j ? 30 : 36, j ? 'w' : 's', k.ink)}>${t}</text>`).join('')).join('');
    return g;
  }

  const ALL = { caliper, chairs, bowls };
  root.Noesis = { draw: (n, o = {}) => ALL[n](o), svg: (n, o = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"${o.title ? ` role="img" aria-label="${o.title}"` : ''}>${ALL[n](o)}</svg>`, colours: C };
  if (typeof module !== 'undefined') module.exports = root.Noesis;
})(typeof window !== 'undefined' ? window : globalThis);
