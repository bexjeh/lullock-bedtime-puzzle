// Input: drag the ring with the mouse, or nudge it with the arrow keys.
// Dragging only sets where the ring is heading — the ring itself always
// turns at its own gentle pace, so no input can ever rush the session.
export const ACTION_CONFIRM = 1;
export const ACTION_BEGIN = 2;

export function createInput(canvas) {
  let actions = 0;
  let dragging = false;
  let lastX = 0;
  let keysHeld = 0; // -1 left, +1 right, while a key is held
  let dragDeltaDeg = 0;

  function canvasCentre() {
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, w: rect.width };
  }

  canvas.addEventListener('pointerdown', (event) => {
    dragging = true;
    lastX = event.clientX;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const centre = canvasCentre();
    // A sideways drag turns the ring: a full width of drag is one half-turn.
    dragDeltaDeg += ((event.clientX - lastX) / Math.max(1, centre.w)) * 180;
    lastX = event.clientX;
  });
  function endDrag() {
    dragging = false;
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('click', () => {
    actions |= ACTION_BEGIN;
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      keysHeld = -1;
      event.preventDefault();
    } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      keysHeld = 1;
      event.preventDefault();
    } else if (event.key === ' ' || event.key === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    if ((event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') && keysHeld === -1) keysHeld = 0;
    if ((event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') && keysHeld === 1) keysHeld = 0;
  });

  return {
    /** Degrees the player asked the ring to turn since the last read. */
    takeDragDeg() {
      const d = dragDeltaDeg;
      dragDeltaDeg = 0;
      return d;
    },
    /** True while the pointer is held down on the ring. */
    isDragging() {
      return dragging;
    },
    /** -1, 0 or 1 while an arrow key is held. */
    heldDirection() {
      return keysHeld;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
  };
}
