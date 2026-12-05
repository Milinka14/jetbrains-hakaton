export type Tool = 'debug' | 'usages' | 'search';
export type District = 'IntelliJ IDEA' | 'WebStorm' | 'DataGrip';
export type ClueId = 'symptom' | 'source' | 'line';
export type Phase = 'lobby' | 'live' | 'results';
export type TeamId = 0 | 1;

export interface Door { to: string; label: string }

export interface RoomView {
  id: string; district: District; file: string; name: string;
  code: string[]; back: Door | null;
  calls: Door[]; // always open: what this code refers to
}

export interface ToolResult {
  tool: Tool; title: string; lines: string[];
  values?: Record<number, string>; doors?: Door[];
  matches?: Door[]; // search hits
  pickable?: boolean; // tap a line to offer it as evidence
  why?: string; // what this tool does in a real IDE
}

export interface PublicPlayer { name: string; team: TeamId; bot: boolean; district: District }

export interface TraceEntry { at: number; team: TeamId; who: string; text: string; tag?: 'clue' | 'dead' | 'wrong' }

export interface TeamState {
  name: string; score: number; deadEnds: number; wrongFixes: number;
  clues: { label: string; by: string | null }[];
}

export interface PublicState {
  phase: Phase; secondsLeft: number; caseTitle: string; round: number; moneyLost: number; waiting: number;
  players: PublicPlayer[];
  teams: TeamState[];
  winner: TeamId | null; solvedIn: number | null;
  trace: TraceEntry[];
  best: { team: string; seconds: number }[];
  detectives: { name: string; clues: number }[];
  /** Filled only on the results screen, so the booth screen never leaks answers. */
  replay: { district: District; label: string; text: string; by: string }[];
}

export interface PrivateState {
  id: string; name: string; team: TeamId; playing: boolean;
  room: RoomView | null; result: ToolResult | null;
  cooldowns: Record<Tool, number>;
  clues: { id: ClueId; label: string; text: string | null; by: string | null }[];
  fixes: { id: string; title: string; code: string }[] | null;
  canFix: boolean; fixLockedFor: number; message: string; hint: string;
  from: string | null; mates: { name: string; room: string }[];
  junie: { status: 'idle' | 'working' | 'done'; secondsLeft: number };
}

export type ClientMessage =
  | { type: 'screen' }
  | { type: 'join'; name: string; id?: string }
  | { type: 'move'; to: string }
  | { type: 'back' }
  | { type: 'tool'; tool: Tool; word?: string }
  | { type: 'pin'; line: number }
  | { type: 'fix'; fix: string }
  | { type: 'junie' };

export type ServerMessage = { type: 'state'; pub: PublicState; me: PrivateState | null };
