// Duel of Tides - balance simulator.
// Keeper against Keeper, thousands of seeded matches. The concept's
// targets: first keeper wins 48-55%, average 6-9 rounds, every card
// wins 42-62% of the matches it is played in.
// Run: node tools/simulate.mjs [matches]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Rules = require('../game/js/rules.js');
const Cards = require('../game/js/cards.js');
const Ai = require('../game/js/ai.js');
const Rng = require('../game/js/rng.js');

const MATCHES = parseInt(process.argv[2] || '2000', 10);
let firstWins = 0, totalRounds = 0, stormMatches = 0;
const cardPlayed = {}, cardWon = {};
Cards.CARD_LIST.forEach(c => { cardPlayed[c.id] = 0; cardWon[c.id] = 0; });

for (let i = 0; i < MATCHES; i++) {
  const game = Rules.createGame({ seed: 'sim-' + i });
  const rng = Rng.createRng('sim-rng-' + i);
  const first = game.firstPlayer;
  [0, 1].forEach(side => {
    if (Ai.wantsRedraw(game, side, 'keeper', rng)) Rules.redrawHand(game, side);
  });
  const playedBy = [new Set(), new Set()];
  let guard = 0;
  while (game.winner == null && guard++ < 40) {
    Rules.startRound(game);
    const order = [game.firstPlayer, 1 - game.firstPlayer];
    order.forEach(side => {
      const line = Ai.chooseLine(game, side, 'keeper', rng);
      line.forEach(m => playedBy[side].add(m.cardId));
      Ai.applyLine(game, side, line);
    });
    Rules.resolveClash(game, true);
  }
  if (game.winner === first) firstWins++;
  totalRounds += game.round;
  if (game.round >= Rules.STORM_START) stormMatches++;
  [0, 1].forEach(side => {
    playedBy[side].forEach(id => {
      cardPlayed[id]++;
      if (game.winner === side) cardWon[id]++;
    });
  });
}

console.log('Matches: ' + MATCHES);
console.log('First keeper wins: ' + (100 * firstWins / MATCHES).toFixed(1) + '% (target 48-55%)');
console.log('Average rounds: ' + (totalRounds / MATCHES).toFixed(1) + ' (target 6-9)');
console.log('Storm reached: ' + (100 * stormMatches / MATCHES).toFixed(1) + '%');
console.log('Card win rates when played (target 42-62%):');
Cards.CARD_LIST.forEach(c => {
  const rate = cardPlayed[c.id] ? (100 * cardWon[c.id] / cardPlayed[c.id]).toFixed(1) : 'n/a';
  console.log('  ' + c.name.padEnd(20) + rate + '%  (' + cardPlayed[c.id] + ' matches)');
});
