import '@fontsource/press-start-2p/400.css';
import { AIM_FEEL, ARC_SIGHT, PLATFORM, QB_CURVE, QB_TEST, USER_AIM } from './sim/passing';
import { CONF } from './data/confidence';
import { RENDER_SCALE, STEP, VIEW_H, VIEW_W } from './engine/constants';
import { Input } from './engine/input';
import { initStore, onStoreError } from './engine/storage';
import { AUDIO_KEY } from './engine/audio';
import { Game } from './game/game';
import { music } from './engine/music';
import { STARRED_KEY } from './game/starred';
import { overLink } from './render/links';
import { text } from './render/text';
import { beginAuditFrame, endAuditFrame } from './render/uiAudit';
import { BOOT_KEYS, migrateLegacySave } from './season/save';
import { bootWorld, EXHIBITION_KEY, SEEN_KEY, WORLDS_KEY } from './world/store';
import { setupWorldsFolder } from './world/files';
import { SCHEMA_FILE, worldJsonSchema } from './world/jsonSchema';
import WORLD_GUIDE from '../docs/WORLD_GUIDE.md?raw';

const canvas = document.getElementById('game') as HTMLCanvasElement;
canvas.width = VIEW_W * RENDER_SCALE;
canvas.height = VIEW_H * RENDER_SCALE;
const g = canvas.getContext('2d')!;

function resize(): void {
  const s = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  // Prefer whole-number scaling for crisp pixels when the window is big enough.
  const scale = s >= 2 && s - Math.floor(s) < 0.25 ? Math.floor(s) : s;
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

async function boot(): Promise<void> {
  try {
    await document.fonts.load('8px "Press Start 2P"');
  } catch {
    // Fall back to monospace if the font fails to load.
  }
  await initStore([...BOOT_KEYS, STARRED_KEY, AUDIO_KEY, WORLDS_KEY, SEEN_KEY, EXHIBITION_KEY]);
  migrateLegacySave();
  bootWorld();
  // The desktop app's worlds folder gets the schema and the guide (docs/WORLD_GUIDE.md), kept current.
  void setupWorldsFolder([
    { name: SCHEMA_FILE, text: `${JSON.stringify(worldJsonSchema(), null, 1)}\n` },
    { name: 'HOW TO MAKE A WORLD.txt', text: WORLD_GUIDE },
  ]).catch((err) => console.error('could not set up the worlds folder', err));
  let saveFailed = -Infinity;
  onStoreError(() => {
    saveFailed = performance.now();
  });
  const input = new Input(canvas);
  const game = new Game();
  if (import.meta.env.DEV) (window as unknown as { game: Game }).game = game; // console debugging
  if (import.meta.env.DEV) void import('./game/uiTour').then((m) => m.installTour(game));
  if (import.meta.env.DEV) void import('./game/playReel').then((m) => m.installReel(game));
  // Live-tune the aim feel and CONF.shakenLag; music.next() skips a track, music.history() shows the shuffle.
  if (import.meta.env.DEV) Object.assign(window, { AIM_FEEL, USER_AIM, PLATFORM, QB_CURVE, QB_TEST, ARC_SIGHT, CONF, music });
  let acc = 0;
  let last = performance.now();

  const frame = (now: number) => {
    // The next frame is asked for first, so an error in this one can't stop the loop.
    requestAnimationFrame(frame);
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    // The UI tour steps the game itself (game/uiTour.ts).
    if ((window as { __tourPause?: boolean }).__tourPause) acc = 0;
    while (acc >= STEP) {
      game.update(STEP * game.timeScale(), input);
      input.endStep();
      acc -= STEP;
    }
    // Everything draws in view pixels; the canvas holds RENDER_SCALE of its own for each.
    g.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    beginAuditFrame(g);
    game.render(g);
    canvas.style.cursor = overLink() ? 'pointer' : '';
    if (now - saveFailed < SAVE_ERROR_MS) drawSaveError(g);
    endAuditFrame();
  };
  requestAnimationFrame(frame);
}

/** How long a failed save stays on screen. */
const SAVE_ERROR_MS = 5000;

function drawSaveError(g: CanvasRenderingContext2D): void {
  const y = VIEW_H / 2 - 10;
  g.fillStyle = 'rgba(8,10,14,0.9)';
  g.fillRect(0, y, VIEW_W, 20);
  g.fillStyle = '#ff5a5a';
  g.fillRect(0, y, VIEW_W, 1);
  g.fillRect(0, y + 19, VIEW_W, 1);
  text(g, 'SAVE FAILED: PROGRESS NOT SAVED', VIEW_W / 2, y + 6, { align: 'center', color: '#ff5a5a' });
}

boot();
