import { classLabel } from '../data/athletes';
import { athleteName } from '../data/depth';
import { overall } from '../data/positions';
import { teamById } from '../data/teams';
import { VIEW_W } from '../engine/constants';
import {
  credOf, effectsText, MEETINGS, openPromises, PROMISE_LABEL, promiseBlock, promiseProgressText, promiseStatus, stakeText, termsText,
  wantText, wordLabel, type PromiseStatus,
} from '../season/meetings';
import { moodLabel, moraleContext, moraleOf, moraleReason, temperamentLabel } from '../season/morale';
import type { Athlete } from '../data/athletes';
import type { MeetingAsk, PromiseKind, SeasonState } from '../season/types';
import { squadFor } from '../season/world';
import { drawHint } from './hud';
import { ovrColor } from './rosterScreen';
import { inBox, wrap } from './teamScreen';
import { text, fitCell } from './text';
import { auditCut } from './uiAudit';

/**
 * The coach's door (season/meetings.ts): this week's players who want a word, one at a time, after the
 * Week Wrap and any redshirt requests (and at camp before the first game). For an ask the card says, in
 * plain words, who he is and why he matters, what he wants, what keeping it takes in numbers, and what
 * happens if the coach keeps it, breaks it or says no. A check-in on a slipping promise shows its progress.
 * Esc leaves them on HOME; any unanswered when the next week runs get no promise.
 */

export interface MeetingView {
  /** The last answer, shown over the next card. */
  note: string;
  mx: number;
  my: number;
}

export const newMeetingView = (): MeetingView => ({ note: '', mx: 0, my: 0 });

const DIM = '#5d6b80';
const SOFT = '#8fa0b8';
const GOLD = '#ffd23f';
const GREEN = '#7dff9a';
const ORANGE = '#ffb347';
const RED = '#ff7a7a';

const CARD = { x: 16, y: 52, w: VIEW_W - 32, h: 196 };
export const MEETING_BTNS = [0, 1, 2].map((i) => ({ x: CARD.x + 10 + i * 202, y: CARD.y + CARD.h - 22, w: 194, h: 16 }));

export const STATUS_COLOR: Record<PromiseStatus, string> = { 'ON TRACK': GREEN, BEHIND: ORANGE, SLIPPING: RED };

/** The answers for an ask or a check-in, as the buttons say them. */
export function meetingLabels(ask: MeetingAsk): string[] {
  return ask.check ? ['1 KEEP THE PROMISE', '2 TAKE IT BACK'] : ['1 PROMISE IT', '2 BE HONEST: NO', '3 NOT NOW'];
}

function button(g: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number }, label: string, v: MeetingView, off = false): void {
  const hot = !off && inBox(b, v.mx, v.my);
  g.fillStyle = off ? '#141b26' : hot ? '#3a3010' : '#1f2a3a';
  g.fillRect(b.x, b.y, b.w, b.h);
  g.fillStyle = off ? DIM : GOLD;
  g.fillRect(b.x, b.y, b.w, 1);
  text(g, label, b.x + b.w / 2, b.y + 4, { align: 'center', color: off ? DIM : hot ? GOLD : '#ffffff', shadow: false });
}

/** A labeled paragraph: the label in its color, the text wrapped after it. Returns the next y. */
function para(g: CanvasRenderingContext2D, label: string, body: string, x: number, y: number, color: string): number {
  const lines = wrap(`${label} ${body}`, 72);
  lines.forEach((l, i) => {
    if (i === 0) {
      text(g, label, x, y, { color, shadow: false });
      text(g, l.slice(label.length), x + label.length * 8, y, { color: '#e6e6e6', shadow: false });
    } else text(g, l, x, y + i * 10, { color: '#e6e6e6', shadow: false });
  });
  return y + lines.length * 10 + 3;
}

/**
 * A retention card's lines (the LEAVING tab, the declare watch): what he wants, what keeping it takes next
 * season, and what keeping or breaking it does, wrapped to `n` characters with a color each.
 */
export function retentionLines(s: SeasonState, a: Pick<Athlete, 'id' | 'year' | 'pos'>, ask: PromiseKind, alt: PromiseKind, n: number): { t: string; c: string }[] {
  const fx = effectsText(a, ask);
  const out: { t: string; c: string }[] = [];
  const add = (label: string, body: string, c: string) => wrap(`${label} ${body}`, n).forEach((t) => out.push({ t, c }));
  // The counter is the OFFER button.
  add('HE WANTS:', `${PROMISE_LABEL[ask]}. THE OFFER, ${PROMISE_LABEL[alt]}, HOLDS HIM LESS.`, GOLD);
  add('TO KEEP IT:', termsText(s, ask), '#ffffff');
  add('IF YOU KEEP IT:', fx.keep, GREEN);
  add('IF YOU BREAK IT:', fx.broken, RED);
  add('YOUR WORD:', `${wordLabel(credOf(s))}. ${openPromises(s).length} OF ${MEETINGS.cap} PROMISES OPEN.`, SOFT);
  return out;
}

/**
 * A card's lines from `build(n)` (its text wrapped to `n` characters a line) between `y` and `bottom`: at 8 px,
 * or rewrapped at 7 or 6 px when they need more rows. Anything still past the bottom is recorded as cut.
 */
export function drawCardLines(
  g: CanvasRenderingContext2D, build: (n: number) => { t: string; c: string }[], n: number, x: number, y: number, bottom: number,
): void {
  for (const [size, step] of [[8, 10], [7, 9], [6, 8]] as const) {
    const ls = build(Math.floor((n * 8) / size));
    const rows = Math.floor((bottom - y) / step);
    if (ls.length > rows && size !== 6) continue;
    ls.slice(0, rows).forEach((l, i) => text(g, l.t, x, y + i * step, { color: l.c, shadow: false, size }));
    if (ls.length > rows) auditCut(ls.map((l) => l.t).join(' '), ls.slice(0, rows).map((l) => l.t).join(' '));
    return;
  }
}

/** Lines wrapped to `n` characters, each in its color. */
export const wrapLines = (ls: { t: string; c: string }[], n: number) => ls.flatMap((l) => wrap(l.t, n).map((t) => ({ t, c: l.c })));

export function drawMeetings(g: CanvasRenderingContext2D, s: SeasonState, asks: MeetingAsk[], v: MeetingView): void {
  const team = teamById(s.config.userTeamId);
  g.fillStyle = '#0d1117';
  g.fillRect(0, 0, VIEW_W, 360);
  g.fillStyle = team.colors.primary;
  g.fillRect(0, 0, VIEW_W, 30);
  text(g, s.week <= 1 && !s.games.some((x) => x.result && (x.home === team.id || x.away === team.id)) ? 'CAMP MEETINGS' : 'PLAYER MEETINGS', 10, 6, { size: 8 });
  text(g, `${asks.length === 1 ? '1 PLAYER WANTS' : `${asks.length} PLAYERS WANT`} TO TALK TO YOU`, 10, 18, { color: '#e6e6e6' });
  text(g, `YOUR WORD: ${wordLabel(credOf(s))}`, VIEW_W - 10, 18, { align: 'right', color: GOLD });
  if (v.note) fitCell(g, v.note, VIEW_W / 2, 38, 624, { align: 'center', color: GREEN, shadow: false });
  const ask = asks[0];
  const squad = squadFor(s, s.config.userTeamId);
  const a = ask && squad.athletes.find((x) => x.id === ask.id);
  if (ask && a) {
    g.fillStyle = '#151c27';
    g.fillRect(CARD.x, CARD.y, CARD.w, CARD.h);
    g.fillStyle = GOLD;
    g.fillRect(CARD.x, CARD.y, 2, CARD.h);
    const x = CARD.x + 10;
    const R = CARD.x + CARD.w - 10;
    const o = overall(a.r, a.pos);
    text(g, `${a.pos} ${athleteName(a).toUpperCase()}  ${classLabel(a)}  ${temperamentLabel(a)}`, x, CARD.y + 6, { color: '#ffffff' });
    text(g, `${o} OVR`, R, CARD.y + 6, { align: 'right', color: ovrColor(o) });
    const ts = s.teamState[s.config.userTeamId];
    const m = moraleOf(ts, a);
    text(g, stakeText(s, a.id), x, CARD.y + 18, { color: SOFT, shadow: false });
    text(g, `MOOD: ${moodLabel(m)} (${moraleReason(moraleContext(s, squad), a, m).text})`, x, CARD.y + 29, { color: m < -0.1 ? RED : SOFT, shadow: false });
    let y = CARD.y + 44;
    const fx = effectsText(a, ask.kind);
    if (ask.check) {
      const st = promiseStatus(s, ask.id);
      y = para(g, 'YOU PROMISED HIM:', `${PROMISE_LABEL[ask.kind]}. HE SAYS IT IS NOT HAPPENING.`, x, y, GOLD);
      y = para(g, 'SO FAR:', `${promiseProgressText(s, ask.id)}${st ? ` (${st})` : ''}.`, x, y, st ? STATUS_COLOR[st] : SOFT);
      y = para(g, 'KEEP THE PROMISE:', 'NOTHING CHANGES NOW. IT IS JUDGED AT THE END OF THE SEASON.', x, y + 4, SOFT);
      y = para(g, 'IF IT ENDS BROKEN:', fx.broken, x, y, RED);
      para(g, 'TAKE IT BACK:', 'HIS MOOD DROPS NOW AND YOUR WORD DROPS A LITTLE, BUT LESS THAN BREAKING IT.', x, y, ORANGE);
    } else {
      y = para(g, 'HE WANTS:', wantText(s, a, ask.kind).replace(/^HE WANTS /, '').replace(/^TO /, 'TO '), x, y, GOLD);
      y = para(g, 'TO KEEP IT:', termsText(s, ask.kind), x, y, '#ffffff');
      y = para(g, 'IF YOU KEEP IT:', fx.keep, x, y + 4, GREEN);
      y = para(g, 'IF YOU BREAK IT:', fx.broken, x, y, RED);
      para(g, 'IF YOU SAY NO:', fx.no, x, y, SOFT);
    }
    const block = ask.check ? undefined : promiseBlock(s, ask.id, ask.kind);
    meetingLabels(ask).forEach((l, i) => button(g, MEETING_BTNS[i], l, v, i === 0 && !!block));
    if (block) text(g, `CAN'T PROMISE: ${block}`, x, CARD.y + CARD.h - 34, { color: RED, shadow: false });
    if (asks.length > 1) text(g, `${asks.length - 1} MORE WAITING`, R, CARD.y + CARD.h + 4, { align: 'right', color: DIM, shadow: false });
  }
  // What's already promised, with progress: the same as their storylines.
  const open = openPromises(s);
  let y = 266;
  text(g, `YOUR OPEN PROMISES: ${open.length} OF ${MEETINGS.cap}`, CARD.x, y, { color: SOFT, shadow: false });
  y += 12;
  if (!open.length) text(g, 'NONE YET', CARD.x, y, { color: DIM, shadow: false });
  for (const o of open) {
    const p = squad.athletes.find((x) => x.id === o.id);
    const st = promiseStatus(s, o.id);
    fitCell(g, `${p ? `${p.pos} ${athleteName(p).toUpperCase()}` : o.id}`, CARD.x, y, 176, { color: '#ffffff', shadow: false });
    fitCell(g, promiseProgressText(s, o.id), 200, y, 352, { color: st ? STATUS_COLOR[st] : SOFT, shadow: false });
    y += 11;
  }
  drawHint(g, ask?.check ? '1 KEEP IT  2 TAKE IT BACK  F: LET YOUR STAFF HANDLE MEETINGS  ESC: LATER' : '1 PROMISE  2 HONEST  3 NOT NOW  F: LET YOUR STAFF HANDLE MEETINGS  ESC: LATER');
}
