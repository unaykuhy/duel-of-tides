// Duel of Tides - the rules engine. No DOM in here: the same file runs
// in the browser, in the Node test suite, and in the balance simulator.
//
// A match: two lighthouse keepers, three lanes (Reef, Channel, Trench),
// one creature per side per lane. Each round the tide turns, both draw,
// the first keeper plays, the second keeper answers, then the lanes
// clash in order. Overflow damage spills past a creature into its light.
(function (global) {
  'use strict';

  const Rng = (typeof module !== 'undefined' && module.exports)
    ? require('./rng.js') : global.DuelRng;
  const Cards = (typeof module !== 'undefined' && module.exports)
    ? require('./cards.js') : global.DuelCards;
  const Tide = (typeof module !== 'undefined' && module.exports)
    ? require('./tide.js') : global.DuelTide;

  const START_LIFE = 20;
  const FIRST_LIFE = 21;      // first keeper compensation
  const START_HAND = 4;
  const MAX_HAND = 8;
  const MAX_PEARLS = 6;
  const STORM_START = 10;

  let nextUid = 1;

  function makeCreature(cardId, round) {
    const def = Cards.CARDS[cardId];
    return {
      uid: nextUid++, cardId: cardId, hp: def.health, maxHp: def.health,
      atkMod: 0, justPlayed: true, playedRound: round
    };
  }

  function makePlayer(name) {
    return {
      name: name, life: START_LIFE, startLife: START_LIFE,
      deck: [], hand: [], lanes: [null, null, null],
      pearls: 0, fatigue: 0, damageDealt: 0, bestCard: null, bestCardDamage: 0
    };
  }

  // options: { seed, firstPlayer (0|1, default coin flip), names [a,b] }
  function createGame(options) {
    options = options || {};
    const rng = Rng.createRng(options.seed != null ? options.seed : 'duel');
    const first = options.firstPlayer != null ? options.firstPlayer : rng.int(2);
    const names = options.names || ['You', 'The East Keeper'];
    const players = [makePlayer(names[0]), makePlayer(names[1])];
    players.forEach(function (p) {
      p.deck = rng.shuffle(Cards.buildDeckList());
    });
    players[first].life = FIRST_LIFE;
    players[first].startLife = FIRST_LIFE;
    const game = {
      rng: rng, round: 0, firstPlayer: first, turnPlayer: first,
      players: players, tideOverride: null, moonPlayedBy: null,
      phase: 'setup', winner: null, log: [], lastEvents: []
    };
    players.forEach(function (p) {
      for (let i = 0; i < START_HAND; i++) drawCard(game, p, true);
    });
    return game;
  }

  function logLine(game, text) {
    game.log.push(text);
    if (game.log.length > 200) game.log.shift();
  }

  // Returns the drawn card id, or null. Fatigue hurts when the deck is dry.
  function drawCard(game, player, silent) {
    if (player.deck.length === 0) {
      player.fatigue += 1;
      player.life -= player.fatigue;
      if (!silent) logLine(game, player.name + ' has no cards left. The dark takes ' + player.fatigue + '.');
      return null;
    }
    const cardId = player.deck.pop();
    if (player.hand.length >= MAX_HAND) {
      if (!silent) logLine(game, player.name + ' draws ' + Cards.CARDS[cardId].name + ' but the hand is full. It drifts away.');
      return null;
    }
    player.hand.push(cardId);
    return cardId;
  }

  // Mulligan: shuffle the whole hand back and draw a fresh one, once.
  function redrawHand(game, playerIndex) {
    const p = game.players[playerIndex];
    p.deck = game.rng.shuffle(p.deck.concat(p.hand));
    p.hand = [];
    for (let i = 0; i < START_HAND; i++) drawCard(game, p, true);
  }

  function pearlsForRound(round) {
    return Math.min(MAX_PEARLS, round + 1);
  }

  // Begin a round: tide turns, both draw, pearls refill, first keeper acts.
  function startRound(game) {
    game.round += 1;
    game.tideOverride = null;
    game.moonPlayedBy = null;
    game.phase = 'play';
    game.turnPlayer = game.firstPlayer;
    game.players.forEach(function (p) {
      p.pearls = pearlsForRound(game.round);
      p.lanes.forEach(function (c) { if (c) { c.justPlayed = false; c.atkMod = 0; } });
      drawCard(game, p, false);
    });
    logLine(game, 'Round ' + game.round + ' - the dial reads ' +
      Tide.TIDE_NAME[Tide.dialForRound(game.round)] + '.');
    return game;
  }

  function laneTides(game) {
    return Tide.allLaneTides(game.round, game.tideOverride);
  }

  // Attack with tide bonus and temporary modifiers. Never below zero.
  function effectiveAttack(game, playerIndex, laneIndex) {
    const creature = game.players[playerIndex].lanes[laneIndex];
    if (!creature) return 0;
    const def = Cards.CARDS[creature.cardId];
    let atk = def.attack + creature.atkMod;
    if (Cards.KIND_TIDE[def.kind] === laneTides(game)[laneIndex]) atk += 2;
    return Math.max(0, atk);
  }

  function hasTideBonus(game, playerIndex, laneIndex) {
    const creature = game.players[playerIndex].lanes[laneIndex];
    if (!creature) return false;
    const def = Cards.CARDS[creature.cardId];
    return Cards.KIND_TIDE[def.kind] === laneTides(game)[laneIndex];
  }

  // Play a creature from hand into an empty lane. Returns error or null.
  function playCreature(game, playerIndex, handIndex, laneIndex) {
    const p = game.players[playerIndex];
    const cardId = p.hand[handIndex];
    if (!cardId) return 'No such card.';
    const def = Cards.CARDS[cardId];
    if (def.kind === 'spell') return 'That is a spell.';
    if (p.lanes[laneIndex]) return 'That lane is taken.';
    if (p.pearls < def.cost) return 'Not enough pearls.';
    p.pearls -= def.cost;
    p.hand.splice(handIndex, 1);
    const creature = makeCreature(cardId, game.round);
    // Razorback Crab: +1 Health arriving at Low tide.
    if (cardId === 'razorback-crab' && laneTides(game)[laneIndex] === Tide.LOW) {
      creature.hp += 1; creature.maxHp += 1;
    }
    p.lanes[laneIndex] = creature;
    logLine(game, p.name + ' sends ' + def.name + ' into the ' + Tide.LANES[laneIndex].name + '.');
    // Arrival effects.
    if (cardId === 'paperwing-ray') drawCard(game, p, false);
    if (cardId === 'lantern-angler') {
      p.life = Math.min(p.startLife, p.life + 2);
      logLine(game, 'The angler tends the flame. ' + p.name + ' restores 2.');
    }
    if (cardId === 'inkveil-squid') {
      const rival = game.players[1 - playerIndex].lanes[laneIndex];
      if (rival) rival.atkMod -= 2;
      creature.inksLane = true; // also catches a rival arriving later this round
    }
    // A squid already here inks anything that arrives opposite it.
    const opposite = game.players[1 - playerIndex].lanes[laneIndex];
    if (opposite && opposite.cardId === 'inkveil-squid' && opposite.inksLane) {
      creature.atkMod -= 2;
    }
    return null;
  }

  // Undo a creature played this round, before the turn ends.
  function undoCreature(game, playerIndex, laneIndex) {
    const p = game.players[playerIndex];
    const creature = p.lanes[laneIndex];
    if (!creature || creature.playedRound !== game.round) return 'Nothing to take back.';
    if (p.hand.length >= MAX_HAND) return 'Hand is full.';
    p.lanes[laneIndex] = null;
    p.pearls += Cards.CARDS[creature.cardId].cost;
    p.hand.push(creature.cardId);
    logLine(game, p.name + ' calls ' + Cards.CARDS[creature.cardId].name + ' back.');
    return null;
  }

  // Spells. targetLane is required only for Lighthouse Flare.
  function playSpell(game, playerIndex, handIndex, targetLane) {
    const p = game.players[playerIndex];
    const cardId = p.hand[handIndex];
    if (!cardId) return 'No such card.';
    const def = Cards.CARDS[cardId];
    if (def.kind !== 'spell') return 'That is not a spell.';
    if (p.pearls < def.cost) return 'Not enough pearls.';
    if (cardId === 'lighthouse-flare') {
      const target = game.players[1 - playerIndex].lanes[targetLane];
      if (!target) return 'Choose a rival creature.';
      p.pearls -= def.cost;
      p.hand.splice(handIndex, 1);
      logLine(game, p.name + ' fires a Lighthouse Flare into the ' + Tide.LANES[targetLane].name + '.');
      damageCreature(game, 1 - playerIndex, targetLane, 3, playerIndex);
      return null;
    }
    p.pearls -= def.cost;
    p.hand.splice(handIndex, 1);
    game.tideOverride = cardId === 'full-moon' ? 'high' : 'low';
    game.moonPlayedBy = playerIndex;
    logLine(game, p.name + ' calls the ' + def.name + '. Every lane ' +
      (cardId === 'full-moon' ? 'rises to High tide.' : 'falls to Low tide.'));
    return null;
  }

  // Damage one creature; overflow past Armor+Health spills into its light.
  // Returns { died, overflow }.
  function damageCreature(game, ownerIndex, laneIndex, amount, sourceIndex) {
    const owner = game.players[ownerIndex];
    const creature = owner.lanes[laneIndex];
    if (!creature || amount <= 0) return { died: false, overflow: 0 };
    const def = Cards.CARDS[creature.cardId];
    const armor = def.armor || 0;
    const through = Math.max(0, amount - armor);
    const overflow = Math.max(0, through - creature.hp);
    creature.hp -= through;
    let died = false;
    if (creature.hp <= 0) {
      died = true;
      owner.lanes[laneIndex] = null;
      logLine(game, def.name + ' sinks in the ' + Tide.LANES[laneIndex].name + '.');
      if (creature.cardId === 'pearlshell-scout') drawCard(game, owner, false);
      if (creature.cardId === 'lamp-jelly') {
        const rival = game.players[1 - ownerIndex];
        rival.life -= 2;
        logLine(game, 'The jelly\'s last light burns the rival light for 2.');
      }
    }
    if (overflow > 0) {
      owner.life -= overflow;
      logLine(game, 'The wave spills over into ' + owner.name + '\'s light for ' + overflow + '.');
    }
    if (sourceIndex != null) creditDamage(game, sourceIndex, def.name, amount);
    return { died: died, overflow: overflow };
  }

  function creditDamage(game, playerIndex, cardName, amount) {
    const p = game.players[playerIndex];
    p.damageDealt += amount;
    if (amount > p.bestCardDamage) { p.bestCardDamage = amount; p.bestCard = cardName; }
  }

  // What the clash would do right now, without changing anything.
  // Returns per-lane outcomes plus life totals after the clash and storm.
  function previewClash(game) {
    const clone = cloneGame(game);
    const events = resolveClash(clone, true);
    return {
      events: events,
      lifeAfter: [clone.players[0].life, clone.players[1].life],
      winner: clone.winner
    };
  }

  // Resolve Reef, Channel, Trench in order, then the storm, then victory.
  // Events describe each blow for animation and the log.
  function resolveClash(game, quiet) {
    const events = [];
    for (let lane = 0; lane < 3; lane++) {
      const a = game.players[0].lanes[lane];
      const b = game.players[1].lanes[lane];
      if (!a && !b) continue;
      const atkA = effectiveAttack(game, 0, lane);
      const atkB = effectiveAttack(game, 1, lane);
      if (a && b) {
        events.push({ type: 'clash', lane: lane, atk: [atkA, atkB] });
        if (!quiet) {
          logLine(game, Tide.LANES[lane].name + ': ' + Cards.CARDS[a.cardId].name +
            ' (' + atkA + ') meets ' + Cards.CARDS[b.cardId].name + ' (' + atkB + ').');
        }
        // Simultaneous: read both attacks before either creature falls.
        damageCreature(game, 1, lane, atkA, 0);
        damageCreature(game, 0, lane, atkB, 1);
      } else if (a || b) {
        const side = a ? 0 : 1;
        const creature = a || b;
        const def = Cards.CARDS[creature.cardId];
        const atk = side === 0 ? atkA : atkB;
        if (creature.justPlayed && !def.surge) {
          events.push({ type: 'arriving', lane: lane, side: side });
          if (!quiet) logLine(game, def.name + ' is still finding the current in the ' + Tide.LANES[lane].name + '.');
        } else {
          const rival = game.players[1 - side];
          rival.life -= atk;
          creditDamage(game, side, def.name, atk);
          events.push({ type: 'strike', lane: lane, side: side, amount: atk });
          if (!quiet) logLine(game, Tide.LANES[lane].name + ': ' + def.name +
            ' strikes ' + rival.name + '\'s light for ' + atk + '.');
        }
      }
    }
    if (game.round >= STORM_START) {
      const storm = game.round - STORM_START + 1;
      game.players.forEach(function (p) { p.life -= storm; });
      events.push({ type: 'storm', amount: storm });
      if (!quiet) logLine(game, 'Storm: both lights take ' + storm + '.');
    }
    game.winner = checkWinner(game);
    game.lastEvents = events;
    if (game.winner != null) {
      game.phase = 'over';
      if (!quiet) logLine(game, game.players[game.winner].name + ' keeps the strait tonight.');
    } else {
      game.firstPlayer = 1 - game.firstPlayer;
      game.phase = 'between';
    }
    return events;
  }

  // No draws: if both lights die together, the higher number wins,
  // and a tie goes to whoever played second this round.
  function checkWinner(game) {
    const a = game.players[0].life, b = game.players[1].life;
    if (a > 0 && b > 0) return null;
    if (a <= 0 && b <= 0) {
      if (a !== b) return a > b ? 0 : 1;
      return 1 - game.firstPlayer;
    }
    return a <= 0 ? 1 : 0;
  }

  function cloneGame(game) {
    const copy = JSON.parse(JSON.stringify({
      round: game.round, firstPlayer: game.firstPlayer, turnPlayer: game.turnPlayer,
      tideOverride: game.tideOverride, moonPlayedBy: game.moonPlayedBy,
      phase: game.phase, winner: game.winner, log: game.log.slice(-20)
    }));
    copy.players = game.players.map(function (p) {
      return {
        name: p.name, life: p.life, startLife: p.startLife,
        deck: p.deck.slice(), hand: p.hand.slice(),
        lanes: p.lanes.map(function (c) { return c ? Object.assign({}, c) : null; }),
        pearls: p.pearls, fatigue: p.fatigue,
        damageDealt: p.damageDealt, bestCard: p.bestCard, bestCardDamage: p.bestCardDamage
      };
    });
    copy.rng = Rng.createRng(987654321); // clones never touch the real stream
    copy.lastEvents = [];
    return copy;
  }

  const api = {
    START_LIFE: START_LIFE, FIRST_LIFE: FIRST_LIFE, START_HAND: START_HAND,
    MAX_HAND: MAX_HAND, MAX_PEARLS: MAX_PEARLS, STORM_START: STORM_START,
    createGame: createGame, redrawHand: redrawHand, startRound: startRound,
    drawCard: drawCard, pearlsForRound: pearlsForRound, laneTides: laneTides,
    effectiveAttack: effectiveAttack, hasTideBonus: hasTideBonus,
    playCreature: playCreature, undoCreature: undoCreature, playSpell: playSpell,
    damageCreature: damageCreature, previewClash: previewClash,
    resolveClash: resolveClash, checkWinner: checkWinner, cloneGame: cloneGame
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DuelRules = api;
})(typeof window !== 'undefined' ? window : globalThis);
