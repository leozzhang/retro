import { VIEW_H, VIEW_W } from './constants';
import { unlockAudio } from './audio';
import type { Vec } from './math';

/**
 * The wheel. A trackpad sends dozens of small events a swipe (and keeps sending them while the swipe coasts),
 * a mouse one event a click, so events are read by distance: a notch is `notchPx` CSS pixels of scroll (a
 * mouse click is about 100). A gesture ends after `gapMs` without an event or when the direction turns; a
 * `flip` (pages, tabs, chips) fires once a gesture.
 */
export const WHEEL = { notchPx: 80, linePx: 33, pagePx: 400, gapMs: 160 };

const BLOCKED = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F1', 'Tab', 'Backquote']);

export class Input {
  private keys = new Set<string>();
  private pressed = new Set<string>();
  /** `downX/downY` = where the current/last press started, captured at event time. */
  /** `rpressed` = right button went down this step (hand off / pitch). */
  /** `wheel` = scroll notches this step (negative = wheel up), by distance (WHEEL). */
  /** `flip` = -1/+1 once a wheel gesture, for things that step a page, tab or chip at a time. */
  mouse = { x: 0, y: 0, downX: 0, downY: 0, down: false, pressed: false, released: false, rpressed: false, wheel: 0, flip: 0 };
  private wheelAcc = 0;
  private wheelAt = -Infinity;
  private flipArmed = true;
  /** Characters typed this step, as the keyboard gives them (for text fields: names, a color's hex). */
  typed: string[] = [];

  constructor(private canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (e) => {
      unlockAudio();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) this.typed.push(e.key);
      this.keys.add(e.code);
      if (BLOCKED.has(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });
    canvas.addEventListener('mousedown', (e) => {
      unlockAudio();
      if (e.button === 2) this.mouse.rpressed = true;
      if (e.button !== 0) return;
      this.updatePos(e);
      this.mouse.downX = this.mouse.x;
      this.mouse.downY = this.mouse.y;
      this.mouse.down = true;
      this.mouse.pressed = true;
    });
    window.addEventListener('mousemove', (e) => this.updatePos(e));
    window.addEventListener('mouseup', (e) => {
      if (e.button !== 0) return;
      this.updatePos(e);
      if (this.mouse.down) this.mouse.released = true;
      this.mouse.down = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.onWheel(e);
      },
      { passive: false },
    );
  }

  private onWheel(e: WheelEvent): void {
    const px = e.deltaY * (e.deltaMode === 1 ? WHEEL.linePx : e.deltaMode === 2 ? WHEEL.pagePx : 1);
    if (!px) return;
    const dir = Math.sign(px);
    if (e.timeStamp - this.wheelAt > WHEEL.gapMs || (this.wheelAcc && Math.sign(this.wheelAcc) !== dir)) {
      this.wheelAcc = 0;
      this.flipArmed = true;
    }
    this.wheelAt = e.timeStamp;
    this.wheelAcc += px;
    let notched = false;
    while (Math.abs(this.wheelAcc) >= WHEEL.notchPx) {
      this.mouse.wheel += dir;
      this.wheelAcc -= dir * WHEEL.notchPx;
      notched = true;
    }
    // A page flips on the first notch's worth of a gesture, not on its first pixel (a resting finger's jitter).
    if (notched && this.flipArmed) {
      this.mouse.flip += dir;
      this.flipArmed = false;
    }
  }

  private updatePos(e: MouseEvent): void {
    const r = this.canvas.getBoundingClientRect();
    // In view pixels, whatever the canvas's own resolution.
    this.mouse.x = ((e.clientX - r.left) * VIEW_W) / r.width;
    this.mouse.y = ((e.clientY - r.top) * VIEW_H) / r.height;
  }

  isDown(...codes: string[]): boolean {
    return codes.some((c) => this.keys.has(c));
  }

  hit(...codes: string[]): boolean {
    return codes.some((c) => this.pressed.has(c));
  }

  /** Any key went down this step. */
  anyHit(): boolean {
    return this.pressed.size > 0;
  }

  /** WASD / arrow movement axis in world orientation (+x downfield, +y toward near sideline). */
  axis(): Vec {
    const x = (this.isDown('KeyD', 'ArrowRight') ? 1 : 0) - (this.isDown('KeyA', 'ArrowLeft') ? 1 : 0);
    const y = (this.isDown('KeyS', 'ArrowDown') ? 1 : 0) - (this.isDown('KeyW', 'ArrowUp') ? 1 : 0);
    return { x, y };
  }

  /** Call after each fixed update step so one-shot events are consumed once. */
  endStep(): void {
    this.pressed.clear();
    this.typed = [];
    this.mouse.pressed = false;
    this.mouse.released = false;
    this.mouse.rpressed = false;
    this.mouse.wheel = 0;
    this.mouse.flip = 0;
  }
}
