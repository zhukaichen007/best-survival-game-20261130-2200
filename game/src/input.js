// Keyboard and mouse state. The game reads this module, never the DOM
// events directly, so movement, gathering and clicks stay testable.

export const keys = new Set();
export const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0, down: false };

const PREVENTED = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
]);

let onKeyDown = null;
let onMouseClick = null;

export function bindInput(canvas, handlers) {
  onKeyDown = handlers.onKeyDown || null;
  onMouseClick = handlers.onMouseClick || null;

  window.addEventListener('keydown', (e) => {
    if (PREVENTED.has(e.code) || PREVENTED.has(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    keys.add(e.key.toLowerCase());
    if (onKeyDown) onKeyDown(e.code, e.key);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    keys.delete(e.key.toLowerCase());
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    mouse.down = true;
    const r = canvas.getBoundingClientRect();
    mouse.clickX = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.clickY = ((e.clientY - r.top) / r.height) * canvas.height;
    mouse.clicked = true;
    if (onMouseClick) onMouseClick(mouse.clickX, mouse.clickY);
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
}

export function consumeClick() {
  const was = mouse.clicked;
  mouse.clicked = false;
  return was;
}

export function moveVector() {
  let x = 0;
  let y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const inv = 1 / Math.sqrt(2);
    x *= inv;
    y *= inv;
  }
  return { x, y };
}

export function clearKeys() {
  keys.clear();
}
