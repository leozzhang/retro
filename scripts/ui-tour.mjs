// `npm run uitour` (docs/UI.md): every screen of the game in a headless Chrome, in the default world and the
// stress worlds (src/world/stressWorld.ts), screenshotted to uitour/<world>/ and audited (src/render/uiAudit.ts)
// into uitour.txt: text off the screen, text over text, text cut, and errors.
//
// UITOUR_WORLDS=default,max,spaced,min picks the worlds; UITOUR_ONLY=name,prefix- the stops; UITOUR_SIZES the
// extra window sizes (WxH,...) the menus, the hub and a live game also run at. Needs Google Chrome (CHROME=path).
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'uitour');
const PORT = 5199;
const CDP_PORT = 9333;
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const WORLDS = (process.env.UITOUR_WORLDS ?? 'default,max,spaced,min').split(',');
const ONLY = process.env.UITOUR_ONLY?.split(',').filter(Boolean);
const SIZES = (process.env.UITOUR_SIZES ?? '800x600,1366x768,2560x1440').split(',').filter(Boolean).map((s) => s.split('x').map(Number));
/** The stops the extra sizes run (a scaled letterbox is the same for every screen, so a few will do). */
// Game stops follow on from the one before, so the size runs play from the kickoff.
const SIZE_STOPS = ['title', 'worlds-many', 'game-kickoff', 'game-call', 'game-presnap', 'game-play', 'hub-home', 'portal-0'];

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

/** A tiny CDP client over one page's websocket. */
class Page {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.waiting = new Map();
    this.errors = [];
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data);
      if (m.id && this.waiting.has(m.id)) {
        const { ok, fail } = this.waiting.get(m.id);
        this.waiting.delete(m.id);
        if (m.error) fail(new Error(m.error.message));
        else ok(m.result);
      } else if (m.method === 'Runtime.exceptionThrown') {
        this.errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
        this.errors.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
      }
    });
  }

  static async open(url) {
    const t = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' })).json();
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise((r, j) => {
      ws.addEventListener('open', r);
      ws.addEventListener('error', j);
    });
    const p = new Page(ws);
    await p.send('Runtime.enable');
    await p.send('Page.enable');
    return p;
  }

  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((ok, fail) => this.waiting.set(id, { ok, fail }));
  }

  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }

  async size(w, h) {
    await this.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  }

  async shot(file) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(file, Buffer.from(r.data, 'base64'));
  }
}

async function main() {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const vite = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const profile = mkdtempSync(join(tmpdir(), 'uitour-'));
  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio',
    '--hide-scrollbars', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank',
  ], { stdio: 'ignore' });
  const out = [];
  const flagged = new Map();
  let total = 0;
  try {
    await waitFor(() => fetch(`http://127.0.0.1:${PORT}/`).then((r) => r.ok), 30000, 'vite');
    await waitFor(() => fetch(`http://127.0.0.1:${CDP_PORT}/json/version`).then((r) => r.ok), 30000, 'chrome');
    const page = await Page.open('about:blank');
    const load = async (w, h) => {
      await page.size(w, h);
      await page.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/` });
      await waitFor(() => page.eval('!!window.__tour'), 60000, 'the tour in the page');
    };
    const frames = () => page.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))))');
    for (const world of WORLDS) {
      await load(1280, 720);
      const names = await page.eval('__tour.stops()');
      const picked = names.map((n, i) => ({ n, i })).filter(({ n }) => !ONLY || ONLY.some((o) => n === o || (o.endsWith('-') && n.startsWith(o))));
      const runs = [{ w: 1280, h: 720, stops: picked }];
      for (const [w, h] of SIZES) runs.push({ w, h, stops: picked.filter(({ n }) => SIZE_STOPS.includes(n)) });
      for (const run of runs) {
        if (!run.stops.length) continue;
        const tag = `${world}${run.w === 1280 ? '' : `@${run.w}x${run.h}`}`;
        const dir = join(OUT, tag);
        mkdirSync(dir, { recursive: true });
        await load(run.w, run.h);
        await page.eval(`__tour.world(${JSON.stringify(world)})`);
        for (const { n, i } of run.stops) {
          page.errors = [];
          const t0 = Date.now();
          let err = '';
          try {
            err = await page.eval(`__tour.run(${i})`);
          } catch (e) {
            err = String(e);
          }
          await frames();
          const flags = await page.eval('window.__uiAudit?.flags ?? []');
          const screen = await page.eval('__tour.screen()');
          await page.shot(join(dir, `${String(i).padStart(2, '0')}-${n}.png`));
          const problems = [...(err ? [`ERROR ${err.split('\n').slice(0, 4).join(' | ')}`] : []), ...page.errors.map((e) => `ERROR ${String(e).split('\n').slice(0, 3).join(' | ')}`), ...flags];
          total += problems.length;
          out.push(`${tag.padEnd(22)} ${n.padEnd(20)} ${screen.padEnd(13)} ${String(problems.length).padStart(3)} flags  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
          for (const p of problems) {
            out.push(`    ${p}`);
            const key = `${n}: ${p.replace(/\d+,\d+(-\d+,\d+)?/g, '#').replace(/"[^"]*"/g, (q) => (q.length > 40 ? `${q.slice(0, 37)}..."` : q))}`;
            flagged.set(key, (flagged.get(key) ?? 0) + 1);
          }
          process.stdout.write(`${tag} ${n}: ${problems.length}\n`);
        }
      }
    }
  } finally {
    chrome.kill();
    vite.kill();
    await sleep(300);
    rmSync(profile, { recursive: true, force: true });
  }
  const head = [`UI TOUR: ${total} flags`, '', 'FLAGS (each kind, with how many runs show it)', ...[...flagged].map(([k, c]) => `  ${String(c).padStart(3)}x ${k}`), '', 'STOPS', ...out, ''];
  writeFileSync(join(ROOT, 'uitour.txt'), head.join('\n'));
  console.log(`uitour.txt: ${total} flags; screenshots in uitour/`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
