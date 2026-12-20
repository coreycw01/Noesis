/* The bridge between Noesis and the Thinking Room when the room is shown
   inside the app. The app owns Day and Night and calm motion, so the room's
   own title and time switch are hidden and it follows what the app sends.
   Only messages from this same origin are read. Kept lines stay where the
   room already keeps them: in this browser, on this device. */
(function () {
  if (window.parent === window) return;
  var root = document.documentElement;
  root.classList.add('room-in-app');
  var style = document.createElement('style');
  style.textContent = '.room-in-app #room-title, .room-in-app #room-time { display: none !important; }'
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
