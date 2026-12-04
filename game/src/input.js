// Keyboard and pointer input for KALA. Held keys give a thrust vector; one-shot
// presses (fire, mine, refine, repair, jump, shop, pause, confirm) are queued
// as bit flags and taken once by the loop, so a press between two frames is
// never lost and never counted twice. Pointer clicks are reported with their
// position, so the loop can hit the shop and menu buttons.

export const ACTION_FIRE = 1;
export const ACTION_MINE = 2;
export const ACTION_REFINE = 4;
export const ACTION_REPAIR = 8;
export const ACTION_JUMP = 16;
export const ACTION_SHOP = 32;
export const ACTION_PAUSE = 64;
export const ACTION_CONFIRM = 128;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);

export function createInput(target) {
  const held = { up: false, down: false, left: false, right: false };
  let actions = 0;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (event.code === 'Space') {
      if (!event.repeat) actions |= ACTION_FIRE;
    } else if (event.code === 'KeyE') {
      if (!event.repeat) actions |= ACTION_MINE;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_REFINE;
    } else if (event.code === 'KeyH') {
      if (!event.repeat) actions |= ACTION_REPAIR;
    } else if (event.code === 'KeyG') {
      if (!event.repeat) actions |= ACTION_JUMP;
    } else if (event.code === 'KeyU') {
      if (!event.repeat) actions |= ACTION_SHOP;
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'Enter') {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of
  // everything on blur — and drop any press queued while hidden, so it does
  // not fire unexpectedly when the tab comes back.
  window.addEventListener('blur', () => {
    held.up = false;
    held.down = false;
    held.left = false;
    held.right = false;
    actions = 0;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The thrust vector, each component -1, 0 or 1. */
    thrust() {
      return {
        ax: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        ay: (held.down ? 1 : 0) - (held.up ? 1 : 0),
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last pointer click since the last call, in canvas pixels, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
