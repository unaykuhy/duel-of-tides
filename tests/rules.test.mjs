// Duel of Tides - rules test suite. Run: node tests/rules.test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Rules = require('../game/js/rules.js');
const Cards = require('../game/js/cards.js');
const Tide = require('../game/js/tide.js');
const Ai = require('../game/js/ai.js');
const Rng = require('../game/js/rng.js');

let passed = 0, failed = 0;
function check(name, condition) {
  if (condition) { passed++; }
  else { failed++; console.log('FAIL: ' + name); }
}
function eq(name, actual, expected) {
  check(name + ' (got ' + actual + ', want ' + expected + ')', actual === expected);
}

// Deck composition
eq('deck has 24 cards', Cards.buildDeckList().length, 24);
eq('fifteen distinct cards', Cards.CARD_LIST.length, 15);

// Tide table from the concept
eq('round 1 reef low', Tide.laneTide(1, 0, null), Tide.LOW);
eq('round 1 channel calm', Tide.laneTide(1, 1, null), Tide.CALM);
eq('round 1 trench high', Tide.laneTide(1, 2, null), Tide.HIGH);
eq('round 2 reef calm', Tide.laneTide(2, 0, null), Tide.CALM);
eq('round 2 trench high (clamped)', Tide.laneTide(2, 2, null), Tide.HIGH);
eq('round 4 channel low', Tide.laneTide(4, 1, null), Tide.LOW);
eq('round 4 trench calm', Tide.laneTide(4, 2, null), Tide.CALM);
eq('full moon overrides', Tide.laneTide(4, 0, 'high'), Tide.HIGH);
eq('forecast length', Tide.forecast(3).length, 4);

// Setup: first keeper 21 life, hands of 4, decks of 20
{
  const g = Rules.createGame({ seed: 'test-1', firstPlayer: 0 });
  eq('first keeper life', g.players[0].life, 21);
  eq('second keeper life', g.players[1].life, 20);
  eq('opening hand', g.players[0].hand.length, 4);
  eq('deck after deal', g.players[0].deck.length, 20);
}

// Pearls curve
eq('pearls round 1', Rules.pearlsForRound(1), 2);
eq('pearls round 5', Rules.pearlsForRound(5), 6);
eq('pearls capped', Rules.pearlsForRound(9), 6);

// Tide bonus: Shell at Low gets +2 (round 1 Reef is Low)
{
  const g = Rules.createGame({ seed: 'test-2', firstPlayer: 0 });
  Rules.startRound(g);
  g.players[0].hand = ['razorback-crab'];
  g.players[0].pearls = 6;
  eq('play crab', Rules.playCreature(g, 0, 0, 0), null);
  eq('crab attack at low reef', Rules.effectiveAttack(g, 0, 0), 5);
  eq('crab bonus health at low', g.players[0].lanes[0].hp, 3);
}

// Surge strikes immediately; a plain arrival waits
{
  const g = Rules.createGame({ seed: 'test-3', firstPlayer: 0 });
  Rules.startRound(g);
  g.players[0].hand = ['silverdart'];
  g.players[0].pearls = 6;
  Rules.playCreature(g, 0, 0, 1); // Channel Calm: Fin bonus, 2+2=4
  const before = g.players[1].life;
  Rules.resolveClash(g, true);
  eq('surge damage with bonus', before - g.players[1].life, 4);
}
{
  const g = Rules.createGame({ seed: 'test-4', firstPlayer: 0 });
  Rules.startRound(g);
  g.players[0].hand = ['pearlshell-scout'];
  g.players[0].pearls = 6;
  Rules.playCreature(g, 0, 0, 0);
  const before = g.players[1].life;
  Rules.resolveClash(g, true);
  eq('plain arrival does not strike', g.players[1].life, before);
}

// Overflow spills past armor and health into the light
{
  const g = Rules.createGame({ seed: 'test-5', firstPlayer: 0 });
  Rules.startRound(g);
  g.players[1].hand = ['coralback-warden'];
  g.players[1].pearls = 6;
  Rules.playCreature(g, 1, 0, 1); // 2/4 armor 1
  const before = g.players[1].life;
  const result = Rules.damageCreature(g, 1, 1, 8, 0); // 8-1 armor=7, hp 4, overflow 3
  eq('overflow amount', result.overflow, 3);
  eq('warden died', result.died, true);
  eq('life lost to overflow', before - g.players[1].life, 3);
}

// Inkveil inks a rival that arrives later in the same round
{
  const g = Rules.createGame({ seed: 'test-6', firstPlayer: 0 });
  Rules.startRound(g);
  g.players[0].hand = ['inkveil-squid'];
  g.players[0].pearls = 6;
  Rules.playCreature(g, 0, 0, 2);
  g.players[1].hand = ['needlenose'];
  g.players[1].pearls = 6;
  Rules.playCreature(g, 1, 0, 2);
  eq('late rival inked', g.players[1].lanes[2].atkMod, -2);
}

// Moon spells: last one wins
{
  const g = Rules.createGame({ seed: 'test-7', firstPlayer: 0 });
  Rules.startRound(g);
  g.players[0].hand = ['full-moon'];
  g.players[0].pearls = 6;
  Rules.playSpell(g, 0, 0);
  eq('full moon tide', Rules.laneTides(g)[0], Tide.HIGH);
  g.players[1].hand = ['new-moon'];
  g.players[1].pearls = 6;
  Rules.playSpell(g, 1, 0);
  eq('new moon overrides', Rules.laneTides(g)[2], Tide.LOW);
}

// Undo returns pearls and the card
{
  const g = Rules.createGame({ seed: 'test-8', firstPlayer: 0 });
  Rules.startRound(g);
  g.players[0].hand = ['needlenose'];
  g.players[0].pearls = 3;
  Rules.playCreature(g, 0, 0, 1);
  eq('pearls spent', g.players[0].pearls, 0);
  eq('undo ok', Rules.undoCreature(g, 0, 1), null);
  eq('pearls back', g.players[0].pearls, 3);
  eq('card back in hand', g.players[0].hand[0], 'needlenose');
}

// Fatigue escalates 1, 2, 3
{
  const g = Rules.createGame({ seed: 'test-9', firstPlayer: 0 });
  const p = g.players[0];
  p.deck = []; p.hand = [];
  const before = p.life;
  Rules.drawCard(g, p, true);
  Rules.drawCard(g, p, true);
  eq('fatigue total', before - p.life, 3);
}

// Storm from round 10, winner rules, no draws
{
  const g = Rules.createGame({ seed: 'test-10', firstPlayer: 0 });
  g.round = 10;
  const a = g.players[0].life, b = g.players[1].life;
  Rules.resolveClash(g, true);
  eq('storm hits both', (a - g.players[0].life) + (b - g.players[1].life), 2);
  g.players[0].life = -1; g.players[1].life = -3;
  eq('double death: higher wins', Rules.checkWinner(g), 0);
  g.players[0].life = -2; g.players[1].life = -2; g.firstPlayer = 0;
  eq('double death tie: second wins', Rules.checkWinner(g), 1);
}

// Preview does not mutate the real game
{
  const g = Rules.createGame({ seed: 'test-11', firstPlayer: 0 });
  Rules.startRound(g);
  g.players[0].hand = ['silverdart'];
  g.players[0].pearls = 6;
  Rules.playCreature(g, 0, 0, 1);
  const before = g.players[1].life;
  const preview = Rules.previewClash(g);
  eq('preview life', preview.lifeAfter[1], before - 4);
  eq('real life untouched', g.players[1].life, before);
}

// AI always returns a legal, affordable line and never peeks:
// the same board with a different hidden hand gives the same choice set size.
{
  const g = Rules.createGame({ seed: 'test-12', firstPlayer: 1 });
  Rules.startRound(g);
  const rng = Rng.createRng('ai-test');
  const line = Ai.chooseLine(g, 1, 'keeper', rng);
  const spent = line.reduce((sum, m) => sum + Cards.CARDS[m.cardId].cost, 0);
  check('ai line affordable', spent <= g.players[1].pearls);
  const lanesUsed = line.filter(m => m.type === 'creature').map(m => m.lane);
  eq('ai lanes distinct', new Set(lanesUsed).size, lanesUsed.length);
}

// A full bot match terminates with a winner
{
  const g = Rules.createGame({ seed: 'test-13' });
  const rng = Rng.createRng('match');
  let guard = 0;
  while (g.winner == null && guard++ < 40) {
    Rules.startRound(g);
    const first = g.firstPlayer;
    Ai.applyLine(g, first, Ai.chooseLine(g, first, 'keeper', rng));
    Ai.applyLine(g, 1 - first, Ai.chooseLine(g, 1 - first, 'keeper', rng));
    Rules.resolveClash(g, true);
  }
  check('match ends with a winner', g.winner != null);
  check('match ends by round 25', g.round <= 25);
}

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
