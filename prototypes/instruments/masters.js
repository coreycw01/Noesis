/* Noesis instruments: shared masters.
   One drawing per instrument. Room, opened, icon and video versions are all cut from here.
   Canvas 1000 x 1000, longest side about 900, outline 10.5 (1.17% of the longest side).
   draw(name, { p, night, icon, shadow, ink, ...}) returns SVG markup. p runs 0..1: rest, act, settle. */
(function (root) {
  const INK = '#211927', PALE = '#ECE6DA';
  const C = { steel: '#AEB7C1', steelLt: '#D3D9DF', steelDk: '#87919C', paper: '#FBF6EA', paperDim: '#E6DBC6',
    plum: '#674482', red: '#B6553A', blue: '#3F6A9C', wood: '#6B4A2E', water: '#BFDCE4', glass: '#EAF3F5', ivory: '#EFE6D2',
    skin: '#F2CFA4', sleeve: '#8A8B62', hair: '#4A3428', scarf: '#D3922F', trousers: '#5B5063', water2: '#D6E8EC', hot: '#E07F60',
    plumDk: '#4B3063', redDk: '#8A412E', green: '#2F6B52', greenDk: '#234F3D', navy: '#3F4E8C', amber: '#E0A23A', brass: '#C9A24A', oak: '#A56C3F', pine: '#E3BC82',
    sea: '#9CC6D6', ember: '#EE8A3C', iron: '#5A5562', ironDk: '#2E2A35' };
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
  const WORDS = [[88, 'Do', 1], [156, 'what’s', 0], [124, 'right', 2], [172, 'anyway', -1]], GAP = 10, X0 = 172, JAW = 308; // JAW: length of the jaws below the beam
  const font = (px, fam, fill, w = 600) => `style="font:${w} ${px}px ${fam === 's' ? 'Playfair Display,Georgia,serif' : 'Work Sans,Arial,sans-serif'};font-variant-numeric:lining-nums;fill:${fill}"`;
  // way: 'down' (jaws hang), 'up' (beam on the table, jaws up), 'side' (stands on end, words stacked).
  // Drawn in beam coordinates: u runs along the beam, v from the beam to the jaw tips.
  function caliper(o) {
    const k = kit(o), p = o.p ?? 1, say = o.say, way = o.way || 'down', up = way === 'up', side = way === 'side', J = o.jaw || JAW, T = 100 + J, H = side ? 96 : 130;
    const y0 = up ? 500 + (T - 90) / 2 + 45 : 500 - (T - 90) / 2, M = (u, v) => side ? [150 + v, u] : [u, up ? y0 - v : y0 + v];
    const floor = side ? 950 : up ? y0 + 90 : y0 + T, P = pts => 'M' + pts.map(q => M(...q).map(f1).join(' ')).join('L') + 'Z';
    const box = (u, v, a, b, r, ...x) => { const [x1, y1] = M(u, v), [x2, y2] = M(u + a, v + b); return k.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1), r, ...x); };
    const len = i => side ? H : WORDS[i][0], tall = i => side ? WORDS[i][0] : H, V0 = up ? 112 : 128;
    let g = k.shade(500, floor + 6, side ? 380 : 440, 16), left = 0;
    const gone = i => { const c = WORDS[i][2]; return c < 0 ? 0 : seg(p, .05 + c * .3, .05 + c * .3 + .28); };
    // the jaw presses first: every gap tightens, then the word gives way
    const press = Math.max(...WORDS.map((_, i) => { const q = gone(i); return clamp(q / .1) * (1 - seg(q, .3, .56)); })), gap = GAP - 9 * press;
    let w = 0; WORDS.forEach((_, i) => { const q = gone(i); w += (len(i) + gap) * (1 - seg(q, .16, .56)); if (q < .3) left++; });
    const X = say ? say.x : X0 + w + 2;
    g += k.path(P([[50, 50], [160, 50], [160, T], [50, T - J * .27]]), C.steel) + box(50, 0, 900, 100, 16, C.steel);
    if (!o.icon) { g += `<path d="${P([[66, up ? 78 : 22], [934, up ? 78 : 22]]).slice(0, -1)}" stroke="${C.steelLt}" stroke-width="14" stroke-linecap="round"/>`;
      for (let i = 0; i < 12; i++) { const [a, b] = M(206 + i * 62, 100), [c, d] = M(206 + i * 62, i % 3 ? 72 : 50); g += k.line(a, b, c, d, i % 3 ? k.w : 8, INK); } }
    // the words. The jaw presses in, a word is squeezed out, and the rest close up between the jaws.
    if (say) { const a = M(168, V0 - 10), h = say.h || J - 40; g += box(168, V0 - 10, X - 176, h, 14, C.paperDim) + say.lines.map((t, i) => txt((160 + X) / 2, (up ? a[1] - h : a[1]) + h / 2 + (say.size || 36) * .32 + (i - (say.lines.length - 1) / 2) * (say.size || 36) * 1.3, say.size || 36, t)).join(''); }
    else { let u = X0; const still = [], moving = [], slide = i => WORDS[i][2] < 0 ? 0 : seg(gone(i), .46, 1);
      WORDS.forEach(([a, t, c], i) => { const q = gone(i), d = clamp((q - .1) / .36), sl = slide(i), core = c < 0, [ax, ay] = M(u, V0), x = ax, y = up ? ay - H : ay, h = H;
        // cut words line up from the far right, still in sentence order
        const end = 948 - a - WORDS.reduce((s, [b], j) => s + (j > i ? (b + 20) * slide(j) : 0), 0); let tx, ty;
        if (up) { tx = lerp(x, end, sl); ty = lerp(y, y0 - T - H - 24, ease(d)); ty = lerp(ty, y0 - 100 - 6 - H, seg(sl, .55, 1)); }
        else if (side) { tx = lerp(lerp(x, 150 + T + 30, ease(d)), end, sl); ty = lerp(y, floor - h, sl * sl); }
        else { tx = lerp(x, end, sl); ty = lerp(y, floor - h, ease(d)); }
        if (!(o.icon && q > 0)) (q > 0 && q < 1 ? moving : still).push(`<g transform="translate(${f1(tx)} ${f1(ty)})">${k.rect(0, 0, a, h, 14, core ? C.plum : C.paperDim)}${o.icon ? '' : txt(a / 2, h / 2 + 12, 38, t, 'w', core ? C.paper : INK)}</g>`);
        u += (len(i) + gap) * (1 - seg(q, .16, .56)); });
      g += moving.join('') + still.join(''); }
    // jaws
    g += k.path(P([[60, 0], [60, -52], [114, -90], [132, -90], [132, 0]]), C.steel);
    g += k.path(P([[X, 100], [X + 110, 100], [X + 110, T - J * .27], [X, T]]), C.steel) + k.path(P([[X + 28, 0], [X + 28, -90], [X + 46, -90], [X + 100, -52], [X + 100, 0]]), C.steel);
    if (!o.icon) g += `<path d="${P([[76, 136], [76, T - J * .3]]).slice(0, -1)}${P([[X + 88, 186], [X + 88, T - J * .3]]).slice(0, -1)}" stroke="${C.steelLt}" stroke-width="14" stroke-linecap="round"/>`;
    const [wx, wy] = M(X + 146, 160), [nx, ny] = M(X + 84, 56); g += k.circ(wx, wy, 36, C.steelDk) + box(X - 14, -28, 196, 168, 20, C.steelLt);
    if (!o.icon) g += k.rect(nx - (side ? 56 : 70), ny - 54, side ? 112 : 140, 108, 10, C.paper, k.w, INK) + txt(nx, ny + 28, 84, say ? say.count : left);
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
  // An adult next to a wingback: about 62 units tall to the chair's 45. Thigh and shin keep their length in every pose.
  // sit runs 0 (standing) to 1 (seated). The foot stays on the floor. step swings the legs, look sets clothes and colouring.
  function person(k, foot, fy, s, dir, sit, step = 0, look = {}) {
    const LEG = 16.6, P = (a, h) => `${f1(foot + dir * a * s)} ${f1(fy - h * s)}`, skin = look.skin || C.skin, top = look.top || C.sleeve;
    const limb = (d, w, c) => `<path d="${d}" fill="none" stroke="${k.ink}" stroke-width="${f1(w * s + 2 * k.W)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${f1(w * s)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    // the hips swing down and back round the knee
    const ang = sit * 1.5, hx = -LEG * Math.sin(ang) * 1.0 + .6 * sit, hh = 4 + LEG + LEG * Math.cos(ang) + 1.4 * sit;
    const leg = sx => { const dx = hx - sx, dy = hh - 4, d = Math.min(Math.hypot(dx, dy), 2 * LEG - .01), m = Math.sqrt(LEG * LEG - d * d / 4), ux = dx / d, uy = dy / d;
      return limb(`M${P(sx - .4, 1.6)}L${P(sx + 3.2, 1.6)}`, 2.8, C.wood) + limb(`M${P(hx, hh)}L${P(sx + dx / 2 + uy * m, 4 + dy / 2 - ux * m)}L${P(sx, 4)}`, 4, look.trousers || C.trousers); };
    const T = (a, h) => P(hx + a, hh + h), elbow = [lerp(-.6, 2.4, sit), lerp(6.4, 6.6, sit)], hand = [lerp(1.6, 9, sit), lerp(-.6, 5.2, sit)];
    step = step || (sit < .5 ? 1.3 : .9); return leg(-step) + leg(step)
      + k.path(`M${T(-4.4, -1.6)}C${T(-5.6, 6)} ${T(-5, 16.4)} ${T(.2, 16.6)}C${T(5.2, 16.4)} ${T(5.4, 8)} ${T(4.4, -1.6)}Q${T(0, -3)} ${T(-4.4, -1.6)}Z`, top)
      + (look.cane ? limb(`M${T(6.4, 1)}L${P(hx + 7.4, .6)}`, 1, C.wood) + limb(`M${T(6.4, 1)}Q${T(6, 3.4)} ${T(3.8, 2.6)}`, 1, C.wood) : '')
      + limb(`M${T(.2, 12.6)}L${T(...elbow)}L${T(...(look.cane ? [4.8, 2] : hand))}`, 2.7, top) + k.circ(foot + dir * (hx + (look.cane ? 5.4 : hand[0] + .6)) * s, fy - (hh + (look.cane ? 1.6 : hand[1] - .4)) * s, f1(1.6 * s), skin)
      + k.circ(foot + dir * (hx + 1.2) * s, fy - (hh + 20.8) * s, f1(4.2 * s), skin) + `<circle cx="${f1(foot + dir * (hx + 3.4) * s)}" cy="${f1(fy - (hh + 20.6) * s)}" r="${f1(.62 * s)}" fill="${INK}"/>` + (look.top ? '' : limb(`M${T(-2.6, 15.6)}Q${T(.4, 14)} ${T(3.2, 15.8)}`, 2, C.scarf))
      + k.path(`M${T(3.4, 23.6)}C${T(4.4, 26.6)} ${T(-1, 27)} ${T(-2.8, 24.6)}C${T(-4.8, 22.2)} ${T(-4, 18)} ${T(-1.6, 17.4)}C${T(-.6, 19)} ${T(-1.2, 20.8)} ${T(.2, 22.4)}Q${T(1.8, 23.5)} ${T(3.4, 23.6)}Z`, look.hair || C.hair);
  }
  // At rest each side speaks for itself. In play, you stand, turn, sit in the other chair and speak in its colour.
  function chairs(o) {
    const k = kit(o), p = o.p ?? 0, s = 12.4, fy = 935, e = o.spread || 0, L = 50 - e, R = 950 + e, bs = o.bubble || 1, cy = o.icon ? 215 : 205 + (1 - bs) * 120;
    const both = l => chair(k, o, L, fy, s, 1, C.red, l) + chair(k, o, R, fy, s, -1, C.blue, l);
    let g = k.shade(250 - e, fy, 202, 16) + k.shade(750 + e, fy, 202, 16) + both(0);
    if (o.people) { const up = seg(p, .2, .4), go = seg(p, .4, .56), down = seg(p, .58, .78), dir = p < .5 ? 1 : -1;
      g += person(k, lerp(L + 34 * s, R - 34 * s, go), fy, s, dir, p < .5 ? 1 - up : down, Math.sin(go * Math.PI) * 3.2) + both(1)
        + bubble(k, o, 262, 165, 1, C.red, 1 - seg(p, .1, .2), C.paper) + bubble(k, o, 738, 165, -1, C.blue, seg(p, .8, .95), C.paper); }
    // o.sitter: whoever is in the chairs, drawn between the chair back and the near arm. They sit forward, so their shins clear the seat rail.
    else g += (o.sitter || '') + both(1) + (o.quiet === 'red' || o.quiet === 'both' ? '' : bubble(k, o, 262 - e, cy, 1, C.red, bs, C.paper)) + (o.quiet === 'blue' || o.quiet === 'both' ? '' : bubble(k, o, 738 + e, cy, -1, C.blue, bs, C.paper));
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

  /* ---- helpers for the wider set ---- */
  const poly = (k, pts, fill, sw, col) => k.path('M' + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join('L') + 'Z', fill, sw, col);
  const at = (x, y, h, r = 0, op = 1, s = 1) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(r)}) scale(${s.toFixed(3)})" opacity="${op.toFixed(2)}">${h}</g>`;
  const txt = (x, y, px, t, fam = 's', fill = INK, x2 = '') => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="middle" ${font(px, fam, fill)} ${x2}>${t}</text>`;
  const gloss = (d, o, w = 12) => o.icon ? '' : `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" opacity=".5"/>`;

  /* ---- the veil: the curtain closes over three different lives. Which one is yours? ---- */
  function veil(o) {
    const k = kit(o), p = o.p ?? 1, q = seg(p, .25, .8), fy = 900;
    let g = k.shade(500, 904, 440, 16);
    // three people who differ in the ways a rule could care about
    const who = [[240, 9.2, { top: C.red, hair: C.hair, trousers: C.trousers }], [500, 6.4, { top: C.amber, hair: '#2B2230', skin: '#B97F55', trousers: C.blue }], [742, 8.7, { top: C.blue, hair: '#C9C2BC', skin: '#D9A27A', trousers: '#4A4650', cane: 1 }]];
    if (!o.icon && o.people !== 0) who.forEach(([x, s, w]) => g += person(k, x, fy, s, x > 600 ? -1 : 1, 0, 0, w));
    const inner = lerp(178, 497, q), hem = o.icon ? 880 : o.ink ? 812 : 776;
    const half = d => { const X = u => 500 + d * (u - 500), a = 92, w = inner - a, n = 5; let hemD = '', folds = '';
      for (let i = n; i > 0; i--) hemD += `Q${f1(X(a + w * (i - .5) / n))} ${hem + 34} ${f1(X(a + w * (i - 1) / n))} ${hem}`;
      for (let i = 1; i < n; i++) if (!o.icon || i % 2 === 0) folds += k.path(`M${f1(X(a + w * i / n))} 190C${f1(X(a + w * i / n + 10))} 420 ${f1(X(a + w * i / n - 8))} 620 ${f1(X(a + w * i / n))} ${hem - 4}`, 'none', o.icon ? 14 : 7, C.plumDk);
      return k.path(`M${f1(X(a))} 112H${f1(X(inner))}V${hem}${hemD}Z`, C.plum) + folds; };
    g += half(1) + half(-1);
    const rod = o.ink ? 22 : 40, kn = o.ink ? 20 : 34; g += k.rect(60, 112 - rod / 2, 880, rod, rod / 2, C.brass) + k.circ(62, 112, kn, C.brass) + k.circ(938, 112, kn, C.brass);
    return g;
  }

  /* ---- the ship: every plank, then the flag, then the sails, one at a time.
     boxy (0 to 1) lets the outline drift as well, for the harder question: what if the shape goes too? ---- */
  function ship(o) {
    const k = kit(o), n = o.p === undefined ? 1 : o.p * 12.4, cols = o.icon ? 3 : 5, order = [7, 1, 4, 8, 0, 6, 3, 9, 2, 5], z = (o.boxy || 0) * (o.p === undefined ? 1 : ease(o.p)), m = (a, b) => f1(lerp(a, b, z));
    const hull = `M${m(60, 110)} 610Q500 ${m(730, 612)} ${m(940, 890)} 610L${m(850, 890)} 850H${m(150, 110)}Z`, id = 'hull' + (o.uid || '');
    // planks go first; flag and sails are the last things left to swap
    const swap = (d, from, to, t) => k.path(d, from) + (t > 0 && t < 1 ? `<g opacity="${ease(t).toFixed(2)}">${k.path(d, to)}</g>` : t >= 1 ? k.path(d, to) : ''), late = i => o.icon ? 0 : clamp(n - 10 - i);
    let g = k.shade(500, 904, 330, 16) + k.path('M300 850H700L740 900H260Z', C.wood);
    g += k.rect(480, 90, 26, 590, 8, C.oak);
    g += swap(`M526 170C${m(682, 830)} ${m(277, 140)} ${m(773, 830)} ${m(413, 140)} 800 580Q${m(660, 664)} ${m(610, 580)} 526 ${m(588, 580)}Z`, C.paper, C.amber, late(1)) + swap(`M460 ${m(230, 170)}C${m(347, 170)} ${m(330, 140)} ${m(263, 170)} ${m(440, 140)} ${m(210, 200)} ${m(560, 580)}Q${m(340, 330)} ${m(596, 580)} 460 ${m(582, 580)}Z`, C.paperDim, '#E9C08C', late(1));
    g += swap('M506 92L650 130L506 172Z', C.red, '#5E9C86', late(0));
    g += `<clipPath id="${id}"><path d="${hull}"/></clipPath><path d="${hull}" fill="${C.oak}"/><g clip-path="url(#${id})">`;
    if (o.icon) g += `<path d="M400 600H640V750H400Z" fill="${C.pine}"/>`;
    else order.forEach((c, i) => { const t = clamp(n - i), r = c / 5 | 0, x = 60 + (c % 5) * 176 + (r ? 28 : 0), y = r ? 754 : 600; // the seam covers the join
      if (t > 0) g += `<rect x="${f1(x)}" y="${y}" width="176" height="${r ? 110 : 154}" fill="${C.pine}" opacity="${ease(t).toFixed(2)}"/>`; });
    // seams: a plank is a plank, old or new
    const seam = d => k.path(d, 'none', o.icon ? 14 : 8, INK);
    g += seam(`M40 742Q500 ${m(768, 742)} 960 742`);
    if (!o.icon) for (let i = 0; i < 6; i++) g += (i ? seam(`M${60 + i * 176} 600V754`) : '') + seam(`M${88 + i * 176} 758V860`);
    else g += seam('M400 620V750') + seam('M640 620V750');
    return g + '</g>' + k.path(hull, 'none');
  }

  /* ---- the telescope: the room's weekly slot ---- */
  function telescope(o) {
    const k = kit(o), a = lerp(-22, -33, o.p === undefined ? .8 : ease(o.p));
    let g = k.shade(500, 904, 250, 16);
    [[-190, 900], [190, 900], [10, 900]].forEach(([dx, y]) => g += k.path(`M476 560L${500 + dx - 24} ${y}H${500 + dx + 24}L524 560Z`, C.oak));
    g += `<g transform="rotate(${f1(a)} 500 520)">` + k.rect(60, 474, 90, 92, 14, C.brass) + k.rect(140, 456, 250, 128, 12, C.navy) + k.rect(370, 434, 400, 172, 14, C.navy) + k.rect(760, 408, 150, 224, 20, C.brass) + k.ell(912, 520, 30, 104, C.glass)
      + k.rect(362, 424, 46, 192, 12, C.brass) + (o.icon ? '' : `<path d="M430 470H730M166 488H340" stroke="#fff" stroke-width="14" stroke-linecap="round" opacity=".35"/>`) + '</g>';
    if (!o.ink) { const n = o.p === undefined ? 1 : seg(o.p, .6, .95); g += at(880, 170, k.path('M0 -92Q12 -12 92 0Q12 12 0 92Q-12 12 -92 0Q-12 -12 0 -92Z', C.amber), 0, .25 + .75 * n, .55 + .45 * n); }
    return g + k.circ(500, 530, 44, C.brass);
  }

  /* ---- the iceberg: one small thing you can see, three bigger ones under it ---- */
  const BERG = [[[500, 70], [590, 190], [650, 170], [716, 300], [310, 300], [390, 170]], [[310, 300], [716, 300], [800, 470], [214, 470]], [[214, 470], [800, 470], [780, 660], [250, 660]], [[250, 660], [780, 660], [560, 860], [420, 830]]];
  function iceberg(o) {
    const k = kit(o), p = o.p ?? 1, cols = ['#F7FBFC', '#B9DDE9', '#7FB5CF', '#46799E'], L = o.labels || [];
    let g = k.shade(500, 912, 430, 14) + `<path d="M60 300H940V880Q940 900 920 900H80Q60 900 60 880Z" fill="${C.sea}"/>`;
    BERG.forEach((b, i) => { const t = i ? seg(p, .12 + i * .22, .3 + i * .22) : 1; if (t <= 0) return;
      const open = i > 1 ? 0 : i ? [b[1], b[2], b[3], b[0]] : [b[4], b[5], ...b.slice(0, 4)], d = open && 'M' + open.map(q => q.join(' ')).join('L');
      g += `<g opacity="${t.toFixed(2)}">${open ? `<path d="${d}" fill="${cols[i]}"/>` + k.path(d) : poly(k, b, cols[i])}</g>`; });
    g += gloss('M470 150L420 240', { icon: 1 });
    // the waterline and the sides of the tank
    g += k.path('M60 300' + Array.from({ length: 11 }, () => 'q20 -22 40 0t40 0').join(''), 'none') + k.path('M60 250V880Q60 900 80 900H920Q940 900 940 880V250', 'none');
    L.forEach((t, i) => g += txt(510, [256, 404, 584, 744][i], i ? 48 : 36, t, 's', i === 3 ? C.paper : INK));
    return g;
  }

  /* ---- the ladder: the bottom rung is what you saw. Every rung above it is a bit more story. ---- */
  function ladder(o) {
    const k = kit(o), p = o.p, cols = ['#F0D9A6', '#D9C6D8', '#A983B2', C.plum], ys = [770, 575, 380, 185], z = o.narrow || 1, hh = z < 1 ? 23 : 40;
    const xl = y => 500 - z * (250 - (900 - y) * .06), L = o.labels || [];
    let g = k.shade(500, 904, 300 * z, 16);
    // you only ever start with the first one. The rest you put in yourself.
    ys.forEach((y, i) => { const t = p === undefined || !i ? 1 : seg(p, i * .27 - .14, i * .27 + .1), x = xl(y) + 20 * z, w = 1000 - 2 * x; if (t <= 0) return;
      g += `<g opacity="${clamp(t * 3).toFixed(2)}" transform="translate(0 ${f1((1 - t) * -120)})">` + k.rect(x, y - hh, w, 2 * hh, 10, cols[i]) + (L[i] ? txt(500, y + 14, 42, L[i], 'w', i > 1 ? C.paper : INK) : o.icon || o.ink ? '' : !i ? at(500, y, FACE[0](INK), 0, 1, .52) : i === 3 ? at(500, y - 2, `<path d="M-52 18a24 24 0 0 1 4 -46a32 32 0 0 1 58 -10a26 26 0 0 1 40 30a18 18 0 0 1 -8 26Z" fill="${C.paper}"/>`, 0, 1, .78) : '') + '</g>'; });
    [1, -1].forEach(d => { const X = v => 500 + d * (v - 500) * z, w = 60 * (z < 1 ? .7 : 1) / z; g += poly(k, [[X(222), 900], [X(222 + w), 900], [X(274 + w), 60], [X(274), 60]], C.oak); });
    return g;
  }

  /* ---- three dice: real twelve-sided dice, turned so you can see their sides ---- */
  const D12 = (() => { const f = (1 + Math.sqrt(5)) / 2, V = [], N = [];
    [-1, 1].forEach(a => [-1, 1].forEach(b => { [-1, 1].forEach(c => V.push([a, b, c])); V.push([0, a / f, b * f], [a / f, b * f, 0], [a * f, 0, b / f]); N.push([0, a * f, b], [a * f, b, 0], [a, 0, b * f]); }));
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], R = Math.sqrt(3);
    // each face is the five corners nearest its normal, walked in order
    return N.map(n => { const m = Math.hypot(...n), u = n.map(v => v / m), t = V.map(v => [dot(v, u), v]).sort((a, b) => b[0] - a[0]).slice(0, 5).map(v => v[1]);
      const c = [0, 1, 2].map(i => t.reduce((s, v) => s + v[i], 0) / 5), e = t[0].map((v, i) => v - c[i]), l = Math.hypot(...e), e1 = e.map(v => v / l), e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
      return { u, c: c.map(v => v / R), t: t.map(v => [Math.atan2(dot(v.map((x, i) => x - c[i]), e2), dot(v.map((x, i) => x - c[i]), e1)), v.map(x => x / R)]).sort((a, b) => a[0] - b[0]).map(v => v[1]) }; }); })();
  const FACE = [ // through whose eyes, under what limit, at what time
    c => `<path d="M-62 0Q0 -62 62 0Q0 62 -62 0Z" fill="none" stroke="${c}" stroke-width="14" stroke-linejoin="round"/><circle r="19" fill="${c}"/>`,
    c => `<path d="M-26 -6V-28A26 26 0 0 1 26 -28V-6" fill="none" stroke="${c}" stroke-width="14"/><rect x="-44" y="-8" width="88" height="62" rx="10" fill="${c}"/>`,
    c => `<circle r="50" fill="none" stroke="${c}" stroke-width="14"/><path d="M0 -28V2H22" fill="none" stroke="${c}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`];
  function die(k, o, cx, cy, R, i, spin) {
    const fill = [C.ivory, C.red, C.blue][i], dark = ['#CDBF9F', '#8A412E', '#2F4F74'][i], ic = [C.plum, C.paper, C.paper][i];
    // stand it on one face, turn a side face towards us, look down on it slightly, then add the roll
    const dn = D12[0].u, up = D12.map(f => f.u).filter(u => { const d = u[0] * dn[0] + u[1] * dn[1] + u[2] * dn[2]; return d < 0 && d > -.9; })[0], dt = up.reduce((m, v, j) => m + v * dn[j], 0), fr = up.map((v, j) => v - dt * dn[j]), fl = Math.hypot(...fr), F = fr.map(v => v / fl), S = [dn[1] * F[2] - dn[2] * F[1], dn[2] * F[0] - dn[0] * F[2], dn[0] * F[1] - dn[1] * F[0]];
    const rot = v => { const dt3 = a => v[0] * a[0] + v[1] * a[1] + v[2] * a[2]; let x = dt3(S), y = dt3(dn), z = dt3(F), c, s; const ay = [.24, -.16, -.3][i], ax = .34; c = Math.cos(ay); s = Math.sin(ay); [x, z] = [x * c + z * s, -x * s + z * c]; c = Math.cos(ax); s = Math.sin(ax); [y, z] = [y * c + z * s, -y * s + z * c]; c = Math.cos(spin); s = Math.sin(spin); return [x * c - y * s, x * s + y * c, z]; };
    const shown = D12.map(f => ({ f, n: rot(f.u) })).filter(v => v.n[2] > .02).sort((a, b) => a.n[2] - b.n[2]), top = shown[shown.length - 1];
    let g = '', pts = []; cy -= Math.max(...D12.flatMap(f => f.t.map(v => rot(v)[1]))) * R; // cy is the ground
    shown.forEach(v => { const q = v.f.t.map(rot).map(([x, y]) => [cx + x * R, cy + y * R]); pts.push(...q); const lit = v === top || -v.n[1] > .25; g += poly(k, q, v === top ? fill : lit ? `color-mix(in srgb,${fill} 82%,#fff)` : dark, o.icon ? 12 : 6, INK); });
    // outline: the hull of everything drawn
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const X = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), H = s => s.reduce((h, p) => { while (h.length > 1 && X(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); return h; }, []);
    g += poly(k, [...H(pts).slice(0, -1), ...H([...pts].reverse()).slice(0, -1)], 'none');
    const c = rot(top.f.c), sq = Math.max(.6, top.n[2]);
    return g + `<g transform="translate(${f1(cx + c[0] * R)} ${f1(cy + c[1] * R)}) rotate(${f1(spin * 57.3)}) scale(${(R / 185 * sq).toFixed(2)} ${(R / 185).toFixed(2)})">${FACE[i](ic)}</g>`;
  }
  function dice(o) {
    const k = kit(o), R = 158, y = 812; let g = '';
    if (o.one !== undefined) return k.shade(500, 860, 300, 16) + die(k, o, 500, 860, 400, o.one, 0);
    [172, 828, 500].forEach((x, j) => { const i = [0, 2, 1][j], t = o.p === undefined ? 1 : clamp((o.p - j * .08) / .8), e = 1 - Math.pow(1 - t, 3), hop = Math.abs(Math.cos(t * Math.PI * 2.5)) * Math.pow(1 - t, 1.6) * 330;
      g += k.shade(x - (1 - e) * 560, y + 2, 140, 13) + die(k, o, x - (1 - e) * 560, y - hop, R, i, -(1 - e) * 4 * Math.PI); });
    return g;
  }

  /* ---- the belt wheels: turn one and it comes back round to itself. A crossed belt reverses the next wheel. ---- */
  function wheels(o) {
    const k = kit(o), R = 142, P = [[196, 196], [804, 196], [804, 804], [196, 804]], cross = [1, 0, 1, 0], th = (o.p ?? 0) * Math.PI * 2; let g = '';
    const belt = (a, b, c, d) => k.line(a, b, c, d, (o.icon ? 34 : 20) + 2 * (o.icon ? 14 : k.W * .8)) + k.line(a, b, c, d, o.icon ? 34 : 20, C.green);
    P.forEach((A, i) => { const B = P[(i + 1) % 4], d = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / d, uy = (B[1] - A[1]) / d, nx = -uy, ny = ux, r = R - 14;
      if (!cross[i]) [1, -1].forEach(s => g += belt(A[0] + nx * r * s, A[1] + ny * r * s, B[0] + nx * r * s, B[1] + ny * r * s));
      else { const c = 2 * r / d, s1 = Math.sqrt(1 - c * c); [1, -1].forEach(s => { const X = (ux * c + nx * s1 * s) * r, Y = (uy * c + ny * s1 * s) * r; g += belt(A[0] + X, A[1] + Y, B[0] - X, B[1] - Y); }); } });
    const dir = [1, -1, -1, 1];
    P.forEach(([x, y], i) => { const a0 = th * dir[i]; g += k.circ(x, y, R, i ? dir[i] > 0 ? '#BFD8C6' : '#E9C08C' : C.green) + k.circ(x, y, 92, C.paper, k.w * 1.2, INK)
      + [0, 1, 2].map(j => { const a = a0 - Math.PI / 2 + j * 2.0944; return k.line(x, y, x + Math.cos(a) * 88, y + Math.sin(a) * 88, o.icon ? 20 : 12, INK); }).join('') + `<circle cx="${x}" cy="${y}" r="${o.icon ? 26 : 20}" fill="${INK}"/>` + (o.icon ? '' : `<g transform="rotate(${f1(a0 * 57.3)} ${x} ${y}) translate(${x} ${y}) scale(${dir[i]} 1)"><path d="M-62 -98A116 116 0 0 1 58 -100M58 -100L30 -112M58 -100L40 -78" fill="none" stroke="${i ? INK : C.paper}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></g>`); });
    return g;
  }

  /* ---- the fuse box: the plan has already failed. One of these is why. ---- */
  function fuses(o) {
    const k = kit(o), p = o.p ?? 1, pop = seg(p, .38, .47), flash = pop * (1 - seg(p, .56, .72)), dead = p >= .47, n = o.icon ? 3 : 4, bad = o.icon ? 1 : 2, w = o.icon ? 118 : 96, gap = (520 - n * w) / (n + 1);
    let burst = '', g = k.shade(520, 904, 420, 16);
    g += k.path('M330 130L90 70V890L330 850Z', C.greenDk) + (o.icon ? '' : k.path('M286 178L134 142V818L286 794Z', 'none', k.w) + k.rect(122, 440, 30, 100, 12, C.brass));
    g += k.rect(330, 90, 600, 800, 22, C.green) + k.rect(370, 130, 520, 720, 12, C.paperDim, k.w * 1.3, INK);
    // the lamp the plan was meant to keep lit
    const on = dead ? 0 : 1; if (on) g += `<circle cx="630" cy="236" r="92" fill="${C.amber}" opacity=".35"/>`;
    g += k.circ(630, 236, 60, on ? '#F8D272' : '#8D8794', undefined, INK) + k.path('M602 246L618 214L642 252L658 220', 'none', o.icon ? 12 : 8, INK);
    for (let i = 0; i < n; i++) { const x = 370 + gap + i * (w + gap), b = i === bad && dead, dy = b ? seg(p, .74, .95) * -34 : 0, y = 372 + dy, c = x + w / 2;
      g += k.rect(x - 8, 350, w + 16, 34, 8, C.steelDk, k.w * 1.3, INK) + k.rect(x - 8, 768, w + 16, 34, 8, C.steelDk, k.w * 1.3, INK);
      g += k.rect(x, y + 60, w, 290, 14, b ? '#5B5560' : '#FBF1D2', undefined, INK) + k.rect(x - 6, y, w + 12, 78, 12, C.brass, undefined, INK) + k.rect(x - 6, y + 324, w + 12, 78, 12, C.brass, undefined, INK);
      g += b ? k.path(`M${c} ${y + 80}V${y + 150}L${c - 16} ${y + 172}M${c} ${y + 322}V${y + 250}L${c + 16} ${y + 228}`, 'none', o.icon ? 18 : 11, '#F2B35C') : k.path(`M${c} ${y + 80}V${y + 150}q-34 20 0 40t0 40t0 40V${y + 322}`, 'none', o.icon ? 18 : 11, C.red);
      if (i === bad && flash > .02) burst = `<g transform="translate(${f1(c)} 570) scale(${flash.toFixed(2)})">${k.path(Array.from({ length: 16 }, (_, j) => { const a = j * Math.PI / 8, r = j % 2 ? 90 : 205; return (j ? 'L' : 'M') + f1(Math.cos(a) * r) + ' ' + f1(Math.sin(a) * r); }).join('') + 'Z', '#F8D272', undefined, INK)}</g>`; }
    return g + burst;
  }

  /* ---- the dominoes: and then what? Each one leans exactly as far as the next one lets it. ---- */
  function dominoes(o) {
    const k = kit(o), n = o.icon ? 3 : 4, h = o.icon ? 560 : 400, w = o.icon ? 150 : 108, s = o.icon ? 270 : 152, fy = o.icon ? 840 : 740, x0 = (1000 - (n - 1) * s - w) / 2 + w, rad = Math.PI / 180;
    // biggest lean of a domino before its top corner meets the next one, which leans by b
    const lim = b => { for (let a = 0; a < 90; a += .25) { const x = h * Math.sin(a * rad), y = h * Math.cos(a * rad), bx = s - w * Math.cos(b * rad), by = w * Math.sin(b * rad), along = (x - bx) * Math.sin(b * rad) + (y - by) * Math.cos(b * rad), off = (x - bx) * Math.cos(b * rad) - (y - by) * Math.sin(b * rad); if (along <= h && off >= 0) return a; } return 90; };
    const t = o.p === undefined ? .8 : clamp(o.p / .92) * n, f = Math.min(n - 1, Math.floor(t)), A = Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) A[i] = i > f ? 0 : i === f ? (i === n - 1 ? 90 : lim(0)) * Math.pow(clamp(t - f), 1.7) : Math.min(90, lim(A[i + 1]));
    const pan = seg(t, n - 2, n) * -(o.icon ? 0 : 236), pips = { 1: [[.5, .5]], 2: [[.28, .28], [.72, .72]], 3: [[.24, .22], [.5, .5], [.76, .78]] }; let g = `<g transform="translate(${f1(pan)} 0)">` + k.shade(500 + seg(t, n - 1, n) * 190, fy + 4, 300 + seg(t, n - 1, n) * 190, 15);
    for (let i = n - 1; i >= 0; i--) { const last = i === n - 1, pc = last ? C.paper : C.green, x = x0 + i * s;
      g += `<g transform="rotate(${f1(A[i])} ${f1(x)} ${fy})">` + k.rect(x - w, fy - h, w, h, 14, last ? C.plum : C.paper) + k.line(x - w + 14, fy - h / 2, x - 14, fy - h / 2, o.icon ? 14 : 7, last ? C.paper : INK)
        + [[(i % 3) + 1, 0], [((i + 1) % 3) + 1, 1]].map(([c, b]) => pips[c].map(([u, v]) => `<circle cx="${f1(x - w + u * w)}" cy="${f1(fy - h + (b + v) * h / 2)}" r="${o.icon ? 19 : 12.5}" fill="${pc}"/>`).join('')).join('') + '</g>'; }
    return g + '</g>';
  }

  /* ---- the rule box: three numbers in, a yes or a no out. Rule in the demo: each bigger than the last. ---- */
  function rulebox(o) {
    const k = kit(o), p = o.p ?? 0, runs = o.runs || [[2, 4, 6], [1, 2, 9], [6, 4, 2]], T = p * (runs.length - 1), i = Math.min(runs.length - 1, Math.floor(T + .5)), f = T % 1, pull = Math.sin(Math.PI * seg(f, .15, .7)), nums = runs[i], yes = nums[0] < nums[1] && nums[1] < nums[2], busy = f > .15 && f < .66;
    let g = k.shade(500, 884, 440, 16) + k.rect(50, 240, 900, 630, 34, C.navy) + (o.icon ? '' : k.rect(86, 276, 828, 558, 20, 'none', k.w * .8, '#8E99CC'));
    nums.forEach((v, j) => { const x = 122 + j * 188, roll = o.icon ? 0 : Math.sin(Math.PI * clamp((f - .3) / .4)) ; g += k.rect(x, 350, 162, 250, 16, C.paper, undefined, INK) + `<g opacity="${(1 - roll * .85).toFixed(2)}">${txt(x + 81, 522, 158, v)}</g>`; });
    [['#4FAE78', yes], [C.red, !yes]].forEach(([c, on], j) => { const lit = on && !busy, y = 412 + j * 128; g += (lit ? `<circle cx="752" cy="${y}" r="72" fill="${c}" opacity=".45"/>` : '') + k.circ(752, y, 48, lit ? c : '#2C3358', undefined, INK) + (lit && !o.icon ? k.path(j ? `M735 ${y - 17}l34 34m0 -34l-34 34` : `M732 ${y + 1}l14 16l26 -32`, 'none', 11, C.paper) : ''); });
    // the slip of tries so far
    if (!o.icon) g += k.rect(122, 664, 538, 120, 14, C.paperDim, undefined, INK) + runs.slice(0, i + 1).map((r, j) => { const ok = r[0] < r[1] && r[1] < r[2], x = 214 + j * 178; return j === i && busy && f >= .5 ? '' : txt(x, 740, 46, r.join(' '), 'w', ok ? '#2F6B52' : C.redDk); }).join('');
    const ly = lerp(350, 640, pull); g += k.rect(842, 420, 36, 260, 18, '#2C3358', undefined, INK) + k.line(860, 550, 860, ly, o.icon ? 40 : 26, INK) + k.circ(860, ly, 40, C.brass);
    return g;
  }

  /* ---- the bridge: two ideas, and the plank where the likeness gives way ---- */
  function bridge(o) {
    const k = kit(o), p = o.p, fell = p === undefined ? 1 : seg(p, .6, .85), deck = 520, px = i => 262 + i * 97, n = 5, bad = 3;
    let g = `<path d="M230 780H770V900H230Z" fill="${C.sea}"/>` + k.line(230, 900, 770, 900, k.W, k.ink) + k.path('M240 784q22 -20 44 0t44 0t44 0t44 0t44 0t44 0t44 0t44 0t44 0t44 0t44 0t44 0', 'none', k.w * 1.2);
    g += k.path(`M40 ${deck}H250V860Q250 900 210 900H40Z`, C.red) + k.path(`M960 ${deck}H750V860Q750 900 790 900H960Z`, C.blue) + (o.icon ? '' : txt(142, 740, 120, 'A', 's', C.paper) + txt(858, 740, 120, 'B', 's', C.paper));
    // rope rails, tied to posts on both banks
    const rail = y => k.path(`M205 ${y}Q500 ${y + 92} 795 ${y}`, 'none', o.icon ? 24 : 12, k.ink);
    g += rail(300) + (o.icon ? '' : [1, 2, 3, 4].map(i => { const u = i / 5, x = 205 + 590 * u, y = 300 + 184 * u * (1 - u); return k.line(x, y, x, deck, k.w * 1.2); }).join(''));
    [205, 795].forEach(x => g += k.rect(x - 22, 262, 44, 262, 10, C.oak));
    for (let i = 0; i < n; i++) { const b = i === bad, dy = b ? fell * 232 : 0; if (o.icon && b) continue; g += at(px(i) + 44, deck + 20 + dy, k.rect(-42, -24, 84, 48, 8, b ? C.pine : C.oak), b ? fell * 24 : 0); }
    if (p !== undefined && !o.icon) { const w = clamp(p / .55), x = lerp(120, px(bad - 1) + 30, ease(w)); g += person(k, x, deck - 6, 5.6, 1, 0, w < 1 ? Math.sin(w * 26) * 4 : 0, {}); }
    return g;
  }

  /* ---- the sieve: small ones fall through, big ones are caught. 12 caught, 1 of them red: the game's 9 in 108.
     The red one never fits a hole. Neither do 11 ordinary ones, and that is the lesson. ---- */
  function sieve(o) {
    const k = kit(o), p = o.p ?? 1, cx = 416, cy = 318, A = 336, B = 124, N = o.icon ? 0 : 33, id = 'sv' + (o.uid || ''), hole = o.icon ? 20 : 13;
    let g = k.shade(430, 904, 330, 16) + k.path('M744 300L952 238', 'none', o.icon ? 78 : 58) + k.path('M744 300L952 238', 'none', o.icon ? 32 : 36, C.steel);
    // the bin fills with everything the test let go
    g += k.path('M236 590H596L564 900H268Z', o.night ? '#C6DCE5' : C.glass);
    const t = i => clamp((p * 1.2 - i / N * .85) / .3), small = (x, y) => k.circ(x, y, 12, C.paper, 5, INK);
    if (o.icon) g += [330, 416, 502].map(x => k.circ(x, 846, 26, C.paper, 13, INK)).join('');
    else for (let i = 0; i < N; i++) { const q = t(i); if (q > .35) { const r = i / 11 | 0; g += small(286 + (i * 4 % 11) * 26 + (r % 2 ? 6 : 0), lerp(560, 880 - r * 23, Math.pow((q - .35) / .65, 2))); } }
    // looking down into it: the holes run right across, on one grid, the same every time
    const dots = (y0, y1, step, dx, squash, inside) => { let h = ''; for (let y = y0, r = 0; y <= y1; y += step, r++) for (let i = -8; i <= 8; i++) { const x = cx + (i + (r % 2) / 2) * dx; if (inside(x, y)) h += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${hole}" ry="${f1(hole * squash)}" fill="${INK}"/>`; } return h; };
    const dx = o.icon ? 96 : 50, bowlY = x => cy + Math.sqrt(Math.max(0, 1 - Math.pow((x - cx) / A, 2)));
    g += k.ell(cx, cy, A, B, C.steelDk) + dots(cy - 86, cy + 86, o.icon ? 58 : 30, dx, .62, (x, y) => Math.pow((x - cx) / (A - 34), 2) + Math.pow((y - cy) / (B - 18), 2) < 1);
    const at0 = i => { const a = i * 2.4, r = Math.sqrt((i + .5) / N); return [cx + Math.cos(a) * r * 262, cy - 4 + Math.sin(a) * r * 84]; };
    const big = o.icon ? [[316, 300], [516, 300], [416, 330]] : [0, 1, 2].flatMap(r => [0, 1, 2, 3].map(c => [cx + (c - 1.5) * (78 + r * 3) + (r % 2 ? 14 : -8), cy - 62 + r * 58])), red = o.icon ? 2 : 6;
    for (let i = 0; i < N; i++) if (t(i) < .18) g += small(...at0(i));
    big.forEach(([x, y], i) => g += k.circ(x, y, i === red ? (o.icon ? 62 : 43) : o.icon ? 46 : 33, i === red ? C.red : C.paper, o.icon ? 16 : 8, INK));
    const wall = `M${cx - A} ${cy}A${A} ${B} 0 0 0 ${cx + A} ${cy}C${cx + A - 6} 500 ${cx + 190} 612 ${cx} 612C${cx - 190} 612 ${cx - A + 6} 500 ${cx - A} ${cy}Z`;
    g += k.path(wall, C.steel) + dots(466, 590, o.icon ? 62 : 32, dx, .8, (x, y) => { const u = (x - cx) / A; return y > cy + B * Math.sqrt(Math.max(0, 1 - u * u)) + hole + 14 && y < 612 - 190 * u * u * 1.25 - hole - 10 && Math.abs(u) < .86; });
    return g + k.ell(cx, cy, A, B, 'none', o.icon ? 34 : 22) + (o.icon ? '' : `<ellipse cx="${cx}" cy="${cy}" rx="${A}" ry="${B}" fill="none" stroke="${C.steelLt}" stroke-width="8"/>`);
  }

  /* ---- the crucible: heat, and what's left ---- */
  function crucible(o) {
    const k = kit(o), p = o.p ?? 1, heat = o.p === undefined ? .8 : seg(p, 0, .4), left = seg(p, .7, .95);
    const flame = (x, h, w, c) => k.path(`M${x - w} 900C${x - w * 1.5} ${900 - h * .5} ${x - w * .1} ${900 - h * .55} ${x - w * .1} ${900 - h}C${x + w * .9} ${900 - h * .7} ${x + w * 1.5} ${900 - h * .3} ${x + w} 900Z`, c);
    let g = k.shade(500, 906, 380, 14);
    g += flame(500, 150 + 130 * heat, 130, C.ember) + flame(330, 90 + 110 * heat, 76, C.ember) + flame(670, 90 + 120 * heat, 76, C.ember) + (o.icon ? '' : `<path d="M440 896C420 ${f1(850 - 40 * heat)} 500 ${f1(830 - 50 * heat)} 500 ${f1(800 - 60 * heat)}C560 ${f1(840 - 40 * heat)} 580 870 556 896Z" fill="#F8D272"/>`);
    // what goes in: five claims. Four burn off, one doesn't.
    g += k.ell(500, 330, 300, 62, C.ironDk);
    const lvl = `<ellipse cx="500" cy="338" rx="262" ry="44" fill="${C.ember}"/><ellipse cx="500" cy="342" rx="${o.icon ? 0 : 180}" ry="26" fill="#F8D272" opacity="${heat.toFixed(2)}"/>`; g += lvl;
    const chip = (x, y, r, c, a) => at(x, y, k.rect(-54, -40, 108, 80, 12, c, undefined, INK), r, a);
    if (!o.icon && o.p !== undefined) [[352, -14, .3], [432, 10, .42], [570, -8, .36], [652, 14, .5]].forEach(([x, r, t0]) => { const q = seg(p, t0, t0 + .3); if (q < 1) g += at(x, lerp(300, 150, q), k.rect(-54, -40, 108, 80, 12, C.paperDim, undefined, INK), r + q * 30, 1 - q, 1 - q * .5); });
    g += chip(516, lerp(292, 306, left), lerp(-6, 7, left), C.plum, 1);
    if (left > .5 || o.p === undefined) g += [[-118, -30, -40], [0, -84, 0], [118, -30, 40]].map(([x, y, a]) => k.path(`M${500 + x * .9} ${286 + y * .95}l${a} ${a ? -22 : -46}`, 'none', o.icon ? 24 : 12, o.night ? '#F8D272' : C.scarf)).join('');
    // the cup: thick clay walls, a pouring lip, held in the ring of its stand
    g += k.path('M200 330C260 392 380 398 500 398C620 398 740 392 800 330L826 330C822 520 770 660 660 742H340C230 660 178 520 174 350L118 306L200 318Z', C.iron);
    if (!o.icon) g += `<path d="M262 452C274 540 304 610 350 666" fill="none" stroke="#8D8794" stroke-width="16" stroke-linecap="round"/>`;
    const post = o.icon ? 56 : 44, bar = d => k.path(d, 'none', post) + k.path(d, 'none', o.icon ? 14 : post - 2 * k.W, C.steelDk);
    g += bar('M108 520V896') + bar('M892 520V896') + k.rect(86, 484, 828, 58, 26, C.steelDk);
    return g;
  }

  /* ---- two thirds: each doll is two thirds the size of the one before, and so is its number ---- */
  function dolls(o) {
    const k = kit(o), n = o.icon ? 3 : 4, H = [600, 400, 266.7, 177.8], cs = [C.red, C.blue, C.scarf, C.plum], nums = [50, 33, 22, 15], fy = 830, wd = .55, gap = o.icon ? 14 : 24;
    const tot = H.slice(0, n).reduce((s, h) => s + h * wd, 0) + gap * (n - 1); let x = (1000 - tot) / 2, g = k.shade(500, fy + 4, tot / 2, 15); const X = H.map(h => { const c = x + h * wd / 2; x += h * wd + gap; return c; });
    for (let i = n - 1; i >= 0; i--) { const t = i ? seg(o.p ?? 1, .1 + (i - 1) * .27, .1 + (i - 1) * .27 + .28) : 1, h = H[i], cx = i ? lerp(X[i - 1], X[i], t) : X[0], s = h / 600, q = v => v * s;
      if (i && t <= 0) continue;
      const P = (a, b) => `${f1(cx + q(a))} ${f1(fy - q(b))}`, c = cs[i], W = Math.max(k.W * (o.icon ? .9 : 1), 0);
      g += k.path(`M${P(-108, 0)}C${P(-190, 90)} ${P(-168, 270)} ${P(-118, 356)}C${P(-150, 520)} ${P(-80, 598)} ${P(0, 598)}C${P(80, 598)} ${P(150, 520)} ${P(118, 356)}C${P(168, 270)} ${P(190, 90)} ${P(108, 0)}Z`, c, W);
      g += k.path(`M${P(-160, 206)}Q${P(0, 160)} ${P(160, 206)}`, 'none', k.w * 1.2, INK);
      g += k.circ(cx, fy - q(462), f1(q(88)), C.skin, k.w * 1.3, INK) + `<path d="M${P(-86, 482)}C${P(-70, 560)} ${P(70, 560)} ${P(86, 482)}C${P(50, 520)} ${P(20, 528)} ${P(0, 540)}C${P(-20, 528)} ${P(-50, 520)} ${P(-86, 482)}Z" fill="${C.hair}"/>`;
      // everyone but the last is looking at the next one along
      const look = i < n - 1 ? 14 : -12; g += [-30, 30].map(e => `<circle cx="${f1(cx + q(e + look))}" cy="${f1(fy - q(462))}" r="${f1(Math.max(q(12), o.icon ? 11 : 5))}" fill="${INK}"/>`).join('');
      if (!o.icon) g += `<path d="M${P(-16 + look, 426)}Q${P(look, 412)} ${P(16 + look, 426)}" fill="none" stroke="${INK}" stroke-width="${f1(Math.max(4, q(8)))}" stroke-linecap="round"/>` + k.ell(cx, fy - q(262), f1(q(94)), f1(q(74)), C.paper, k.w * 1.2, INK) + txt(cx, fy - q(262) + q(33), q(98), nums[i]) + (i && !o.ink ? txt(X[i] + 8, fy - H[i] - 26, 62, '× ⅔', 's', k.ink, `opacity="${seg(t, .7, 1).toFixed(2)}"`) : ''); }
    return g;
  }

  /* ---- the turntable: same two cases, other order. The colours are not the chairs' red and blue on purpose. ---- */
  function turntable(o) {
    const k = kit(o), a = seg(o.p ?? 0, .15, .85) * Math.PI, y0 = 640;
    let g = k.shade(500, 905, 330, 16) + k.path('M360 770H640L700 895H300Z', C.wood) + k.path(`M50 ${y0}V${y0 + 70}A450 120 0 0 0 950 ${y0 + 70}V${y0}Z`, C.oak) + k.ell(500, y0, 450, 120, C.ivory) + (o.icon ? '' : k.ell(500, y0, 392, 98, 'none', k.w, INK));
    const mind = o.answer ? seg(o.p ?? 0, .84, .98) : 0; // o.answer: your verdict on the amber case, which can flip once it comes second
    const card = (t, col, mark, own) => { const x = 500 - Math.cos(t) * 238, y = y0 + 16 + Math.sin(t) * 62, s = 1 + Math.sin(t) * .13, w = 300 * s, h = 460 * s, m = o.icon ? 20 : 13;
      return [y, k.rect(x - w / 2, y - h, w, h, 22, col, undefined, INK) + k.rect(x - w / 2 + 28 * s, y - h + 28 * s, w - 56 * s, h * .56, 12, C.paper, k.w * 1.2, INK) + at(x, y - h * .655, `<path d="${mark}" fill="none" stroke="${INK}" stroke-width="${m}" stroke-linecap="round" stroke-linejoin="round"/>`, 0, 1, s)
        + (o.icon ? '' : k.line(x - w * .3, y - h * .2, x + w * .3, y - h * .2, 12, INK) + k.line(x - w * .3, y - h * .11, x + w * .08, y - h * .11, 12, INK))
        + (o.answer && own ? k.circ(x + w * .4, y - h * .95, 66, mind > .5 ? C.red : '#2E6B4F') + `<path d="${mind > .5 ? 'M-24 -24L24 24M24 -24L-24 24' : 'M-28 2L-8 24L30 -22'}" transform="translate(${f1(x + w * .4)} ${f1(y - h * .95)}) scale(${f1(mind > .5 ? .6 + mind * .4 : 1 - mind)})" fill="none" stroke="${C.paper}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>` : '')]; };
    // the same track with one detail changed: it forks, or it doesn't
    g += [card(a, C.amber, 'M-70 62L70 -62M0 0L70 62', 1), card(a + Math.PI, '#5E9C86', 'M-70 62L70 -62')].sort((m, n) => m[0] - n[0]).map(c => c[1]).join('');
    if (!o.icon) g += ['1', '2'].map((t, i) => txt(262 + i * 476, y0 + 156, 62, t, 's', C.paper)).join('');
    return g;
  }

  const ALL = { turntable, veil, ship, telescope, iceberg, ladder, caliper, dice, wheels, fuses, dominoes, rulebox, bridge, sieve, crucible, bowls, chairs, dolls };
  root.Noesis = { draw: (n, o = {}) => ALL[n](o), names: Object.keys(ALL), svg: (n, o = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"${o.title ? ` role="img" aria-label="${o.title}"` : ''}>${ALL[n](o)}</svg>`, colours: C };
  if (typeof module !== 'undefined') module.exports = root.Noesis;
})(typeof window !== 'undefined' ? window : globalThis);
