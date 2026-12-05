import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, TIMES } from '../server/game.ts';
import { clues, rooms } from '../server/case.ts';
import type { Tool } from '../shared/types.ts';

function startSolo() {
  const game = new Game();
  game.join('p', 'Lejla');
  game.tick(TIMES.lobby);
  return game;
}

/** Uses a tool, then walks through one of the doors it opened. */
function go(game: Game, tool: Tool, to: string) {
  game.useTool('p', tool);
  game.move('p', to);
  assert.equal(game.privateState('p')!.room!.id, to);
  game.tick(TIMES.cooldown);
}

function pinHere(game: Game) {
  game.useTool('p', 'debug');
  game.pin('p');
  game.tick(TIMES.cooldown);
}

/** A solo player starts at checkout() and ends in applyDiscount(). */
function pinAll(game: Game) {
  go(game, 'usages', 'cartView'); pinHere(game);
  go(game, 'decl', 'checkout');
  go(game, 'decl', 'promoRepo');
  go(game, 'search', 'promoTable'); pinHere(game);
  go(game, 'search', 'promoRepo');
  go(game, 'usages', 'checkout');
  go(game, 'decl', 'discount'); pinHere(game);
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
  assert.equal(game.privateState('p')!.room!.id, 'promoLoader');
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
  assert.equal(game.publicState().teams[0].cluesFound, 2);
  assert.equal(game.privateState('p')!.junie.status, 'done');
  assert.deepEqual(game.publicState().detectives, [{ name: 'Lejla', clues: 1 }]);
});

test('doors stay shut until a tool opens them, and back returns', () => {
  const game = startSolo();
  game.move('p', 'discount');
  assert.equal(game.privateState('p')!.room!.id, 'checkout');
  go(game, 'decl', 'discount');
  game.back('p');
  assert.equal(game.privateState('p')!.room!.id, 'checkout');
});

test('every clue can be reached from every room', () => {
  const exits = (id: string) => [
    ...rooms[id].calls, ...(rooms[id].search?.rooms ?? []),
    ...Object.keys(rooms).filter((r) => rooms[r].calls.includes(id)),
  ];
  for (const start of Object.keys(rooms)) {
    const seen = new Set([start]);
    for (const id of seen) for (const next of exits(id)) seen.add(next);
    for (const clue of Object.values(clues)) assert.ok(seen.has(clue.room), `${start} cannot reach ${clue.room}`);
  }
});
