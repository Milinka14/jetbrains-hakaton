import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, TIMES } from '../server/game.ts';
import { clues, rooms, searchWords } from '../server/case.ts';
import type { Tool } from '../shared/types.ts';

function startSolo() {
  const game = new Game();
  game.join('p', 'Lejla');
  game.tick(TIMES.lobby);
  return game;
}

/** Walks through a door, using a tool first when the door needs one. */
function go(game: Game, tool: Tool | null, to: string) {
  if (tool) game.useTool('p', tool);
  game.move('p', to);
  assert.equal(game.privateState('p')!.room!.id, to);
  game.tick(TIMES.cooldown);
}

function pinHere(game: Game) {
  game.useTool('p', 'debug');
  const here = game.privateState('p')!.room!.id;
  game.pin('p', Object.values(clues).find((c) => c.room === here)!.line);
  game.tick(TIMES.cooldown);
}

/** A solo player starts at total() and ends in applyDiscount(). */
function pinAll(game: Game) {
  go(game, 'usages', 'cartView'); pinHere(game);
  go(game, null, 'checkout');
  go(game, null, 'promoRepo');
  go(game, null, 'promoTable'); pinHere(game);
  go(game, 'usages', 'promoRepo');
  go(game, 'usages', 'checkout');
  go(game, null, 'discount'); pinHere(game);
}

test('a solo player gets bots and two teams', () => {
  const game = startSolo();
  assert.equal(game.phase, 'live');
  assert.equal(game.publicState().players.length, 6);
});

test('pinning all clues and picking the right fix wins', () => {
  const game = startSolo();
  pinAll(game);
  assert.equal(game.privateState('p')!.canFix, true);
  game.fix('p', 'subtract');
  assert.equal(game.phase, 'results');
  assert.equal(game.winner, 0);
});

test('a wrong fix locks the team and moves the player away', () => {
  const game = startSolo();
  pinAll(game);
  game.fix('p', 'divide');
  assert.equal(game.phase, 'live');
  assert.equal(game.privateState('p')!.room!.id, 'invoiceJob');
  assert.equal(game.privateState('p')!.fixLockedFor, TIMES.wrongFix);
});

test('the big screen gets no clue contents during a round', () => {
  const game = startSolo();
  pinAll(game);
  assert.doesNotMatch(JSON.stringify(game.publicState()), /0\.1|price \* /);
});

test('tools have cooldowns and the round times out', () => {
  const game = startSolo();
  game.useTool('p', 'debug');
  game.useTool('p', 'debug');
  assert.equal(game.publicState().trace.length, 1);
  game.leave('p');
  game.tick(TIMES.live);
  assert.equal(game.phase, 'results');
});

test('Junie needs a pinned clue and helps once per round', () => {
  const game = startSolo();
  game.askJunie('p');
  assert.equal(game.privateState('p')!.junie.status, 'idle');
  go(game, 'usages', 'cartView');
  pinHere(game);
  game.askJunie('p');
  game.tick(TIMES.junie);
  assert.equal(game.publicState().teams[0].clues.filter((c) => c.by).length, 2);
  assert.equal(game.privateState('p')!.junie.status, 'done');
  assert.deepEqual(game.publicState().detectives, [{ name: 'Lejla', clues: 1 }]);
});

test('calls are open, callers need Find Usages, and back returns', () => {
  const game = startSolo();
  game.move('p', 'cartView');
  assert.equal(game.privateState('p')!.room!.id, 'checkout');
  go(game, null, 'discount');
  game.back('p');
  assert.equal(game.privateState('p')!.room!.id, 'checkout');
});

test('every clue can be reached from every room', () => {
  const exits = (id: string) => [
    ...rooms[id].calls,
    ...searchWords.flatMap((w) => Object.keys(rooms).filter((r) => [rooms[r].name, ...rooms[r].code].join(' ').toLowerCase().includes(w))),
    ...Object.keys(rooms).filter((r) => rooms[r].calls.includes(id)),
  ];
  for (const start of Object.keys(rooms)) {
    const seen = new Set([start]);
    for (const id of seen) for (const next of exits(id)) seen.add(next);
    for (const clue of Object.values(clues)) assert.ok(seen.has(clue.room), `${start} cannot reach ${clue.room}`);
  }
});

test('a wrong line is a dead end and clues must be proven in order', () => {
  const game = startSolo();
  game.useTool('p', 'debug');
  game.pin('p', 0);
  assert.equal(game.publicState().teams[0].deadEnds, 1);
  go(game, null, 'discount');
  pinHere(game);
  assert.equal(game.publicState().teams[0].clues.filter((c) => c.by).length, 0);
});

test('search finds words in the real code', () => {
  const game = startSolo();
  game.useTool('p', 'search', 'orders');
  assert.deepEqual(game.privateState('p')!.result!.matches!.map((m) => m.to), ['invoiceJob', 'ordersTable']);
});

test('every door and clue line exists, and dead code has no usages', () => {
  for (const room of Object.values(rooms)) {
    assert.ok(room.calls.length <= 4);
    for (const to of room.calls) assert.ok(rooms[to], `missing room ${to}`);
  }
  for (const clue of Object.values(clues)) assert.ok(rooms[clue.room].code[clue.line]);
  assert.match(rooms[clues.symptom.room].code[clues.symptom.line], /formatPrice/);
  assert.equal(Object.values(rooms).filter((r) => r.calls.includes('legacy')).length, 0);
});
