export type Tool = 'debug' | 'usages' | 'decl' | 'search';
export type District = 'IntelliJ IDEA' | 'WebStorm' | 'PyCharm' | 'DataGrip';
export type ClueId = 'symptom' | 'source' | 'line';
export type Phase = 'lobby' | 'live' | 'results';
export type TeamId = 0 | 1;

export interface Door { to: string; label: string }

export interface RoomView {
  id: string; district: District; file: string; name: string;
  code: string[]; back: Door | null;
}

export interface ToolResult {
  tool: Tool; title: string; lines: string[];
  values?: Record<number, string>; doors?: Door[]; canPin?: ClueId;
}

export interface PublicPlayer { name: string; team: TeamId; bot: boolean; district: District }

export interface PublicState {
  phase: Phase; secondsLeft: number; caseTitle: string;
  players: PublicPlayer[];
  teams: { name: string; cluesFound: number; wrongFixes: number; score: number }[];
  winner: TeamId | null;
  trace: string[];
  best: { team: string; seconds: number }[];
  detectives: { name: string; clues: number }[];
  /** Filled only on the results screen, so the booth screen never leaks answers. */
  replay: string[];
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
  | { type: 'tool'; tool: Tool }
  | { type: 'pin' }
  | { type: 'fix'; fix: string }
  | { type: 'junie' };

export type ServerMessage = { type: 'state'; pub: PublicState; me: PrivateState | null };
