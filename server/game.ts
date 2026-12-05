import type { ClueId, Door, PrivateState, PublicState, TeamId, Tool, ToolResult, Phase } from '../shared/types.ts';
import { caseTitle, clues, correctFix, entrances, fixRoom, fixes, rooms } from './case.ts';

export const TIMES = { lobby: 25, live: 90, results: 20, cooldown: 3, wrongFix: 10, botStep: 14, junie: 12 };
const TEAM_SIZE = 4;
const TEAM_NAMES = ['Null Pointers', 'Off-by-Ones'];
const BOT_NAMES = ['Ada', 'Linus', 'Grace', 'Alan', 'Edsger', 'Barbara'];
const clueIds = Object.keys(clues) as ClueId[];
const toolNames: Record<Tool, string> = { debug: 'Debug', usages: 'Find Usages', decl: 'Go to Declaration', search: 'Search' };

interface Player {
  id: string; name: string; team: TeamId; bot: boolean; playing: boolean;
  room: string; history: string[]; result: ToolResult | null; ready: Record<Tool, number>; message: string;
}
interface Team { pins: Map<ClueId, string>; wrongFixes: number; lockedUntil: number; score: number; junieAt: number | null; junieUsed: boolean }

const newTeam = (): Team => ({ pins: new Map(), wrongFixes: 0, lockedUntil: 0, score: 0, junieAt: null, junieUsed: false });
const door = (to: string): Door => ({ to, label: `${rooms[to].file} › ${rooms[to].name}` });
const newPlayer = (id: string, name: string, team: TeamId, bot: boolean, playing: boolean): Player =>
  ({ id, name, team, bot, playing, room: 'checkout', history: [], result: null, ready: { debug: 0, usages: 0, decl: 0, search: 0 }, message: '' });

export class Game {
  phase: Phase = 'lobby';
  now = 0; // seconds, advanced by tick()
  endsAt = 0;
  players = new Map<string, Player>();
  teams: Team[] = [newTeam(), newTeam()];
  winner: TeamId | null = null;
  trace: string[] = [];
  best: { team: string; seconds: number }[] = [];
  private nextBotMove = 0;
  /** Practice mode: no round clock, no cooldowns, bots stand still. */
  readonly practice: boolean;

  constructor(practice = false) { this.practice = practice; }
  private detectives = new Map<string, number>(); // clues pinned today, per human player

  join(id: string, rawName: string) {
    if (this.players.has(id)) return;
    const name = rawName.trim().slice(0, 16) || 'Player';
    const humans = this.humans();
    const size = (t: TeamId) => humans.filter((p) => p.team === t).length;
    const team: TeamId = size(0) <= size(1) ? 0 : 1;
    const playing = this.phase === 'lobby' && size(team) < TEAM_SIZE;
    if (this.phase === 'lobby' && humans.length === 0) this.endsAt = this.now + (this.practice ? 3 : TIMES.lobby);
    this.players.set(id, newPlayer(id, name, team, false, playing));
  }

  leave(id: string) { this.players.delete(id); }

  tick(seconds = 1) {
    this.now += seconds;
    if (this.phase === 'lobby') {
      if (this.humans().length > 0 && this.now >= this.endsAt) this.start();
    } else if (this.phase === 'live') {
      if (!this.practice && this.now >= this.nextBotMove) this.moveBots();
      this.finishJunie();
      if (!this.practice && this.phase === 'live' && this.now >= this.endsAt) this.finish(null);
    } else if (this.now >= this.endsAt) this.reset();
  }

  move(id: string, to: string) {
    const p = this.active(id);
    if (!p) return;
    // Only doors a tool has revealed can be walked through.
    if (!p.result?.doors?.some((d) => d.to === to)) return;
    p.history.push(p.room);
    p.room = to; p.result = null; p.message = '';
  }

  back(id: string) {
    const p = this.active(id);
    const previous = p?.history.pop();
    if (!p || !previous) return;
    p.room = previous; p.result = null; p.message = '';
  }

  useTool(id: string, tool: Tool) {
    const p = this.active(id);
    if (!p || !Object.hasOwn(toolNames, tool) || p.ready[tool] > this.now) return;
    p.ready[tool] = this.now + (this.practice ? 0 : TIMES.cooldown);
    p.message = '';
    const room = rooms[p.room];
    this.trace.push(`${p.name} used ${toolNames[tool]} in ${room.district}`);
    const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
    if (tool === 'usages') {
      const callers = Object.keys(rooms).filter((r) => rooms[r].calls.includes(p.room));
      p.result = {
        tool, title: `${count(callers.length, 'place')} ${callers.length === 1 ? 'calls' : 'call'} ${room.name}`,
        lines: [callers.length ? 'Their doors are open. This is how you go back up the chain.' : 'No code calls this directly. Try Search.'],
        doors: callers.map(door),
      };
    } else if (tool === 'decl') {
      p.result = {
        tool, title: `${room.name} calls ${count(room.calls.length, 'function')}`,
        lines: [room.calls.length ? 'Their doors are open. This is how you go deeper.' : 'Nothing to jump to from here.'],
        doors: room.calls.map(door),
      };
    } else if (tool === 'search') {
      const hit = room.search;
      p.result = {
        tool, title: hit ? `Search "${hit.word}": ${count(hit.rooms.length, 'match')}`.replace('matchs', 'matches') : 'No other matches',
        lines: [hit ? 'These mention the same word, even in another language.' : 'The words here appear nowhere new. Follow the calls.'],
        doors: hit?.rooms.map(door) ?? [],
      };
    } else {
      p.result = { tool, ...(room.debug ?? { title: 'Nothing suspicious', lines: ['The values here look fine. Follow the calls.'] }) };
    }
  }

  pin(id: string) {
    const p = this.active(id);
    const clue = p?.result?.canPin;
    if (!p || !clue || this.teams[p.team].pins.has(clue)) return;
    this.teams[p.team].pins.set(clue, p.name);
    this.detectives.set(p.name, (this.detectives.get(p.name) ?? 0) + 1);
    this.trace.push(`${p.name} pinned a clue`);
  }

  fix(id: string, fix: string) {
    const p = this.active(id);
    if (!p || !this.canFix(p) || !fixes.some((f) => f.id === fix)) return;
    if (fix === correctFix) return this.finish(p.team);
    const team = this.teams[p.team];
    team.wrongFixes++;
    team.lockedUntil = this.now + TIMES.wrongFix;
    // The bug escapes: the player is thrown back to another district.
    p.room = entrances.PyCharm; p.history = []; p.result = null;
    p.message = 'Wrong fix. The bug escaped to another district.';
    this.trace.push(`${TEAM_NAMES[p.team]} tried a wrong fix`);
  }

  /** Junie finds one more clue, but only when briefed with a pinned one. Once per team per round. */
  askJunie(id: string) {
    const p = this.active(id);
    if (!p) return;
    const team = this.teams[p.team];
    if (team.junieUsed) return;
    if (team.pins.size === 0) {
      p.message = 'Junie has nothing to go on. Pin a clue first, then brief it.';
      return;
    }
    team.junieUsed = true;
    team.junieAt = this.now + TIMES.junie;
    p.message = '';
    this.trace.push(`${p.name} briefed Junie`);
  }

  private finishJunie() {
    this.teams.forEach((team, i) => {
      if (team.junieAt === null || this.now < team.junieAt) return;
      team.junieAt = null;
      const open = clueIds.find((c) => !team.pins.has(c));
      if (!open) return;
      team.pins.set(open, 'Junie');
      this.trace.push(`Junie found a clue for ${TEAM_NAMES[i]}`);
    });
  }

  publicState(): PublicState {
    return {
      phase: this.phase,
      // -1 means there is no clock to show.
      secondsLeft: this.practice && this.phase === 'live' ? -1 : Math.max(0, Math.ceil(this.endsAt - this.now)),
      caseTitle,
      players: [...this.players.values()].filter((p) => p.playing)
        .map((p) => ({ name: p.name, team: p.team, bot: p.bot, district: rooms[p.room].district })),
      teams: this.teams.map((t, i) => ({ name: TEAM_NAMES[i], cluesFound: t.pins.size, wrongFixes: t.wrongFixes, score: t.score })),
      winner: this.winner,
      trace: this.trace.slice(-6),
      best: this.best,
      detectives: [...this.detectives].map(([name, clues]) => ({ name, clues })).sort((a, b) => b.clues - a.clues).slice(0, 3),
      replay: this.phase === 'results'
        ? [...clueIds.map((c) => `${clues[c].label}: ${clues[c].text}`), `Fix: ${fixes.find((f) => f.id === correctFix)!.code}`]
        : [],
    };
  }

  privateState(id: string): PrivateState | null {
    const p = this.players.get(id);
    if (!p) return null;
    const team = this.teams[p.team];
    const room = rooms[p.room];
    const left = (t: Tool) => Math.max(0, Math.ceil(p.ready[t] - this.now));
    const live = this.phase === 'live' && p.playing;
    return {
      id: p.id, name: p.name, team: p.team, playing: p.playing,
      room: live ? { id: p.room, district: room.district, file: room.file, name: room.name, code: room.code, back: p.history.length ? door(p.history[p.history.length - 1]) : null } : null,
      result: live ? p.result : null,
      cooldowns: { debug: left('debug'), usages: left('usages'), decl: left('decl'), search: left('search') },
      clues: clueIds.map((c) => ({ id: c, label: clues[c].label, text: team.pins.has(c) ? clues[c].text : null, by: team.pins.get(c) ?? null })),
      fixes: live && team.pins.size === clueIds.length ? fixes : null,
      canFix: this.canFix(p),
      fixLockedFor: Math.max(0, Math.ceil(team.lockedUntil - this.now)),
      message: p.message,
      hint: this.hint(p),
      from: p.history.at(-1) ?? null,
      // Only your own team shows up on your map.
      mates: [...this.players.values()].filter((m) => m.playing && m.team === p.team && m.id !== p.id).map((m) => ({ name: m.name, room: m.room })),
      junie: {
        status: team.junieAt !== null ? 'working' : team.junieUsed ? 'done' : 'idle',
        secondsLeft: team.junieAt === null ? 0 : Math.max(0, Math.ceil(team.junieAt - this.now)),
      },
    };
  }

  private hint(p: Player) {
    const open = clueIds.find((c) => !this.teams[p.team].pins.has(c));
    if (!open) return p.room === fixRoom ? 'Pick the fix.' : 'All clues found. Go to applyDiscount() and fix it.';
    return clues[open].room === p.room ? 'You are in the right room. Press Debug, then share the clue.' : clues[open].hint;
  }

  private humans() { return [...this.players.values()].filter((p) => !p.bot); }

  private canFix(p: Player) {
    const team = this.teams[p.team];
    return this.phase === 'live' && p.playing && p.room === fixRoom && team.pins.size === clueIds.length && this.now >= team.lockedUntil;
  }

  private active(id: string) {
    const p = this.players.get(id);
    return this.phase === 'live' && p?.playing ? p : null;
  }

  private start() {
    this.phase = 'live';
    this.endsAt = this.now + TIMES.live;
    this.nextBotMove = this.now + TIMES.botStep;
    // Both teams get at least three members; bots fill the gaps.
    let bot = 0;
    for (const team of [0, 1] as TeamId[]) {
      const members = () => [...this.players.values()].filter((p) => p.team === team && p.playing);
      while (members().length < 3) {
        const botId = `bot${bot}`;
        this.players.set(botId, newPlayer(botId, BOT_NAMES[bot++], team, true, true));
      }
      // Teammates start in different districts.
      const starts = Object.values(entrances);
      members().forEach((p, i) => { p.room = starts[(i + team) % starts.length]; });
    }
  }

  /** One bot step. A team with humans only gets help with its first clue, so people still do the work. */
  private moveBots() {
    this.nextBotMove = this.now + TIMES.botStep;
    for (const team of [0, 1] as TeamId[]) {
      if (this.phase !== 'live') return;
      const members = [...this.players.values()].filter((p) => p.team === team && p.playing);
      const bots = members.filter((p) => p.bot);
      if (!bots.length) continue;
      const allBots = bots.length === members.length;
      const pins = this.teams[team].pins;
      const open = clueIds.find((c) => !pins.has(c));
      if (open && (allBots || pins.size === 0)) {
        const b = bots[pins.size % bots.length];
        b.room = clues[open].room;
        pins.set(open, b.name);
        this.trace.push(`${b.name} pinned a clue`);
      } else if (!open && allBots) {
        bots[0].room = fixRoom;
        this.fix(bots[0].id, correctFix);
      }
    }
  }

  private finish(winner: TeamId | null) {
    const left = Math.max(0, Math.ceil(this.endsAt - this.now));
    this.winner = winner;
    this.teams.forEach((t, i) => {
      t.score = Math.max(0, t.pins.size * 300 + (winner === i ? left * 10 : 0) - t.wrongFixes * 200);
    });
    if (winner !== null && !this.practice) {
      this.best = [...this.best, { team: TEAM_NAMES[winner], seconds: TIMES.live - left }].sort((a, b) => a.seconds - b.seconds).slice(0, 5);
    }
    this.phase = 'results';
    this.endsAt = this.now + TIMES.results;
  }

  private reset() {
    for (const [id, p] of this.players) if (p.bot) this.players.delete(id);
    // Seat everyone who is waiting, keeping teams balanced.
    this.humans().forEach((p, i) => {
      this.players.set(p.id, newPlayer(p.id, p.name, (i % 2) as TeamId, false, i < TEAM_SIZE * 2));
    });
    this.phase = 'lobby';
    this.teams = [newTeam(), newTeam()];
    this.winner = null;
    this.trace = [];
    this.endsAt = this.now + (this.practice ? 3 : TIMES.lobby);
  }
}
