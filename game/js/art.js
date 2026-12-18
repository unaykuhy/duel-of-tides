// Duel of Tides - hand-drawn SVG art. Every emblem, lighthouse, wave and
// moon in the game is drawn here in code; nothing is downloaded.
(function (global) {
  'use strict';

  const KIND_COLOR = { shell: '#E8604C', fin: '#17A398', ink: '#7B52C4', spell: '#F4B942' };

  // One distinct emblem per card, drawn in a 100x100 box.
  const EMBLEMS = {
    'pearlshell-scout': '<path d="M50 18 L82 62 Q50 84 18 62 Z" fill="#F2A65A"/><path d="M50 18 L50 72 M34 30 L42 70 M66 30 L58 70" stroke="#B45A2B" stroke-width="4" fill="none"/><circle cx="50" cy="58" r="10" fill="#FFF6E5"/><circle cx="46" cy="54" r="3.5" fill="#FFFFFF"/>',
    'razorback-crab': '<ellipse cx="50" cy="58" rx="26" ry="17" fill="#E8604C"/><path d="M32 46 L26 28 L40 40 M50 42 L50 22 L60 40 M68 46 L76 28 L62 40" fill="#C73E2C"/><circle cx="20" cy="52" r="11" fill="#F2785C"/><circle cx="80" cy="52" r="11" fill="#F2785C"/><path d="M28 72 L16 84 M72 72 L84 84 M40 74 L34 88 M60 74 L66 88" stroke="#C73E2C" stroke-width="5" stroke-linecap="round"/><circle cx="43" cy="54" r="3" fill="#2B1608"/><circle cx="57" cy="54" r="3" fill="#2B1608"/>',
    'coralback-warden': '<path d="M22 70 Q22 34 50 30 Q78 34 78 70 Z" fill="#3E9B7A"/><path d="M30 58 Q50 46 70 58 M34 44 Q50 36 66 44" stroke="#2C7259" stroke-width="5" fill="none"/><path d="M38 32 Q34 16 26 12 M50 30 Q50 12 58 8 M62 32 Q68 18 76 16" stroke="#FF8FA3" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="50" cy="66" r="6" fill="#FFE9A8"/>',
    'moss-shell-elder': '<path d="M14 74 Q16 36 50 32 Q84 36 86 74 Z" fill="#4A7C59"/><path d="M24 62 Q50 48 76 62 M30 48 Q50 38 70 48" stroke="#33573D" stroke-width="6" fill="none"/><path d="M30 38 Q26 22 16 18 M52 34 Q54 16 66 12" stroke="#7FB069" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="36" cy="26" r="5" fill="#A7C957"/><circle cx="68" cy="22" r="4" fill="#A7C957"/><path d="M42 74 Q50 68 58 74" stroke="#FFE9A8" stroke-width="4" fill="none"/>',
    'silverdart': '<path d="M8 54 Q40 30 78 46 L94 34 L88 54 L94 74 L78 62 Q40 78 8 54 Z" fill="#C9D6DF"/><path d="M30 46 Q52 40 74 50" stroke="#7E97A8" stroke-width="4" fill="none"/><circle cx="30" cy="52" r="4" fill="#16264F"/><path d="M52 40 L60 26 L66 42" fill="#9FB6C4"/>',
    'paperwing-ray': '<path d="M50 30 Q86 18 94 44 Q74 52 62 66 L56 86 L50 70 L44 86 L38 66 Q26 52 6 44 Q14 18 50 30 Z" fill="#E8DCC3"/><path d="M50 34 L50 66 M28 40 Q40 48 46 60 M72 40 Q60 48 54 60" stroke="#B8A67E" stroke-width="3.5" fill="none"/><circle cx="43" cy="44" r="3" fill="#5A4A2A"/><circle cx="57" cy="44" r="3" fill="#5A4A2A"/>',
    'needlenose': '<path d="M4 50 L62 42 Q86 44 92 50 Q86 56 62 58 L4 50 Z" fill="#5B8E7D"/><path d="M62 42 L74 24 L80 44 M62 58 L74 76 L80 56" fill="#3E6B5C"/><circle cx="72" cy="48" r="3.5" fill="#0E2A22"/><path d="M20 49 L52 47" stroke="#BCDED2" stroke-width="3"/>',
    'greyfin-matriarch': '<path d="M10 56 Q34 28 70 38 L92 22 L86 50 L94 78 L70 64 Q34 78 10 56 Z" fill="#6C7A89"/><path d="M44 38 L56 16 L64 40" fill="#4E5A66"/><path d="M26 52 Q50 44 76 54" stroke="#A9BAC9" stroke-width="4" fill="none"/><circle cx="32" cy="52" r="4" fill="#101820"/><path d="M16 62 Q24 66 32 64" stroke="#E8F4F2" stroke-width="3" fill="none"/>',
    'lamp-jelly': '<path d="M26 46 Q26 18 50 16 Q74 18 74 46 Q62 54 50 46 Q38 54 26 46 Z" fill="#F4B942"/><circle cx="50" cy="34" r="9" fill="#FFE9A8"/><path d="M34 50 Q30 66 36 82 M50 50 Q46 68 52 86 M66 50 Q62 66 68 82" stroke="#E08E2B" stroke-width="5" fill="none" stroke-linecap="round"/>',
    'inkveil-squid': '<path d="M50 10 Q74 30 70 56 L30 56 Q26 30 50 10 Z" fill="#7B52C4"/><path d="M34 56 Q28 74 20 82 M44 56 Q42 76 36 88 M56 56 Q58 76 64 88 M66 56 Q72 74 80 82" stroke="#5B3A96" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="42" cy="44" r="4.5" fill="#FFFFFF"/><circle cx="58" cy="44" r="4.5" fill="#FFFFFF"/><circle cx="42" cy="44" r="2" fill="#241243"/><circle cx="58" cy="44" r="2" fill="#241243"/>',
    'lantern-angler': '<ellipse cx="46" cy="58" rx="30" ry="20" fill="#4A4E69"/><path d="M70 52 L92 38 L88 60 L94 80 L70 66 Z" fill="#353A52"/><path d="M40 40 Q44 20 62 16" stroke="#9A8C98" stroke-width="4" fill="none"/><circle cx="66" cy="16" r="9" fill="#FFE9A8"/><circle cx="66" cy="16" r="15" fill="#F4B942" opacity="0.35"/><circle cx="36" cy="54" r="4" fill="#FFE9A8"/><path d="M22 66 Q32 72 44 68" stroke="#E8F4F2" stroke-width="3.5" fill="none"/>',
    'trenchmother': '<path d="M50 6 Q80 26 76 54 L24 54 Q20 26 50 6 Z" fill="#3D348B"/><path d="M28 54 Q20 76 10 86 M42 54 Q38 78 30 92 M58 54 Q62 78 70 92 M72 54 Q80 76 90 86" stroke="#2A2461" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="40" cy="40" r="5" fill="#F4B942"/><circle cx="60" cy="40" r="5" fill="#F4B942"/><circle cx="50" cy="26" r="3.5" fill="#9BF6FF"/>',
    'full-moon': '<circle cx="50" cy="46" r="30" fill="#F6E7C1"/><circle cx="38" cy="38" r="6" fill="#E3CFA0"/><circle cx="60" cy="56" r="8" fill="#E3CFA0"/><circle cx="62" cy="34" r="4" fill="#E3CFA0"/><path d="M8 86 Q24 76 40 86 Q56 96 72 86 Q84 79 94 86" stroke="#2E6FB0" stroke-width="6" fill="none" stroke-linecap="round"/>',
    'new-moon': '<path d="M66 14 Q34 26 34 50 Q34 74 66 86 Q44 90 28 72 Q14 56 20 38 Q26 18 66 14 Z" fill="#D9E4EC"/><circle cx="76" cy="30" r="3" fill="#FFE9A8"/><circle cx="84" cy="52" r="2.4" fill="#FFE9A8"/><path d="M8 88 Q24 80 40 88 Q56 96 72 88 Q84 82 94 88" stroke="#1D4E79" stroke-width="6" fill="none" stroke-linecap="round"/>',
    'lighthouse-flare': '<path d="M42 92 L46 40 L54 40 L58 92 Z" fill="#E8F4F2"/><path d="M44 66 L56 66 L57 78 L43 78 Z" fill="#E8604C"/><rect x="42" y="28" width="16" height="13" fill="#F4B942"/><path d="M40 28 L50 16 L60 28 Z" fill="#2B2D42"/><path d="M58 34 L94 22 L94 46 Z" fill="#FFE9A8" opacity="0.85"/><path d="M42 34 L10 24 L10 44 Z" fill="#FFE9A8" opacity="0.5"/>'
  };

  function emblem(cardId, size) {
    const inner = EMBLEMS[cardId] || '';
    return '<svg viewBox="0 0 100 100" width="' + (size || 72) + '" height="' + (size || 72) +
      '" aria-hidden="true">' + inner + '</svg>';
  }

  // Kind symbols: different shapes, not only colours.
  function kindSymbol(kind, size) {
    const s = size || 18;
    const color = KIND_COLOR[kind] || '#F4B942';
    const shapes = {
      shell: '<path d="M10 3 L17 15 Q10 19 3 15 Z" fill="' + color + '"/>',
      fin: '<path d="M3 12 Q10 3 17 8 L13 12 L17 16 Q10 20 3 12 Z" fill="' + color + '"/>',
      ink: '<path d="M10 2 Q16 10 14 15 Q10 19 6 15 Q4 10 10 2 Z" fill="' + color + '"/>',
      spell: '<circle cx="10" cy="10" r="6.5" fill="' + color + '"/><circle cx="8" cy="8" r="2" fill="#FFF6E5"/>'
    };
    return '<svg viewBox="0 0 20 20" width="' + s + '" height="' + s + '" aria-hidden="true">' +
      (shapes[kind] || shapes.spell) + '</svg>';
  }

  // A lighthouse with a sweeping beam. side: 'west' | 'east'; lit: bool.
  function lighthouse(side, lit, height) {
    const h = height || 190;
    const beam = lit
      ? '<polygon points="50,34 ' + (side === 'west' ? '230,6 230,66' : '-130,6 -130,66') +
        '" fill="#FFE9A8" opacity="0.20"/>'
      : '';
    const lamp = lit ? '#FFE9A8' : '#3A4356';
    return '<svg viewBox="-140 0 380 200" height="' + h + '" aria-hidden="true">' + beam +
      '<path d="M30 200 L42 58 L58 58 L70 200 Z" fill="#E8F4F2"/>' +
      '<path d="M37 128 L63 128 L66 156 L34 156 Z" fill="#E8604C"/>' +
      '<path d="M40 88 L60 88 L62 108 L38 108 Z" fill="#E8604C"/>' +
      '<rect x="40" y="38" width="20" height="20" rx="3" fill="' + lamp + '"/>' +
      '<path d="M36 38 L50 22 L64 38 Z" fill="#2B2D42"/>' +
      '<rect x="46" y="168" width="9" height="16" rx="4" fill="#2B2D42"/>' +
      '<path d="M8 200 Q30 186 52 200 Q74 212 96 200 L96 200 L8 200 Z" fill="#1D3557"/>' +
      '</svg>';
  }

  // Layered mega-mendung waves for one lane. level 0 Low, 1 Calm, 2 High.
  function laneWater(level, laneId, width, height) {
    const heights = [0.34, 0.58, 0.82];
    const top = height * (1 - heights[level]);
    const colors = ['#2E6FB0', '#2563A0', '#1D4E79'];
    let paths = '';
    for (let layer = 0; layer < 3; layer++) {
      const y = top + layer * 16;
      const amp = 9 - layer * 2;
      let d = 'M0 ' + (y + amp);
      for (let x = 0; x <= width; x += 28) {
        d += ' Q ' + (x + 14) + ' ' + (y - amp) + ' ' + (x + 28) + ' ' + (y + amp);
      }
      d += ' L' + width + ' ' + height + ' L0 ' + height + ' Z';
      paths += '<path d="' + d + '" fill="' + colors[layer] + '" opacity="' +
        (0.55 + layer * 0.18) + '"/>';
      // Foam crest on the top layer.
      if (layer === 0) {
        let foam = 'M0 ' + (y + amp);
        for (let x = 0; x <= width; x += 28) {
          foam += ' Q ' + (x + 14) + ' ' + (y - amp) + ' ' + (x + 28) + ' ' + (y + amp);
        }
        paths += '<path d="' + foam + '" fill="none" stroke="#E8F4F2" stroke-width="3" opacity="0.8"/>';
      }
    }
    // Lane dressing: coral on the Reef, seaweed in the Channel,
    // glowing eyes in the Trench dark.
    let dressing = '';
    if (laneId === 'reef') {
      dressing = '<path d="M26 ' + height + ' Q20 ' + (height - 44) + ' 12 ' + (height - 58) +
        ' M34 ' + height + ' Q36 ' + (height - 36) + ' 46 ' + (height - 48) +
        '" stroke="#FF8FA3" stroke-width="7" fill="none" stroke-linecap="round"/>' +
        '<path d="M' + (width - 30) + ' ' + height + ' Q' + (width - 22) + ' ' + (height - 40) +
        ' ' + (width - 12) + ' ' + (height - 52) + '" stroke="#E8604C" stroke-width="7" fill="none" stroke-linecap="round"/>';
    } else if (laneId === 'channel') {
      dressing = '<path d="M30 ' + height + ' Q22 ' + (height - 52) + ' 34 ' + (height - 84) +
        ' M' + (width - 34) + ' ' + height + ' Q' + (width - 24) + ' ' + (height - 58) +
        ' ' + (width - 38) + ' ' + (height - 92) + '" stroke="#2A9D8F" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.85"/>';
    } else {
      dressing = '<circle cx="42" cy="' + (height - 34) + '" r="4" fill="#9BF6FF" opacity="0.9"/>' +
        '<circle cx="58" cy="' + (height - 34) + '" r="4" fill="#9BF6FF" opacity="0.9"/>' +
        '<circle cx="' + (width - 52) + '" cy="' + (height - 22) + '" r="3" fill="#F4B942" opacity="0.8"/>' +
        '<circle cx="' + (width - 38) + '" cy="' + (height - 22) + '" r="3" fill="#F4B942" opacity="0.8"/>';
    }
    // Bubbles.
    let bubbles = '';
    const bubbleSpots = [[0.2, 0.75], [0.45, 0.88], [0.7, 0.7], [0.85, 0.9], [0.32, 0.62]];
    bubbleSpots.forEach(function (spot) {
      bubbles += '<circle cx="' + (width * spot[0]) + '" cy="' + (height * spot[1]) +
        '" r="' + (2.5 + spot[0] * 3) + '" fill="#E8F4F2" opacity="0.35"/>';
    });
    return '<svg viewBox="0 0 ' + width + ' ' + height + '" width="100%" height="100%" ' +
      'preserveAspectRatio="none" aria-hidden="true">' + paths + dressing + bubbles + '</svg>';
  }

  function moonDialIcon(level, active) {
    const fill = active ? '#F4B942' : '#5A6B8A';
    const shapes = [
      '<path d="M14 3 Q5 7 5 13 Q5 19 14 23 Q8 24 4 19 Q0 13 3 7 Q6 2 14 3 Z" fill="' + fill + '"/>', // Low: crescent
      '<circle cx="12" cy="13" r="8" fill="' + fill + '"/><path d="M12 5 A8 8 0 0 1 12 21 Z" fill="#16264F" opacity="0.45"/>', // Calm: half
      '<circle cx="12" cy="13" r="9" fill="' + fill + '"/>' // High: full
    ];
    return '<svg viewBox="0 0 24 26" width="22" height="24" aria-hidden="true">' + shapes[level] + '</svg>';
  }

  const api = {
    KIND_COLOR: KIND_COLOR, emblem: emblem, kindSymbol: kindSymbol,
    lighthouse: lighthouse, laneWater: laneWater, moonDialIcon: moonDialIcon
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DuelArt = api;
})(typeof window !== 'undefined' ? window : globalThis);
