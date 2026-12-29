/* The two ways of seeing the room. Every piece is a flat drawing. In 3D each one is projected
   here and stacked by hand (floor, walls, then outward from the wall), so nothing cuts through
   anything else, and pieces out of sight are switched off. Flat, the four walls stand side by side. */
(function (root) {
  const { TOOLS, draw } = root.RoomTools, { build, wall, WALL, FLOOR } = root.RoomScene;
  const matrix = text => new DOMMatrix(text || undefined);
  /* The room is 2400 wide and 1200 deep. The Window is its left side, Desk and Workbench share
     the back, the Hearth is its right side. shift: where a wall begins along its side of the room. */
  const SIDES = [matrix('translate3d(-1200px,0,1200px) rotateY(90deg)'), matrix('translate3d(-1200px,0,0)'), matrix('translate3d(1200px,0,0) rotateY(-90deg)')];
  const PLACES = [{ side: 0, shift: 0 }, { side: 1, shift: 0 }, { side: 1, shift: WALL }, { side: 2, shift: 0 }];
  /* Where you stand for each wall: x, y, z, turned by, looking down by. */
  const STAND = [[-330, 345, 545, -90, 2], [-590, 365, 1000, 0, 3], [600, 360, 1000, 0, 3], [290, 375, 650, 90, 5]];
  /* On a tall, narrow screen each wall is framed around its tools: middle, width. */
  const TALL = [[768, 770], [560, 985], [592, 985], [612, 950]];
  const TURN_MS = 1000;

  function create(stage, world, { night, onDraw }) {
    const placed = [], tools = new Map();
    let is3d = false, at = 1, camera = [...STAND[1]], drag = 0, lookX = 0, lookY = 0, cover = { top: 78, bottom: 80 }, flight = 0, turning = false, flatX = 0, dark = night;

    const svg = (x, y, w, h, art, name) => { const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      el.setAttribute('class', 'piece ' + (name || '')); el.setAttribute('viewBox', `${x} ${y} ${w} ${h}`); el.setAttribute('width', w); el.setAttribute('height', h); el.innerHTML = art; return el; };
    const put = (piece, el) => { world.append(el); placed.push({ ...piece, el }); return el; };

    function furnish() {
      const { pieces, shadows } = build();
      for (const piece of pieces) {
        if (piece.kind === 'front') { const el = put(piece, svg(piece.x, piece.y, piece.w, piece.h, piece.art.svg)); el.setAttribute('viewBox', piece.art.box); }
        else { const el = document.createElement('div'); el.className = `piece slab ${piece.kind} ${piece.c}`; el.style.cssText = `width:${piece.w}px;height:${piece.h}px`; put({ ...piece, only: '3d' }, el); }
      }
      // Big surfaces are cut into sections, so the ones out of sight cost nothing.
      for (let w = 0; w < 4; w++) for (let half = w === 0 ? -1 : 0; half < (w === 3 ? 3 : 2); half++) { const x = half * 600, back = PLACES[w].side === 1, shade = back ? '' : `<rect x="${x}" y="-160" width="601" height="800" fill="#211927" opacity=".045"/>`;
        put({ kind: 'front', wall: w, x, y: -160, w: 601, h: 801, out: 0, only: '3d' }, svg(x, -160, 601, 801, wall(x, 600) + shade, 'cut')); }
      const boards = Array.from({ length: 21 }, (_, i) => `M${i * 120} 0V1900`).join('') + Array.from({ length: 6 }, (_, i) => `M0 ${300 + i * 300}H2400`).join('');
      const spots = shadows.map(s => { const u = s.x + PLACES[s.wall].shift, side = PLACES[s.wall].side, [x, z, a, b] = side === 0 ? [s.out, 1200 - u, s.deep, s.wide] : side === 1 ? [u, s.out, s.wide, s.deep] : [2400 - s.out, u, s.deep, s.wide]; return `<ellipse cx="${x}" cy="${z}" rx="${a}" ry="${b}"/>`; }).join('');
      const floor = `<rect width="2400" height="1900" fill="var(--floor)"/><path class="L" d="${boards}" opacity=".5"/><path class="by-day" d="M60 420L820 560V1000L60 790Z" fill="#FFD58A" opacity=".26"/><path class="by-night" d="M60 420L700 540V960L60 790Z" fill="#BFD3F2" opacity=".07"/><ellipse class="by-night" cx="2200" cy="370" rx="520" ry="430" fill="url(#rm-fire)" opacity=".8"/>
        <ellipse cx="2190" cy="850" rx="200" ry="330" fill="#8A412E" opacity=".18"/><ellipse cx="2190" cy="850" rx="180" ry="306" class="L"/><g fill="#211927" opacity=".16">${spots}</g>`;
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) put({ kind: 'floor', wall: -1, x: i * 600, y: j * 634, w: 601, h: 635, out: -1, only: '3d' }, svg(i * 600, j * 634, 601, 635, floor, 'cut'));
      // The flat room's one long wall and floor, reaching past the drawing so a tall screen has no gap.
      let long = `<rect y="-900" width="4800" height="800" fill="var(--wall)"/>` + wall(0, WALL * 4) + `<rect y="${FLOOR}" width="4800" height="1200" fill="var(--floor)"/>`;
      [[700, 640], [780, 700], [880, 780], [1010, 880], [1180, 1010]].forEach(([y]) => long += `<path class="l" d="M0 ${y}H4800"/>`); for (let i = -40; i <= 40; i++) long += `<path class="l" d="M${2400 + i * 70} 640L${2400 + i * 150} 1500"/>`;
      long += '<path class="by-day" d="M420 640H780L960 860H500Z" fill="#FFD58A" opacity=".3"/><ellipse class="by-night" cx="3970" cy="720" rx="520" ry="170" fill="url(#rm-fire)"/><ellipse cx="4452" cy="742" rx="320" ry="66" fill="#8A412E" opacity=".18"/><ellipse cx="4452" cy="742" rx="298" ry="56" class="L"/>';
      put({ kind: 'front', wall: 0, x: 0, y: -900, w: 4800, h: 2700, out: 0, only: 'flat' }, svg(0, -900, 4800, 2700, long));
    }

    function furnishTools() {
      for (const tool of TOOLS) {
        const k = tool.size / 1000, item = { tool, parts: [], playing: 0 };
        for (const part of tool.parts || [tool]) {
          const [l, t, r, b] = part.box, area = `x="${l}" y="${t}" width="${r - l}" height="${b - t}"`, el = svg(l, t, r - l, b - t, `<g class="art"></g><rect class="hit" ${area}/><rect class="ring" ${area} rx="26"/>`, 'thing');
          el.dataset.thing = tool.id; const w = (r - l) * k, h = (b - t) * k; el.setAttribute('width', w); el.setAttribute('height', h);
          put({ kind: 'front', wall: tool.wall, x: part.at + (l - 500) * k, y: tool.base + (t - tool.foot) * k, w, h, out: part.out, down: part.flatDown || 0 }, el);
          item.parts.push({ part, art: el.querySelector('.art') });
        }
        tools.set(tool.id, item);
      }
    }
    /** Something in the room that isn't a tool but can be pressed. */
    function addThing(id, wallAt, x, y, w, h, out, art) { const el = svg(x, y, w, h, `${art}<rect class="hit" x="${x}" y="${y}" width="${w}" height="${h}"/><rect class="ring" x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" rx="8"/>`, 'thing'); el.dataset.thing = id; put({ kind: 'front', wall: wallAt, x, y, w, h, out }, el); return el; }

    const rest = item => { item.playing = 0; for (const { part, art } of item.parts) art.innerHTML = draw(item.tool, dark, undefined, part); };
    /** A tool's own short movement, once, from rest and back to rest. */
    function play(id) {
      const item = tools.get(id); if (!item || item.playing) return false;
      const run = item.playing = performance.now(), LONG = 5200, FADE = 260, HOLD = 900, mix = (a, b, share) => `<g>${a}</g><g opacity="${share.toFixed(2)}">${b}</g>`;
      const parts = item.parts.map(({ part, art }) => { const at = moment => draw(item.tool, dark, moment, part); return { art, at, still: at(), first: at(0), last: at(1) }; });
      let held = false;
      requestAnimationFrame(function step() { if (item.playing !== run) return; const t = performance.now() - run;
        if (t >= FADE * 2 + LONG + HOLD) return rest(item);
        if (t < FADE) for (const p of parts) p.art.innerHTML = mix(p.still, p.first, t / FADE);
        else if (t < FADE + LONG) for (const p of parts) p.art.innerHTML = p.at((t - FADE) / LONG);
        else if (t >= FADE + LONG + HOLD) for (const p of parts) p.art.innerHTML = mix(p.last, p.still, (t - FADE - LONG - HOLD) / FADE);
        else if (!held) { held = true; for (const p of parts) p.art.innerHTML = p.last; }
        requestAnimationFrame(step); });
      return true;
    }
    const stopAll = () => tools.forEach(item => { if (item.playing) rest(item); });

    function settle() {
      world.className = is3d ? 'is-3d' : 'is-flat'; world.style.transform = ''; world.style.top = '';
      for (const p of placed) { const off = p.only && p.only !== (is3d ? '3d' : 'flat'); p.off = off; p.el.style.display = off ? 'none' : ''; if (off) continue;
        if (is3d) { const u = p.wall < 0 ? 0 : p.x + PLACES[p.wall].shift, y = p.y - (p.up || 0);
          p.m = p.kind === 'floor' ? matrix(`translate3d(${p.x - 1200}px,${FLOOR}px,${p.y}px) rotateX(90deg)`) : SIDES[PLACES[p.wall].side].multiply(matrix(`translate3d(${u}px,${y}px,${p.kind === 'front' ? p.out : 0}px)` + (p.kind === 'top' ? ' rotateX(90deg)' : p.kind === 'side' ? ' rotateY(-90deg)' : ''))); }
        else { p.el.style.transform = `translate(${p.wall * WALL + p.x}px,${p.y + (p.down || 0)}px)`; p.el.style.zIndex = Math.round(p.out) + (p.down ? 50 : 0); } }
      render();
    }

    /** The part of the screen between the sign and the wall buttons, where the tools should be. */
    const clear = () => { const vh = stage.clientHeight, tall = Math.max(120, vh - cover.top - cover.bottom); return { tall, middle: cover.top + tall / 2 }; };
    const flatFrame = () => { const w = stage.clientWidth, room = clear(), upright = w < stage.clientHeight; const [middle, wide] = upright ? TALL[at] : [600, 1100]; return { k: Math.max(.3, Math.min(room.tall / 760, w / wide)), middle, rise: room.middle }; };
    function render() {
      const vw = stage.clientWidth, vh = stage.clientHeight; if (!vw || !vh) return;
      if (!is3d) { const { k, middle, rise } = flatFrame(), centre = at * WALL + middle - flatX / k, x = Math.min(0, Math.max(vw - WALL * 4 * k, vw / 2 - centre * k)), y = rise - 430 * k;
        world.style.transform = `translate(${x}px,${y}px) scale(${k})`; onDraw && onDraw(); return; }
      const { tall, middle } = clear(), lens = Math.min(Math.max(vw * .72, vh * .95), Math.max(tall * 1.5, vw * .55)), [x, y, z, turn, down] = camera, yaw = turn + drag + lookX, facing = yaw < -45 ? 0 : yaw > 45 ? 2 : 1;
      world.style.top = middle + 'px';
      const eye = matrix(); eye.m34 = -1 / lens; const view = eye.multiply(matrix(`translateZ(${lens}px) rotateX(${-(down + lookY)}deg) rotateY(${yaw}deg) translate3d(${-x}px,${-y}px,${-z}px)`));
      for (const p of placed) { if (p.off) continue; const m = view.multiply(p.m); let left = 0, right = 0, up = 0, low = 0, behind = 0;
        for (const [i, j] of [[0, 0], [p.w, 0], [p.w, p.h], [0, p.h]]) { const q = m.transformPoint(new DOMPoint(i, j)); if (q.w < .01) behind++; if (q.x < -vw * .52 * q.w) left++; if (q.x > vw * .52 * q.w) right++; if (q.y < -(middle + 20) * q.w) up++; if (q.y > (vh - middle + 20) * q.w) low++; }
        const hidden = [left, right, up, low, behind].includes(4); if (hidden !== p.hidden) { p.hidden = hidden; p.el.style.display = hidden ? 'none' : ''; } if (hidden) continue;
        p.el.style.transform = m.toString(); p.el.style.zIndex = p.out <= 0 ? p.out + 2 : 10 + Math.round(p.out) + (PLACES[p.wall].side === facing ? 1000 : 0); }
      onDraw && onDraw();
    }

    /** Turn or walk to a wall. `cut` goes there at once. */
    function go(next, cut) {
      next = Math.max(0, Math.min(3, next)); const id = ++flight; at = next; flatX = 0;
      if (!is3d) { camera = [...STAND[at]]; world.classList.toggle('cut', !!cut); return render(); }
      const from = [...camera], to = STAND[at]; from[3] += drag; drag = 0;
      if (cut) { camera = [...to]; turning = false; return render(); }
      turning = true; const t0 = performance.now();
      requestAnimationFrame(function step() { if (id !== flight) return; const u = Math.min(1, (performance.now() - t0) / TURN_MS), e = u * u * (3 - 2 * u); camera = from.map((v, i) => v + (to[i] - v) * e); if (u === 1) turning = false; render(); if (u < 1) requestAnimationFrame(step); });
    }

    furnish(); furnishTools(); tools.forEach(rest);
    return {
      add: addThing, play, stopAll, go, render,
      get wall() { return at; }, get is3d() { return is3d; }, get turning() { return turning; },
      /** Every drawing a thing is made of. */
      elements: id => [...world.querySelectorAll(`[data-thing="${id}"]`)],
      show3d(on) { flight++; turning = false; drag = 0; flatX = 0; lookX = lookY = 0; is3d = on; camera = [...STAND[at]]; for (const p of placed) p.hidden = false; world.classList.add('cut'); settle(); },
      setNight(on) { if (on === dark) return; dark = on; tools.forEach(rest); },
      /** Follow a drag. Says which way to go when it ends. */
      pull(dx) { flight++; turning = false; if (is3d) drag = Math.max(-24, Math.min(24, -dx / 9)); else { world.classList.add('cut'); flatX = dx; } render(); },
      letGo(dx) { const far = is3d ? Math.abs(dx) > 70 : Math.abs(dx) > stage.clientWidth * .16; return far ? at - Math.sign(dx) : at; },
      /** How much of the top and the bottom is covered. */
      covered(top, bottom) { cover = { top, bottom }; render(); },
      look(x, y) { if (!is3d) return; lookX = x; lookY = y; render(); },
    };
  }

  root.RoomView = { create };
})(window);
