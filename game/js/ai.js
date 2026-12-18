// Duel of Tides - the rival keeper.
// The bot never looks at the player's hand or deck order. It enumerates
// every legal combination of plays, simulates the clash on a clone of
// the board, and scores the result: life difference (heavier when a
// light is dim), board strength under the coming tide, and card count.
// Deckhand picks at random among its five best lines; Keeper takes the best.
(function (global) {
  'use strict';

  const Cards = (typeof module !== 'undefined' && module.exports)
    ? require('./cards.js') : global.DuelCards;
  const Tide = (typeof module !== 'undefined' && module.exports)
    ? require('./tide.js') : global.DuelTide;
  const Rules = (typeof module !== 'undefined' && module.exports)
    ? require('./rules.js') : global.DuelRules;

  // One candidate line: a list of moves applied in order.
  // Move: { type:'creature', cardId, lane } | { type:'spell', cardId, lane? }
  function enumerateLines(game, side) {
    const me = game.players[side];
    const emptyLanes = [0, 1, 2].filter(function (l) { return !me.lanes[l]; });
    const creatures = [];
    const spells = [];
    me.hand.forEach(function (cardId) {
      if (Cards.CARDS[cardId].kind === 'spell') spells.push(cardId);
      else creatures.push(cardId);
    });
    const lines = [[]]; // passing is always legal
    // Creature placements: choose up to emptyLanes.length, assign lanes.
    const placements = [];
    function place(idx, usedLanes, chosen, spent) {
      if (chosen.length) placements.push({ moves: chosen.slice(), spent: spent });
      if (idx >= creatures.length || chosen.length >= emptyLanes.length) return;
      // skip this card
      place(idx + 1, usedLanes, chosen, spent);
      const cardId = creatures[idx];
      const cost = Cards.CARDS[cardId].cost;
      if (spent + cost > me.pearls) return;
      emptyLanes.forEach(function (lane) {
        if (usedLanes.indexOf(lane) !== -1) return;
        chosen.push({ type: 'creature', cardId: cardId, lane: lane });
        place(idx + 1, usedLanes.concat(lane), chosen, spent + cost);
        chosen.pop();
      });
    }
    place(0, [], [], 0);
    placements.push({ moves: [], spent: 0 });

    // Spell options layered on each placement, within the pearl budget.
    const rivalLanes = [0, 1, 2].filter(function (l) {
      return game.players[1 - side].lanes[l];
    });
    placements.forEach(function (placement) {
      lines.push(placement.moves);
      spells.forEach(function (cardId) {
        const cost = Cards.CARDS[cardId].cost;
        if (placement.spent + cost > me.pearls) return;
        if (cardId === 'lighthouse-flare') {
          rivalLanes.forEach(function (lane) {
            lines.push(placement.moves.concat([{ type: 'spell', cardId: cardId, lane: lane }]));
          });
        } else {
          lines.push(placement.moves.concat([{ type: 'spell', cardId: cardId }]));
        }
      });
    });
    // Deduplicate identical lines (duplicate cards in hand).
    const seen = {};
    return lines.filter(function (line) {
      const key = line.map(function (m) {
        return m.type + ':' + m.cardId + ':' + (m.lane == null ? '-' : m.lane);
      }).sort().join('|');
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    });
  }

  function applyLine(game, side, line) {
    // Spells that change the tide go first so arrival effects see it;
    // flare goes last so it can finish a creature the clash weakened.
    const ordered = line.slice().sort(function (a, b) {
      const rank = function (m) {
        if (m.type === 'spell' && m.cardId !== 'lighthouse-flare') return 0;
        if (m.type === 'creature') return 1;
        return 2;
      };
      return rank(a) - rank(b);
    });
    ordered.forEach(function (move) {
      const handIndex = game.players[side].hand.indexOf(move.cardId);
      if (handIndex === -1) return;
      if (move.type === 'creature') Rules.playCreature(game, side, handIndex, move.lane);
      else Rules.playSpell(game, side, handIndex, move.lane);
    });
    return ordered;
  }

  function boardStrength(game, side) {
    // Strength under this round's water and next round's forecast.
    let total = 0;
    for (let lane = 0; lane < 3; lane++) {
      const creature = game.players[side].lanes[lane];
      if (!creature) continue;
      const def = Cards.CARDS[creature.cardId];
      total += Rules.effectiveAttack(game, side, lane) * 1.4 + creature.hp;
      const nextTide = Tide.laneTide(game.round + 1, lane, null);
      if (Cards.KIND_TIDE[def.kind] === nextTide) total += 1.2;
      if (def.armor) total += 0.8;
    }
    return total;
  }

  function scorePosition(game, side) {
    const me = game.players[side];
    const rival = game.players[1 - side];
    if (game.winner === side) return 10000 + me.life;
    if (game.winner === 1 - side) return -10000 - rival.life;
    const lifeWeight = function (life) { return life < 8 ? 2.2 : 1.5; };
    let score = me.life * lifeWeight(me.life) - rival.life * lifeWeight(rival.life);
    score += boardStrength(game, side) - boardStrength(game, 1 - side);
    score += (me.hand.length - rival.hand.length) * 0.7;
    score += (me.deck.length - rival.deck.length) * 0.05;
    return score;
  }

  // Choose a line. level: 'deckhand' | 'keeper'. rng breaks ties.
  function chooseLine(game, side, level, rng) {
    const lines = enumerateLines(game, side);
    const scored = lines.map(function (line) {
      const clone = Rules.cloneGame(game);
      applyLine(clone, side, line);
      Rules.resolveClash(clone, true);
      return { line: line, score: scorePosition(clone, side) };
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    if (level === 'deckhand') {
      const top = scored.slice(0, Math.min(5, scored.length));
      return top[rng.int(top.length)].line;
    }
    // Keeper: best score, tiny random tie-break so it is not a metronome.
    const best = scored[0].score;
    const tied = scored.filter(function (s) { return s.score >= best - 0.01; });
    return tied[rng.int(tied.length)].line;
  }

  // Mulligan rule: redraw when nothing costs 2 or less.
  function wantsRedraw(game, side, level, rng) {
    const hand = game.players[side].hand;
    const cheap = hand.some(function (id) { return Cards.CARDS[id].cost <= 2; });
    if (level === 'deckhand') return rng.next() < 0.5 && !cheap;
    return !cheap;
  }

  const api = {
    enumerateLines: enumerateLines, applyLine: applyLine,
    boardStrength: boardStrength, scorePosition: scorePosition,
    chooseLine: chooseLine, wantsRedraw: wantsRedraw
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DuelAi = api;
})(typeof window !== 'undefined' ? window : globalThis);
