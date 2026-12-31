/* What the room does: it follows the app's Day and Night and motion setting, shows the lines you
   kept, turns, and asks the app to open a game. The app only reads messages from this same origin,
   and so does this page. */
(function () {
  const { TOOLS, CALLED, setOut } = window.RoomTools, page = document.documentElement, $ = q => document.querySelector(q);
  const inApp = window.parent !== window, tell = (type, more) => { if (inApp) window.parent.postMessage({ type: 'noesis-room:' + type, ...more }, location.origin); };
  const stage = $('#stage'), tag = $('#room-tag'), notes = $('#room-notes'), list = $('#room-list'), say = $('#room-title p');
  const FLAT_BELOW = 900, OLD_LINES = 'noesis-room-drawer';
  const WALLS = ['The window. Compare, and choose.', 'The desk. Your own words, up close.', 'The workbench. Things you test and take apart.', 'The hearth. Other minds, and pressure.'];
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  let motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'full', kept = [], away = false, seen = {}, lastPlay = 0;

  const view = window.RoomView.create(stage, $('#world'), { night: page.classList.contains('room-night') });

  /* ---- the note board, the drawers and today's slate ---- */
  const board = view.add('board', 1, 780, 146, 252, 212, 6, '<rect class="frame" x="784" y="150" width="244" height="204" rx="4"/><rect x="795" y="161" width="222" height="182" rx="2" fill="#b98a58"/>' + Array.from({ length: 40 }, (_, k) => `<circle cx="${801 + (k * 53) % 210}" cy="${167 + (k * 37) % 170}" r=".9" fill="#7a5532" opacity=".5"/>`).join('') + '<g class="pinned"></g>');
  view.add('drawers', 1, 780, 570, 240, 74, 136, '<rect class="wood" x="784" y="572" width="232" height="68"/>' + [0, 1, 2].map(k => `<g class="pull"><rect class="wood light" x="790" y="${575 + k * 21}" width="220" height="18" rx="2"/><rect class="handle" x="884" y="${581 + k * 21}" width="32" height="5" rx="2"/></g>`).join(''));
  const breakLines = (text, wide, most) => { const out = []; let row = ''; for (const word of text.split(/\s+/)) { if (row && (row + ' ' + word).length > wide) { out.push(row); row = word; } else row = row ? row + ' ' + word : word; } if (row) out.push(row);
    return out.length > most ? [...out.slice(0, most - 1), out[most - 1].slice(0, wide - 1) + '…'] : out; };
  function pin() {
    const spots = [[804, 172, -3], [912, 176, 2.5], [810, 258, 2], [914, 262, -2]], paper = ['#fbf3c9', '#f6e1d6', '#e3efd9', '#e2e7f4'];
    board.querySelector('.pinned').innerHTML = kept.length ? kept.slice(-4).reverse().map((line, i) => { const [x, y, a] = spots[i]; return `<g transform="rotate(${a} ${x + 47} ${y + 36})"><rect x="${x}" y="${y}" width="94" height="72" fill="${paper[i]}"/>` + breakLines(line.text, 17, 4).map((t, j) => `<text class="note" x="${x + 7}" y="${y + 19 + j * 13}">${esc(t)}</text>`).join('') + `<circle cx="${x + 47}" cy="${y + 5}" r="3.5" fill="#c0392b"/></g>`; }).join('')
      : '<text class="note empty" x="906" y="246">Lines you keep</text><text class="note empty" x="906" y="264">get pinned here</text>';
  }
  const chosen = setOut(new Date());
  $('#room-slate').innerHTML = '<text class="chalk head" x="490" y="202">Set out for today</text>' + chosen.map((tool, i) => `<text class="chalk" x="490" y="${229 + i * 33}">${esc(tool.name)}</text><text class="chalk small" x="490" y="${243 + i * 33}">${esc(tool.today)}</text>`).join('');
  const colourOf = name => { const tool = TOOLS.find(t => t.name === name); if (tool) return tool.colour; const old = Object.values(CALLED).find(([called]) => called === name); return old ? old[2] : '--accent'; };
  const howLong = at => { const days = Math.floor((Date.now() - at) / 864e5); return !at ? '' : days < 1 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`; };
  const count = () => kept.length ? `${kept.length} ${kept.length === 1 ? 'line' : 'lines'} kept.` : 'Nothing kept yet. Each game ends with a line to keep.';
  function openNotes() { notes.querySelector('p').textContent = count(); notes.querySelector('ul').innerHTML = kept.slice().reverse().map(line => `<li style="--c:var(${colourOf(line.game)})"><b>${esc(line.game)}</b><p>${esc(line.text)}</p><small>${howLong(line.at)}</small></li>`).join(''); notes.showModal(); }
  notes.querySelector('button').onclick = () => notes.close();
  notes.addEventListener('click', e => { if (e.target === notes) notes.close(); });

  /* ---- everything you can pick up, as named buttons in wall order ---- */
  const THINGS = [...TOOLS.filter(t => t.wall < 2), { id: 'board', wall: 1, name: 'The note board', colour: '--accent' }, { id: 'drawers', wall: 1, name: 'Your drawers', goal: 'Your record games, made from what you saved.', colour: '--accent' }, ...TOOLS.filter(t => t.wall > 1)];
  const goalOf = thing => thing.id === 'board' ? count() : thing.goal;
  const nameTag = thing => { const boxes = view.elements(thing.id).map(el => el.querySelector('.hit').getBoundingClientRect()), room = stage.getBoundingClientRect(), wide = 140, left = Math.min(...boxes.map(b => b.left)), right = Math.max(...boxes.map(b => b.right));
    tag.querySelector('b').textContent = thing.name; tag.querySelector('span').textContent = goalOf(thing); tag.style.setProperty('--c', `var(${thing.colour})`);
    const across = (left + right) / 2, top = Math.max(Math.min(...boxes.map(b => b.top)), 130);
    tag.style.left = Math.max(wide + 8, Math.min(room.width - wide - 8, across)) + 'px'; tag.style.top = top + 'px'; tag.classList.add('on'); };
  const untag = () => { tag.classList.remove('on'); document.querySelectorAll('.thing.focused').forEach(el => el.classList.remove('focused')); };
  /* When a game closes, the app gives this page the focus back, but not the tool. That part is done here, once. */
  let cameFrom = null;
  addEventListener('focus', () => { const button = cameFrom; cameFrom = null; if (button) setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) button.focus({ preventScroll: true }); }, 0); });
  function open(thing, button) {
    button.focus({ preventScroll: true }); untag(); view.stopAll(); away = true; if (inApp && thing.id !== 'board') cameFrom = button;
    if (thing.id === 'board') { away = false; return openNotes(); }
    if (!inApp) { location.href = '/exercises/'; return; }
    tell(thing.id === 'drawers' ? 'open-records' : 'open-' + thing.id);
  }
  let byKey = false, dragged = false, down = null;
  addEventListener('keydown', () => { byKey = true; }, true); addEventListener('pointerdown', () => { byKey = false; }, true);
  for (const thing of THINGS) {
    const item = document.createElement('li'), button = document.createElement('button'), els = view.elements(thing.id); button.type = 'button'; button.dataset.open = thing.id;
    const label = () => { button.textContent = `${thing.name}. ${goalOf(thing)}`; }; label(); thing.label = label; item.append(button); list.append(item);
    button.onclick = () => open(thing, button);
    // Moving to a tool with the keyboard turns the room to it, then names it.
    button.onfocus = () => { if (!byKey) return; away = false; const turn = thing.wall !== view.wall; if (turn) go(thing.wall); untag(); els.forEach(el => el.classList.add('focused')); setTimeout(() => { if (document.activeElement === button && byKey) nameTag(thing); }, turn && motion !== 'off' ? 1050 : 0); };
    button.onblur = untag;
    for (const el of els) {
      el.addEventListener('click', () => { if (!dragged) open(thing, button); });
      el.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse' || down || view.turning) return; nameTag(thing); if (motion !== 'off' && view.play(thing.id)) lastPlay = performance.now(); });
      el.addEventListener('pointerleave', () => tag.classList.remove('on'));
    }
  }

  /* ---- turning ---- */
  function go(next) { untag(); view.go(next, motion === 'off'); show(); }
  function show() { const at = view.wall; say.textContent = WALLS[at]; document.querySelectorAll('[data-wall]').forEach(b => b.setAttribute('aria-current', String(+b.dataset.wall === at)));
    $('[data-step="-1"]').classList.toggle('gone', at === 0); $('[data-step="1"]').classList.toggle('gone', at === 3); }
  document.querySelectorAll('[data-wall]').forEach(b => b.onclick = () => go(+b.dataset.wall));
  document.querySelectorAll('[data-step]').forEach(b => b.onclick = () => go(view.wall + +b.dataset.step));
  addEventListener('keydown', e => { if (notes.open || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === 'ArrowRight') go(view.wall + 1); if (e.key === 'ArrowLeft') go(view.wall - 1); });
  stage.addEventListener('pointerdown', e => { if (e.button) return; down = { x: e.clientX, id: e.pointerId }; dragged = false; away = false; });
  addEventListener('pointermove', e => { away = false;
    if (down && e.pointerId === down.id) { const dx = e.clientX - down.x; if (!dragged && Math.abs(dx) > 8) { dragged = true; untag(); } if (dragged) view.pull(dx); return; }
    if (e.pointerType === 'mouse' && motion !== 'off' && !notes.open) { const r = stage.getBoundingClientRect(); view.look(((e.clientX - r.left) / r.width - .5) * 5, -((e.clientY - r.top) / r.height - .5) * 2.4); } });
  const lift = e => { if (!down || e.pointerId !== down.id) return; const dx = e.clientX - down.x; down = null; if (dragged) { go(e.type === 'pointercancel' ? view.wall : view.letGo(dx)); setTimeout(() => { dragged = false; }, 30); } };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);

  /* ---- 3D where there is room for it, flat where there isn't or where it can't start ---- */
  let broken = false;
  function fit() { const want = !broken && innerWidth >= FLAT_BELOW; if (fit.now === want) return view.render(); fit.now = want; untag();
    try { view.show3d(want); } catch (error) { console.error('The 3D room could not start, so the flat one is shown.', error); broken = true; fit.now = false; view.show3d(false); }
    page.classList.toggle('room-3d', fit.now); show(); }
  addEventListener('resize', fit); fit();

  /* ---- with motion on full, the tools on the wall you face take turns ---- */
  setInterval(() => { if (motion !== 'full' || away || down || view.turning || notes.open || document.hidden || performance.now() - lastPlay < 7600) return;
    const next = TOOLS.filter(t => t.wall === view.wall).sort((a, b) => (seen[a.id] || 0) - (seen[b.id] || 0))[0]; if (view.play(next.id)) { lastPlay = performance.now(); seen[next.id] = lastPlay; } }, 700);

  /* ---- the app ---- */
  const measure = () => view.covered($('#room-title').getBoundingClientRect().bottom + 6, innerHeight - $('#room-nav').getBoundingClientRect().top + 6);
  function setMotion(level) { motion = level; page.classList.toggle('room-off', level === 'off'); page.classList.toggle('room-still', level !== 'full'); if (level === 'off') { view.stopAll(); view.look(0, 0); } }
  function setNight(night) { page.classList.toggle('room-night', night); page.classList.toggle('room-day', !night); view.setNight(night); }
  /* Lines this browser kept before the app saved them. They are offered to the shelf, and never deleted here. */
  let handedOver = false;
  function handOver() { if (handedOver) return; handedOver = true; let lines = []; try { lines = JSON.parse(localStorage.getItem(OLD_LINES)) || []; } catch { /* nothing readable to hand over */ }
    tell('local', { lines: (Array.isArray(lines) ? lines : []).filter(k => k && typeof k.text === 'string' && k.text.trim()).map(k => { const from = Object.hasOwn(CALLED, k.id) ? CALLED[k.id] : ['The Thinking Room', 'A line kept in the Thinking Room.']; return { text: k.text, at: k.at || 0, game: from[0], prompt: from[1] }; }) }); }
  addEventListener('message', e => { if (e.origin !== location.origin || e.source !== window.parent || !inApp || !e.data) return; const data = e.data;
    if (data.type === 'noesis-room:theme') { setNight(!!data.night); page.classList.toggle('room-nobody', data.characters === 'hidden'); setMotion(['full', 'calm', 'hover', 'off'].includes(data.motion) ? data.motion : data.calm ? 'off' : 'full'); page.style.setProperty('--dock', (+data.bottomInset || 0) + 'px'); measure(); handOver(); }
    if (data.type === 'noesis-room:findings') { kept = (data.findings || []).map(f => ({ text: String(f.text), game: String(f.game || 'A note'), at: +f.at || 0 })).sort((a, b) => a.at - b.at); pin(); THINGS.find(t => t.id === 'board').label(); } });
  addEventListener('resize', measure); measure(); setMotion(motion); pin(); tell('ready');
})();
