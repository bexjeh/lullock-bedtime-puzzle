// Input: drag the ring with the mouse, or nudge it with the arrow keys.
// Dragging follows the hand around the ring itself: the pointer's angle
// about the ring's centre is what turns it, so a circular drag feels like
// turning a dial. Dragging only sets where the ring is heading — the ring
// itself always turns at its own gentle pace, so no input can ever rush
// the session. A drag that ends mid-frame leaves no stale turn behind:
// its leftover degrees are drained on release, so the next drag starts
// exactly where the hand is.
export const ACTION_CONFIRM = 1;
export const ACTION_BEGIN = 2;

/** Smallest signed gap between two angles, in degrees, in (-180, 180]. */
function angleGapDeg(fromDeg, toDeg) {
  let gap = (toDeg - fromDeg) % 360;
  if (gap > 180) gap -= 360;
  if (gap <= -180) gap += 360;
  return gap;
}

// Too close to the centre, the pointer's angle jumps around: ignore drags there.
const CENTRE_DEAD_RADIUS_PX = 40;

export function createInput(canvas) {
  let actions = 0;
  let dragging = false;
  let lastAngleDeg = 0;
  let keysHeld = 0; // -1 left, +1 right, while a key is held
  let dragDeltaDeg = 0;

  function pointerAngleDeg(event) {
    const rect = canvas.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height * 0.56;
    const dx = event.clientX - cx;
    const dy = event.clientY - cy;
    if (Math.hypot(dx, dy) < CENTRE_DEAD_RADIUS_PX) return null;
    return (Math.atan2(dy, dx) * 180) / Math.PI;
  }

  canvas.addEventListener('pointerdown', (event) => {
    dragging = true;
    const angle = pointerAngleDeg(event);
    lastAngleDeg = angle === null ? 0 : angle;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const angle = pointerAngleDeg(event);
    if (angle === null) return;
    dragDeltaDeg += angleGapDeg(lastAngleDeg, angle);
    lastAngleDeg = angle;
  });
  function endDrag() {
    dragging = false;
    dragDeltaDeg = 0;
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('click', () => {
    actions |= ACTION_BEGIN;
  });
  // A long press must never open a menu over the ring.
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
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
  // Losing the window must not leave a key held down forever.
  window.addEventListener('blur', () => {
    keysHeld = 0;
    dragging = false;
    dragDeltaDeg = 0;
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
