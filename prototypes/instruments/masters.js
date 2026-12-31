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
  const tlOnly = o => !!(o.tally || o.say);
  function caliper(o) {
    // Slim everywhere but the tab icon, which needs the weight. sv squeezes the beam; the jaws and slide get narrower too.
    const fat = !!o.icon, k = kit(o.tally && !o.ink ? { ...o, ink: 7.5 } : o), B = fat ? 0 : 20, sv = v => fat ? v : v <= 0 ? v + B : v >= 100 ? v - B : B + v * .6, JW = fat ? 110 : 78, L0 = 160 - JW, SW = fat ? 196 : 156, p = o.p ?? 1, say = o.say, way = o.way || 'down', up = way === 'up', side = way === 'side', J = o.jaw || JAW, T = 100 + J, H = side ? 96 : 130;
    const y0 = up ? 500 + (T - 90) / 2 + 45 : 500 - (T - 90) / 2, M = (u, v) => side ? [150 + sv(v), u] : [u, up ? y0 - sv(v) : y0 + sv(v)];
    const floor = side ? 950 : up ? y0 + 90 - B : y0 + T - B, P = pts => 'M' + pts.map(q => M(...q).map(f1).join(' ')).join('L') + 'Z';
    const box = (u, v, a, b, r, ...x) => { const [x1, y1] = M(u, v), [x2, y2] = M(u + a, v + b); return k.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1), r, ...x); };
    const len = i => side ? H : WORDS[i][0], tall = i => side ? WORDS[i][0] : H, V0 = up ? 112 : 128;
    let g = k.shade(500, floor + 6, side ? 380 : 440, 16), left = 0;
    const gone = i => { const c = WORDS[i][2]; return c < 0 ? 0 : seg(p, .04 + c * .25, .04 + c * .25 + .24); };
    const need = o.p === undefined || tlOnly(o) ? 0 : Math.sin(Math.PI * clamp((p - .82) / .15)); // the last word goes too, nothing is left, and it has to go back
    // the jaw presses first: every gap tightens, then the word gives way
    const press = Math.max(...WORDS.map((_, i) => { const q = gone(i); return clamp(q / .1) * (1 - seg(q, .3, .56)); })), gap = GAP - 9 * press;
    let w = 0; WORDS.forEach((_, i) => { const q = gone(i); w += (len(i) + gap) * (1 - seg(q, .16, .56)); if (q < .3) left++; });
    // tally: a live count from the app. One blank block per word kept, and the jaws sit on the last one. left may be fractional while the jaw slides.
    const tl = o.tally, slot = tl ? Math.min(84, 584 / Math.max(1, tl.total)) : 0;
    const X = say ? say.x : tl ? X0 + slot * tl.left + 2 : X0 + w + 2;
    g += k.path(P([[L0, 50], [160, 50], [160, T], [L0, T - J * .27]]), C.steel) + shadow(P([[L0, 50], [160, 50], [160, T], [L0, T - J * .27]]), o, side ? 0 : -30, side ? -30 : 0) + box(L0, 0, 950 - L0, 100, fat ? 16 : 11, C.steel) + (o.icon ? '' : `<path d="${P([[L0 + 12, up ? 8 : 72], [938, up ? 8 : 72], [938, up ? 28 : 94], [L0 + 12, up ? 28 : 94]])}" fill="${INK}" opacity=".14"/>`);
    if (!o.icon) { g += `<path d="${P([[L0 + 16, up ? 78 : 22], [934, up ? 78 : 22]]).slice(0, -1)}" stroke="${C.steelLt}" stroke-width="${fat ? 14 : 9}" stroke-linecap="round"/>`;
      for (let i = 0; i < 12; i++) { const [a, b] = M(206 + i * 62, 100), [c, d] = M(206 + i * 62, i % 3 ? 72 : 50); g += k.line(a, b, c, d, i % 3 ? k.w : 8, INK); const [e, f] = M(237 + i * 62, 100), [m, n] = M(237 + i * 62, 84); g += fine(`M${e} ${f}L${m} ${n}`, o, .7, 4); } }
    // the words. The jaw presses in, a word is squeezed out, and the rest close up between the jaws.
    if (say) { const a = M(168, V0 - 10), h = say.h || J - 40; g += box(168, V0 - 10, X - 176, h, 14, C.paperDim) + say.lines.map((t, i) => txt((160 + X) / 2, (up ? a[1] - h : a[1]) + h / 2 + (say.size || 36) * .32 + (i - (say.lines.length - 1) / 2) * (say.size || 36) * 1.3, say.size || 36, t)).join(''); }
    else if (tl) for (let i = 0; i < Math.ceil(tl.left - .01); i++) { const m = Math.min(5, slot * .12), u = X0 + i * slot + m, a = Math.min(slot, slot * (tl.left - i)) - 2 * m, h = J - 90, [ax, ay] = M(u, V0); if (a > 1) g += k.rect(ax, up ? ay - h : ay, a, h, Math.min(10, a * .3), C.paperDim, Math.min(k.W, slot * .24), INK); }
    else { let u = X0; const still = [], moving = [], slide = i => WORDS[i][2] < 0 ? 0 : seg(gone(i), .46, 1);
      WORDS.forEach(([a, t, c], i) => { const q = gone(i), d = clamp((q - .1) / .36), sl = slide(i), core = c < 0, [ax, ay] = M(u, V0), x = ax, y = up ? ay - H : ay, h = H;
        // cut words line up from the far right, still in sentence order
        const end = 948 - a - WORDS.reduce((s, [b], j) => s + (j > i ? (b + 20) * slide(j) : 0), 0); let tx, ty;
        const lift = core ? need * (H + 70) : 0;
        if (up) { tx = lerp(x, end, sl); ty = lerp(y, y0 - T + B - H - 24, ease(d)); ty = lerp(ty, y0 - 100 + B - 6 - H, seg(sl, .55, 1)); }
        else if (side) { tx = lerp(lerp(x, 150 + T + 30, ease(d)), end, sl); ty = lerp(y, floor - h, sl * sl); }
        else { tx = lerp(x, end, sl); ty = lerp(y, floor - h, ease(d)); }
        if (!(o.icon && q > 0)) (q > 0 && q < 1 ? moving : still).push(`<g transform="translate(${f1(side ? tx + lift : tx)} ${f1(up ? ty - lift : side ? ty : ty + lift)})"><g opacity="${(1 - .3 * sl).toFixed(2)}">${k.rect(0, 0, a, h, 14, core ? C.plum : C.paperDim)}${o.icon ? '' : txt(a / 2, h / 2 + 14, 41, t, 'w', core ? C.paper : INK)}</g>${!core && sl > .3 ? k.path(`M16 ${h / 2 + 2}H${f1(lerp(16, a - 16, clamp((sl - .3) / .5)))}`, 'none', 6, C.redDk) : ''}</g>`);
        u += (len(i) + gap) * (1 - seg(q, .16, .56)); });
      if (o.icon && !side) g += [642, 794].map(u => k.rect(u, up ? y0 - 106 - H : floor - H, 124, H, 14, C.paperDim) + k.path(`M${u + 32} ${(up ? y0 - 106 : floor) - 34}L${u + 92} ${(up ? y0 - 106 : floor) - H + 34}`, 'none', 20, C.redDk)).join('');
      g += moving.join('') + still.join(''); }
    const term = tl || say || side ? '' : o.term ?? 'Courage'; // the word being defined, engraved on the fixed jaw
    // jaws
    g += k.path(P(fat ? [[60, 0], [60, -52], [114, -90], [132, -90], [132, 0]] : [[L0 + 8, 0], [L0 + 8, -52], [L0 + 44, -90], [L0 + 58, -90], [L0 + 58, 0]]), C.steel);
    g += k.path(P([[X, 100], [X + JW, 100], [X + JW, T - J * .27], [X, T]]), C.steel) + shadow(P([[X, 100], [X + JW, 100], [X + JW, T - J * .27], [X, T]]), o, side ? 0 : -30, side ? -30 : 0) + k.path(P([[X + 20, 0], [X + 20, -90], [X + (fat ? 46 : 34), -90], [X + JW - 8, -52], [X + JW - 8, 0]]), C.steel);
    if (!o.icon) g += `<path d="${P([[L0 + 21, 136], [L0 + 21, T - J * .3]]).slice(0, -1)}${P([[X + JW - 20, 186], [X + JW - 20, T - J * .3]]).slice(0, -1)}" stroke="${C.steelLt}" stroke-width="${fat ? 14 : 9}" stroke-linecap="round"/>`;
    if (term && !o.icon) { const [a, b] = M(L0 + 39, 50 + (T - 50) * .47); g += `<g transform="translate(${f1(a + 15)} ${f1(b)}) rotate(-90)">${txt(0, 0, 48, term, 's', INK)}</g>`; }
    const [wx, wy] = M(X + (fat ? 146 : 112), 160), [nx, ny] = M(X - 14 + SW / 2, 56), wr = fat ? 1 : .8; g += k.circ(wx, wy, 36 * wr, C.steelDk) + (o.icon ? '' : [0, 1, 2, 3, 4, 5].map(i => { const a = i * Math.PI / 3; return `<path d="M${f1(wx + Math.cos(a) * 22 * wr)} ${f1(wy + Math.sin(a) * 22 * wr)}L${f1(wx + Math.cos(a) * 33 * wr)} ${f1(wy + Math.sin(a) * 33 * wr)}" stroke="${INK}" stroke-width="5"/>`; }).join('')) + box(X - 14, -28, SW, 168, fat ? 20 : 15, C.steelLt);
    if (o.icon) g += txt(nx, ny + 36, 124, 1, 's', INK);
    if (!o.icon) g += k.rect(nx - (side ? 42 : 54), ny - 42, side ? 84 : 108, 84, 8, C.paper, k.w, INK) + txt(nx, ny + 22, 66, say ? say.count : tl ? tl.count ?? Math.round(tl.left) : need > .5 ? 0 : left, 's', need > .5 ? C.red : INK);
    return g;
  }

  /* ---- two chairs: wingbacks turned three-quarters, the same angle people are drawn sitting at ---- */
  // Units: a seated adult is 600 tall with feet at 600 and the left edge at 0, facing left. dir 1 mirrors the chair.
  // layer 0 is everything behind a sitter, layer 1 is the near arm and wing in front of them
  const SIT = .88, seatX = (dir, x, e = 0) => dir < 0 ? 570 + e + x * SIT : 430 - e - x * SIT;
  function chair(k, o, e, fy, dir, fill, layer) {
    const P = (x, y) => `${f1(seatX(dir, x, e))} ${f1(fy - (600 - y) * SIT)}`, poly = (...v) => 'M' + v.map(p => P(...p)).join('L') + 'Z';
    const [dark, lite] = { [C.red]: ['#8A412E', '#CF7D61'], [C.blue]: ['#2F4F74', '#6F93BA'] }[fill], d = (t, f) => k.path(t, f);
    // a face of the arm: rolled at the top, straight below
    const arm = x => `M${P(x, 482)}L${P(x, 388)}C${P(x, 352)} ${P(x + 73, 352)} ${P(x + 73, 388)}L${P(x + 73, 482)}Z`;
    const armTop = x => `M${P(x + 14, 366)}L${P(x + 124, 321)}C${P(x + 150, 316)} ${P(x + 178, 322)} ${P(x + 183, 343)}L${P(x + 73, 388)}C${P(x + 70, 366)} ${P(x + 40, 356)} ${P(x + 14, 366)}Z`;
    const roll = x => o.icon ? '' : `<circle cx="${f1(seatX(dir, x + 36, e))}" cy="${f1(fy - 208 * SIT)}" r="13" fill="${lite}" stroke="${INK}" stroke-width="4.5"/><circle cx="${f1(seatX(dir, x + 36, e))}" cy="${f1(fy - 208 * SIT)}" r="4.5" fill="${INK}"/>`;
    if (layer) { const wing = `M${P(438, 132)}C${P(392, 128)} ${P(366, 172)} ${P(372, 226)}C${P(376, 262)} ${P(396, 282)} ${P(394, 326)}L${P(446, 341)}L${P(450, 160)}Z`;
      return d(wing, fill) + shadow(wing, o, dir * 14, 0, .2) + d(poly([335, 388], [445, 343], [445, 437], [335, 482]), dark) + d(armTop(262), lite) + d(arm(262), fill) + shadow(arm(262), o, dir * 14, -8, .16) + roll(262); }
    const back = `M${P(66, 440)}L${P(58, 160)}C${P(58, 92)} ${P(120, 84)} ${P(250, 80)}C${P(384, 84)} ${P(446, 92)} ${P(448, 160)}L${P(446, 440)}Z`, far = `M${P(66, 128)}C${P(20, 126)} ${P(4, 176)} ${P(12, 226)}C${P(18, 262)} ${P(40, 284)} ${P(42, 330)}L${P(96, 330)}L${P(92, 150)}Z`;
    const legs = [[-46, 532, 594], [298, 532, 594], [414, 490, 556]].map(([x, y, h]) => d(`M${P(x - 4, y)}L${P(x + 34, y)}L${P(x + 25, h)}L${P(x + 6, h)}Z`, C.wood)).join('');
    let g = legs + d(back, fill) + shadow(back, o, dir * 26, 20, .16) + d(far, dark);
    if (!o.icon) g += `<path d="M${P(116, 330)}L${P(112, 176)}C${P(112, 136)} ${P(160, 128)} ${P(250, 126)}C${P(330, 128)} ${P(366, 134)} ${P(370, 176)}" fill="none" stroke="${INK}" stroke-width="4.5" opacity=".45" stroke-linecap="round"/>` + [[190, 190], [290, 190], [240, 256], [190, 322], [290, 322]].map(([x, y]) => `<circle cx="${f1(seatX(dir, x, e))}" cy="${f1(fy - (600 - y) * SIT)}" r="6.5" fill="${dark}" stroke="${INK}" stroke-width="3"/>`).join('');
    g += d(poly([12, 388], [122, 343], [122, 392], [12, 436]), dark) + d(armTop(-61), lite) + d(arm(-61), fill) + shadow(arm(-61), o, dir * 14, -8, .16) + roll(-61);
    g += d(poly([12, 434], [122, 389], [372, 389], [262, 434]), lite) + d(poly([12, 434], [262, 434], [262, 484], [12, 484]), fill) + d(poly([-61, 482], [335, 482], [335, 532], [-61, 532]), dark) + d(poly([335, 482], [445, 437], [445, 487], [335, 532]), dark) + shadow(poly([335, 482], [445, 437], [445, 487], [335, 532]), o, 0, -900, .2);
    return g + (o.icon ? '' : Array.from({ length: 15 }, (_, i) => `<circle cx="${f1(seatX(dir, -42 + i * 25.6, e))}" cy="${f1(fy - 93 * SIT)}" r="4" fill="${C.brass}"/>`).join(''));
  }
  // The plain figure, sitting. The app and videos pass a drawn character in o.sitter instead.
  function seated(k, fy, dir, e = 0) {
    const P = (x, y) => `${f1(seatX(dir, x, e))} ${f1(fy - (600 - y) * SIT)}`, limb = (d, w, c) => `<path d="${d}" fill="none" stroke="${k.ink}" stroke-width="${w + 2 * k.W}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const eye = (x, y) => `<ellipse cx="${f1(seatX(dir, x, e))}" cy="${f1(fy - (600 - y) * SIT)}" rx="5" ry="8" fill="${INK}"/>`;
    return limb(`M${P(92, 582)}L${P(52, 584)}`, 26, C.wood) + limb(`M${P(205, 408)}L${P(92, 412)}L${P(90, 552)}`, 46, C.trousers) + limb(`M${P(200, 586)}L${P(158, 588)}`, 26, C.wood)
      + k.path(`M${P(150, 226)}C${P(128, 280)} ${P(140, 370)} ${P(146, 420)}L${P(278, 420)}C${P(300, 350)} ${P(296, 262)} ${P(262, 226)}Q${P(206, 200)} ${P(150, 226)}Z`, C.sleeve) + limb(`M${P(248, 412)}L${P(200, 416)}L${P(198, 556)}`, 46, C.trousers)
      + k.path(`M${P(182, 170)}L${P(182, 218)}Q${P(204, 232)} ${P(226, 216)}L${P(226, 170)}Z`, C.skin) + k.path(`M${P(120, 128)}C${P(116, 62)} ${P(250, 56)} ${P(252, 130)}C${P(252, 176)} ${P(214, 198)} ${P(178, 196)}C${P(144, 194)} ${P(122, 170)} ${P(120, 128)}Z`, C.skin)
      + k.path(`M${P(128, 104)}C${P(112, 52)} ${P(190, 26)} ${P(240, 58)}C${P(284, 86)} ${P(268, 156)} ${P(246, 172)}C${P(238, 146)} ${P(236, 122)} ${P(218, 104)}C${P(190, 110)} ${P(160, 110)} ${P(128, 104)}Z`, C.hair) + eye(146, 134) + eye(180, 134) + `<path d="M${P(150, 166)}Q${P(162, 174)} ${P(176, 166)}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`
      + limb(`M${P(256, 262)}C${P(286, 330)} ${P(270, 372)} ${P(212, 390)}`, 32, C.sleeve) + limb(`M${P(206, 392)}L${P(190, 396)}`, 22, C.skin);
  }
  function bubble(k, o, cx, cy, dir, fill, s, dots) {
    const a = 118, b = 74, X = v => f1(cx + dir * v * s), Y = v => f1(cy + v * s);
    const d = `M${X(-a + 34)} ${Y(-b)}H${X(a - 34)}Q${X(a)} ${Y(-b)} ${X(a)} ${Y(-b + 34)}V${Y(b - 34)}Q${X(a)} ${Y(b)} ${X(a - 34)} ${Y(b)}H${X(-20)}L${X(-62)} ${Y(b + 56)}V${Y(b)}H${X(-a + 34)}Q${X(-a)} ${Y(b)} ${X(-a)} ${Y(b - 34)}V${Y(-b + 34)}Q${X(-a)} ${Y(-b)} ${X(-a + 34)} ${Y(-b)}Z`;
    return s < .02 ? '' : k.path(d, fill, k.W, k.ink) + (dots && !o.icon && !o.ink ? (dir > 0 ? ['My', 'side'] : ['Their', 'side']).map((t, i) => txt(cx, +Y(0) + (i ? 44 : -8) * s, 58 * s, t, 's', dots)).join('') : dots ? [-52, 0, 52].map(v => `<circle cx="${X(v)}" cy="${Y(0)}" r="${(o.icon ? 20 : 15) * s}" fill="${dots}"/>`).join('') : '');
  }
  // An adult next to a wingback: about 62 units tall to the chair's 45. Thigh and shin keep their length in every pose.
  // sit runs 0 (standing) to 1 (seated). The foot stays on the floor. step swings the legs, look sets clothes and colouring.
  function person(k, foot, fy, s, dir, sit, step = 0, look = {}) {
    const LEG = 16.6, P = (a, h) => `${f1(foot + dir * a * s)} ${f1(fy - h * s)}`, skin = look.skin || C.skin, top = look.top || C.sleeve;
    const limb = (d, w, c) => `<path d="${d}" fill="none" stroke="${k.ink}" stroke-width="${f1(w * s + 2 * k.W)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${f1(w * s)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    // the hips swing down and back round the knee
    const ang = sit * 1.5, hx = -LEG * Math.sin(ang) * 1.0 + .6 * sit, hh = 4 + LEG + LEG * Math.cos(ang) + 1.4 * sit;
    const leg = sx => { const dx = hx - sx, dy = hh - 4, d = Math.min(Math.hypot(dx, dy), 2 * LEG - .01), m = Math.sqrt(LEG * LEG - d * d / 4), ux = dx / d, uy = dy / d;
      return limb(`M${P(sx - .4, 1.6)}L${P(sx + 3.2, 1.6)}`, 2.8, look.shoes || C.wood) + limb(`M${P(hx, hh)}L${P(sx + dx / 2 + uy * m, 4 + dy / 2 - ux * m)}L${P(sx, 4)}`, 4, look.trousers || C.trousers); };
    const T = (a, h) => P(hx + a, hh + h), elbow = [lerp(-.6, 2.4, sit), lerp(6.4, 6.6, sit)], hand = [lerp(1.6, 9, sit), lerp(-.6, 5.2, sit)];
    step = step || (sit < .5 ? 1.3 : .9); return '<g class="figure">' + leg(-step) + leg(step)
      + k.path(`M${T(-4.4, -1.6)}C${T(-5.6, 6)} ${T(-5, 16.4)} ${T(.2, 16.6)}C${T(5.2, 16.4)} ${T(5.4, 8)} ${T(4.4, -1.6)}Q${T(0, -3)} ${T(-4.4, -1.6)}Z`, top)
      + (look.cane ? limb(`M${T(6.4, 1)}L${P(hx + 7.4, .6)}`, 1, C.wood) + limb(`M${T(6.4, 1)}Q${T(6, 3.4)} ${T(3.8, 2.6)}`, 1, C.wood) : '')
      + limb(`M${T(.2, 12.6)}L${T(...elbow)}L${T(...(look.cane ? [4.8, 2] : hand))}`, 2.7, top) + k.circ(foot + dir * (hx + (look.cane ? 5.4 : hand[0] + .6)) * s, fy - (hh + (look.cane ? 1.6 : hand[1] - .4)) * s, f1(1.6 * s), skin)
      + k.circ(foot + dir * (hx + 1.2) * s, fy - (hh + 20.8) * s, f1(4.2 * s), skin) + `<circle cx="${f1(foot + dir * (hx + 3.4) * s)}" cy="${f1(fy - (hh + 20.6) * s)}" r="${f1(.62 * s)}" fill="${INK}"/>` + (look.top ? '' : limb(`M${T(-2.6, 15.6)}Q${T(.4, 14)} ${T(3.2, 15.8)}`, 2, C.scarf))
      + k.path(`M${T(3.4, 23.6)}C${T(4.4, 26.6)} ${T(-1, 27)} ${T(-2.8, 24.6)}C${T(-4.8, 22.2)} ${T(-4, 18)} ${T(-1.6, 17.4)}C${T(-.6, 19)} ${T(-1.2, 20.8)} ${T(.2, 22.4)}Q${T(1.8, 23.5)} ${T(3.4, 23.6)}Z`, look.hair || C.hair) + '</g>';
  }
  // At rest each side speaks for itself. In play, you flip into the other chair and speak in its colour.
  function chairs(o) {
    const k = kit(o), p = o.p ?? 0, fy = 935, e = o.spread || 0, bs = o.bubble || 1, cy = o.icon ? 215 : 205 + (1 - bs) * 120;
    const both = l => chair(k, o, e, fy, 1, C.red, l) + chair(k, o, e, fy, -1, C.blue, l);
    // o.only: one chair by itself, so the two can stand apart
    if (o.only) { const red = o.only === 'red', d = red ? 1 : -1, fill = red ? C.red : C.blue; return k.shade(red ? 240 - e : 760 + e, fy, 214, 16) + chair(k, o, e, fy, d, fill, 0) + chair(k, o, e, fy, d, fill, 1) + (o.quiet === o.only || o.quiet === 'both' ? '' : bubble(k, o, red ? 262 - e : 738 + e, cy, d, fill, bs, C.paper)); }
    let g = k.shade(240 - e, fy, 214, 16) + k.shade(760 + e, fy, 214, 16) + both(0);
    // changing seats: the figure turns over like a card, edge-on halfway, and lands facing the other way. Nobody walks.
    if (o.people || o.flip) { const t = seg(p, .26, .56), dir = t < .5 ? 1 : -1, w = Math.abs(Math.cos(t * Math.PI)), x0 = t < .5 ? 282 - e : 718 + e, x = lerp(282 - e, 718 + e, t), lift = Math.sin(t * Math.PI) * 120, moving = t > 0 && t < 1;
      const who = `<g transform="translate(${f1(x)} ${f1(-lift)}) scale(${Math.max(w, .02).toFixed(3)} 1) translate(${f1(-x0)} 0)">${o.flip ? o.flip(dir) : seated(k, fy, dir, e)}</g>`;
      g += (moving ? both(1) + who : who + both(1)) + bubble(k, o, 262 - e, o.flip ? cy : 165, 1, C.red, bs * (1 - seg(p, .1, .2)), C.paper) + bubble(k, o, 738 + e, o.flip ? cy : 165, -1, C.blue, bs * seg(p, .66, .82), C.paper); }
    // o.sitter: whoever is in the chairs, drawn between the chair back and the near arm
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
    const k = kit(o), from = o.from || 'hot', p = o.p ?? (o.hand ? 1 : undefined), side = from === 'cold' ? -1 : 1, both = from === 'both';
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
  // a kit for something drawn at another scale: the outline still comes out the same weight
  const seg2 = (p, a, b) => clamp((p - a) / (b - a)); // seg without the easing
  const kitAt = (o, z) => kit({ ...o, ink: (o.ink || (o.icon ? 24 : 10.5)) / z });
  const at = (x, y, h, r = 0, op = 1, s = 1) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(r)}) scale(${s.toFixed(3)})" opacity="${op.toFixed(2)}">${h}</g>`;
  const txt = (x, y, px, t, fam = 's', fill = INK, x2 = '') => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="middle" ${font(px, fam, fill)} ${x2}>${t}</text>`;
  // soft shading: the part of shape d that a copy of it, moved by (dx, dy), no longer covers
  let cid = 0;
  const shadow = (d, o, dx, dy, op = .17) => { if (o.icon) return ''; const id = 'sh' + (o.uid || '') + '_' + (++cid);
    return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})"><path transform="translate(${f1(dx)} ${f1(dy)})" d="M-3000 -3000H4000V4000H-3000Z${d}" fill="${INK}" fill-rule="evenodd" opacity="${op}"/></g>`; };
  const box = (x, y, w, h) => `M${f1(x)} ${f1(y)}H${f1(x + w)}V${f1(y + h)}H${f1(x)}Z`;
  const dim = (x, y, w, h, o, op = .17, rx = 0) => o.icon ? '' : `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${rx}" fill="${INK}" opacity="${op}"/>`;
  const fine = (d, o, op = .45, w = 5, c = INK) => o.icon ? '' : `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`;
  const screw = (x, y, o, R = 13, c = C.brass) => o.icon ? '' : `<circle cx="${f1(x)}" cy="${f1(y)}" r="${R}" fill="${c}" stroke="${INK}" stroke-width="4"/><path d="M${f1(x - R * .5)} ${f1(y + R * .5)}L${f1(x + R * .5)} ${f1(y - R * .5)}" stroke="${INK}" stroke-width="3.5"/>`;
  const gloss = (d, o, w = 12) => o.icon ? '' : `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" opacity=".5"/>`;

  /* ---- the veil: the curtain closes over three different lives. Which one is yours? ---- */
  function veil(o) {
    const k = kit(o), p = o.p ?? 1, q = seg(p, .25, .8), fy = 900;
    let g = k.shade(500, 966, 480, 14) + k.rect(52, 96, 896, 806, 6, o.night ? '#3A3A44' : '#EADFC8');
    if (!o.icon) g += `<path d="M58 780H942V896H58Z" fill="${INK}" opacity=".08"/>`;
    // three people who differ in the ways a rule could care about
    const who = [[240, 9.2, { top: C.red, hair: C.hair, trousers: '#8D7E99', shoes: '#5A4A6B' }], [500, 6.4, { top: C.amber, hair: '#2B2230', skin: '#B97F55', trousers: C.blue, shoes: C.red }], [742, 8.7, { top: C.blue, hair: '#C9C2BC', skin: '#D9A27A', trousers: '#C2B08C', shoes: '#6B4A2E', cane: 1 }]];
    if (!o.icon && o.people !== 0) who.forEach(([x, s, w]) => g += person(k, x, fy, s, x > 600 ? -1 : 1, 0, 0, w));
    if (o.icon) who.forEach(([x, , w]) => [-36, 36].forEach(d => { g += k.rect(x + d - 26, 680, 52, 180, 6, w.trousers) + k.rect(x + d - 32, 846, 78, 50, 20, w.shoes); }));
    const inner = lerp(178, 497, q), hem = o.icon ? 700 : 716;
    const half = d => { const X = u => 500 + d * (u - 500), a = 92, w = inner - a, n = 5; let hemD = '', folds = '';
      for (let i = n; i > 0; i--) hemD += `Q${f1(X(a + w * (i - .5) / n))} ${hem + 34} ${f1(X(a + w * (i - 1) / n))} ${hem}`;
      for (let i = 1; i < n; i++) if (!o.icon || i % 2 === 0) folds += k.path(`M${f1(X(a + w * i / n))} 190C${f1(X(a + w * i / n + 10))} 420 ${f1(X(a + w * i / n - 8))} 620 ${f1(X(a + w * i / n))} ${hem - 4}`, 'none', o.icon ? 14 : 7, C.plumDk);
      for (let i = 0; i < n; i++) folds += fine(`M${f1(X(a + w * (i + .5) / n))} 240V${hem - 150}`, o, .5, 7, '#8D68A8');
      let deep = ''; if (!o.icon) for (let i = 0; i < n; i++) { const u = a + w * (i + .62) / n, v = a + w * (i + 1) / n; deep += `<path d="M${f1(X(u))} 150C${f1(X(u + 8))} 420 ${f1(X(u - 8))} 620 ${f1(X(u))} ${hem + 12}L${f1(X(v))} ${hem}C${f1(X(v - 8))} 620 ${f1(X(v + 10))} 420 ${f1(X(v))} 150Z" fill="${INK}" opacity=".2"/>`; }
      return k.path(`M${f1(X(a))} 112H${f1(X(inner))}V${hem}${hemD}Z`, C.plum) + deep + dim(Math.min(X(a), X(inner)) + 6, 118, w - 12, 44, o, .2) + folds; };
    g += half(1) + half(-1);
    if (o.icon) g += k.rect(350, 330, 300, 340, 16, C.paper, undefined, INK) + k.path('M428 500l54 58l96 -116', 'none', 40, C.plum);
    if (!o.icon && q > .9) g += at(500, 470, `<rect x="-128" y="-150" width="256" height="300" rx="10" fill="${INK}" opacity=".25" transform="translate(10 14)"/>` + k.rect(-128, -150, 256, 300, 10, C.paper, undefined, INK) + k.circ(0, -132, 15, C.red, k.w, INK) + txt(0, -58, 62, 'Rule', 's') + k.path('M-84 -22H84M-84 18H84M-84 58H30', 'none', 9, '#B9AD96') + k.path('M-58 104l20 22l44 -50', 'none', 13, C.plum), -3, (q - .9) / .1, .9 + .1 * (q - .9) / .1);
    const rod = o.ink ? 22 : 40, kn = o.ink ? 20 : 34; g += k.rect(60, 112 - rod / 2, 880, rod, rod / 2, C.brass) + k.circ(62, 112, kn, C.brass) + k.circ(938, 112, kn, C.brass) + fine('M110 104H890', o, .6, 6, '#F1DDA2');
    if (!o.icon) [1, -1].forEach(d => { for (let i = 0; i < 6; i++) { const x = 500 + d * (112 + (inner - 112) * i / 5 - 500); g += `<rect x="${f1(x - 8)}" y="${112 - rod / 2 - 7}" width="16" height="${rod + 14}" rx="7" fill="#8F7030" stroke="${INK}" stroke-width="4"/>`; } });
    if (q > .9 && !o.icon) { const v = (q - .9) / .1, w = o.ink ? 1.25 : 1; g += at(500, 700, k.path('M-150 -34H150Q166 -34 166 -18V34Q166 50 150 50H-150Q-166 50 -166 34V-18Q-166 -34 -150 -34Z', C.scarf, undefined, INK) + txt(0, 24, 44, 'Which is you?', 'w', INK), 0, v, (.9 + .1 * v) * w); }
    // the theatre around it: stage, posts and a beam. This is what makes it more than a window curtain.
    const post = x => k.rect(x, 90, 56, 812, 6, C.oak) + dim(x + 34, 96, 17, 800, o, .2) + fine(`M${x + 16} 220V430M${x + 22} 520V700`, o, .35);
    g += post(22) + post(922) + k.path('M14 104V60Q14 40 36 40H330Q390 40 425 25Q500 2 575 25Q610 40 670 40H964Q986 40 986 60V104Z', C.oak) + (o.icon ? '' : dim(20, 84, 960, 16, o, .2) + k.circ(500, 56, 20, C.brass, k.w, INK)) + k.rect(4, 896, 992, 62, 12, C.oak) + (o.icon ? '' : dim(10, 930, 980, 23, o, .2) + fine('M60 916H380M520 918H900', o, .35));
    return g;
  }

  /* ---- the ship: every plank, then the flag, then the sails, one at a time. Each part changes to its own colour: burgundy planks to narrower tan ones, the flag red to blue, the sails white to black. The shape never changes. ---- */
  function ship(o) {
    const k = kit(o), N = o.icon ? 4 : 8, n = o.p === undefined ? 1 : o.p * (N + 2.4), OLD = '#7C2D39', NEW = '#E0B983', order = o.icon ? [2, 0, 3, 1] : [5, 1, 3, 6, 0, 4, 7, 2];
    const hull = 'M46 640Q500 776 954 640L884 842H116Z', id = 'hull' + (o.uid || ''), top = i => 46 + 908 * i / N, bot = i => 116 + 768 * i / N;
    const swap = (d, from, to, t) => k.path(d, from) + (t > 0 && t < 1 ? `<g opacity="${ease(t).toFixed(2)}">${k.path(d, to)}</g>` : t >= 1 ? k.path(d, to) : ''), late = i => o.icon ? 0 : clamp(n - N - i);
    let g = k.shade(500, 904, 400, 16) + k.rect(322, 838, 356, 60, 12, C.ivory) + fine('M350 868H650', o, .3);
    g += k.path('M506 200L800 566H506Z', C.paper) + k.path('M462 262L246 580H462Z', C.paper);
    if (late(1) > 0) g += `<g opacity="${ease(late(1)).toFixed(2)}">` + k.path('M506 200L800 566H506Z', '#3A3144') + k.path('M462 262L246 580H462Z', '#2B2333') + `<path d="M506 322L604 322M506 444L702 444M462 374L386 374M462 480L314 480" fill="none" stroke="#fff" stroke-width="5" opacity=".28"/></g>`;
    g += shadow('M506 200L800 566H506Z', o, 34, -18, .1) + shadow('M462 262L246 580H462Z', o, -34, -14, .14);
    // stitched seams and the ropes that hold the sails
    g += fine('M506 322L604 322M506 444L702 444M462 374L386 374M462 480L314 480', o, .3) + fine('M484 150L62 640M484 150L938 640', o, .5, 4, k.ink);
    g += k.rect(470, 92, 28, 616, 10, C.oak) + (late(1) > 0 ? `<g opacity="${ease(late(1)).toFixed(2)}">${k.rect(470, 92, 28, 616, 10, '#D9A66C')}</g>` : '') + swap('M498 98L640 138L498 182Z', OLD, C.blue, late(0));
    g += `<clipPath id="${id}"><path d="${hull}"/></clipPath><path d="${hull}" fill="${OLD}"/><g clip-path="url(#${id})">`;
    order.forEach((c, i) => { const t = clamp(n - i), L = c ? 0 : 40, Q = c < N - 1 ? 0 : 40; if (t > 0) g += `<path d="M${f1(top(c) - L)} 600H${f1(top(c + 1) + Q)}L${f1(bot(c + 1) + Q)} 850H${f1(bot(c) - L)}Z" fill="${NEW}" opacity="${ease(t).toFixed(2)}"/>`;
      // each old plank is replaced by two narrower ones
      if (t > 0 && !o.icon) g += `<path d="M${f1((top(c) + top(c + 1)) / 2)} 640L${f1((bot(c) + bot(c + 1)) / 2)} 842" stroke="${INK}" stroke-width="7" opacity="${ease(t).toFixed(2)}"/>`; });
    for (let i = 1; i < N; i++) g += k.line(top(i), 640, bot(i), 842, o.icon ? 14 : 7, INK);
    if (!o.icon) for (let i = 0; i < N; i++) if (n - order.indexOf(i) < .5) { const a = (top(i) + top(i + 1)) / 2, b = (bot(i) + bot(i + 1)) / 2; g += fine(`M${f1(lerp(a, b, .62))} 762L${f1(lerp(a, b, .86))} 812`, o, .28, 4); }
    g += shadow(hull, o, 0, -74, .16);
    return g + `<path d="M46 666Q500 802 954 666" fill="none" stroke="${INK}" stroke-width="${o.icon ? 0 : 6}" opacity=".55"/></g>` + k.path(hull, 'none');
  }

  /* ---- the telescope: the room's weekly slot ---- */
  // The experience machine: a painted slide shows a perfect sky. Swing it off the lens and the real one is smaller, and real.
  function telescope(o) {
    const k = kit(o), q = o.p === undefined ? 1 : seg(o.p, .3, .75), a = -30, star = 'M0 -92Q12 -12 92 0Q12 12 0 92Q-12 12 -92 0Q-12 -12 0 -92Z';
    let g = k.shade(420, 904, 210, 16) + '<g transform="translate(20 181) scale(.8)">';
    [[-190, 900], [190, 900], [10, 900]].forEach(([dx, y]) => g += k.path(`M476 560L${500 + dx - 24} ${y}H${500 + dx + 24}L524 560Z`, C.oak));
    g += `<g transform="translate(-40 0) rotate(${a} 500 520)">` + k.rect(60, 474, 90, 92, 14, C.brass) + k.rect(140, 456, 250, 128, 12, C.navy) + k.rect(370, 434, 400, 172, 14, C.navy) + k.rect(760, 408, 150, 224, 20, C.brass) + k.ell(912, 520, 30, 104, C.glass)
      + dim(66, 532, 78, 28, o) + dim(150, 546, 214, 32, o) + dim(410, 552, 346, 48, o, .2) + dim(768, 566, 136, 58, o) + k.rect(362, 424, 46, 192, 12, C.brass) + (o.icon ? '' : k.rect(640, 428, 40, 184, 12, C.brass) + k.circ(270, 600, 26, C.brass) + fine('M260 590V610M280 590V610', o, .7, 4) + fine('M800 422V618M838 422V618', o, .4) + fine('M902 460Q892 500 900 540', o, .9, 9, '#fff')) + (o.icon ? '' : `<path d="M430 470H730M166 488H340" stroke="#fff" stroke-width="14" stroke-linecap="round" opacity=".35"/>`);
    // the slide, hinged under the lens
    g += `<g transform="translate(934 640) rotate(${f1(lerp(0, 104, q))})">` + k.rect(-4, -262, 178, 262, 12, C.brass) + k.rect(16, -242, 138, 222, 6, '#2B3163', k.w, INK) + (o.icon ? '' : [[42, -212], [128, -70], [40, -58], [122, -216]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#fff" opacity=".8"/>`).join('')) + at(85, -131, k.path(star, '#FFC845', k.w, INK), 0, 1, .68) + k.circ(0, 0, 22, C.steel) + '</g></g>';
    g += fine('M424 690L356 820M578 700L646 822', o, .35) + k.circ(460, 530, 44, C.brass) + screw(460, 530, o, 18) + '</g>';
    // the real star was there all along
    // and what you see through it now: a plainer sky, one small star, really there
    const see = seg(q, .45, .9), sky = k.circ(0, 0, 118, '#3B4270', undefined, k.ink) + (o.icon ? '' : `<path d="M-92 40A100 100 0 0 0 92 40" fill="none" stroke="#fff" stroke-width="7" opacity=".14"/>`) + [[-58, -34, 5], [52, 44, 5], [-26, 62, 4], [60, -46, 4]].map(([x, y, R]) => o.icon ? '' : `<circle cx="${x}" cy="${y}" r="${R}" fill="#fff" opacity=".6"/>`).join('') + at(0, 0, `<path d="${star}" fill="#F6E3B0"/>`, 0, 1, o.icon ? .52 : .36);
    return g + (see ? (o.icon ? '' : `<g opacity="${see.toFixed(2)}">${fine('M640 350L742 160M702 444L914 296', o, .5, 6, k.ink)}</g>`) + at(846, 200, sky, 0, see, .8 + .2 * see) : '');
  }

  /* ---- the iceberg in its tank: one small thing you can see, three bigger ones under it ---- */
  const BERG = [[[500, 70], [590, 190], [650, 170], [716, 300], [310, 300], [390, 170]], [[310, 300], [716, 300], [800, 470], [214, 470]], [[214, 470], [800, 470], [780, 660], [250, 660]], [[250, 660], [780, 660], [560, 860], [420, 830]]];
  function iceberg(o) {
    const k = kit(o), p = o.p ?? 1, cols = ['#F7FBFC', '#CFE8F0', '#86B9D2', '#46799E'], L = o.labels || (o.icon || o.ink ? [] : ['Event', 'Pattern', 'Setup', 'Belief']), frame = '#7C95A3', lite = '#A9BFCA', thin = o.icon ? 12 : k.w;
    // a glass box seen a little from the right and above: back edges first, then water, berg, front glass
    let g = k.shade(500, 912, 440, 14) + `<path d="M86 116L156 66H924V800L854 850H86Z" fill="${C.glass}"/>` + k.path('M156 66V800H924M156 800L86 850', 'none', thin, '#8FA6B2');
    g += `<path d="M86 350H854V850H86Z" fill="${C.sea}"/><path d="M854 350L924 300V800L854 850Z" fill="#7FB0C6"/>` + k.path('M86 350L156 300H924L854 350Z', '#C6E2EC', thin);
    if (!o.icon) g += `<path d="M86 850V806Q190 780 300 804T520 800T720 806T854 796V850Z" fill="#E3CFA4"/><path d="M86 806Q190 780 300 804T520 800T720 806T854 796" fill="none" stroke="${INK}" stroke-width="5" opacity=".5"/>` + [[190, 826], [330, 832], [610, 826], [770, 830], [470, 838]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="13" ry="7" fill="#B99C68"/>`).join('');
    let b = ''; BERG.forEach((q, i) => { const t = i ? seg(p, .12 + i * .22, .3 + i * .22) : 1; if (t <= 0) return;
      b += `<g opacity="${t.toFixed(2)}">${poly(k, q, cols[i])}${shadow('M' + q.map(v => v.join(' ')).join('L') + 'Z', o, -90, 0, .1)}</g>`; });
    // facets: ice has edges
    b += fine('M500 70L470 210L520 300M590 190L560 300', o, .35, 6) + (p > .5 ? fine('M400 300L370 470M620 300L650 470M480 470L450 660', o, .28, 6) : '') + (p > .9 ? fine('M520 660L500 846', o, .3, 6) : '') + (o.icon ? '' : `<path d="M470 128L410 214" stroke="#fff" stroke-width="16" stroke-linecap="round"/>`);
    L.forEach((t, i) => { const v = i ? seg(p, .2 + i * .22, .34 + i * .22) : 1; if (v > 0) b += txt(510, [262, 404, 584, 744][i], i ? 66 : 58, t, 's', i === 3 ? C.paper : INK, `opacity="${v.toFixed(2)}"`); });
    g += `<g transform="translate(110 106) scale(.75)">${b}</g>`;
    // water in front of the ice, its surface, then the frame and the shine on the glass
    g += `<path d="M86 350H854V800H86Z" fill="${C.sea}" opacity=".22"/>` + k.path('M86 350' + Array.from({ length: 8 }, () => 'q24 -16 48 0t48 0').join(''), 'none', o.icon ? 16 : k.w * 1.3);
    if (!o.icon) g += [[800, 590, 15], [822, 530, 10], [796, 470, 7]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-width="5" opacity=".8"/>`).join('') + `<path d="M128 400V700M128 736V760" stroke="#fff" stroke-width="16" stroke-linecap="round" opacity=".55"/><path d="M176 180L246 134M176 232L300 150" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity=".9"/>`;
    g += k.path('M854 116V850', 'none') + k.path('M854 104L924 54V94L854 146Z', frame) + k.path('M854 840L924 790V846L854 900Z', frame);
    return g + k.path('M924 90V800', 'none') + k.path('M86 104H854L924 54H156Z', lite, thin) + k.path('M112 92H846L892 66H160Z', C.glass, thin) + k.rect(66, 104, 800, 42, 8, frame) + k.path('M86 146V840', 'none') + k.rect(56, 840, 820, 62, 12, frame) + fine('M90 860H842', o, .6, 8, '#C9D8DF');
  }

  /* ---- the ladder: the bottom rung is what you saw. Every rung above it is a bit more story. ---- */
  function ladder(o) {
    const k = kit(o), p = o.p, cols = ['#F0D9A6', '#D9C6D8', '#A983B2', C.plum], ys = [770, 575, 380, 185], z = o.narrow || 1, hh = z < 1 ? 23 : 44;
    const xl = y => 500 - z * (250 - (900 - y) * .06), L = o.labels || (o.icon || o.ink ? [] : ['What I saw', 'What I read in', 'What I decided', 'What I did']);
    let g = k.shade(500, 904, 300 * z, 16);
    // you only ever start with the first one. The rest you put in yourself.
    ys.forEach((y, i) => { const t = p === undefined || !i ? 1 : seg(p, i * .27 - .14, i * .27 + .1), x = xl(y) + 20 * z, w = 1000 - 2 * x; if (t <= 0) return;
      g += `<g opacity="${clamp(t * 9).toFixed(2)}" transform="translate(0 ${f1((1 - t) * -100)})">` + k.rect(x, y - hh, w, 2 * hh, 10, cols[i]) + (L[i] ? txt(500, y + 15, 46, L[i], 'w', i > 1 ? C.paper : INK) : o.icon ? (i ? i === 3 ? at(500, y, `<path d="M-44 -30H4L10 0Q46 4 52 32H-44Z" fill="${C.paper}"/>`, 0, 1, .62) : '' : at(500, y, FACE[0](INK), 0, 1, .7)) : !i ? at(500, y, FACE[0](INK), 0, 1, z < 1 ? .34 : .62) : at(500, y, [, `<circle cx="-8" cy="-6" r="30" fill="none" stroke="${INK}" stroke-width="13"/><path d="M14 17L40 42" stroke="${INK}" stroke-width="17" stroke-linecap="round"/>`, `<path d="M-52 14a24 24 0 0 1 4 -46a32 32 0 0 1 58 -10a26 26 0 0 1 40 30a18 18 0 0 1 -8 26Z" fill="${C.paper}"/><circle cx="-34" cy="34" r="9" fill="${C.paper}"/><circle cx="-54" cy="50" r="6" fill="${C.paper}"/>`, `<path d="M-44 -30H4L10 0Q46 4 52 32H-44Z" fill="${C.paper}"/>`][i], 0, 1, z < 1 ? .4 : .7)) + dim(x + 5, y + hh * .45, w - 10, hh * .5, o, .13) + '</g>'; });
    [1, -1].forEach(d => { const X = v => 500 + d * (v - 500) * z, w = 60 * (z < 1 ? .7 : 1) / z; g += (o.icon ? '' : k.circ(X(222 + w / 2), 896, 24 * (z < 1 ? .6 : 1), C.steel)) + poly(k, [[X(222), 880], [X(222 + w), 880], [X(274 + w), 60], [X(274), 60]], C.oak) + (o.icon ? '' : `<path d="M${f1(X(222 + w * .68))} 876H${f1(X(222 + w - 5))}L${f1(X(274 + w - 5))} 66H${f1(X(274 + w * .68))}Z" fill="${INK}" opacity=".2"/>`) + fine(`M${f1(X(236 + w * .3))} 780L${f1(X(262 + w * .3))} 330M${f1(X(268 + w * .3))} 260L${f1(X(272 + w * .3))} 130`, o, .35) + ys.map(y => screw(X(222 + w / 2 + (900 - y) * .062), y, o, z < 1 ? 9 : 14)).join(''); });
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
  const NO = c => `<circle r="48" fill="none" stroke="${c}" stroke-width="15"/><path d="M-33 33L33 -33" stroke="${c}" stroke-width="15"/>`, WHO = c => `<circle cy="-28" r="28" fill="${c}"/><path d="M-52 54Q-52 8 0 8Q52 8 52 54Z" fill="${c}"/>`;
  // what comes up at rest is one particular answer, not the category: a child, a single coin, the middle of the night
  const GOT = [c => `<circle cx="-18" cy="-4" r="22" fill="${c}"/><path d="M-52 56Q-52 22 -18 22Q16 22 16 56Z" fill="${c}"/><path d="M10 40L34 -10" stroke="${c}" stroke-width="7"/><ellipse cx="38" cy="-34" rx="21" ry="25" fill="${c}"/>`, c => `<circle r="50" fill="none" stroke="${c}" stroke-width="13"/><path d="M-12 -18L4 -28V28M-14 28H22" fill="none" stroke="${c}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`, c => `<path d="M22 -48A50 50 0 1 0 46 26A40 40 0 0 1 22 -48Z" fill="${c}"/>`];
  // what else could have come up: a stranger, a crowd; no money, no words; tonight, years from now
  const ALT = [[c => `<circle cy="-26" r="25" fill="${c}"/><path d="M-46 50Q-46 8 0 8Q46 8 46 50Z" fill="${c}"/>`, c => [-34, 34].map(x => `<circle cx="${x}" cy="-18" r="19" fill="${c}"/><path d="M${x - 31} 40Q${x - 31} 8 ${x} 8Q${x + 31} 8 ${x + 31} 40Z" fill="${c}"/>`).join('')],
    [c => `<circle r="46" fill="none" stroke="${c}" stroke-width="14"/><path d="M-32 32L32 -32" stroke="${c}" stroke-width="14"/>`, c => `<path d="M-50 -34H50V22H4L-20 48V22H-50Z" fill="none" stroke="${c}" stroke-width="13" stroke-linejoin="round"/>`],
    [c => `<path d="M22 -48A50 50 0 1 0 46 26A40 40 0 0 1 22 -48Z" fill="${c}"/>`, c => `<path d="M-34 -48H34M-34 48H34M-26 -48Q-26 -12 0 0Q26 12 26 48M26 -48Q26 -12 0 0Q-26 12 -26 48" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round"/>`]];
  function die(k, o, cx, cy, R, i, spin, face) {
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
    return g + `<g transform="translate(${f1(cx + c[0] * R)} ${f1(cy + c[1] * R)}) rotate(${f1(spin * 57.3)}) scale(${(R / 158 * sq).toFixed(2)} ${(R / 158).toFixed(2)})">${(face || FACE[i])(ic)}</g>`;
  }
  function dice(o) {
    const k = kit(o), R = 158, y = o.icon || o.ink ? 812 : 770; let g = '';
    if (o.one !== undefined) return k.shade(500, 860, 300, 16) + die(k, o, 500, 860, 400, o.one, 0, GOT[o.one]);
    [172, 828, 500].forEach((x, j) => { const i = [0, 2, 1][j], t = o.p === undefined ? 1 : clamp((o.p - j * .08) / .8), e = 1 - Math.pow(1 - t, 3), hop = Math.abs(Math.cos(t * Math.PI * 2.5)) * Math.pow(1 - t, 1.6) * 420;
      g += k.shade(x + (500 - x) * (1 - e) * .06, y + 2, 140, 13) + die(k, o, x + (500 - x) * (1 - e) * .06, y - hop, R, i, -(1 - e) * 4 * Math.PI, e > .93 ? GOT[i] : [FACE[i], ALT[i][1], [WHO, NO, ALT[2][1]][i]][Math.floor((1 - e) * 4.2 * 2) % 3]); });
    // what each one throws: someone else's eyes, a limit, a time
    if (!o.icon && !o.ink) g += ['Who', 'Limit', 'When'].map((t, i) => txt([172, 500, 828][i], 872, 62, t, 's', k.ink)).join('');
    return g;
  }

  /* ---- the belt wheels: turn one and it comes back round to itself. A crossed belt reverses the next wheel. ---- */
  // Three wheels, three belts. An open belt (+) keeps the direction, a crossed one (−) flips it. Two flips cancel, so the push
  // comes back the same way it left, and adds to itself. The push is drawn crossing one belt at a time, so you can follow it.
  function wheels(o) {
    // t counts belts travelled: the push leaves the top wheel, crosses one belt at a time, and is back at the top at 3
    const Z = o.icon ? 1 : .86, k = kitAt(o, Z), T = o.p === undefined ? 3.6 : seg2(o.p, .04, .9) * 3.6, back = clamp((T - 3) / .35), R = o.icon ? 118 : 108, r = R - 8, P = [[500, 160], [846, 768], [154, 768]], cross = [1, 0, 1], dir = [1, -1, -1], col = ['#2F7A5A', '#D9822B'], since = i => i ? Math.max(0, T - i) : T, th = i => since(i) * (since(i) + 1) * 1.15 * (o.p === undefined ? 0 : 1);
    let g = '', chips = '';
    P.forEach((A, i) => { const B = P[(i + 1) % 3], d = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / d, uy = (B[1] - A[1]) / d, nx = -uy, ny = ux, c = 2 * r / d, s1 = Math.sqrt(1 - c * c), bw = o.icon ? 26 : 17, go = clamp(T - i), out = -dir[i]; // out: the run that carries the push away
      const run = s => { const X = cross[i] ? (ux * c + nx * s1 * s) * r : nx * r * s, Y = cross[i] ? (uy * c + ny * s1 * s) * r : ny * r * s, e = cross[i] ? -1 : 1; return [A[0] + X, A[1] + Y, B[0] + e * X, B[1] + e * Y]; };
      [1, -1].forEach(s => { const [a, b, x, y] = run(s), D = `M${f1(a)} ${f1(b)}L${f1(x)} ${f1(y)}`; g += k.path(D, 'none', bw + 2 * (o.icon ? 14 : k.W * .8), INK) + k.path(D, 'none', bw, go > 0 ? col[cross[i]] : '#BDB29B'); });
      // the push itself, riding the belt
      if (!o.icon && go > 0 && go < 1) { const [a, b, x, y] = run(out); g += `<circle cx="${f1(lerp(a, x, go))}" cy="${f1(lerp(b, y, go))}" r="62" fill="#F8D272" opacity=".55"/>` + k.circ(lerp(a, x, go), lerp(b, y, go), 30, '#F8D272', undefined, INK); }
      const mx = (A[0] + B[0]) / 2 + [112, 0, -112][i], my = (A[1] + B[1]) / 2 + [-64, 0, -64][i], lit = go > .4, z = 1 + .35 * Math.sin(Math.PI * clamp((go - .4) / .5)); chips += at(mx, my, k.circ(0, 0, o.icon ? 62 : 54, C.paper, undefined, INK) + k.path(cross[i] ? 'M-25 0H25' : 'M-25 0H25M0 -25V25', 'none', o.icon ? 22 : 17, lit ? col[cross[i]] : '#BDB29B'), 0, 1, o.icon ? 1 : z); });
    P.forEach(([x, y], i) => { const on = i ? clamp(since(i) * 4) : 1, c = i ? '#D9CDB4' : C.plum, m = i ? 1 : 1 + .22 * back, a0 = th(i) * dir[i] * 57.3;
      // back round and stronger: the top wheel gets the push it gave
      if (!i && back) g += [-62, -31, 0, 31, 62].map(d => `<path transform="rotate(${d} ${x} ${y})" d="M${x} ${y - R - 22}V${f1(y - R - 22 - (o.icon ? 22 : 30) * back)}" stroke="#E9A93A" stroke-width="${o.icon ? 20 : 15}" stroke-linecap="round"/>`).join('');
      g += k.circ(x, y, R, c, undefined, INK) + shadow(`M${x - R} ${y}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0Z`, o, -14, -16, .16)
        + `<g opacity="${on.toFixed(2)}" transform="translate(${x} ${y}) scale(${dir[i]} 1) rotate(${f1(Math.abs(a0))}) scale(${f1(R / 130 * 100) / 100})">` + k.path('M-62 -40A74 74 0 0 1 66 -34', 'none', (o.icon ? 32 : 24) * m, i ? INK : C.paper) + `<path d="M${f1(66 + 22 * m)} ${f1(-34 + 34 * m)}L${f1(66 + 24 * m)} ${f1(-34 - 30 * m)}L${f1(66 - 40 * m)} ${f1(-34 + 12 * m)}Z" fill="${i ? INK : C.paper}" stroke="${i ? INK : C.paper}" stroke-width="8" stroke-linejoin="round"/></g>` + k.circ(x, y, 17, C.steel, k.w, INK); });
    if (o.icon) return g + chips;
    // mounted on a board on feet, like something from a classroom
    const K = kit(o), board = (o.hang ? '' : K.shade(500, 966, 450, 13)) + (o.hang ? '' : K.path('M150 880L110 958H230L250 880ZM850 880L890 958H770L750 880Z', C.wood)) + K.rect(20, 16, 960, 876, 34, C.oak) + K.rect(52, 48, 896, 812, 18, '#EFE5CF', K.w * 1.3, INK) + `<path d="M58 54H942V74H78V854H58Z" fill="${INK}" opacity=".1"/>` + [[36, 32], [964, 32], [36, 876], [964, 876]].map(([x, y]) => screw(x, y, o, 10)).join('');
    return board + `<g transform="translate(70 74) scale(.86)">${g}${chips}</g>`;
  }

  /* ---- the fuse box: the plan has already failed. One of these is why. ---- */
  function fuses(o) {
    const k = kit(o), p = o.p ?? 1, pop = seg(p, .38, .47), flash = pop * (1 - seg(p, .56, .72)), dead = p >= .47, n = o.icon ? 3 : 4, bad = o.icon ? 1 : 2, w = o.icon ? 118 : 96, gap = (520 - n * w) / (n + 1);
    let burst = '', g = k.shade(520, 904, 420, 16);
    g += o.icon ? k.path('M330 130L90 70V890L330 850Z', C.greenDk) : `<path d="M330 850L90 890L150 912L345 884Z" fill="${INK}" opacity=".14"/>` + k.path('M330 130L90 70V890L330 850Z', '#2B6049') + k.path('M90 70L62 80V880L90 890Z', '#3F7F63') + `<path d="M325 136L262 120V856L325 846Z" fill="${INK}" opacity=".22"/><path d="M95 80L128 88V878L95 884Z" fill="#fff" opacity=".08"/>`
      + ['M284 186L136 152V446L284 452Z', 'M284 500L136 502V810L284 790Z'].map(d => k.path(d, '#1F4A38', k.w * 1.2) + shadow(d, o, 16, 18, .4)).join('') + `<path d="M280 448L140 442M280 786L140 804" stroke="#6BA88A" stroke-width="6" stroke-linecap="round"/>` + `<ellipse cx="118" cy="494" rx="22" ry="54" fill="${INK}" opacity=".28"/>` + k.rect(98, 430, 28, 100, 12, C.brass) + fine('M106 446V508', o, .8, 6, '#F1DDA2');
    g += k.rect(330, 90, 600, 800, 22, C.green) + k.rect(370, 130, 520, 720, 12, C.paperDim, k.w * 1.3, INK) + (o.icon ? '' : `<path d="M376 136H884V170H408V844H376Z" fill="${INK}" opacity=".2"/><path d="M896 110H922V880H350V858H896Z" fill="${INK}" opacity=".18"/>`);
    g += [[352, 112], [908, 112], [352, 868], [908, 868]].map(([x, y]) => screw(x, y, o, 12, C.steel)).join('') + (o.icon ? '' : k.rect(318, 200, 24, 90, 8, C.steelDk) + k.rect(318, 690, 24, 90, 8, C.steelDk)) + fine('M160 200V780', o, .5, 6, '#4C8B6D') + fine('M400 316H860', o, .3) + (o.icon || o.ink ? '' : txt(474, 256, 62, 'Plan') + fine('M750 220H850M750 246H820', o, .3, 7));
    // the lamp the plan was meant to keep lit
    const on = dead || (p > .2 && Math.sin(p * 90) > .35) ? 0 : 1; if (on) g += `<circle cx="630" cy="236" r="92" fill="${C.amber}" opacity=".35"/>`;
    g += k.circ(630, 236, 60, on ? '#F8D272' : '#8D8794', undefined, INK) + k.path('M602 246L618 214L642 252L658 220', 'none', o.icon ? 12 : 8, INK);
    for (let i = 0; i < n; i++) { const x = 370 + gap + i * (w + gap), b = i === bad && dead, dy = b ? seg(p, .74, .95) * -34 : 0, y = 372 + dy, c = x + w / 2;
      g += k.rect(x - 8, 350, w + 16, 34, 8, C.steelDk, k.w * 1.3, INK) + k.rect(x - 8, 768, w + 16, 34, 8, C.steelDk, k.w * 1.3, INK);
      g += k.rect(x, y + 60, w, 290, 14, b ? '#5B5560' : '#FBF1D2', undefined, INK) + k.rect(x - 6, y, w + 12, 78, 12, C.brass, undefined, INK) + k.rect(x - 6, y + 324, w + 12, 78, 12, C.brass, undefined, INK);
      g += b ? k.path(`M${c} ${y + 80}V${y + 150}L${c - 16} ${y + 172}M${c} ${y + 322}V${y + 250}L${c + 16} ${y + 228}`, 'none', o.icon ? 18 : 11, '#F2B35C') : k.path(`M${c} ${y + 80}V${y + 150}q-34 20 0 40t0 40t0 40V${y + 322}`, 'none', o.icon ? 18 : 11, C.red);
      if (!o.icon && !o.ink) g += txt(c, 838, 32, ['Time', 'Money', 'People', 'Tools'][i], 'w', b ? C.redDk : INK);
      if (o.ink) g += at(c, 827, [FACE[2], GOT[1], WHO, c => `<path d="M-34 40L14 -8" stroke="${c}" stroke-width="20" stroke-linecap="round"/><path d="M44 -22A28 28 0 1 1 20 -46L18 -22Z" fill="${c}"/>`][i](b ? C.redDk : INK), 0, 1, .4);
      if (i === bad && flash > .02) burst = `<g transform="translate(${f1(c)} 570) scale(${flash.toFixed(2)})">${k.path(Array.from({ length: 16 }, (_, j) => { const a = j * Math.PI / 8, r = j % 2 ? 90 : 205; return (j ? 'L' : 'M') + f1(Math.cos(a) * r) + ' ' + f1(Math.sin(a) * r); }).join('') + 'Z', '#F8D272', undefined, INK)}</g>`; }
    return g + burst;
  }

  /* ---- the dominoes: and then what? Each one leans exactly as far as the next one lets it. ---- */
  function dominoes(o) {
    const k = kit(o), H = o.icon ? [300, 430, 610] : [190, 250, 320, 405, 505], n = H.length, W = H.map(h => h * .29), G = H.map(h => h * (o.icon ? .2 : .13)), fy = o.icon ? 840 : 740, rad = Math.PI / 180, X = [];
    // X is the corner each one tips over
    H.reduce((x, h, i) => (X.push(x + W[i]), x + W[i] + G[i]), 0); const tot = X[n - 1], off = (1000 - tot) / 2; X.forEach((_, i) => X[i] += off);
    // biggest lean of domino i before its corner meets the next one, which leans by b
    const lim = (i, b) => { const h = H[i], w = W[i + 1], s = X[i + 1] - X[i]; for (let a = 0; a < 90; a += .25) { const x = h * Math.sin(a * rad), y = h * Math.cos(a * rad), bx = s - w * Math.cos(b * rad), by = w * Math.sin(b * rad), along = (x - bx) * Math.sin(b * rad) + (y - by) * Math.cos(b * rad), of = (x - bx) * Math.cos(b * rad) - (y - by) * Math.sin(b * rad); if (along <= H[i + 1] && of >= 0) return a; } return 90; };
    const t = o.p === undefined ? (o.icon ? 1.7 : 2.7) : clamp(o.p / .92) * n, f = Math.min(n - 1, Math.floor(t)), A = Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) A[i] = i > f ? 0 : i === f ? (i === n - 1 ? 90 : lim(i, 0)) * Math.pow(clamp(t - f), 1.7) : Math.min(90, lim(i, A[i + 1]));
    const q = seg(t, n - 2, n), end = X[n - 1] + H[n - 1], fit = lerp(1, Math.min(1, 940 / (end - X[0] + H[0] * .3)), q), pan = lerp(0, 40 - (X[0] - H[0] * .3) * fit, q), pips = { 1: [[.5, .5]], 2: [[.28, .28], [.72, .72]], 3: [[.24, .22], [.5, .5], [.76, .78]], 4: [[.26, .26], [.74, .26], [.26, .74], [.74, .74]], 5: [[.26, .24], [.74, .24], [.5, .5], [.26, .76], [.74, .76]] }, say = !o.icon && !o.ink;
    let g = `<g transform="translate(${f1(lerp(500 - 500 * fit, pan, q))} ${f1(fy - fy * fit)}) scale(${fit.toFixed(3)})">` + k.shade(500 + q * H[n - 1] / 2, fy + 4, tot / 2 + 20 + q * H[n - 1] / 2, 15);
    for (let i = n - 1; i >= 0; i--) { const last = i === n - 1, h = H[i], w = W[i], z = h / 370, pc = last ? C.paper : C.green, x = X[i], ln = o.icon ? 14 : Math.max(4, 7 * z);
      g += `<g transform="rotate(${f1(A[i])} ${f1(x)} ${fy})">` + k.rect(x - w, fy - h, w, h, 14 * z, last ? C.plum : C.paper) + dim(x - w * .2, fy - h + 5, w * .2 - 5, h - 10, o, last ? .26 : .13) + dim(x - w + 5, fy - h * .07, w - 10, h * .07 - 5, o, last ? .26 : .13)
        + k.line(x - w + 12 * z, fy - h / 2, x - w * .2 - 4, fy - h / 2, ln, last ? C.paper : INK) + (o.icon ? '' : `<circle cx="${f1(x - w * .6)}" cy="${f1(fy - h / 2)}" r="${f1(9 * z)}" fill="${C.brass}" stroke="${INK}" stroke-width="${f1(3.5 * z)}"/>`)
        + [[i + 1, 0]].map(([c, b]) => pips[c].map(([u, v]) => `<circle cx="${f1(x - w + (o.icon ? .1 + u * .8 : u * .82) * w)}" cy="${f1(fy - h + (b + v) * h / 2 * .95 + 3)}" r="${f1((o.icon ? 13 : 12.5) * z)}" fill="${pc}"/>`).join('')).join('') + '</g>'; }
    if (say) g += txt(X[0] + 30, fy + 84, 50, 'First', 's', k.ink) + txt(X[n - 1] - W[n - 1] / 2 + q * H[n - 1] * .55, fy + 84, 50, 'And then?', 's', k.ink);
    return g + '</g>';
  }

  /* ---- the rule box: three numbers in, a yes or a no out. Rule in the demo: each bigger than the last. ---- */
  function rulebox(o) {
    const k = kit(o), p = o.p ?? 1, runs = o.runs || [[2, 4, 6], [1, 2, 9], [6, 4, 2]], T = p * (runs.length - 1), i = Math.min(runs.length - 1, Math.floor(T + .5)), f = T % 1, nums = runs[i], ok = r => r[0] < r[1] && r[1] < r[2], yes = ok(nums), busy = f > .15 && f < .66;
    let g = k.shade(500, 884, 440, 16) + k.rect(50, 200, 900, 670, 34, C.navy) + shadow(box(50, 200, 900, 670), o, -22, -26, .28) + (o.icon ? '' : k.rect(82, 232, 836, 606, 20, 'none', k.w * .8, '#8E99CC') + [[104, 254], [896, 254], [104, 816], [896, 816]].map(([x, y]) => screw(x, y, o, 13, C.steelLt)).join(''));
    // each test costs a coin
    const cy = lerp(96, 236, seg(f, .02, .3)); if (!o.icon && f > .01 && f < .34) g = k.circ(780, cy, 46, C.brass) + k.circ(780, cy, 28, 'none', k.w, '#8F7030') + g;
    if (!o.icon) g += k.rect(706, 186, 148, 30, 10, C.steelDk) + k.rect(728, 194, 104, 13, 6, INK, 0);
    // and you only have so many
    if (!o.icon) for (let c = 0, m = runs.length + 1 - Math.floor(T) - (f > .02 ? 1 : 0); c < m; c++) g += k.rect(520, 172 - c * 25, 104, 25, 9, C.brass) + fine(`M538 ${185 - c * 25}H590`, o, .6, 5, '#F1DDA2');
    nums.forEach((v, j) => { const x = 116 + j * 178, roll = o.icon ? 0 : Math.sin(Math.PI * clamp((f - .3) / .4)); g += k.rect(x, 284, 158, 236, 16, C.paper, undefined, INK) + dim(x + 5, 289, 148, 26, o, .16) + dim(x + 5, 480, 148, 35, o, .08) + `<g opacity="${(1 - roll * .85).toFixed(2)}">${txt(x + 79, 454, 154, v)}</g>`; });
    // one big lamp: fits, or doesn't
    const lit = !busy, c = yes ? '#4FAE78' : C.red; g += (lit ? `<circle cx="782" cy="402" r="118" fill="${c}" opacity=".4"/>` : '') + k.circ(782, 402, 88, lit ? c : '#2C3358', undefined, INK) + (lit ? k.path(yes ? 'M744 404l26 30l50 -62' : 'M748 368l68 68m0 -68l-68 68', 'none', o.icon ? 26 : 20, C.paper) : '');
    // tries so far, and the drawer that stays locked: the rule itself
    if (!o.icon) g += k.rect(116, 574, 514, 226, 14, C.paperDim, undefined, INK) + runs.map((r, j) => { const y = 640 + j * 66; if (j > i || (j === i && busy && f >= .5)) return fine(`M150 ${y - 14}H380`, o, .22, 6); return txt(250, y, 60, r.join('  '), 'w', INK) + k.path(ok(r) ? `M520 ${y - 20}l16 18l30 -36` : `M524 ${y - 38}l36 36m0 -36l-36 36`, 'none', 14, ok(r) ? '#2F6B52' : C.redDk); }).join('');
    g += o.icon ? k.rect(116, 574, 772, 226, 20, C.wood, undefined, INK) + txt(502, 756, 220, '?', 's', C.paper) : k.rect(676, 574, 212, 226, 14, C.wood, undefined, INK) + dim(682, 740, 200, 54, o, .2) + txt(782, 696, 124, '?', 's', C.paper) + k.rect(752, 744, 60, 42, 8, C.brass, k.w, INK) + k.path('M766 740v-10a16 16 0 0 1 32 0v10', 'none', 8, INK) + `<circle cx="782" cy="760" r="6" fill="${INK}"/>`;
    return g;
  }

  /* ---- the bridge: two ideas, and the plank where the likeness gives way ---- */
  function bridge(o) {
    const k = kit(o), p = o.p, fell = p === undefined ? 1 : seg(p, .6, .85), deck = 520, px = i => 262 + i * 97, n = 5, bad = 3;
    let g = `<path d="M230 780H770V900H230Z" fill="${C.sea}"/>` + k.line(230, 900, 770, 900, k.W, k.ink) + k.path('M240 784q22 -20 44 0t44 0t44 0t44 0t44 0t44 0t44 0t44 0t44 0t44 0t44 0t44 0', 'none', k.w * 1.2);
    g += k.path(`M40 ${deck}H250V860Q250 900 210 900H40Z`, C.red) + k.path(`M960 ${deck}H750V860Q750 900 790 900H960Z`, C.blue) + shadow(`M40 ${deck}H250V860Q250 900 210 900H40Z`, o, -34, -20, .2) + shadow(`M960 ${deck}H750V860Q750 900 790 900H960Z`, o, -34, -20, .24) + (o.icon ? '' : `<path d="M46 ${deck + 6}H244V${deck + 30}H46ZM756 ${deck + 6}H954V${deck + 30}H756Z" fill="#fff" opacity=".16"/><path d="M256 850H744V894H256Z" fill="${INK}" opacity=".12"/>`) + (o.icon ? '' : txt(142, 740, 120, 'A', 's', C.paper) + txt(858, 740, 120, 'B', 's', C.paper));
    g += fine('M56 590H104M150 640H226M60 820H128M168 850H214', o, .35, 6) + fine('M944 590H896M850 640H774M940 820H872M832 850H786', o, .35, 6) + fine('M300 838H380M430 866H540M600 834H690', o, .8, 7, '#EAF6FA');
    // rope rails, tied to posts on both banks
    const rail = y => k.path(`M205 ${y}Q500 ${y + 92} 795 ${y}`, 'none', o.icon ? 24 : 12, k.ink);
    g += rail(300) + (o.icon ? '' : [1, 2, 3, 4].map(i => { const u = i / 5, x = 205 + 590 * u, y = 300 + 184 * u * (1 - u); return k.line(x, y, x, deck, k.w * 1.2); }).join(''));
    [205, 795].forEach(x => g += k.rect(x - 22, 262, 44, 262, 10, C.oak) + (o.icon ? '' : k.rect(x - 28, 290, 56, 30, 8, C.pine, k.w)) + fine(`M${x - 6} 350V480M${x + 8} 390V440`, o, .4));
    for (let i = 0; i < n; i++) { const b = i === bad, dy = b ? fell * 232 : 0; g += at(px(i) + 44, deck + 30 + (o.icon && b ? 150 : dy), k.rect(-44, -36, 88, 72, 8, b ? C.pine : C.oak) + (o.icon && !b ? '' : k.path('M-25 -12H25M-25 12H25' + (b ? 'M15 -28L-15 28' : ''), 'none', 13, b ? C.redDk : C.paper)), b ? fell * 24 : 0, 1, o.icon && b ? 1.6 : 1); }
    if (p !== undefined && !o.icon) { const w = clamp(p / .55), x = lerp(120, px(bad - 1) + 30, ease(w)); g += `<g transform="rotate(${f1(-9 * seg(p, .6, .72) + 3 * seg(p, .8, 1))} ${f1(x)} ${deck - 6})">` + person(k, x, deck - 6, 5.6, 1, 0, w < 1 ? Math.sin(w * 26) * 4 : 0, {}) + '</g>'; }
    return g;
  }

  /* ---- the sieve: 36 flagged go in. 33 false alarms drop through and three real cases stay: the game's 9 in 108, a third of the size. ---- */
  function sieve(o) {
    const Z = 1.36, k = kitAt(o, Z), p = o.p ?? 1, N = o.icon ? 13 : 33, cx = 440, cy = 384, A = 166, B = 38, sh = p > .1 && p < .66 ? Math.sin(p * 90) * 6 * (1 - p) : 0, id = 'sv' + (o.uid || '') + '_' + (++cid);
    const ball = (x, y, R, c) => k.circ(x, y, R, c, o.icon ? 9 : 5, INK) + (o.icon ? '' : shadow(`M${f1(x - R)} ${f1(y)}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0Z`, o, -R * .3, -R * .3, .2) + `<path d="M${f1(x - R * .52)} ${f1(y - R * .12)}A${f1(R * .55)} ${f1(R * .55)} 0 0 1 ${f1(x - R * .06)} ${f1(y - R * .54)}" fill="none" stroke="#fff" stroke-width="${f1(R * .17)}" stroke-linecap="round"/>`);
    const R = o.icon ? 26 : 18, S = o.icon ? 50 : 37.4, per = o.icon ? 5 : 7, floor = 756;
    // where each lands: rows that nest like real balls in a glass. The glass is only as tall as it needs to be, so they fill it.
    const end = i => { let row = 0, j = i; while (j >= per - row % 2) { j -= per - row % 2; row++; } return [cx - (per - 1) / 2 * S + (row % 2) * S / 2 + j * S, floor - R - 4 - row * S * .87]; };
    // the pile starts heaped over the reds: nine balls on each of the three, six filling the gaps between
    const HEAP = [[0, 0], [-19, -9], [19, -9], [0, -20], [-20, 10], [20, 10], [0, 19], [-10, -16], [11, -15]];
    const reds = o.icon ? [[0, 2]] : [[-62, 6], [62, 8], [0, 20]];
    const from = i => { if (o.icon) return [cx + (i % 5 - 2) * 40, cy - (i / 5 | 0) * 22]; if (i > 26) return [cx + [-108, -31, 31, 108, -34, 34][i - 27], cy + [4, -8, -8, 4, 20, 20][i - 27]]; const [x, y] = reds[i % 3], [u, v] = HEAP[i / 3 | 0]; return [cx + x + u, cy + y + v]; };
    // the real ones are red all along: buried at first, uncovered as the rest drops through
    let white = '';
    for (let i = 0; i < N; i++) { const t = clamp((p - .12 - (i * (o.icon ? 3 : 7) % N) / N * .4) / .24), [x0, y0] = from(i), [x1, y1] = end(i); white += ball(lerp(x0 + sh * (1 - t), x1, ease(t)), lerp(y0, y1, t * t), R, C.paper); }
    const cup = `M290 404H590L578 ${floor}H302Z`; let g = k.path(cup, o.night ? '#C6DCE5' : C.glass) + shadow(cup, o, -28, 0, .09) + (o.icon ? '' : `<path d="M302 ${floor - 22}H578L577 ${floor - 3}H303Z" fill="${INK}" opacity=".14"/>`);
    g += `<g transform="translate(${f1(sh)} 0)">` + k.path('M606 380L760 345', 'none', o.icon ? 50 : 34) + k.path('M606 380L760 345', 'none', o.icon ? 20 : 18, C.steelDk) + k.circ(782, 340, 22, 'none', o.icon ? 32 : 24) + k.circ(782, 340, 22, 'none', o.icon ? 12 : 9, C.steelLt);
    const rim = (w, c, f) => `<path d="M${cx - A} ${cy}A${A} ${B} 0 0 ${f} ${cx + A} ${cy}" fill="none" stroke="${c}" stroke-width="${w}"/>`, ring = f => rim(o.icon ? 32 : 26, k.ink, f) + rim(o.icon ? 13 : 12, C.steelLt, f);
    g += k.ell(cx, cy, A, B, '#8C959E') + ring(1) + reds.map(([x, y]) => ball(cx + x, cy + y, o.icon ? 50 : 27, C.red)).join('') + '</g>' + white;
    const wall = `M${cx - A} ${cy}A${A} ${B} 0 0 0 ${cx + A} ${cy}C${cx + A - 14} 446 ${cx + 88} 484 ${cx} 484C${cx - 88} 484 ${cx - A + 14} 446 ${cx - A} ${cy}Z`, step = o.icon ? 70 : 26, wire = d => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${o.icon ? 9 : 3.4}" opacity=".55"/>`;
    g += `<g transform="translate(${f1(sh)} 0)"><clipPath id="${id}"><path d="${wall}"/></clipPath><path d="${wall}" fill="#D9DDE0" opacity=".4"/><g clip-path="url(#${id})">`;
    for (let i = -8; i <= 8; i++) g += wire(`M${cx + i * step} ${cy}Q${f1(cx + i * step * .9)} 446 ${f1(cx + i * step * .5)} 492`);
    for (let y = cy + (o.icon ? 50 : 16); y < 484; y += step * .8) g += wire(`M${cx - A} ${f1(y - 24)}Q${cx} ${f1(y + 44)} ${cx + A} ${f1(y - 24)}`);
    g += '</g>' + shadow(wall, o, -40, -14, .14) + k.path(wall, 'none') + ring(0) + '</g>' + (o.icon ? '' : fine('M308 500L313 640', o, .9, 11, '#fff'));
    // what you're counting. Everyone here was flagged; the second check says who really is.
    let say = ''; if (!o.icon && !o.ink) { const q = seg(p, .62, .76), tag = (x, y, w, t, c, op) => op < .02 ? '' : `<g opacity="${op.toFixed(2)}">` + kit(o).rect(x - w / 2, y - 44, w, 88, 16, c, undefined, INK) + txt(x, y + 18, 54, t, 'w', c === C.paper ? INK : C.paper) + '</g>';
      say = tag(470, 150, 400, '36 flagged', C.scarf, 1 - q) + tag(470, 150, 250, '3 real', C.red, q) + tag(470, 946, 470, '33 false alarms', C.paper, q); }
    if (o.ink) { const q = seg(p, .62, .76), K = kit(o), b = (x, y, c, d) => q < .02 ? '' : at(x, y, K.circ(0, 0, 62, c, undefined, INK) + `<path d="${d}" fill="none" stroke="${c === C.paper ? INK : C.paper}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>`, 0, q, .8 + .2 * q); say = b(215, 300, C.green, 'M-26 2L-7 22L28 -20') + b(700, 790, C.paper, 'M-20 -20L20 20M20 -20L-20 20'); }
    return kit(o).shade(470, 874, 250, 14) + `<g transform="translate(${470 - 440 * Z} ${868 - floor * Z}) scale(${Z})">${g}</g>` + say;
  }

  /* ---- the crucible: heat, and what's left ---- */
  function crucible(o) {
    const k = kit(o), p = o.p ?? 1, heat = o.p === undefined ? .8 : seg(p, 0, .4), left = seg(p, .82, .97);
    const flame = (x, h, w, c) => k.path(`M${x - w} 900C${x - w * 1.5} ${900 - h * .5} ${x - w * .1} ${900 - h * .55} ${x - w * .1} ${900 - h}C${x + w * .9} ${900 - h * .7} ${x + w * 1.5} ${900 - h * .3} ${x + w} 900Z`, c);
    let g = k.shade(500, 906, 380, 14) + (o.icon ? '' : k.path('M270 876L730 846', 'none', 56) + k.path('M270 876L730 846', 'none', 36, C.wood) + k.path('M270 846L730 876', 'none', 56) + k.path('M270 846L730 876', 'none', 36, C.oak));
    g += flame(500, 150 + 130 * heat, 130, C.ember) + flame(330, 90 + 110 * heat, 76, C.ember) + flame(670, 90 + 120 * heat, 76, C.ember) + (o.icon ? '' : `<path d="M440 896C420 ${f1(850 - 40 * heat)} 500 ${f1(830 - 50 * heat)} 500 ${f1(800 - 60 * heat)}C560 ${f1(840 - 40 * heat)} 580 870 556 896Z" fill="#F8D272"/>`);
    // what goes in: five claims. Four burn off, one doesn't.
    g += k.ell(500, 304, 264, 76, '#4A4048');
    const lvl = `<ellipse cx="500" cy="308" rx="226" ry="42" fill="${C.ember}"/><ellipse cx="500" cy="312" rx="${o.icon ? 0 : 150}" ry="26" fill="#F8D272" opacity="${heat.toFixed(2)}"/>`; g += lvl;
    const says = c => o.icon ? '' : `<path d="M-32 -13H32M-32 11H14" stroke="${c}" stroke-width="9" stroke-linecap="round"/>`, chip = (x, y, r, c, a) => at(x, y, k.rect(-54, -40, 108, 80, 12, c, undefined, INK) + says(C.paper), r, a);
    if (!o.icon && o.p !== undefined) [[362, -14, .1], [430, 10, .42], [578, -8, .26], [642, 14, .58]].forEach(([x, r, t0]) => { const q = seg(p, t0, t0 + .24); if (q < 1) g += at(x, lerp(270, 130, q), k.rect(-54, -40, 108, 80, 12, C.paperDim, undefined, INK) + says('#8C7F68') + `<rect x="-54" y="-40" width="108" height="80" rx="12" fill="#3A2A24" opacity="${(q * .9).toFixed(2)}"/>`, r + q * 30, 1 - q * q * q, 1 - q * .6); });
    g += chip(516, lerp(262, 276, left), lerp(-6, 7, left), C.plum, 1);
    if (left > .5 || o.p === undefined) g += [[-118, -30, -40], [0, -84, 0], [118, -30, 40]].map(([x, y, a]) => k.path(`M${500 + x * .9} ${256 + y * .95}l${a} ${a ? -22 : -46}`, 'none', o.icon ? 24 : 12, o.night ? '#F8D272' : C.scarf)).join('');
    // the cup: thick clay walls, a pouring lip, held in the ring of its stand
    g += k.path('M238 300C290 366 390 372 500 372C610 372 710 366 762 300L790 306L700 742Q698 760 678 760H322Q302 760 300 742L214 330L160 288L236 288Z', '#A58B7C') + shadow('M238 300C290 366 390 372 500 372C610 372 710 366 762 300L790 306L700 742Q698 760 678 760H322Q302 760 300 742L214 330L160 288L236 288Z', o, -54, -30, .26);
    if (!o.icon) g += `<path d="M276 420L330 690" fill="none" stroke="#D3BFB2" stroke-width="16" stroke-linecap="round"/>`;
    const post = o.icon ? 56 : 44, bar = d => k.path(d, 'none', post) + k.path(d, 'none', o.icon ? 14 : post - 2 * k.W, C.steelDk);
    g += bar('M150 520V896') + bar('M850 520V896') + k.rect(126, 484, 748, 58, 26, C.steelDk) + [180, 820].map(x => screw(x, 513, o, 14, C.steelLt)).join('') + fine('M230 502H770', o, .5, 7, C.steelLt) + fine('M250 386C340 420 660 420 750 386', o, .45, 6);
    return g;
  }

  /* ---- a loop: what comes out goes back in. One ball rides a belt; every time it passes the gate it comes out bigger ---- */
  function loop(o) {
    const k = kit(o), y0 = 520, R = 210, B = o.icon ? 78 : 82, L = 300, len = 2 * L + 2 * Math.PI * R, q = o.p === undefined ? 1 : seg2(o.p, .04, .94), T = 3.13 * (q * .72 + q * q * .28), SZ = o.icon ? [30, 44, 58, 70] : [28, 42, 56, 70];
    // a point on the belt, a share of the way round, starting at the gate and going clockwise
    const pt = f => { let d = ((f % 1) + 1) % 1 * len; const arc = Math.PI * R; if (d < L / 2) return [500 + d, y0 - R, 0]; d -= L / 2; if (d < arc) { const a = d / R - Math.PI / 2; return [650 + Math.cos(a) * R, y0 + Math.sin(a) * R, a + Math.PI / 2]; } d -= arc; if (d < L) return [650 - d, y0 + R, Math.PI]; d -= L; if (d < arc) { const a = d / R + Math.PI / 2; return [350 + Math.cos(a) * R, y0 + Math.sin(a) * R, a + Math.PI / 2]; } return [350 + d - arc, y0 - R, 0]; };
    const oval = r => `M350 ${y0 - r}H650A${r} ${r} 0 0 1 650 ${y0 + r}H350A${r} ${r} 0 0 1 350 ${y0 - r}Z`, ring = (a, b) => oval(a) + oval(b);
    let g = o.hang ? [300, 700].map(x => k.path(`M${x} ${y0 - R - 158}V${y0 - R - 70}`, 'none', 20, C.steelDk) + k.circ(x, y0 - R - 158, 26, C.brass, k.w, INK)).join('') : k.shade(500, 930, 330, 15) + (o.icon ? '' : k.path(`M300 ${y0 + R + 70}L262 924H372L392 ${y0 + R + 70}ZM700 ${y0 + R + 70}L738 924H628L608 ${y0 + R + 70}Z`, C.wood));
    // wooden rail, belt, inner rail
    g += `<g fill-rule="evenodd">` + k.path(ring(R + B + 24, R - B - 18), C.oak) + k.path(ring(R + B, R - B), '#5E5568', k.w * 1.3, INK) + '</g>' + (o.icon ? '' : `<path d="${oval(R + B - 9)}" fill="none" stroke="${INK}" stroke-width="16" opacity=".16"/>`);
    const m = o.icon ? 5 : 14; for (let i = 0; i < m; i++) { const [x, y, a] = pt((i + .5) / m + T), [hx, hy] = pt(T); if (Math.hypot(x - hx, y - hy) > SZ[Math.min(3, Math.floor(T))] + 34) g += `<path transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a * 57.296)})" d="${o.icon ? 'M-20 -34L20 0L-20 34' : 'M-13 -30L13 0L-13 30'}" fill="none" stroke="#A79DB4" stroke-width="${o.icon ? 20 : 11}" stroke-linecap="round" stroke-linejoin="round"/>`; }
    if (!o.icon) g += k.rect(300, y0 + 62, 376, 15, 5, C.oak, k.w, INK);
    const ball = (x, y, r) => k.circ(x, y, f1(r), C.scarf, undefined, INK) + (o.icon ? '' : `<path d="M${f1(x - r * .55)} ${f1(y - r * .1)}A${f1(r * .56)} ${f1(r * .56)} 0 0 1 ${f1(x - r * .05)} ${f1(y - r * .56)}" fill="none" stroke="#fff" stroke-width="${f1(r * .15)}" stroke-linecap="round"/>`);
    const lap = Math.min(3, Math.floor(T)), [bx, by] = pt(T); g += (o.icon ? ball(...pt(.73).slice(0, 2), 40) : '') + ball(bx, by, SZ[lap]);
    // the middle keeps count: how big it was on each lap
    if (!o.icon) g += [[352, 0], [458, 1], [592, 2]].map(([x, i]) => { const c = clamp((T - i) * 6), z = SZ[i]; return `<circle cx="${x}" cy="${y0 + 62 - z}" r="${z}" fill="none" stroke="${o.night ? PALE : INK}" stroke-width="5" stroke-dasharray="4 13" stroke-linecap="round" opacity=".4"/>` + (T - i < .04 && o.p !== undefined ? '' : `<g opacity="${c.toFixed(2)}">${ball(x, y0 + 62 - z, z)}</g>`); }).join('');
    // the gate. It pulses as the ball goes through.
    const near = Math.abs(T - Math.round(T)), kick = T > .5 && near < .05 ? 1 + .07 * (1 - near / .05) : 1;
    return g + at(500, y0 - R, k.rect(-84, -124, 168, 248, 22, C.plum) + (o.icon ? '' : dim(48, -114, 28, 228, o, .2) + screw(-58, -98, o, 9) + screw(58, -98, o, 9) + screw(-58, 98, o, 9) + screw(58, 98, o, 9)) + k.path('M0 -42V42M-42 0H42', 'none', o.icon ? 34 : 27, C.paper), 0, 1, kick);
  }

  /* ---- two thirds: each doll is two thirds the size of the one before, and so is its number ---- */
  function dolls(o) {
    const k = kit(o), n = o.icon ? 3 : 4, H = [600, 400, 266.7, 177.8], cs = [C.red, C.blue, C.scarf, C.plum], nums = [50, 33, 22, 15], fy = 830, wd = .55, gap = o.icon ? 14 : 24, p = o.p ?? 1;
    const tot = H.slice(0, n).reduce((s, h) => s + h * wd, 0) + gap * (n - 1); let x = (1000 - tot) / 2, g = k.shade(500, fy + 4, tot / 2, 15); const X = H.map(h => { const c = x + h * wd / 2; x += h * wd + gap; return c; });
    // step i: doll i opens, the next one rises with the lid on its head, steps out to the right, and the lid drops back
    const u = i => clamp((p - .04 - i * .31) / .3), rise = i => ease(u(i) / .4), out = i => ease((u(i) - .4) / .35), shut = i => ease((u(i) - .72) / .28);
    const one = (i, cx, by) => { const h = H[i], s = h / 600, q = v => v * s, P = (a, b) => `${f1(cx + q(a))} ${f1(by - q(b))}`, W = k.W * (o.icon ? .9 : 1), body = `M${P(-108, 0)}C${P(-190, 90)} ${P(-168, 270)} ${P(-118, 356)}C${P(-150, 520)} ${P(-80, 598)} ${P(0, 598)}C${P(80, 598)} ${P(150, 520)} ${P(118, 356)}C${P(168, 270)} ${P(190, 90)} ${P(108, 0)}Z`;
      let d = k.path(body, cs[i], W) + shadow(body, o, q(-34), q(-18), .2) + k.circ(cx, by - q(462), f1(q(88)), C.skin, k.w * 1.3, INK) + `<path d="M${P(-86, 482)}C${P(-70, 560)} ${P(70, 560)} ${P(86, 482)}C${P(50, 520)} ${P(20, 528)} ${P(0, 540)}C${P(-20, 528)} ${P(-50, 520)} ${P(-86, 482)}Z" fill="${C.hair}"/>`;
      // everyone but the last is looking at the next one along
      const look = i < n - 1 ? 14 : -12; d += [-30, 30].map(e => `<circle cx="${f1(cx + q(e + look))}" cy="${f1(by - q(462))}" r="${f1(Math.max(q(12), o.icon ? 11 : 5))}" fill="${INK}"/>`).join('');
      if (o.icon) d += i > 1 ? '' : txt(cx, by - q(38), q(180), nums[i], 'w', C.paper);
      else d += `<path d="M${P(-16 + look, 426)}Q${P(look, 412)} ${P(16 + look, 426)}" fill="none" stroke="${INK}" stroke-width="${f1(Math.max(4, q(8)))}" stroke-linecap="round"/>` + [-52, 52].map(e => `<circle cx="${f1(cx + q(e + look * .6))}" cy="${f1(by - q(436))}" r="${f1(q(15))}" fill="${C.red}" opacity=".45"/>`).join('') + [-112, -72, 72, 112].map(a => `<circle cx="${f1(cx + q(a))}" cy="${f1(by - q(100 - Math.abs(a) * .12))}" r="${f1(q(13))}" fill="${C.paper}" opacity=".85"/>`).join('') + `<path d="M${P(0, 62)}C${P(-34, 96)} ${P(-26, 130)} ${P(0, 142)}C${P(26, 130)} ${P(34, 96)} ${P(0, 62)}Z" fill="${C.paper}" opacity=".85"/>` + fine(`M${P(-104, 400)}Q${P(0, 340)} ${P(104, 400)}`, o, .5, Math.max(3, q(7)))
        + (z => k.ell(cx, by - q(272), f1(q(94 * z)), f1(q(70 * z)), C.paper, k.w * 1.2, INK) + txt(cx, by - q(272) + q(33 * z), q(98 * z), nums[i]))(o.ink && i > 1 ? 1.3 : 1);
      return { d, P, q, W }; };
    const seam = P => `M${P(-160, 206)}Q${P(0, 160)} ${P(160, 206)}`;
    const back = [], front = [];
    for (let i = 0; i < n; i++) {
      if (i && u(i - 1) <= 0) break;
      const r = i ? rise(i - 1) : 1, t = i ? out(i - 1) : 1, from = i ? X[i - 1] : X[0], up = i ? H[i - 1] * .352 * r * (1 - ease((t - .72) / .28)) : 0, cx = lerp(from, X[i], t), by = fy - up, D = one(i, cx, by), opened = i < n - 1 ? rise(i) * (1 - shut(i)) : 0;
      if (opened < .004) { const whole = D.d + k.path(seam(D.P), 'none', k.w * 1.2, INK); if (i && t < .02) back.push([i, whole]); else front.push(whole); continue; }
      // open: the cup, whatever is rising out of it, the front of the cup, then the lid
      const id = 'dl' + (o.uid || '') + '_' + (++cid), P = D.P, lift = H[i] * .352 * opened, cut = `L${P(260, 206)}L${P(260, -40)}L${P(-260, -40)}L${P(-260, 206)}Z`, lid = `L${P(260, 206)}V${f1(by - D.q(720))}H${f1(cx - D.q(260))}L${P(-260, 206)}Z`;
      const rim = `M${P(-160, 206)}Q${P(0, 252)} ${P(160, 206)}Q${P(0, 160)} ${P(-160, 206)}Z`;
      front.push({ i, cup: k.path(rim, '#4A2F22', k.w * 1.2, INK), wall: `<clipPath id="${id}a"><path d="${seam(P)}${cut}"/></clipPath><g clip-path="url(#${id}a)">${D.d}</g>` + k.path(seam(P), 'none', D.W * .8), lid: `<clipPath id="${id}b"><path d="${seam(P)}${lid}"/></clipPath><g transform="translate(0 ${f1(-lift)})"><g clip-path="url(#${id}b)">${D.d}</g>${k.path(seam(P), 'none', D.W * .8)}</g>` });
    }
    // a doll still inside its parent is drawn between the cup's back and front
    const inside = Object.fromEntries(back), last = front.length - 1;
    return g + front.map((f, m) => typeof f === 'string' ? (m === last ? '' : f) : f.cup + (inside[f.i + 1] || '') + f.wall + f.lid).join('') + (typeof front[last] === 'string' ? front[last] : '');
  }

  /* ---- the turntable: same two cases, other order. The colours are not the chairs' red and blue on purpose. ---- */
  const at0 = at; // the turntable has its own at()
  function turntable(o) {
    const k = kit(o), a = seg(o.p ?? 1, .15, .85) * Math.PI, y0 = 590, E = 190, rim = `M50 ${y0}V${y0 + 70}A450 ${E} 0 0 0 950 ${y0 + 70}V${y0}Z`;
    let g = k.shade(500, 912, 290, 16) + k.path('M370 780H630L690 902H310Z', C.wood) + k.path(rim, C.oak) + shadow(rim, o, -26, -26) + k.ell(500, y0, 450, E, o.icon ? '#5F7F6E' : C.ivory) + (o.icon ? '' : k.ell(500, y0, 408, E * .9, '#5F7F6E', k.w, INK));
    const mind = o.answer ? seg(o.p ?? 1, .84, .98) : 0; // o.answer: your verdict on the amber case, which can flip once it comes second
    // two paper cards lying flat, so they turn with the table. at() puts a point of the tabletop on the page
    const c = Math.cos(a), n = Math.sin(a), at = (u, v, up = 0) => `${f1(500 + u * c + v * n)} ${f1(y0 + (v * c - u * n) * E / 450 - up)}`, quad = (x, up) => 'M' + [[-154, -176], [154, -176], [154, 176], [-154, 176]].map(([u, v]) => at(x + u, v, up)).join('L') + 'Z';
    const line = (x, pts) => 'M' + pts.map(([u, v]) => at(x + u, v, 12)).join('L');
    const card = (x, col, edge, marks, own) => [-x * n, (o.icon ? '' : `<path transform="translate(8 12)" d="${quad(x, 0)}" fill="${INK}" opacity=".25"/>`) + k.path(quad(x, 0), edge) + k.path(quad(x, 12), col)
      + marks.map(m => `<path d="${line(x, m)}" fill="none" stroke="${INK}" stroke-width="${o.icon ? 24 : 15}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')
      , (o.answer && own ? (([bx, by]) => k.circ(bx, by, 50, mind > .5 ? C.red : '#2E6B4F') + `<path d="${mind > .5 ? 'M-19 -19L19 19M19 -19L-19 19' : 'M-22 2L-6 18L22 -16'}" transform="translate(${bx} ${by}) scale(${f1(mind > .5 ? .6 + mind * .4 : 1 - mind)})" fill="none" stroke="${C.paper}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`)(at(x + 12 * c, -192 * (c < 0 ? -1 : 1), 34).split(' ').map(Number)) : '')];
    if (o.icon) { const cd = (x, y, c, m) => k.rect(x - 136, y - 88, 272, 176, 20, c) + k.path(m, 'none', 26, INK), arc = (d, t) => k.path(d, 'none', 24, k.ink) + k.path(t, k.ink, 14, k.ink);
      return g + cd(290, 584, '#F0B94F', 'M206 584H284L364 538M284 584L364 630') + cd(710, 584, '#8CC7AF', 'M630 584H790') + arc('M300 330Q500 190 690 300', 'M728 340L716 262L654 318Z') + ['1', '2'].map((t, i) => at0(268 + i * 464, y0 + E * .857 + 36, k.rect(-54, -44, 108, 88, 14, C.brass, k.w, INK) + txt(0, 30, 92, t, 's', INK), i ? -14 : 14)).join(''); }
    // the same trolley twice, one detail changed: a side track you can switch it to, or a person you could push in its way.
    // The people are little wooden pegs that stay upright while the table turns.
    const peg = (x, y, h, c) => k.path(`M${f1(x - 15)} ${f1(y)}L${f1(x - 9)} ${f1(y - h * .55)}H${f1(x + 9)}L${f1(x + 15)} ${f1(y)}Q${f1(x)} ${f1(y + 8)} ${f1(x - 15)} ${f1(y)}Z`, c, k.W * .62, INK) + k.circ(x, y - h * .74, f1(13.5), c, k.W * .62, INK);
    const tram = (x, y) => k.rect(x - 34, y - 50, 68, 46, 9, C.plum, k.W * .62, INK) + (`<rect x="${f1(x - 23)}" y="${f1(y - 41)}" width="19" height="16" rx="3" fill="${C.glass}"/><rect x="${f1(x + 4)}" y="${f1(y - 41)}" width="19" height="16" rx="3" fill="${C.glass}"/>`) + [-17, 17].map(d => k.circ(x + d, y - 3, f1(7.5), C.steelDk, k.W * .4, INK)).join('');
    const five = [[84, 78], [118, 78], [70, 128], [104, 128], [136, 128]];
    const stood = (x, list) => list.map(([kind, u, v, c]) => { const [X, Y] = at(x + u, v, 12).split(' ').map(Number); return [Y, kind === 't' ? tram(X, Y) : peg(X, Y, kind === 'b' ? 74 : 56, c)]; });
    const line5 = [[78, -26], [116, -26], [62, 26], [98, 26], [134, 26]];
    const track = [[-108, 0], [0, 0], [96, -100]], cards = [card(-200, '#F0B94F', '#B98428', [track, [[0, 0], [96, 100]]], 1), card(200, '#8CC7AF', '#4F8C76', [[[-108, 0], [120, 0]]])];
    const on = [stood(-200, [['t', -104, 0], ['p', 104, -104, C.red], ...five.map(q => ['p', ...q, C.paper])]), stood(200, [['t', -104, 0], ['b', -6, -84, C.red], ...line5.map(q => ['p', ...q, C.paper])])].map(l => l.sort((a, b) => a[0] - b[0]).map(q => q[1]).join(''));
    // your verdict sits above the people
    g += cards.map((m, i) => [m[0], m[1] + on[i] + (m[2] || '')]).sort((m, q) => m[0] - q[0]).map(m => m[1]).join('');
    // what you said when it came first
    if (o.answer && mind > .02) g += `<g opacity="${mind.toFixed(2)}" transform="translate(404 826) rotate(5)">` + k.rect(-62, -36, 124, 72, 8, '#F0B94F', k.w, INK) + `<path d="M-48 0H-32L-12 -18M-32 0L-12 18" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 2L22 16L46 -15" fill="none" stroke="${C.green}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    // first and second belong to the table, not to the cases
    const plain = o.ink; g += [plain ? '1' : '1st', plain ? '2' : '2nd'].map((t, i) => at0(268 + i * 464, y0 + E * .857 + 36, plain ? k.rect(-50, -40, 100, 80, 14, C.brass, k.w, INK) + txt(0, 27, 84, t, 's', INK) : k.rect(-60, -26, 120, 52, 9, C.brass, k.w, INK) + txt(0, 17, 48, t, 's', INK), i ? -14 : 14)).join('');
    return g;
  }

  /* ---- the scale: all you have on the left, what an option takes on the right. The third parcel is too much, so it comes off and a smaller one goes on. ---- */
  function scale(o) {
    const k = kit(o), p = o.p, cx = 500, top = 190, arm = 286, drop = 330, full = 210, thin = k.w * 1.3;
    const PARCELS = [{ h: 84, w: 196, c: C.scarf, on: .04 }, { h: 70, w: 164, c: C.green, on: .24 }, { h: 122, w: 176, c: C.blue, on: .44, off: .62 }, { h: 56, w: 128, c: C.plum, on: .8 }];
    // each parcel comes down for .14 of the time, and the beam answers as it lands
    const land = q => p === undefined ? (q.off ? 0 : 1) : seg(p, q.on, q.on + .14) - (q.off ? seg(p, q.off, q.off + .12) : 0);
    const felt = q => p === undefined ? (q.off ? 0 : 1) : seg(p, q.on + .1, q.on + .18) - (q.off ? seg(p, q.off, q.off + .07) : 0);
    const tilt = clamp((PARCELS.reduce((sum, q) => sum + q.h * felt(q), 0) - full) / full, -1, 1) * 11, a = tilt * Math.PI / 180;
    const pan = (d, inside) => { const x = cx + d * arm * Math.cos(a), y = top + d * arm * Math.sin(a), Y = y + drop;
      return k.path(`M${f1(x - 138)} ${f1(Y)}L${f1(x)} ${f1(y)}L${f1(x + 138)} ${f1(Y)}`, 'none', thin) + inside(x, Y) + k.path(`M${f1(x - 158)} ${f1(Y)}H${f1(x + 158)}Q${f1(x + 132)} ${f1(Y + 56)} ${f1(x)} ${f1(Y + 56)}T${f1(x - 158)} ${f1(Y)}Z`, C.brass) + fine(`M${f1(x - 118)} ${f1(Y + 17)}Q${f1(x - 60)} ${f1(Y + 38)} ${f1(x + 10)} ${f1(Y + 38)}`, o, .8, 9, '#F6DC92') + k.circ(x, y, o.icon ? 24 : 17, C.brass); };
    let g = k.shade(cx, 904, 250, 15);
    g += k.path(`M${cx - 24} 850L${cx - 13} ${top}H${cx + 13}L${cx + 24} 850Z`, C.brass) + k.path('M300 900Q306 842 392 838H608Q694 842 700 900Z', C.brass) + shadow('M300 900Q306 842 392 838H608Q694 842 700 900Z', o, -40, -14, .16) + fine('M352 868Q372 856 420 856H520', o, .8, 10, '#F6DC92');
    // the needle swings over one mark: level
    if (!o.icon) g += k.path(`M${cx - 62} 318Q${cx} 366 ${cx + 62} 318`, 'none', thin) + k.line(cx, 326, cx, 358, thin);
    g += pan(-1, (x, Y) => k.rect(x - 92, Y - 104, 184, 104, 10, C.brass) + k.rect(x - 66, Y - 176, 132, 72, 10, C.brass) + k.rect(x - 14, Y - 194, 28, 20, 4, C.brass, k.w) + k.circ(x, Y - 206, 19, C.brass, k.w) + fine(`M${f1(x - 72)} ${f1(Y - 80)}H${f1(x - 10)}M${f1(x - 48)} ${f1(Y - 156)}H${f1(x - 4)}`, o, .8, 10, '#F6DC92'));
    g += pan(1, (x, Y) => { let y = Y, out = ''; PARCELS.forEach(q => { const t = land(q); if (t <= .01) return; const Z = y - (1 - t) * 190; out += `<g opacity="${clamp(t * 3).toFixed(2)}">` + k.rect(x - q.w / 2, Z - q.h, q.w, q.h, 8, q.c) + k.line(x, Z - q.h, x, Z, k.w, INK) + k.line(x - q.w / 2, Z - q.h / 2, x + q.w / 2, Z - q.h / 2, k.w, INK) + '</g>'; y -= q.h * (q.off ? t : 1); }); return out; });
    g += `<g transform="rotate(${f1(tilt)} ${cx} ${top})">` + (o.icon ? '' : k.path(`M${cx - 9} ${top + 20}L${cx} 330L${cx + 9} ${top + 20}Z`, C.red, k.w)) + k.path(`M${cx - arm - 16} ${top - 8}Q${cx - 130} ${top - 30} ${cx} ${top - 34}T${cx + arm + 16} ${top - 8}V${top + 10}Q${cx + 130} ${top + 8} ${cx} ${top + 30}T${cx - arm - 16} ${top + 10}Z`, C.brass) + fine(`M${cx - 220} ${top - 10}Q${cx - 100} ${top - 20} ${cx - 34} ${top - 20}`, o, .8, 9, '#F6DC92') + '</g>';
    return g + k.path(`M${cx - 18} ${top - 30}Q${cx} ${top - 92} ${cx + 18} ${top - 30}Z`, C.brass) + k.circ(cx, top, 24, C.brass) + (o.icon ? '' : screw(cx, top, o, 10));
  }

  const ALL = { scale, turntable, veil, ship, telescope, iceberg, ladder, caliper, dice, loop, wheels, fuses, dominoes, rulebox, bridge, sieve, crucible, bowls, chairs, dolls };
  root.Noesis = { draw: (n, o = {}) => ALL[n](o), names: Object.keys(ALL), svg: (n, o = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"${o.title ? ` role="img" aria-label="${o.title}"` : ''}>${ALL[n](o)}</svg>`, colours: C };
  if (typeof module !== 'undefined') module.exports = root.Noesis;
})(typeof window !== 'undefined' ? window : globalThis);
