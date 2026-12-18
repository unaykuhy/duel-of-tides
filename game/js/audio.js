// Duel of Tides - Web Audio sound, all synthesized. Starts after the
// first click, as browsers require. M toggles mute.
(function (global) {
  'use strict';

  let ctx = null;
  let muted = false;
  let ambienceNodes = null;

  function ensure() {
    if (!ctx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain || 0.12, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, filterFreq) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = filterFreq || 800;
    const amp = ctx.createGain();
    amp.gain.value = gain || 0.1;
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(t);
  }

  function startAmbience() {
    if (muted || ambienceNodes || !ensure()) return;
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      last = last * 0.98 + (Math.random() * 2 - 1) * 0.02;
      data[i] = last * 3;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer; source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    const amp = ctx.createGain(); amp.gain.value = 0.05;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain).connect(amp.gain);
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(); lfo.start();
    ambienceNodes = { source: source, lfo: lfo, amp: amp };
  }

  const api = {
    unlock: function () { ensure(); startAmbience(); },
    setMuted: function (value) {
      muted = !!value;
      if (muted && ambienceNodes) {
        try { ambienceNodes.source.stop(); ambienceNodes.lfo.stop(); } catch (e) { /* already stopped */ }
        ambienceNodes = null;
      }
      if (!muted) startAmbience();
    },
    isMuted: function () { return muted; },
    cardPlace: function () { noise(0.12, 0.08, 1200); tone(320, 0.12, 'triangle', 0.06, 210); },
    cardDraw: function () { noise(0.08, 0.04, 2400); },
    clash: function () { noise(0.22, 0.16, 500); tone(90, 0.25, 'sine', 0.16, 55); },
    strikeLight: function () { tone(880, 0.5, 'sine', 0.1); tone(1318, 0.4, 'sine', 0.05); },
    sink: function () { tone(420, 0.4, 'sine', 0.09, 110); noise(0.3, 0.07, 700); },
    moon: function () { tone(523, 0.5, 'sine', 0.08); setTimeout(function () { tone(784, 0.6, 'sine', 0.08); }, 120); },
    flare: function () { noise(0.3, 0.12, 3000); tone(1200, 0.25, 'sawtooth', 0.04, 300); },
    tideTurn: function () { noise(0.6, 0.06, 600); },
    storm: function () { noise(0.9, 0.14, 350); tone(65, 0.9, 'sine', 0.12, 45); },
    win: function () {
      [523, 659, 784, 1046].forEach(function (f, i) {
        setTimeout(function () { tone(f, 0.55, 'triangle', 0.1); }, i * 160);
      });
    },
    lose: function () {
      [392, 330, 262, 196].forEach(function (f, i) {
        setTimeout(function () { tone(f, 0.6, 'triangle', 0.09); }, i * 200);
      });
    },
    error: function () { tone(160, 0.15, 'square', 0.05); }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DuelAudio = api;
})(typeof window !== 'undefined' ? window : globalThis);
