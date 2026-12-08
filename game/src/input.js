// Keyboard and mouse. WASD/arrows move, Shift sprints, Space passes, hold J or the left mouse
// button to charge a shot (aimed at the mouse when it is on the pitch), K tackles, Q switches player.
export function makeInput(canvas, toWorld) {
  const keys = new Set();
  const st = { keys, mouse: null, mouseDown: false, pressed: new Set(), released: new Set() };
  const down = (code) => { if (!keys.has(code)) st.pressed.add(code); keys.add(code); };
  const up = (code) => { keys.delete(code); st.released.add(code); };
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    down(e.code);
  });
  window.addEventListener('keyup', (e) => up(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => { st.mouse = toWorld(e.clientX, e.clientY); });
  canvas.addEventListener('mousedown', (e) => { st.mouse = toWorld(e.clientX, e.clientY); if (e.button === 0) down('Mouse'); });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) up('Mouse'); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  st.axis = () => {
    const x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const y = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    return { x, y };
  };
  st.endFrame = () => { st.pressed.clear(); st.released.clear(); };
  return st;
}
