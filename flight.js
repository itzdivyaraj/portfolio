/* Taking the controls: keyboard and mouse on a laptop, a thumb stick on a phone. */
(function () {
  if (!Space.ok) return;
  const $ = (id) => document.getElementById(id), root = document.documentElement;
  const layer = $('flight'), marks = $('marks'), visit = $('visit'), help = $('flyHelp'), stick = $('stick'), knob = stick.firstElementChild;
  const touch = matchMedia('(pointer: coarse)').matches, labels = new Map();
  let on = false, near = null, opener = null, hideHelp = 0;

  function takeOff(e) {
    if (on) return;
    on = true; opener = e.currentTarget; near = null;
    root.classList.add('flying'); layer.hidden = false; visit.hidden = true; $('score').textContent = '';
    help.textContent = touch ? 'Steer with the stick. Fly up to a planet to visit that project.' : 'Steer with the mouse or arrow keys. W to go faster, S to slow down, click or Space to fire, Esc to leave.';
    help.style.opacity = 1; clearTimeout(hideHelp); hideHelp = setTimeout(() => { help.style.opacity = 0; }, 9000);
    Space.takeControls({ onFrame, onHit: (n, all) => { $('score').textContent = `${n} of ${all} problems cleared`; } });
    layer.focus({ preventScroll: true });
  }
  function land(target) {
    if (!on) return;
    on = false; root.classList.remove('flying'); layer.hidden = true; centre();
    if (target) target.scrollIntoView({ behavior: 'instant' });
    Space.letGo();
    if (opener) opener.focus({ preventScroll: true });
  }

  function onFrame(stops, project, me) {
    let best = null, bestD = 1e9;
    const w = innerWidth, h = innerHeight;
    for (const s of stops) {
      if (!s.name) continue;
      if (!labels.has(s)) { const b = document.createElement('b'); marks.append(b); labels.set(s, b); }
      const b = labels.get(s), d = Math.hypot(s.p[0] - me[0], s.p[1] - me[1], s.p[2] - me[2]) - (s.r || 0);
      if (d < bestD) { bestD = d; best = s; }
      const [x, y, depth] = project([s.p[0], s.p[1] + (s.r || 0) * 1.25, s.p[2]]);
      const show = depth > 1 && Math.abs(x) < 1 && Math.abs(y) < 0.95 && d < 420;
      b.style.visibility = show ? 'visible' : 'hidden';
      if (show) {
        b.textContent = `${s.name}  ${Math.max(0, Math.round(d))}`;
        b.style.opacity = d > 300 ? 0.55 : 1;
        b.style.transform = `translate(${((x + 1) / 2 * w).toFixed(1)}px, ${((1 - y) / 2 * h).toFixed(1)}px) translate(-50%, -100%)`;
      }
    }
    const now = best && bestD < 24 ? best : null;
    if (now !== near) { near = now; visit.hidden = !near; if (near) visit.textContent = `Visit ${near.name}${touch ? '' : ' (Enter)'}`; }
  }

  document.querySelectorAll('[data-fly]').forEach((b) => { b.hidden = false; b.addEventListener('click', takeOff); });
  $('land').addEventListener('click', () => land());
  visit.addEventListener('click', () => near && land(near.el));

  addEventListener('keydown', (e) => {
    if (!on) return;
    if (e.code === 'Escape') return land();
    const onButton = e.target.closest && e.target.closest('button');
    if (e.code === 'Enter' && near && !onButton) { e.preventDefault(); return land(near.el); }
    if (onButton && (e.code === 'Space' || e.code === 'Enter')) return;
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
    Space.keys.add(e.code);
  });
  addEventListener('keyup', (e) => Space.keys.delete(e.code));
  addEventListener('blur', () => { Space.keys.clear(); Space.buttons.boost = Space.buttons.fire = false; });

  const hold = (node, key) => {
    node.addEventListener('pointerdown', (e) => { e.stopPropagation(); node.setPointerCapture(e.pointerId); Space.buttons[key] = true; });
    for (const t of ['pointerup', 'pointercancel']) node.addEventListener(t, () => { Space.buttons[key] = false; });
  };
  hold($('boost'), 'boost'); hold($('fire'), 'fire');
  layer.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && !e.target.closest('button')) Space.buttons.fire = true; });
  addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') Space.buttons.fire = false; });
  layer.addEventListener('contextmenu', (e) => e.preventDefault());

  function centre() { Space.steer.x = Space.steer.y = 0; knob.style.transform = ''; }
  function move(e) {
    const b = stick.getBoundingClientRect(), r = b.width / 2;
    let x = (e.clientX - b.left - r) / r, y = (e.clientY - b.top - r) / r;
    const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l;
    Space.steer.x = x; Space.steer.y = -y;
    knob.style.transform = `translate(${x * r * 0.6}px, ${y * r * 0.6}px)`;
  }
  stick.addEventListener('pointerdown', (e) => { stick.setPointerCapture(e.pointerId); move(e); });
  stick.addEventListener('pointermove', (e) => { if (stick.hasPointerCapture(e.pointerId)) move(e); });
  for (const t of ['pointerup', 'pointercancel']) stick.addEventListener(t, centre);
})();
