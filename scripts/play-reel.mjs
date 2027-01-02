// `npm run playreel` (src/game/playReel.ts): plays on the field in a headless Chrome, one contact sheet a play and
// a defensive call: the presnap as the user sees it, frames after the snap, and every player's path.
//
// REEL=play:call[:pull|give],... the sheets to draw (an RPO gives unless it says pull); REEL_OUT the folder
// (default reel/). Needs Google Chrome (CHROME=path).
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = process.env.REEL_OUT ?? join(ROOT, 'reel');
const PORT = 5198;
const CDP_PORT = 9334;
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
// `npm run diagrams` (--diagrams): every play's diagrams, one sheet a play, into REEL_OUT/diagrams (DIAGRAMS=id,... limits them).
const DIAGRAMS = process.argv.includes('--diagrams');
const REEL = (process.env.REEL ?? '').split(',').filter(Boolean).map((s) => {
  const [play, call = 'c3', how] = s.split(':');
  return { play, call, how };
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(f, ms, what) {
  const end = Date.now() + ms;
  for (;;) {
    try {
      const v = await f();
      if (v) return v;
    } catch {
      // not yet
    }
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await sleep(250);
  }
}

async function main() {
  if (!DIAGRAMS && !REEL.length) throw new Error('REEL=play:call,... is empty');
  mkdirSync(OUT, { recursive: true });
  const vite = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const profile = mkdtempSync(join(tmpdir(), 'playreel-'));
  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank',
  ], { stdio: 'ignore' });
  try {
    await waitFor(() => fetch(`http://127.0.0.1:${PORT}/`).then((r) => r.ok), 30000, 'vite');
    await waitFor(() => fetch(`http://127.0.0.1:${CDP_PORT}/json/version`).then((r) => r.ok), 30000, 'chrome');
    const t = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?${encodeURIComponent(`http://127.0.0.1:${PORT}/`)}`, { method: 'PUT' })).json();
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise((r, j) => {
      ws.addEventListener('open', r);
      ws.addEventListener('error', j);
    });
    let id = 0;
    const waiting = new Map();
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data);
      if (m.id && waiting.has(m.id)) {
        const { ok, fail } = waiting.get(m.id);
        waiting.delete(m.id);
        if (m.error) fail(new Error(m.error.message));
        else ok(m.result);
      }
    });
    const send = (method, params = {}) => {
      const k = ++id;
      ws.send(JSON.stringify({ id: k, method, params }));
      return new Promise((ok, fail) => waiting.set(k, { ok, fail }));
    };
    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    await send('Runtime.enable');
    await waitFor(() => evaluate('!!window.__reel'), 60000, 'the reel in the page');
    if (DIAGRAMS) {
      const dir = join(OUT, 'diagrams');
      mkdirSync(dir, { recursive: true });
      const only = (process.env.DIAGRAMS ?? '').split(',').filter(Boolean);
      const ids = only.length ? only : await evaluate('__reel.plays()');
      for (const play of ids) {
        try {
          const png = await evaluate(`__reel.diagram(${JSON.stringify(play)})`);
          writeFileSync(join(dir, `${play}.png`), Buffer.from(png.split(',')[1], 'base64'));
        } catch (e) {
          console.log(`ERROR ${play}: ${String(e).split('\n')[0]}`);
        }
      }
      console.log(`${ids.length} sheets in ${dir}`);
    }
    for (const { play, call, how } of REEL) {
      const opts = how ? { give: how !== 'pull' } : {};
      try {
        const r = await evaluate(`__reel.sheet(${JSON.stringify(play)}, ${JSON.stringify(call)}, ${JSON.stringify(opts)})`);
        const base = join(OUT, `${play}__${call}${how ? `__${how}` : ''}`);
        writeFileSync(`${base}.png`, Buffer.from(r.sheet.split(',')[1], 'base64'));
        writeFileSync(`${base}__paths.png`, Buffer.from(r.paths.split(',')[1], 'base64'));
        console.log(`${base}  ${r.result}`);
      } catch (e) {
        console.log(`ERROR ${play} ${call}: ${String(e).split('\n')[0]}`);
      }
    }
  } finally {
    chrome.kill();
    vite.kill();
    await sleep(300);
    rmSync(profile, { recursive: true, force: true });
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
