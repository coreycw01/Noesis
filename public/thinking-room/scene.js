/* The room's furniture, once, for both ways of seeing it. Each wall is 1200 wide, with the
   floor line at 640. A piece is one flat drawing that stands some way out from its wall.
   The flat room lays the walls side by side and draws only the fronts. The 3D room also
   uses the tops, the sides and the real floor. */
(function (root) {
  const box = (x, y, w, h, c = 'P', rx = 0) => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>`;
  const line = (a, b, c, d, k = 'L') => `<path class="${k}" d="M${a} ${b}L${c} ${d}"/>`;
  const path = (d, c = 'L') => `<path class="${c}" d="${d}"/>`;
  const dot = (x, y, r, c = 'P') => `<circle class="${c}" cx="${x}" cy="${y}" r="${r}"/>`;
  const FLOOR = 640;

  function build() {
    const pieces = [], shadows = [];
    // The same books and stars every time.
    let seed = 7; const chance = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    // left and lower move a piece from where it is drawn.
    const front = (wall, x, y, w, h, out, art, more) => pieces.push({ kind: 'front', wall, x: x - (more?.left || 0), y: y + (more?.lower || 0), w, h, out, art: { box: `${x} ${y} ${w} ${h}`, svg: art }, ...more });
    const top = (wall, x, y, w, deep, c = 'W', out = 11) => pieces.push({ kind: 'top', wall, x, y, w, h: deep, out, c });
    const side = (wall, x, y, deep, h, c = 'W', out = 10) => pieces.push({ kind: 'side', wall, x, y, w: deep, h, out, c });
    const shadow = (wall, x, out, wide, deep) => shadows.push({ wall, x, out, wide, deep });

    const table = (wall, x, y, w, deep) => { const legs = line(x + 18, y + 14, x + 18, FLOOR) + line(x + w - 18, y + 14, x + w - 18, FLOOR);
      front(wall, x, y, w, FLOOR - y + 2, 6, legs, { only: '3d' }); top(wall, x, y + 4, w, deep);
      front(wall, x - 2, y - 2, w + 4, FLOOR - y + 4, deep, box(x, y, w, 14, 'W', 3) + legs + line(x + 18, FLOOR - 44, x + w - 18, FLOOR - 44, 'l')); shadow(wall, x + w / 2, deep / 2, w / 2, deep / 2); };
    const books = (x, y, list) => { let at = y; return list.map(([w, h, c, turn]) => { at -= h; return `<g transform="rotate(${turn || 0} ${x} ${at})">` + box(x - w / 2, at, w, h, c, 2) + line(x - w / 2 + 9, at + 2, x - w / 2 + 9, at + h - 2, 'l') + '</g>'; }).join(''); };
    const plant = (x, y, k) => Array.from({ length: 9 }, (_, i) => { const lean = (i - 4 || .35) * 15 * k, tall = (96 - Math.abs(i - 4) * 13) * k;
      return path(`M${x} ${y}C${x + lean * .2} ${y - tall * .6} ${x + lean * .7} ${y - tall} ${x + lean * 1.5} ${y - tall * .96}C${x + lean * 1.1} ${y - tall * .7} ${x + lean * .5} ${y - tall * .35} ${x + 5} ${y}Z`, i % 2 ? 'leaf dark' : 'leaf'); }).join('');
    const pot = (x, y, w, h) => path(`M${x - w / 2} ${y - h}H${x + w / 2}L${x + w * .36} ${y}H${x - w * .36}Z`, 'clay') + box(x - w / 2 - 4, y - h - 4, w + 8, 11, 'clay', 3);

    /* Window: the sky, a seat under it, a table each side. */
    const arch = 'M400 470V210a200 200 0 0 1 400 0v260z';
    let sky = `<path d="${arch}" fill="url(#rm-skyd)" class="by-day"/><path d="${arch}" fill="url(#rm-skyn)" class="by-night"/><g class="stars by-night">`;
    for (let i = 0; i < 44; i++) { const a = chance() * Math.PI, far = chance() * 188, low = chance() > .5; sky += `<circle cx="${(600 + Math.cos(a) * far).toFixed(0)}" cy="${(low ? 215 + chance() * 235 : 210 - Math.sin(a) * far).toFixed(0)}" r="${(chance() * 1.4 + .5).toFixed(1)}" style="animation-delay:${(-chance() * 5).toFixed(1)}s"/>`; }
    sky += '</g><g class="by-night"><circle cx="700" cy="150" r="27" fill="#F3EFE0"/><circle cx="689" cy="143" r="25" fill="#0F1723"/></g><g class="by-day" fill="#fff" opacity=".85">'
      + [[455, 180, 90], [640, 130, 100]].map(([x, y, w]) => `<path d="M${x} ${y}q${w * .2} -22 ${w * .45} -6q${w * .2} -16 ${w * .4} 4q${w * .15} 2 ${w * .15} 10z"/>`).join('') + '</g>';
    front(0, 366, 0, 468, 500, 1, sky + path(arch) + line(600, 10, 600, 470) + line(400, 300, 800, 300) + path('M420 470V214a180 180 0 0 1 360 0v256', 'l') + box(380, 470, 440, 18, 'W'));
    front(0, 320, 20, 560, 600, 20, [-1, 1].map(d => { const X = v => 600 + d * v;
      return path(`M${X(262)} 36H${X(200)}C${X(208)} 220 ${X(230)} 330 ${X(248)} 392Q${X(236)} 480 ${X(222)} 588Q${X(242)} 600 ${X(262)} 588Z`, 'cloth') + path(`M${X(246)} 40C${X(250)} 220 ${X(256)} 330 ${X(257)} 392Q${X(254)} 480 ${X(250)} 586M${X(222)} 40C${X(228)} 220 ${X(244)} 330 ${X(252)} 392Q${X(245)} 480 ${X(234)} 586`, 'l') + box(Math.min(X(265), X(243)), 386, 22, 13, 'W', 6); }).join('') + box(326, 30, 548, 10, 'W', 5));
    side(0, 390, 520, 70, 120); side(0, 810, 520, 70, 120); top(0, 398, 507, 404, 70, 'P');
    front(0, 386, 504, 428, 138, 70, box(390, 520, 420, 120, 'W') + box(398, 507, 404, 21, 'P', 10) + [470, 600, 730].map(x => line(x, 530, x, 640, 'l')).join(''));
    shadow(0, 600, 60, 215, 34);
    table(0, 100, 430, 240, 72); table(0, 858, 430, 264, 72);
    front(0, 100, 280, 240, 152, 36, books(268, 430, [[104, 20, 'P', 0], [92, 17, 'cover', 0], [80, 15, 'W', -3]]) + plant(172, 372, .95) + pot(172, 430, 66, 58));

    /* Desk: the bookshelf, today's slate, the note board and the drawers. */
    let shelf = box(30, 110, 388, 530, 'W', 2);
    for (let y = 150; y < 640; y += 98) { shelf += line(30, y + 70, 418, y + 70); let x = 42; while (x < 402) { const w = 12 + chance() * 16, h = 44 + chance() * 20, c = chance(); shelf += `<rect class="${c > .78 ? 'cover' : c > .4 ? 'W' : 'P'}" x="${x.toFixed(0)}" y="${(y + 70 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" rx="1"/>`; x += w + 2; } }
    side(1, 418, 110, 58, 530); front(1, 26, 104, 396, 538, 58, shelf); shadow(1, 224, 70, 215, 30);
    front(1, 18, 112, 412, 24, 66, box(20, 118, 408, 7, 'rail', 3) + box(42, 113, 8, 17, 'rail', 2) + box(398, 113, 8, 17, 'rail', 2));
    front(1, 456, 156, 308, 194, 5, box(460, 160, 300, 180, 'W', 4) + '<rect x="472" y="172" width="276" height="156" rx="2" fill="#2f3a36"/><g id="room-slate"></g>');
    side(1, 420, 572, 130, 68); side(1, 1036, 572, 130, 68); top(1, 420, 552, 640, 130);
    front(1, 416, 550, 650, 92, 130, box(420, 552, 640, 20, 'W', 3) + box(436, 572, 20, 68, 'W') + box(1024, 572, 20, 68, 'W')); shadow(1, 740, 78, 320, 58);
    front(1, 978, 400, 130, 154, 60, box(1000, 546, 36, 7, 'W', 3) + path('M1018 548l14 -118') + path('M998 434l66 -10l13 43l-90 10z', 'P') + '<ellipse class="bulb" cx="1032" cy="471" rx="17" ry="4"/>');
    front(1, 880, 440, 320, 130, 62, '<path class="by-night" d="M992 474L1072 465L1140 552L912 556Z" fill="url(#rm-cone)"/><ellipse class="by-night" cx="1026" cy="553" rx="150" ry="15" fill="url(#rm-lamp)"/>');
    front(1, 850, 500, 120, 54, 44, books(906, 552, [[96, 17, 'cover', 0], [84, 14, 'P', 2]]));
    front(1, 1092, 430, 110, 212, 60, plant(1146, 580, 1.25) + pot(1146, 640, 76, 62)); shadow(1, 1146, 60, 50, 20);

    /* Workbench: the tool wall, the bench and its lamps. */
    let pegs = box(70, 164, 660, 302, 'P', 4); for (let x = 92; x < 722; x += 24) for (let y = 184; y < 456; y += 24) pegs += `<circle cx="${x}" cy="${y}" r="1.6" class="K" opacity=".6"/>`;
    front(2, 66, 160, 668, 310, 6, pegs);
    front(2, 480, 196, 240, 130, 12, box(506, 214, 8, 104, 'W', 3) + box(486, 206, 46, 17, 'P', 3) + path('M532 209q11 3 13 11') + box(570, 206, 11, 46, 'W', 4) + line(573, 214, 573, 246, 'l') + box(573, 252, 4, 54) + path('M573 306l2 9l2 -9')
      + path('M624 214h22v84h-22zM646 278l58 -10v20l-58 10z', 'P') + dot(635, 226, 4, 'K') + dot(635, 246, 2.4, 'K'));
    side(2, 60, 572, 130, 40); side(2, 1130, 572, 130, 40); top(2, 50, 552, 1090, 140);
    front(2, 50, 545, 1090, 97, 10, box(72, 578, 24, 62, 'W') + box(1094, 578, 24, 62, 'W'), { only: '3d' });
    front(2, 46, 550, 1098, 92, 140, box(50, 552, 1090, 26, 'W', 3) + box(72, 578, 24, 62, 'W') + box(1094, 578, 24, 62, 'W') + line(96, 612, 1094, 612, 'l')); shadow(2, 595, 80, 540, 62);
    front(2, 984, 488, 130, 66, 62, box(990, 540, 74, 12, 'W', 2) + box(998, 510, 58, 30, 'P', 4) + box(994, 496, 30, 16, 'W', 2) + box(1030, 496, 30, 16, 'W', 2) + line(1056, 524, 1092, 524) + line(1092, 508, 1092, 540) + dot(1092, 506, 3.5) + dot(1092, 542, 3.5));
    front(2, 180, 480, 130, 74, 58, path('M196 552V504q0 -4 4 -4h52q4 0 4 4v48z', 'G') + box(192, 494, 68, 9, 'W', 3) + [[206, 542], [220, 546], [234, 541], [246, 546], [214, 531], [230, 530], [242, 533]].map(([x, y]) => dot(x, y, 5, 'cover')).join(''));
    [180, 830].forEach(x => { front(2, x - 60, -160, 120, 306, 150, line(x, -160, x, 104) + path(`M${x - 36} 136q4 -34 36 -34q32 0 36 34z`, 'P') + `<ellipse class="bulb" cx="${x}" cy="137" rx="15" ry="4"/>`, { up: 112 });
      front(2, x - 230, 130, 460, 440, 148, `<path class="by-night" d="M${x - 30} 138L${x + 30} 138L${x + 215} 552L${x - 215} 552Z" fill="url(#rm-cone)" opacity=".4"/>`, { only: 'flat' }); });

    /* Hearth: the fire and its mantel on the left, a rug on the right for the two chairs.
       The fireplace is drawn around 600 and stands `left` of there. */
    const left = 230;
    side(3, 380 - left, 300, 64, 340); side(3, 820 - left, 300, 64, 340);
    front(3, 374, 294, 452, 348, 64, box(380, 300, 440, 340, 'P', 2) + Array.from({ length: 6 }, (_, i) => line(380, 340 + i * 50, 462, 340 + i * 50, 'l') + line(738, 340 + i * 50, 820, 340 + i * 50, 'l')).join('') + '<path class="L" d="M460 640V420a140 110 0 0 1 280 0v220" style="fill:#2a2024"/><ellipse class="embers" cx="600" cy="628" rx="130" ry="70" fill="url(#rm-fire)"/>' + path('M452 640h296', 'L'), { left });
    top(3, 350 - left, 286, 500, 84, 'W', 65); side(3, 350 - left, 286, 84, 22, 'W', 65); side(3, 850 - left, 286, 84, 22, 'W', 65); front(3, 346, 283, 508, 28, 84, box(350, 286, 500, 22, 'W', 3), { left });
    front(3, 480, 60, 240, 170, 4, box(486, 66, 228, 150, 'W', 3) + box(500, 80, 200, 122, 'G') + path('M500 176L556 122L594 158L640 104L700 170V202H500Z', 'leaf dark') + dot(658, 104, 11, 'cover'), { left: -300, lower: 84 });
    front(3, 380, 190, 440, 98, 56, box(420, 224, 12, 50, 'candle', 2) + box(410, 274, 32, 12, 'rail', 3) + path('M426 206q9 12 0 18q-9 -6 0 -18z', 'flame') + box(768, 236, 12, 38, 'candle', 2) + box(758, 274, 32, 12, 'rail', 3) + path('M774 218q9 12 0 18q-9 -6 0 -18z', 'flame')
      + path('M566 286V248a34 34 0 0 1 68 0v38z', 'cover') + dot(600, 248, 22, 'P') + path('M600 248V234M600 248L610 254'), { left });
    shadow(3, 370, 84, 90, 26); shadow(3, 738, 100, 96, 30); shadow(3, 966, 240, 96, 30);

    return { pieces, shadows };
  }

  /* The wall behind it all: plaster, a rail, panels under it. */
  function wall(from, wide) {
    let s = `<rect x="${from}" y="-160" width="${wide}" height="640" fill="var(--wall)"/><path class="L" d="M${from} -118h${wide}" style="stroke-width:3"/><rect x="${from}" y="470" width="${wide}" height="170" fill="var(--wall2)"/>` + line(from, 470, from + wide, 470) + line(from, 478, from + wide, 478, 'l') + line(from, 640, from + wide, 640);
    for (let x = from + 20; x < from + wide; x += 150) s += box(x, 500, 110, 110, 'l', 2);
    return s;
  }

  root.RoomScene = { build, wall, WALL: 1200, FLOOR };
})(window);
