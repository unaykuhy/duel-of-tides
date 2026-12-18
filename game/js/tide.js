// Duel of Tides - the turning tide.
// The moon dial cycles every four rounds: Calm, High, Calm, Low.
// The Reef always sits one level shallower, the Trench one level deeper,
// clamped between Low (0) and High (2). The dial shows this round and
// the next three, so every play is a plan, never a guess.
(function (global) {
  'use strict';

  const LOW = 0, CALM = 1, HIGH = 2;
  const TIDE_NAME = ['Low', 'Calm', 'High'];
  const CYCLE = [CALM, HIGH, CALM, LOW];
  const LANES = [
    { id: 'reef', name: 'Reef', offset: -1 },
    { id: 'channel', name: 'Channel', offset: 0 },
    { id: 'trench', name: 'Trench', offset: 1 }
  ];

  function clampTide(level) {
    return Math.max(LOW, Math.min(HIGH, level));
  }

  // The dial level for a 1-based round number.
  function dialForRound(round) {
    return CYCLE[(round - 1) % 4];
  }

  // Water level in one lane. A moon spell overrides every lane at once.
  function laneTide(round, laneIndex, override) {
    if (override === 'high') return HIGH;
    if (override === 'low') return LOW;
    return clampTide(dialForRound(round) + LANES[laneIndex].offset);
  }

  function allLaneTides(round, override) {
    return [0, 1, 2].map(function (lane) { return laneTide(round, lane, override); });
  }

  // The next four dial readings, starting with the current round.
  function forecast(round) {
    const out = [];
    for (let i = 0; i < 4; i++) out.push(dialForRound(round + i));
    return out;
  }

  const api = {
    LOW: LOW, CALM: CALM, HIGH: HIGH, TIDE_NAME: TIDE_NAME,
    CYCLE: CYCLE, LANES: LANES, clampTide: clampTide,
    dialForRound: dialForRound, laneTide: laneTide,
    allLaneTides: allLaneTides, forecast: forecast
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DuelTide = api;
})(typeof window !== 'undefined' ? window : globalThis);
