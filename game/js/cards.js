// Duel of Tides - the fifteen cards.
// Three kinds of sea creature, each strongest at one water level:
//   Shell at Low tide, Fin at Calm, Ink at High tide (+2 attack).
// Both keepers draw from the same 24-card deck list.
(function (global) {
  'use strict';

  const CARDS = {
    'pearlshell-scout': {
      id: 'pearlshell-scout', name: 'Pearlshell Scout', kind: 'shell',
      cost: 1, attack: 2, health: 3, copies: 2,
      text: 'When it sinks, draw a card.',
      flavor: 'It maps the reef by pearl-light.'
    },
    'razorback-crab': {
      id: 'razorback-crab', name: 'Razorback Crab', kind: 'shell',
      cost: 2, attack: 3, health: 2, copies: 2,
      text: 'Arrives with +1 Health at Low tide.',
      flavor: 'The shallows are its fortress.'
    },
    'coralback-warden': {
      id: 'coralback-warden', name: 'Coralback Warden', kind: 'shell',
      cost: 3, attack: 2, health: 4, copies: 2, armor: 1,
      text: 'Armor 1. Takes 1 less damage.',
      flavor: 'A reef that learned to walk.'
    },
    'moss-shell-elder': {
      id: 'moss-shell-elder', name: 'Moss-Shell Elder', kind: 'shell',
      cost: 5, attack: 3, health: 6, copies: 1, armor: 1, big: true,
      text: 'Armor 1. Takes 1 less damage.',
      flavor: 'Older than both lighthouses.'
    },
    'silverdart': {
      id: 'silverdart', name: 'Silverdart', kind: 'fin',
      cost: 1, attack: 2, health: 1, copies: 2, surge: true,
      text: 'Surge. Strikes the light the round it arrives.',
      flavor: 'Blink and it has already passed.'
    },
    'paperwing-ray': {
      id: 'paperwing-ray', name: 'Paperwing Ray', kind: 'fin',
      cost: 2, attack: 2, health: 2, copies: 2,
      text: 'When it arrives, draw a card.',
      flavor: 'It carries letters between the lights.'
    },
    'needlenose': {
      id: 'needlenose', name: 'Needlenose', kind: 'fin',
      cost: 3, attack: 3, health: 3, copies: 2, surge: true,
      text: 'Surge. Strikes the light the round it arrives.',
      flavor: 'A lance with a heartbeat.'
    },
    'greyfin-matriarch': {
      id: 'greyfin-matriarch', name: 'Greyfin Matriarch', kind: 'fin',
      cost: 4, attack: 4, health: 5, copies: 1, big: true,
      text: 'The channel belongs to her.',
      flavor: 'Every fin in the strait knows her shadow.'
    },
    'lamp-jelly': {
      id: 'lamp-jelly', name: 'Lamp Jelly', kind: 'ink',
      cost: 1, attack: 1, health: 2, copies: 2,
      text: 'When it sinks, deal 2 to the rival light.',
      flavor: 'Its last light is a warning.'
    },
    'inkveil-squid': {
      id: 'inkveil-squid', name: 'Inkveil Squid', kind: 'ink',
      cost: 2, attack: 2, health: 2, copies: 2,
      text: 'When it arrives, the rival here gets -2 Attack this round.',
      flavor: 'The water forgets what it saw.'
    },
    'lantern-angler': {
      id: 'lantern-angler', name: 'Lantern Angler', kind: 'ink',
      cost: 3, attack: 3, health: 3, copies: 2,
      text: 'When it arrives, restore 2 to your light.',
      flavor: 'It tends a flame no wind can reach.'
    },
    'trenchmother': {
      id: 'trenchmother', name: 'Trenchmother', kind: 'ink',
      cost: 5, attack: 5, health: 4, copies: 1, big: true,
      text: 'The deep answers when she calls.',
      flavor: 'Below her, the maps are blank.'
    },
    'full-moon': {
      id: 'full-moon', name: 'Full Moon', kind: 'spell',
      cost: 1, copies: 1,
      text: 'Every lane rises to High tide this round.',
      flavor: 'The sea stands up to listen.'
    },
    'new-moon': {
      id: 'new-moon', name: 'New Moon', kind: 'spell',
      cost: 1, copies: 1,
      text: 'Every lane falls to Low tide this round.',
      flavor: 'The sea holds its breath.'
    },
    'lighthouse-flare': {
      id: 'lighthouse-flare', name: 'Lighthouse Flare', kind: 'spell',
      cost: 3, copies: 1,
      text: 'Deal 3 damage to a rival creature.',
      flavor: 'One bright second, aimed well.'
    }
  };

  const CARD_LIST = Object.keys(CARDS).map(function (id) { return CARDS[id]; });

  function buildDeckList() {
    const deck = [];
    CARD_LIST.forEach(function (card) {
      for (let i = 0; i < card.copies; i++) deck.push(card.id);
    });
    return deck; // 24 cards
  }

  const KIND_LABEL = { shell: 'Shell', fin: 'Fin', ink: 'Ink', spell: 'Spell' };
  const KIND_TIDE = { shell: 0, fin: 1, ink: 2 }; // Low, Calm, High

  const api = {
    CARDS: CARDS, CARD_LIST: CARD_LIST, buildDeckList: buildDeckList,
    KIND_LABEL: KIND_LABEL, KIND_TIDE: KIND_TIDE
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DuelCards = api;
})(typeof window !== 'undefined' ? window : globalThis);
