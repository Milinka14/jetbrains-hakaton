import type { ClueId, Door, PrivateState, PublicState, TraceEntry, TeamId, Tool, ToolResult, Phase } from '../shared/types.ts';
import { caseTitle, clues, correctFix, entrances, fixRoom, fixes, rooms, searchWords } from './case.ts';

export const TIMES = { lobby: 25, live: 90, results: 20, cooldown: 3, wrongFix: 10, botStep: 14, junie: 12 };
const TEAM_SIZE = 4;
const TEAM_NAMES = ['Null Pointers', 'Off-by-Ones'];
const BOT_NAMES = ['Ada', 'Linus', 'Grace', 'Alan', 'Edsger', 'Barbara'];
const clueIds = Object.keys(clues) as ClueId[];
const why: Record<Tool, string> = {
  debug: 'In a JetBrains IDE the debugger shows these values next to your code, with no print statements.',
  usages: 'Find Usages follows how the code is connected, not just matching text.',
  search: 'Search Everywhere finds a word across languages. It is broad, so you still have to judge the hits.',
};
const toolNames: Record<Tool, string> = { debug: 'Debug', usages: 'Find Usages', search: 'Search' };

interface Player {
  id: string; name: string; team: TeamId; bot: boolean; playing: boolean;
  room: string; history: string[]; result: ToolResult | null; ready: Record<Tool, number>; message: string;
}
interface Team { pins: Map<ClueId, string>; deadEnds: number; wrongFixes: number; lockedUntil: number; score: number; junieAt: number | null; junieUsed: boolean }

const newTeam = (): Team => ({ pins: new Map(), deadEnds: 0, wrongFixes: 0, lockedUntil: 0, score: 0, junieAt: null, junieUsed: false });
const door = (to: string): Door => ({ to, label: `${rooms[to].file} › ${rooms[to].name}` });
const newPlayer = (id: string, name: string, team: TeamId, bot: boolean, playing: boolean): Player =>
  ({ id, name, team, bot, playing, room: 'checkout', history: [], result: null, ready: { debug: 0, usages: 0, search: 0 }, message: '' });

export class Game {
  phase: Phase = 'lobby';
  now = 0; // seconds, advanced by tick()
  endsAt = 0;
  players = new Map<string, Player>();
  teams: Team[] = [newTeam(), newTeam()];
  winner: TeamId | null = null;
  trace: TraceEntry[] = [];
  round = 1;
  private startedAt = 0;
  private endedAt = 0;
  private fixOrder = fixes;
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
    // Calls are always open (Go to Declaration). Callers and search hits need the tool first.
    const declared = rooms[p.room].calls.includes(to);
    const found = [...(p.result?.doors ?? []), ...(p.result?.matches ?? [])].some((d) => d.to === to);
    if (!declared && !found) return;
    p.history.push(p.room);
    p.room = to; p.result = null; p.message = '';
  }

  back(id: string) {
    const p = this.active(id);
    const previous = p?.history.pop();
    if (!p || !previous) return;
    p.room = previous; p.result = null; p.message = '';
  }

  useTool(id: string, tool: Tool, word?: string) {
    const p = this.active(id);
    if (!p || !Object.hasOwn(toolNames, tool) || p.ready[tool] > this.now) return;
    p.ready[tool] = this.now + (this.practice ? 0 : TIMES.cooldown);
    p.message = '';
    const room = rooms[p.room];
    this.log(p, `used ${toolNames[tool]} in ${room.district}`);
    const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
    if (tool === 'usages') {
      const callers = Object.keys(rooms).filter((r) => rooms[r].calls.includes(p.room));
      p.result = {
        tool, title: `${count(callers.length, 'usage')} of ${room.name}`,
        lines: [callers.length ? 'Hatches open above you: go up to whoever uses this.' : 'Nothing uses this. It is dead code, so it cannot be your bug.'],
        doors: callers.map(door),
      };
    } else if (tool === 'search') {
      const term = searchWords.includes(word ?? '') ? word! : searchWords[0];
      const hits = Object.keys(rooms).filter((r) => r !== p.room && [rooms[r].name, ...rooms[r].code].join('\n').toLowerCase().includes(term));
      p.result = { tool, title: `"${term}": ${count(hits.length, 'match', 'matches')}`, lines: ['Tap a result to jump there.'], matches: hits.map(door) };
    } else {
      p.result = { tool, pickable: true, ...(room.debug ?? { title: 'Debugger', lines: ['Anything wrong here? Tap a line only if you can prove it.'] }) };
    }
    p.result.why = why[tool];
  }

  /** The player offers a line as evidence. Clues have to be proven in order. */
  pin(id: string, line: number) {
    const p = this.active(id);
    if (!p || !p.result?.pickable || !Number.isInteger(line) || !rooms[p.room].code[line]) return;
    const team = this.teams[p.team];
    const open = clueIds.find((c) => !team.pins.has(c));
    if (!open) return;
    const found = clueIds.find((c) => clues[c].room === p.room && clues[c].line === line);
    if (found === open) {
      team.pins.set(open, p.name);
      this.detectives.set(p.name, (this.detectives.get(p.name) ?? 0) + 1);
      p.message = `${clues[open].label} proven and shared with your team.`;
      this.log(p, `proved a clue in ${rooms[p.room].district}`, 'clue');
    } else if (found && !team.pins.has(found)) {
      p.message = `That matters, but first prove the ${clues[open].label.toLowerCase()}.`;
      return;
    } else if (!found) {
      team.deadEnds++;
      p.message = 'Dead end: that line does what it should.';
      this.log(p, `hit a dead end in ${rooms[p.room].district}`, 'dead');
    } else return;
    p.result = null;
  }

  fix(id: string, fix: string) {
    const p = this.active(id);
    if (!p || !this.canFix(p) || !fixes.some((f) => f.id === fix)) return;
    if (fix === correctFix) return this.finish(p.team);
    const team = this.teams[p.team];
    team.wrongFixes++;
    team.lockedUntil = this.now + TIMES.wrongFix;
    // The bug escapes: the player is thrown back to another district.
    p.room = 'invoiceJob'; p.history = []; p.result = null;
    p.message = 'Wrong fix. The bug escaped to another district.';
    this.log(p, 'tried a wrong fix', 'wrong');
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
    // Twice the context, half the wait.
    team.junieAt = this.now + (team.pins.size > 1 ? TIMES.junie / 2 : TIMES.junie);
    p.message = '';
    this.log(p, 'briefed Junie');
  }

  private finishJunie() {
    this.teams.forEach((team, i) => {
      if (team.junieAt === null || this.now < team.junieAt) return;
      team.junieAt = null;
      const open = clueIds.find((c) => !team.pins.has(c));
      if (!open) return;
      team.pins.set(open, 'Junie');
      this.trace.push({ at: this.elapsed(), team: i as TeamId, who: 'Junie', text: 'found a clue', tag: 'clue' });
    });
  }

  publicState(): PublicState {
    const clock = this.practice && this.phase === 'live';
    return {
      phase: this.phase,
      // -1 means there is no clock to show.
      secondsLeft: clock ? -1 : Math.max(0, Math.ceil(this.endsAt - this.now)),
      caseTitle, round: this.round,
      moneyLost: this.phase === 'lobby' ? 0 : 12000 + this.elapsed() * 60,
      waiting: this.humans().filter((p) => !p.playing).length,
      players: [...this.players.values()].filter((p) => p.playing || this.phase === 'lobby')
        .map((p) => ({ name: p.name, team: p.team, bot: p.bot, district: rooms[p.room].district })),
      teams: this.teams.map((t, i) => ({
        name: TEAM_NAMES[i], score: t.score, deadEnds: t.deadEnds, wrongFixes: t.wrongFixes,
        clues: clueIds.map((c) => ({ label: clues[c].label, by: t.pins.get(c) ?? null })),
      })),
      winner: this.winner,
      solvedIn: this.winner === null ? null : this.endedAt - this.startedAt,
      trace: this.trace.slice(-5),
      best: this.best,
      detectives: [...this.detectives].map(([name, clues]) => ({ name, clues })).sort((a, b) => b.clues - a.clues).slice(0, 3),
      replay: this.phase === 'results'
        ? clueIds.map((c) => ({
          district: rooms[clues[c].room].district, label: clues[c].label, text: clues[c].text,
          by: this.teams[this.winner ?? 0].pins.get(c) ?? 'not found',
        }))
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
      room: live ? { id: p.room, district: room.district, file: room.file, name: room.name, code: room.code, calls: room.calls.map(door), back: p.history.length ? door(p.history[p.history.length - 1]) : null } : null,
      result: live ? p.result : null,
      cooldowns: { debug: left('debug'), usages: left('usages'), search: left('search') },
      clues: clueIds.map((c) => ({ id: c, label: clues[c].label, text: team.pins.has(c) ? clues[c].text : null, by: team.pins.get(c) ?? null })),
      fixes: live && team.pins.size === clueIds.length ? this.fixOrder : null,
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
    return clues[open].room === p.room ? 'Right room. Press Debug, then tap the line that proves it.' : clues[open].hint;
  }

  private elapsed() {
    return Math.round((this.phase === 'results' ? this.endedAt : this.now) - this.startedAt);
  }

  private log(p: Player, text: string, tag?: TraceEntry['tag']) {
    this.trace.push({ at: this.elapsed(), team: p.team, who: p.name, text, tag });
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
    this.startedAt = this.now;
    this.fixOrder = fixes.map((f) => ({ f, key: Math.random() })).sort((a, b) => a.key - b.key).map((x) => x.f);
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
      const starts = [...Object.values(entrances), 'invoiceJob'];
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
        this.log(b, `proved a clue in ${rooms[b.room].district}`, 'clue');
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
      t.score = Math.max(0, t.pins.size * 300 + (winner === i ? left * 10 : 0) - t.wrongFixes * 200 - t.deadEnds * 50);
    });
    if (winner !== null && !this.practice) {
      this.best = [...this.best, { team: TEAM_NAMES[winner], seconds: TIMES.live - left }].sort((a, b) => a.seconds - b.seconds).slice(0, 5);
    }
    this.endedAt = this.now;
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
    this.round++;
    this.teams = [newTeam(), newTeam()];
    this.winner = null;
    this.trace = [];
    this.endsAt = this.now + (this.practice ? 3 : TIMES.lobby);
  }
}
