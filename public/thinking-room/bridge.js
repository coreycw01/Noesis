/* The bridge between Noesis and the Thinking Room when the room is shown
   inside the app. The app owns Day and Night and calm motion, so the room's
   own title and time switch are hidden and it follows what the app sends.
   Only messages from this same origin are read. What you keep in the room is
   saved by the app as a finding in your workspace (see room-layer.html); the
   room hands the lines this browser kept before that to the app, so it can
   offer to move them onto the shelf. They are never deleted here. */
(function () {
  if (window.parent === window) return;
  var root = document.documentElement;
  root.classList.add('room-in-app');
  var style = document.createElement('style');
  style.textContent = '.room-in-app #room-time { display: none !important; }'
    /* The room's name hangs on the wall as a small painted sign. */
    + '.room-in-app #room-title { left: 50%; top: 14px; transform: translateX(-50%); text-align: center; padding: 10px 22px 9px; border: 1.5px solid var(--il, #3a2e22); border-radius: 4px;'
    + ' background: color-mix(in srgb, var(--paper, #f4ecdc) 92%, transparent); box-shadow: 0 2px 0 rgba(0,0,0,.12); pointer-events: none; }'
    + '.room-in-app #room-title::before, .room-in-app #room-title::after { content: ""; position: absolute; top: -14px; width: 1px; height: 14px; background: var(--il, #3a2e22); }'
    + '.room-in-app #room-title::before { left: 22%; } .room-in-app #room-title::after { right: 22%; }'
    + '.room-in-app #room-title h1 { font-size: 20px; } .room-in-app #room-title p { margin-top: 3px; font-size: 13px; }'
    + '@media (max-width: 720px) { .room-in-app #room-title { top: 10px; padding: 6px 14px; } .room-in-app #room-title h1 { font-size: 16px; } }'
    + '.room-in-app #room-nav { bottom: calc(18px + var(--dock, 0px)); }'
    + '.room-in-app.room-calm *, .room-in-app.room-calm *::before, .room-in-app.room-calm *::after { animation: none !important; transition: none !important; }'
    /* Calm and Hover only: what moves on its own (stars, the fire, the drifting marks) holds still. */
    + '.room-in-app.room-still :is(.mv, .mark circle.pulse, .flame, .fire-pool, .stars circle) { animation: none !important; }';
  document.head.appendChild(style);
  function apply(data) {
    var night = !!data.night;
    root.classList.toggle('room-night', night);
    root.classList.toggle('room-day', !night);
    var motion = data.motion || (data.calm ? 'off' : 'full');
    root.classList.toggle('room-calm', motion === 'off');
    root.classList.toggle('room-still', motion === 'calm' || motion === 'hover');
    root.style.setProperty('--dock', (+data.bottomInset || 0) + 'px');
    var time = document.getElementById('room-time');
    if (time) time.textContent = night ? 'Day' : 'Night';
    window.dispatchEvent(new Event('resize'));
  }
  window.addEventListener('message', function (event) {
    if (event.origin !== window.location.origin || event.source !== window.parent) return;
    var data = event.data;
    if (data && data.type === 'noesis-room:theme') apply(data);
  });
  function ready() { window.parent.postMessage({ type: 'noesis-room:ready' }, window.location.origin); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
