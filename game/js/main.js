// Duel of Tides - screens, input and match flow.
// Two lighthouses, one strait: you are the Keeper of the West Light,
// the rival is the East Keeper. The tide decides who shines tonight.
(function () {
  'use strict';

  const Cards = window.DuelCards, Tide = window.DuelTide;
  const Rules = window.DuelRules, Ai = window.DuelAi;
  const Art = window.DuelArt, Audio = window.DuelAudio, Rng = window.DuelRng;

  const stage = document.getElementById('stage');
  const params = new URLSearchParams(location.search);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) document.body.classList.add('reduced-motion');

  const state = {
    screen: 'title', level: 'keeper', game: null, rng: null,
    selectedHand: null, busy: false, paused: false,
    banner: null, floaters: [], clashLanes: [],
    overlay: null, galleryFilter: 'all', seed: null,
    moonThisMatch: false, flawless: true
  };

  // ---------- persistent record ----------
  function loadRecord() {
    try {
      return JSON.parse(localStorage.getItem('duel-of-tides-record')) ||
        { wins: 0, losses: 0, streak: 0, bestStreak: 0, fastestWin: null, badges: {} };
    } catch (e) {
      return { wins: 0, losses: 0, streak: 0, bestStreak: 0, fastestWin: null, badges: {} };
    }
  }
  function saveRecord(record) {
    try { localStorage.setItem('duel-of-tides-record', JSON.stringify(record)); } catch (e) { /* private mode */ }
  }
  const BADGES = [
    { id: 'first-light', name: 'First Light', hint: 'Win your first duel' },
    { id: 'storm-survivor', name: 'Storm Survivor', hint: 'Win in round 10 or later' },
    { id: 'flawless-tide', name: 'Flawless Tide', hint: 'Win without your light taking damage' },
    { id: 'mooncaller', name: 'Mooncaller', hint: 'Win a duel where you called a moon' }
  ];

  // ---------- helpers ----------
  function esc(text) {
    return String(text).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function starsHtml(count, seedText) {
    const rng = Rng.createRng(seedText || 'stars');
    let html = '<div class="stars">';
    for (let i = 0; i < count; i++) {
      const size = 1 + rng.next() * 2.2;
      html += '<span class="star" style="left:' + (rng.next() * 100) + '%;top:' +
        (rng.next() * 62) + '%;width:' + size + 'px;height:' + size +
        'px;opacity:' + (0.3 + rng.next() * 0.7) + '"></span>';
    }
    return html + '</div>';
  }
  function wait(ms) {
    return new Promise(function (resolve) {
      const step = function () {
        if (state.paused) { setTimeout(step, 160); return; }
        setTimeout(resolve, reducedMotion ? Math.min(ms, 60) : ms);
      };
      step();
    });
  }
  function fitStage() {
    const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    stage.style.transform = 'scale(' + scale + ')';
  }
  window.addEventListener('resize', fitStage);
  fitStage();

  // ---------- card rendering ----------
  function cardHtml(cardId, opts) {
    opts = opts || {};
    const def = Cards.CARDS[cardId];
    const atk = opts.attack != null ? opts.attack : def.attack;
    const hp = opts.hp != null ? opts.hp : def.health;
    let html = '<div class="card ' + def.kind + (def.big ? ' big' : '') +
      (opts.extraClass ? ' ' + opts.extraClass : '') + '"' +
      (opts.attrs || '') + '>';
    if (opts.keyHint != null) html += '<span class="hand-key">' + opts.keyHint + '</span>';
    html += '<div class="card-top"><span class="pearl-cost">' + def.cost + '</span>' +
      Art.kindSymbol(def.kind, 22) + '</div>';
    html += '<div class="card-emblem">' + Art.emblem(cardId, opts.emblemSize || 62) + '</div>';
    html += '<div class="card-name">' + esc(def.name) + '</div>';
    html += '<div class="card-text">' + esc(def.text) + '</div>';
    if (def.kind !== 'spell') {
      html += '<div class="card-stats">' +
        '<span class="stat stat-atk' + (opts.bonus ? ' bonus' : '') + '">' + atk +
        '<small>ATTACK</small></span>' +
        '<span class="stat stat-hp' + (hp < def.health ? ' hurt' : '') + '">' + hp +
        '<small>HEALTH</small></span></div>';
      if (opts.bonus) html += '<span class="bonus-tag">+2 TIDE</span>';
      if (def.armor) html += '<span class="armor-tag">ARMOR ' + def.armor + '</span>';
    } else {
      html += '<div class="card-stats"><span class="stat stat-atk">SPELL<small>' +
        Cards.KIND_LABEL[def.kind].toUpperCase() + '</small></span></div>';
    }
    if (opts.previewTag) html += '<span class="preview-tag' +
      (opts.previewSinks ? ' sinks' : '') + '">' + esc(opts.previewTag) + '</span>';
    return html + '</div>';
  }

  function creatureCardHtml(game, side, lane, preview) {
    const creature = game.players[side].lanes[lane];
    if (!creature) return null;
    let previewTag = null, previewSinks = false;
    if (preview) {
      const rivalAtk = Rules.effectiveAttack(game, 1 - side, lane);
      const rival = game.players[1 - side].lanes[lane];
      if (rival && rivalAtk > 0) {
        const def = Cards.CARDS[creature.cardId];
        const through = Math.max(0, rivalAtk - (def.armor || 0));
        if (through >= creature.hp) { previewTag = 'SINKS'; previewSinks = true; }
        else previewTag = '-' + through + ' HP';
      }
    }
    const clashing = state.clashLanes.indexOf(lane) !== -1;
    return cardHtml(creature.cardId, {
      emblemSize: 38,
      attack: Rules.effectiveAttack(game, side, lane),
      hp: creature.hp,
      bonus: Rules.hasTideBonus(game, side, lane),
      previewTag: previewTag, previewSinks: previewSinks,
      extraClass: (creature.justPlayed ? 'just-played ' : '') +
        (clashing ? (side === 0 ? 'clashing' : 'clashing-down') : ''),
      attrs: side === 0 && creature.playedRound === game.round && !state.busy
        ? ' data-undo-lane="' + lane + '" title="Click to take this card back" style="cursor:pointer"' : ''
    });
  }

  // ---------- title ----------
  function renderTitle() {
    state.screen = 'title';
    const record = loadRecord();
    const badges = BADGES.map(function (badge) {
      const owned = !!record.badges[badge.id];
      return '<span class="badge' + (owned ? '' : ' locked') + '" title="' +
        esc(badge.hint) + '">' + (owned ? '&#9733;' : '&#9734;') + ' ' + badge.name + '</span>';
    }).join('');
    const recordLine = (record.wins + record.losses) === 0
      ? 'No duels yet. The strait is waiting.'
      : 'Record: ' + record.wins + ' wins - ' + record.losses + ' losses' +
        (record.bestStreak ? ' &middot; best streak ' + record.bestStreak : '') +
        (record.fastestWin ? ' &middot; fastest win round ' + record.fastestWin : '');
    stage.innerHTML =
      '<div class="title-screen">' + starsHtml(90, 'title') +
      '<div class="title-moon"></div>' +
      '<div class="title-lighthouse west">' + Art.lighthouse('west', true, 230) + '</div>' +
      '<div class="title-lighthouse east">' + Art.lighthouse('east', true, 230) + '</div>' +
      '<h1 class="title-logo">DUEL OF TIDES</h1>' +
      '<div class="title-tagline">Two lighthouses. One strait. <b>The tide decides who shines tonight.</b><br>' +
      'Sink the rival light before yours goes dark.</div>' +
      '<div class="title-menu">' +
      '<div class="title-row">' +
      '<button class="btn-ghost' + (state.level === 'deckhand' ? ' selected' : '') + '" data-level="deckhand">Deckhand &middot; gentle</button>' +
      '<button class="btn-ghost' + (state.level === 'keeper' ? ' selected' : '') + '" data-level="keeper">Keeper &middot; a real duel</button>' +
      '</div>' +
      '<button class="btn" id="play-btn" style="font-size:25px;padding:16px 64px">Play</button>' +
      '<div class="title-row">' +
      '<button class="btn-ghost" id="help-btn">How to Play</button>' +
      '<button class="btn-ghost" id="gallery-btn">Cards</button>' +
      '<button class="btn-ghost" id="mute-btn">' + (Audio.isMuted() ? 'Sound: Off' : 'Sound: On') + '</button>' +
      '</div></div>' +
      '<div class="title-sea">' + Art.laneWater(1, 'channel', 1280, 150) + '</div>' +
      '<div class="title-record"><div class="title-badges">' + badges + '</div>' + recordLine + '</div>' +
      overlayHtml() + '</div>';
    bindTitle();
  }

  function bindTitle() {
    stage.querySelectorAll('[data-level]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.level = btn.getAttribute('data-level');
        Audio.unlock(); renderTitle();
      });
    });
    const play = document.getElementById('play-btn');
    if (play) play.addEventListener('click', function () { Audio.unlock(); startMatch(); });
    const help = document.getElementById('help-btn');
    if (help) help.addEventListener('click', function () { state.overlay = 'help'; renderTitle(); });
    const gallery = document.getElementById('gallery-btn');
    if (gallery) gallery.addEventListener('click', function () { state.overlay = 'gallery'; renderTitle(); });
    const mute = document.getElementById('mute-btn');
    if (mute) mute.addEventListener('click', function () {
      Audio.setMuted(!Audio.isMuted()); renderTitle();
    });
    bindOverlay();
  }

  // ---------- overlays ----------
  function overlayHtml() {
    if (!state.overlay) return '';
    if (state.overlay === 'help') {
      return '<div class="overlay"><div class="panel"><h2>How to Play</h2>' +
        '<p>You keep the <b>West Light</b>. Across the strait, the <b>East Keeper</b> wants it dark. ' +
        'Send sea creatures into three lanes - <b>Reef</b>, <b>Channel</b> and <b>Trench</b> - and sink the rival light.</p><ul>' +
        '<li>The <b>moon dial</b> turns every round: Calm, High, Calm, Low. It always shows the next three rounds.</li>' +
        '<li>The Reef is one level shallower, the Trench one level deeper. Creatures gain <b>+2 Attack</b> at their water: <b>Shell at Low, Fin at Calm, Ink at High</b>.</li>' +
        '<li>Each round you gain pearls (round + 1, up to 6). Play cards, then <b>End Turn</b>. The keeper who plays second sees the first keeper\'s moves.</li>' +
        '<li>Lanes clash in order. Creatures strike each other at once; damage past a creature <b>spills into its light</b>. An unopposed creature strikes the light, unless it just arrived without <b>Surge</b>.</li>' +
        '<li>Red tags preview the clash before you commit. Click a creature you just played to take it back.</li>' +
        '<li>From round 10 the <b>storm</b> wounds both lights, harder every round. There are no draws.</li></ul>' +
        '<p>Keys: 1-8 choose a card, Q/W/E choose a lane, Space ends the turn, U undo, H help, M mute, R rematch.</p>' +
        '<div class="close-row"><button class="btn" data-close-overlay>Back</button></div></div></div>';
    }
    if (state.overlay === 'gallery') {
      const filters = ['all', 'shell', 'fin', 'ink', 'spell'].map(function (f) {
        const label = f === 'all' ? 'All 15' : Cards.KIND_LABEL[f];
        return '<button class="btn-ghost' + (state.galleryFilter === f ? ' selected' : '') +
          '" data-gallery-filter="' + f + '">' + label + '</button>';
      }).join('');
      const cards = Cards.CARD_LIST
        .filter(function (c) { return state.galleryFilter === 'all' || c.kind === state.galleryFilter; })
        .map(function (c) { return cardHtml(c.id, { emblemSize: 58 }); }).join('');
      return '<div class="overlay"><div class="panel" style="width:980px"><h2>The Fifteen Cards</h2>' +
        '<div class="gallery-filters">' + filters + '</div>' +
        '<div class="gallery-grid">' + cards + '</div>' +
        '<div class="close-row"><button class="btn" data-close-overlay>Back</button></div></div></div>';
    }
    if (state.overlay === 'pause') {
      return '<div class="overlay"><div class="panel" style="width:460px;text-align:center">' +
        '<h2>Paused</h2><p>The tide waits for you.</p>' +
        '<div class="close-row" style="flex-direction:column;align-items:center">' +
        '<button class="btn" data-close-overlay>Resume</button>' +
        '<button class="btn-ghost" id="pause-mute">' + (Audio.isMuted() ? 'Sound: Off' : 'Sound: On') + '</button>' +
        '<button class="btn-ghost" id="pause-quit">Abandon Duel</button>' +
        '</div></div></div>';
    }
    if (state.overlay === 'log') {
      const lines = state.game ? state.game.log.slice(-40) : [];
      return '<div class="overlay"><div class="panel"><h2>Match Log</h2>' +
        lines.map(function (line) { return '<p>' + esc(line) + '</p>'; }).join('') +
        '<div class="close-row"><button class="btn" data-close-overlay>Back</button></div></div></div>';
    }
    return '';
  }

  function bindOverlay() {
    stage.querySelectorAll('[data-close-overlay]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.overlay = null; state.paused = false; render();
      });
    });
    stage.querySelectorAll('[data-gallery-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.galleryFilter = btn.getAttribute('data-gallery-filter'); render();
      });
    });
    const pauseMute = document.getElementById('pause-mute');
    if (pauseMute) pauseMute.addEventListener('click', function () {
      Audio.setMuted(!Audio.isMuted()); render();
    });
    const pauseQuit = document.getElementById('pause-quit');
    if (pauseQuit) pauseQuit.addEventListener('click', function () {
      state.overlay = null; state.paused = false; state.busy = false; renderTitle();
    });
  }

  // ---------- table ----------
  function renderTable() {
    const game = state.game;
    const me = game.players[0], rival = game.players[1];
    const tides = Rules.laneTides(game);
    const preview = !state.busy && game.phase === 'play' ? Rules.previewClash(game) : null;
    const forecast = Tide.forecast(game.round);
    const dial = forecast.map(function (level, i) {
      return (i ? '<span class="dial-arrow">&#8594;</span>' : '') +
        '<span class="dial-step' + (i === 0 ? ' now' : '') + '">' +
        Art.moonDialIcon(level, i === 0) + Tide.TIDE_NAME[level] + '</span>';
    }).join('');
    const rivalBacks = rival.hand.map(function () {
      return '<span class="card-back">&#9790;</span>';
    }).join('');
    const lanes = Tide.LANES.map(function (lane, laneIndex) {
      const selected = state.selectedHand != null ? me.hand[state.selectedHand] : null;
      const selectedDef = selected ? Cards.CARDS[selected] : null;
      const playable = !state.busy && game.phase === 'play' && selectedDef &&
        ((selectedDef.kind !== 'spell' && !me.lanes[laneIndex]) ||
         (selectedDef.id === 'lighthouse-flare' && rival.lanes[laneIndex]));
      const rivalCard = creatureCardHtml(game, 1, laneIndex, !!preview);
      const myCard = creatureCardHtml(game, 0, laneIndex, !!preview);
      return '<section class="lane' + (playable ? ' playable' : '') + '" data-lane="' + laneIndex + '">' +
        '<div class="lane-water">' + Art.laneWater(tides[laneIndex], lane.id, 400, 430) + '</div>' +
        '<div class="lane-head"><span class="lane-name">' + lane.name.toUpperCase() + '</span>' +
        '<span class="lane-tide ' + Tide.TIDE_NAME[tides[laneIndex]].toLowerCase() + '">' +
        Tide.TIDE_NAME[tides[laneIndex]] + ' tide</span></div>' +
        '<div class="lane-slots">' +
        (rivalCard || '<div class="slot empty">empty water</div>') +
        (myCard || '<div class="slot empty' + (playable ? ' playable-hint' : '') + '">' +
          (playable ? 'play here' : 'empty water') + '</div>') +
        '</div></section>';
    }).join('');
    const hand = me.hand.map(function (cardId, i) {
      const def = Cards.CARDS[cardId];
      const affordable = def.cost <= me.pearls && !state.busy && game.phase === 'play';
      return cardHtml(cardId, {
        emblemSize: 42, keyHint: i + 1,
        extraClass: (state.selectedHand === i ? 'selected ' : '') +
          (affordable ? '' : 'unaffordable'),
        attrs: ' data-hand="' + i + '"'
      });
    }).join('');
    const pearls = [];
    const pearlCap = Rules.pearlsForRound(Math.max(1, game.round));
    for (let i = 0; i < pearlCap; i++) {
      pearls.push('<span class="pearl-dot' + (i < me.pearls ? '' : ' spent') + '"></span>');
    }
    let bannerText = '';
    if (game.phase === 'mulligan') bannerText = 'Opening hand - keep it, or redraw once.';
    else if (state.busy) bannerText = 'The East Keeper is playing...';
    else if (game.phase === 'play') {
      bannerText = game.firstPlayer === 0
        ? 'Your move first. The East Keeper will answer.'
        : 'The East Keeper moved first. Answer, then the lanes clash.';
      if (preview) {
        bannerText += ' Clash preview: you ' + preview.lifeAfter[0] +
          ', rival ' + preview.lifeAfter[1] + '.';
      }
    }
    const logLines = game.log.slice(-3).map(function (line) {
      return '<div>' + esc(line) + '</div>';
    }).join('');
    const floaters = state.floaters.map(function (f) {
      return '<span class="float-num" style="left:' + f.x + 'px;top:' + f.y + 'px">' +
        esc(f.text) + '</span>';
    }).join('');
    stage.innerHTML =
      '<div class="table-screen">' + starsHtml(50, 'table') +
      '<header class="top-bar">' +
      '<div class="keeper-plate"><span class="life-orb' + (rival.life < 8 ? ' dim' : '') + '">' +
      rival.life + '</span><div><div class="keeper-name">The East Keeper</div>' +
      '<div class="keeper-sub">' + (state.level === 'keeper' ? 'Keeper' : 'Deckhand') +
      ' &middot; rival light</div></div></div>' +
      '<span class="deck-count' + (rival.deck.length < 5 ? ' low' : '') + '">Deck: ' +
      rival.deck.length + '</span>' +
      '<div class="moon-dial" title="Moon dial: this round and the next three">' + dial + '</div>' +
      '<div class="rival-hand">' + rivalBacks + '</div>' +
      '<div class="round-plate"><div class="round">Round ' + game.round + '</div>' +
      (game.round >= Rules.STORM_START
        ? '<div class="storm">Storm: -' + (game.round - Rules.STORM_START + 1) + ' to both lights</div>'
        : '<div class="keeper-sub">Storm at round ' + Rules.STORM_START + '</div>') +
      '</div></header>' +
      '<main class="lanes">' + lanes + '</main>' +
      '<footer class="bottom-bar">' +
      '<div class="keeper-plate" style="min-width:210px"><span class="life-orb' +
      (me.life < 8 ? ' dim' : '') + '">' + me.life + '</span><div>' +
      '<div class="keeper-name">You</div><div class="keeper-sub">Keeper of the West Light</div>' +
      '<span class="deck-count' + (me.deck.length < 5 ? ' low' : '') + '">Deck: ' +
      me.deck.length + '</span></div></div>' +
      '<div class="hand">' + hand + '</div>' +
      '<div class="side-panel">' +
      '<div class="pearls-row">' + pearls.join('') + '<span>' + me.pearls + ' pearls</span></div>' +
      '<div class="turn-banner">' + esc(bannerText) + '</div>' +
      '<div class="log-box">' + logLines + '</div>' +
      '<div class="action-row">' +
      '<button class="icon-btn" id="pause-btn" title="Pause (Esc)">&#10073;&#10073;</button>' +
      '<button class="icon-btn" id="help-btn2" title="How to Play (H)">?</button>' +
      '<button class="icon-btn" id="log-btn" title="Match log (L)">&#9776;</button>' +
      '<button class="btn" id="end-turn-btn"' +
      (state.busy || game.phase !== 'play' ? ' disabled' : '') + '>End Turn &#9166;</button>' +
      '</div></div></footer>' +
      (state.banner ? '<div class="moon-banner">' + esc(state.banner.title) +
        '<small>' + esc(state.banner.sub) + '</small></div>' : '') +
      (game.phase === 'mulligan'
        ? '<div class="mulligan-bar"><span>Keep this opening hand?</span>' +
          '<button class="btn" id="keep-hand-btn">Keep Hand</button>' +
          '<button class="btn-ghost" id="redraw-hand-btn">Redraw Hand</button></div>'
        : '') +
      floaters + overlayHtml() + '</div>';
    bindTable();
  }

  function bindTable() {
    stage.querySelectorAll('[data-hand]').forEach(function (el) {
      el.addEventListener('click', function () {
        onHandClick(parseInt(el.getAttribute('data-hand'), 10));
      });
    });
    stage.querySelectorAll('[data-lane]').forEach(function (el) {
      el.addEventListener('click', function (event) {
        if (event.target.closest('[data-undo-lane]')) return;
        onLaneClick(parseInt(el.getAttribute('data-lane'), 10));
      });
    });
    stage.querySelectorAll('[data-undo-lane]').forEach(function (el) {
      el.addEventListener('click', function () {
        const lane = parseInt(el.getAttribute('data-undo-lane'), 10);
        if (!Rules.undoCreature(state.game, 0, lane)) Audio.cardDraw();
        state.selectedHand = null; render();
      });
    });
    const endTurn = document.getElementById('end-turn-btn');
    if (endTurn) endTurn.addEventListener('click', endPlayerTurn);
    const keep = document.getElementById('keep-hand-btn');
    if (keep) keep.addEventListener('click', function () { finishMulligan(false); });
    const redraw = document.getElementById('redraw-hand-btn');
    if (redraw) redraw.addEventListener('click', function () { finishMulligan(true); });
    const pause = document.getElementById('pause-btn');
    if (pause) pause.addEventListener('click', function () {
      state.paused = true; state.overlay = 'pause'; render();
    });
    const help = document.getElementById('help-btn2');
    if (help) help.addEventListener('click', function () { state.overlay = 'help'; render(); });
    const log = document.getElementById('log-btn');
    if (log) log.addEventListener('click', function () { state.overlay = 'log'; render(); });
    bindOverlay();
  }

  // ---------- match flow ----------
  function startMatch(seed) {
    state.seed = seed || ('duel-' + Date.now());
    state.rng = Rng.createRng(state.seed + '-ai');
    state.game = Rules.createGame({
      seed: state.seed, names: ['You', 'The East Keeper']
    });
    state.game.phase = 'mulligan';
    state.game.round = 1;
    state.selectedHand = null; state.busy = false; state.banner = null;
    state.moonThisMatch = false; state.flawless = true;
    state.screen = 'table';
    render();
  }

  async function finishMulligan(redraw) {
    const game = state.game;
    if (redraw) { Rules.redrawHand(game, 0); Audio.cardDraw(); }
    if (Ai.wantsRedraw(game, 1, state.level, state.rng)) Rules.redrawHand(game, 1);
    game.round = 0;
    await beginRound();
  }

  async function beginRound() {
    const game = state.game;
    Rules.startRound(game);
    Audio.tideTurn();
    state.selectedHand = null;
    render();
    if (game.firstPlayer === 1) {
      await botTurn();
      if (game.winner != null) return finishMatch();
      render();
    }
  }

  async function botTurn() {
    const game = state.game;
    state.busy = true; render();
    await wait(650);
    const line = Ai.chooseLine(game, 1, state.level, state.rng);
    for (const move of line) {
      Ai.applyLine(game, 1, [move]);
      if (move.cardId === 'full-moon' || move.cardId === 'new-moon') {
        showMoonBanner(move.cardId);
        Audio.moon();
      } else if (move.cardId === 'lighthouse-flare') Audio.flare();
      else Audio.cardPlace();
      render();
      await wait(720);
    }
    state.busy = false;
    render();
  }

  function showMoonBanner(cardId) {
    state.banner = cardId === 'full-moon'
      ? { title: 'FULL MOON', sub: 'all lanes rise to High tide' }
      : { title: 'NEW MOON', sub: 'all lanes fall to Low tide' };
    setTimeout(function () { state.banner = null; render(); }, 2400);
  }

  function onHandClick(index) {
    const game = state.game;
    if (state.busy || game.phase !== 'play') return;
    const cardId = game.players[0].hand[index];
    const def = Cards.CARDS[cardId];
    if (def.cost > game.players[0].pearls) { Audio.error(); return; }
    if (def.kind === 'spell' && def.id !== 'lighthouse-flare') {
      playPlayerSpell(index);
      return;
    }
    state.selectedHand = state.selectedHand === index ? null : index;
    render();
  }

  function playPlayerSpell(index, lane) {
    const game = state.game;
    const cardId = game.players[0].hand[index];
    const error = Rules.playSpell(game, 0, index, lane);
    if (error) { Audio.error(); return; }
    if (cardId === 'full-moon' || cardId === 'new-moon') {
      state.moonThisMatch = true;
      showMoonBanner(cardId); Audio.moon();
    } else Audio.flare();
    state.selectedHand = null;
    render();
  }

  function onLaneClick(lane) {
    const game = state.game;
    if (state.busy || game.phase !== 'play' || state.selectedHand == null) return;
    const cardId = game.players[0].hand[state.selectedHand];
    const def = Cards.CARDS[cardId];
    if (def.id === 'lighthouse-flare') { playPlayerSpell(state.selectedHand, lane); return; }
    const error = Rules.playCreature(game, 0, state.selectedHand, lane);
    if (error) { Audio.error(); return; }
    Audio.cardPlace();
    state.selectedHand = null;
    render();
  }

  async function endPlayerTurn() {
    const game = state.game;
    if (state.busy || game.phase !== 'play') return;
    state.selectedHand = null;
    if (game.firstPlayer === 0) {
      await botTurn();
    }
    await clashPhase();
  }

  async function clashPhase() {
    const game = state.game;
    state.busy = true;
    const lifeBefore = [game.players[0].life, game.players[1].life];
    const preview = Rules.previewClash(game);
    state.clashLanes = preview.events
      .filter(function (e) { return e.type === 'clash' || e.type === 'strike'; })
      .map(function (e) { return e.lane; });
    if (state.clashLanes.length) Audio.clash();
    if (preview.events.some(function (e) { return e.type === 'storm'; })) Audio.storm();
    render();
    await wait(780);
    Rules.resolveClash(game, false);
    state.clashLanes = [];
    const lostMe = lifeBefore[0] - game.players[0].life;
    const lostRival = lifeBefore[1] - game.players[1].life;
    if (lostMe > 0) {
      state.flawless = false;
      state.floaters.push({ x: 120, y: 560, text: '-' + lostMe });
      Audio.strikeLight();
    }
    if (lostRival > 0) {
      state.floaters.push({ x: 1080, y: 90, text: '-' + lostRival });
      Audio.strikeLight();
    }
    render();
    await wait(950);
    state.floaters = [];
    state.busy = false;
    if (game.winner != null) return finishMatch();
    await beginRound();
  }

  function finishMatch() {
    const game = state.game;
    const won = game.winner === 0;
    const record = loadRecord();
    if (!params.get('demo')) {
      if (won) {
        record.wins++; record.streak++;
        record.bestStreak = Math.max(record.bestStreak, record.streak);
        if (!record.fastestWin || game.round < record.fastestWin) record.fastestWin = game.round;
        record.badges['first-light'] = true;
        if (game.round >= Rules.STORM_START) record.badges['storm-survivor'] = true;
        if (state.flawless) record.badges['flawless-tide'] = true;
        if (state.moonThisMatch) record.badges['mooncaller'] = true;
      } else {
        record.losses++; record.streak = 0;
      }
      saveRecord(record);
    }
    if (won) Audio.win(); else Audio.lose();
    state.screen = 'end';
    render();
  }

  // ---------- end screen ----------
  function renderEnd() {
    const game = state.game;
    const won = game.winner === 0;
    const record = params.get('demo')
      ? { wins: 3, losses: 1, streak: 2, bestStreak: 2, fastestWin: 7,
          badges: { 'first-light': true, 'mooncaller': true } }
      : loadRecord();
    const earned = BADGES.filter(function (b) { return record.badges[b.id]; });
    stage.innerHTML =
      '<div class="end-screen ' + (won ? 'end-dawn' : 'end-dark') + '">' +
      (won ? '' : starsHtml(80, 'end')) +
      '<div class="end-lighthouse" style="left:36px">' +
      Art.lighthouse('west', won, 250) + '</div>' +
      '<div class="end-lighthouse" style="right:36px">' +
      Art.lighthouse('east', !won, 250) + '</div>' +
      '<h1 class="end-title serif">' + (won ? 'THE STRAIT IS YOURS' : 'YOUR LIGHT GOES DARK') + '</h1>' +
      '<div class="end-sub">' + (won
        ? 'Dawn breaks over the West Light. The East Keeper bows to the tide.'
        : 'The East Keeper keeps the strait tonight. The moon will turn again.') + '</div>' +
      '<div class="end-summary">' +
      '<div class="summary-chip"><div class="value">' + game.round + '</div><div class="label">Rounds</div></div>' +
      '<div class="summary-chip"><div class="value">' + game.players[0].damageDealt +
      '</div><div class="label">Damage dealt</div></div>' +
      '<div class="summary-chip"><div class="value" style="font-size:21px;padding-top:6px">' +
      esc(game.players[0].bestCard || 'None') + '</div><div class="label">Hardest hit</div></div>' +
      '<div class="summary-chip"><div class="value">' + record.wins + '-' + record.losses +
      '</div><div class="label">Record</div></div>' +
      '</div>' +
      (earned.length
        ? '<div class="title-badges" style="position:absolute;bottom:134px;left:0;right:0">' +
          earned.map(function (b) {
            return '<span class="badge">&#9733; ' + b.name + '</span>';
          }).join('') + '</div>'
        : '') +
      '<div class="title-sea">' + Art.laneWater(won ? 1 : 0, 'channel', 1280, 150) + '</div>' +
      '<div class="end-actions">' +
      '<button class="btn" id="rematch-btn">Play Again (R)</button>' +
      '<button class="btn-ghost" id="title-btn">Title</button>' +
      '</div></div>';
    document.getElementById('rematch-btn').addEventListener('click', function () {
      Audio.unlock(); startMatch();
    });
    document.getElementById('title-btn').addEventListener('click', renderTitle);
  }

  function render() {
    if (state.screen === 'title') renderTitle();
    else if (state.screen === 'end') renderEnd();
    else renderTable();
  }

  // ---------- keyboard ----------
  document.addEventListener('keydown', function (event) {
    const key = event.key.toLowerCase();
    if (key === 'm') { Audio.setMuted(!Audio.isMuted()); render(); return; }
    if (key === 'escape') {
      if (state.overlay) { state.overlay = null; state.paused = false; render(); }
      else if (state.screen === 'table') {
        state.paused = true; state.overlay = 'pause'; render();
      }
      return;
    }
    if (state.screen === 'end' && key === 'r') { startMatch(); return; }
    if (state.screen !== 'table' || state.overlay) return;
    if (key === 'h') { state.overlay = 'help'; render(); return; }
    if (key === 'l') { state.overlay = 'log'; render(); return; }
    const game = state.game;
    if (!game || state.busy) return;
    if (game.phase === 'mulligan') {
      if (key === 't') finishMulligan(true);
      if (key === ' ' || key === 'enter') { event.preventDefault(); finishMulligan(false); }
      return;
    }
    if (game.phase !== 'play') return;
    if (key >= '1' && key <= '8') {
      const index = parseInt(key, 10) - 1;
      if (game.players[0].hand[index]) onHandClick(index);
    } else if (key === 'q') onLaneClick(0);
    else if (key === 'w') onLaneClick(1);
    else if (key === 'e') onLaneClick(2);
    else if (key === 'u') {
      for (let lane = 2; lane >= 0; lane--) {
        if (!Rules.undoCreature(game, 0, lane)) { Audio.cardDraw(); break; }
      }
      render();
    } else if (key === ' ') {
      event.preventDefault();
      endPlayerTurn();
    }
  });
  document.addEventListener('pointerdown', function () { Audio.unlock(); }, { once: true });

  // ---------- demo staging for screenshots ----------
  // Real rules, real rendering: a seeded mid-match board, the Full Moon
  // just called, three lanes full, tide bonuses lit.
  function stageDemo(kind) {
    const seed = params.get('seed') || 'demo-7';
    state.level = 'keeper';
    state.rng = Rng.createRng(seed + '-ai');
    const game = Rules.createGame({ seed: seed, firstPlayer: 0 });
    state.game = game;
    state.screen = 'table';
    if (kind === 'table') {
      game.round = 5;
      game.phase = 'play';
      game.firstPlayer = 0;
      game.players[0].life = 17;
      game.players[1].life = 14;
      game.players[0].pearls = 4;
      game.players[1].pearls = 0;
      game.players[0].deck = game.players[0].deck.slice(0, 11);
      game.players[1].deck = game.players[1].deck.slice(0, 12);
      const place = function (side, cardId, lane, hp) {
        game.players[side].hand = [cardId];
        game.players[side].pearls = 9;
        Rules.playCreature(game, side, 0, lane);
        const creature = game.players[side].lanes[lane];
        creature.justPlayed = false;
        creature.playedRound = 4;
        if (hp) creature.hp = hp;
      };
      place(1, 'coralback-warden', 0, 3);
      place(1, 'greyfin-matriarch', 1, 5);
      place(1, 'lamp-jelly', 2, 2);
      place(0, 'razorback-crab', 0, 2);
      place(0, 'needlenose', 1, 3);
      place(0, 'trenchmother', 2, 4);
      game.players[0].hand = ['silverdart', 'lantern-angler', 'lighthouse-flare',
        'paperwing-ray', 'new-moon'];
      game.players[0].pearls = 4;
      game.players[1].hand = ['pearlshell-scout', 'lamp-jelly', 'full-moon', 'needlenose'];
      game.tideOverride = 'high';
      game.moonPlayedBy = 0;
      game.log = [
        'Round 5 - the dial reads Calm.',
        'You call the Full Moon. Every lane rises to High tide.',
        'Ink creatures surge with +2 Attack. The Trenchmother readies her strike.'
      ];
      state.banner = { title: 'FULL MOON', sub: 'all lanes rise to High tide' };
      render();
      return;
    }
    if (kind === 'victory' || kind === 'defeat') {
      game.round = kind === 'victory' ? 8 : 9;
      game.winner = kind === 'victory' ? 0 : 1;
      game.players[0].life = kind === 'victory' ? 11 : 0;
      game.players[1].life = kind === 'victory' ? 0 : 6;
      game.players[0].damageDealt = kind === 'victory' ? 31 : 24;
      game.players[0].bestCard = 'Trenchmother';
      state.screen = 'end';
      render();
      return;
    }
    renderTitle();
  }

  const demo = params.get('demo');
  if (demo) stageDemo(demo);
  else renderTitle();
})();
