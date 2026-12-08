// Sunset Strikers — keyboard and mouse input.
// Tracks which keys are held and where the mouse is, in canvas coordinates.
// The game reads this each frame; clicks are queued once and consumed.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, clicked: null };

  const GAME_KEYS = [
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyK', 'ShiftLeft', 'ShiftRight',
  ];

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (GAME_KEYS.includes(event.code)) event.preventDefault();
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toCanvas(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.clicked = { x: p.x, y: p.y };
  });

  return {
    keys,
    mouse,
    isDown(code) {
      return keys.has(code);
    },
    // True while any of the codes is held.
    anyDown(codes) {
      return codes.some((c) => keys.has(c));
    },
    // Take the pending click, if any, and clear it.
    consumeClick() {
      const c = mouse.clicked;
      mouse.clicked = null;
      return c;
    },
    // Movement vector from WASD or the arrow keys, normalised.
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.hypot(x, y);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
  };
}
