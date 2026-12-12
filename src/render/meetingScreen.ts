import { classLabel } from '../data/athletes';
import { athleteName } from '../data/depth';
import { overall } from '../data/positions';
import { teamById } from '../data/teams';
import { VIEW_W } from '../engine/constants';
import { credOf, MEETINGS, openPromises, PROMISE_LABEL, promiseBlock, promiseStatus, wordLabel, type PromiseStatus } from '../season/meetings';
import { moodLabel, moraleContext, moraleOf, moraleReason, temperamentLabel } from '../season/morale';
import type { MeetingAsk, PromiseKind, SeasonState } from '../season/types';
import { squadFor } from '../season/world';
import { drawHint } from './hud';
import { ovrColor } from './rosterScreen';
import { inBox } from './teamScreen';
import { text } from './text';

/**
 * The coach's door (season/meetings.ts): the week's players who came to see him, one at a time, after
 * the Week Wrap and any redshirt requests. An ask: PROMISE it, BE STRAIGHT with him, or NOT NOW. A
 * check-in on a promise that's slipping: STAND BY IT or TAKE IT BACK. Esc leaves them on HOME; any
 * unanswered when the next week runs were heard by the staff (nothing promised).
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

const CARD = { x: 40, y: 62, w: VIEW_W - 80, h: 150 };
export const MEETING_BTNS = [0, 1, 2].map((i) => ({ x: CARD.x + 12 + i * 182, y: CARD.y + CARD.h - 26, w: 170, h: 16 }));

/** What he says when he sits down. */
const ASK_LINE: Record<PromiseKind, string[]> = {
  start: ["I'VE EARNED A SHOT, COACH.", 'I WANT TO START.'],
  snaps: ['I NEED TO BE ON THE FIELD.', 'GET ME SNAPS.'],
  develop: ['I WANT TO GET BETTER.', 'PUT THE WORK INTO MY GAME.'],
  spotlight: ['I WANT THE COUNTRY TO KNOW MY NAME.', 'PUSH ME FOR THE AWARDS.'],
  throw: ['WE LEAVE PLAYS ON THE FIELD.', 'PUT THE BALL IN THE AIR MORE.'],
  run: ['LET US LEAN ON THEM.', 'RUN THE BALL MORE.'],
};

/** How a promise is kept, so the coach knows what he's signing up for. */
const KEEP_LINE: Record<PromiseKind, string> = {
  start: 'KEPT BY STARTING HIM MOST GAMES FROM HERE.',
  snaps: 'KEPT BY PLAYING HIM MOST GAMES, OR A FEW STARTS.',
  develop: "KEPT BY EMPHASIS WEEKS FOR HIS GROUP (PREP).",
  spotlight: 'KEPT BY THE SID: HE RUNS THE CAMPAIGN. ONE AT A TIME.',
  throw: "KEPT BY THE SEASON'S PASS SHARE: UP, ROUGHLY.",
  run: "KEPT BY THE SEASON'S PASS SHARE: DOWN, ROUGHLY.",
};

export const STATUS_COLOR: Record<PromiseStatus, string> = { 'ON TRACK': GREEN, ANTSY: ORANGE, SLIPPING: RED };

/** The answers for an ask or a check-in, as the buttons say them. */
export function meetingLabels(ask: MeetingAsk): string[] {
  return ask.check ? ['1 STAND BY IT', '2 TAKE IT BACK'] : ['1 PROMISE IT', '2 BE STRAIGHT', '3 NOT NOW'];
}

function button(g: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number }, label: string, v: MeetingView, off = false): void {
  const hot = !off && inBox(b, v.mx, v.my);
  g.fillStyle = off ? '#141b26' : hot ? '#3a3010' : '#1f2a3a';
  g.fillRect(b.x, b.y, b.w, b.h);
  g.fillStyle = off ? DIM : GOLD;
  g.fillRect(b.x, b.y, b.w, 1);
  text(g, label, b.x + b.w / 2, b.y + 4, { align: 'center', color: off ? DIM : hot ? GOLD : '#ffffff', shadow: false });
}

export function drawMeetings(g: CanvasRenderingContext2D, s: SeasonState, asks: MeetingAsk[], v: MeetingView): void {
  const team = teamById(s.config.userTeamId);
  g.fillStyle = '#0d1117';
  g.fillRect(0, 0, VIEW_W, 360);
  g.fillStyle = team.colors.primary;
  g.fillRect(0, 0, VIEW_W, 30);
  text(g, "THE COACH'S DOOR", 10, 6, { size: 8 });
  text(g, `WEEK ${s.week}: ${asks.length === 1 ? '1 PLAYER WANTS' : `${asks.length} PLAYERS WANT`} A WORD`, 10, 18, { color: '#e6e6e6' });
  text(g, `YOUR WORD: ${wordLabel(credOf(s))}`, VIEW_W - 10, 18, { align: 'right', color: GOLD });
  if (v.note) text(g, v.note.slice(0, 76), VIEW_W / 2, 44, { align: 'center', color: GREEN, shadow: false });
  const ask = asks[0];
  const squad = squadFor(s, s.config.userTeamId);
  const a = ask && squad.athletes.find((x) => x.id === ask.id);
  if (ask && a) {
    g.fillStyle = '#151c27';
    g.fillRect(CARD.x, CARD.y, CARD.w, CARD.h);
    g.fillStyle = GOLD;
    g.fillRect(CARD.x, CARD.y, 2, CARD.h);
    const x = CARD.x + 12;
    const o = overall(a.r, a.pos);
    text(g, `${a.pos} ${athleteName(a).toUpperCase()}`, x, CARD.y + 8, { color: '#ffffff' });
    text(g, `${classLabel(a)}  ${temperamentLabel(a)}`, x, CARD.y + 20, { color: SOFT, shadow: false });
    text(g, String(o), CARD.x + CARD.w - 12, CARD.y + 8, { align: 'right', color: ovrColor(o) });
    const ts = s.teamState[s.config.userTeamId];
    const m = moraleOf(ts, a);
    const why = moraleReason(moraleContext(s, squad), a, m).text;
    text(g, `${moodLabel(m)}: ${why}`, CARD.x + CARD.w - 12, CARD.y + 20, { align: 'right', color: m < 0 ? RED : SOFT, shadow: false });
    let lines: string[];
    if (ask.check) {
      const st = promiseStatus(s, ask.id);
      lines = [`"YOU PROMISED ME ${PROMISE_LABEL[ask.kind]}.`, `IT ISN'T HAPPENING."`];
      text(g, st ?? '', CARD.x + CARD.w - 12, CARD.y + 40, { align: 'right', color: st ? STATUS_COLOR[st] : DIM, shadow: false });
    } else lines = ASK_LINE[ask.kind].map((l, i, all) => `${i === 0 ? '"' : ''}${l}${i === all.length - 1 ? '"' : ''}`);
    lines.forEach((l, i) => text(g, l, x, CARD.y + 40 + i * 12, { color: GOLD }));
    const help = ask.check
      ? ['STAND BY IT: HE WAITS AND SEES. IT IS JUDGED AT SEASON END.', 'TAKE IT BACK: IT STINGS NOW, BUT COSTS YOUR WORD LESS', 'THAN BREAKING IT.']
      : [KEEP_LINE[ask.kind], 'STRAIGHT: HE EXPECTS LESS THIS YEAR. A PROUD MAN BRISTLES.', 'NOT NOW: HE WALKS OUT QUIET.'];
    help.forEach((l, i) => text(g, l, x, CARD.y + 72 + i * 11, { color: DIM, shadow: false }));
    const block = ask.check ? undefined : promiseBlock(s, ask.id, ask.kind);
    meetingLabels(ask).forEach((l, i) => button(g, MEETING_BTNS[i], l, v, i === 0 && !!block));
    if (block) text(g, block, x, CARD.y + CARD.h - 38, { color: RED, shadow: false });
    if (asks.length > 1) text(g, `${asks.length - 1} MORE WAITING`, VIEW_W / 2, CARD.y + CARD.h + 6, { align: 'center', color: DIM, shadow: false });
  }
  // The room's open promises, so the coach sees what he's already given.
  const open = openPromises(s);
  let y = 248;
  text(g, `OPEN PROMISES ${open.length}/${MEETINGS.cap}`, CARD.x, y, { color: SOFT, shadow: false });
  y += 12;
  if (!open.length) text(g, 'NONE', CARD.x, y, { color: DIM, shadow: false });
  for (const o of open) {
    const p = squad.athletes.find((x) => x.id === o.id);
    const st = promiseStatus(s, o.id);
    text(g, `${p ? `${p.pos} ${athleteName(p).toUpperCase()}` : o.id}`.slice(0, 30), CARD.x, y, { color: '#ffffff', shadow: false });
    text(g, PROMISE_LABEL[o.pr.kind], 300, y, { color: SOFT, shadow: false });
    text(g, o.pr.year > s.year ? 'NEXT SEASON' : st ?? 'TOO EARLY', CARD.x + CARD.w, y, { align: 'right', color: st ? STATUS_COLOR[st] : DIM, shadow: false });
    y += 11;
  }
  drawHint(g, ask?.check ? '1 STAND BY IT  2 TAKE IT BACK  F: STAFF TAKES THEM  ESC: LATER' : '1 PROMISE  2 STRAIGHT  3 NOT NOW  F: STAFF TAKES THEM  ESC: LATER');
}
