// Duel of Tides - seeded random number generator.
// A tiny mulberry32 generator so every match can be replayed from its seed,
// and the balance simulator produces identical results on every machine.
(function (global) {
  'use strict';

  function hashSeed(text) {
    let h = 2166136261 >>> 0;
    const s = String(text);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createRng(seed) {
    let state = (typeof seed === 'number' ? seed >>> 0 : hashSeed(seed)) || 1;
    function next() {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      next: next,
      int: function (n) { return Math.floor(next() * n); },
      shuffle: function (arr) {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(next() * (i + 1));
          const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
        }
        return arr;
      },
      pick: function (arr) { return arr[Math.floor(next() * arr.length)]; },
      get state() { return state; }
    };
  }

  const api = { createRng: createRng, hashSeed: hashSeed };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DuelRng = api;
})(typeof window !== 'undefined' ? window : globalThis);
