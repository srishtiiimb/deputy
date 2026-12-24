/* Drawings: the kurtas, the customers' photos and the small icons. All drawn in code, no image files. */
const Art = (() => {
  let n = 0;
  // [cloth, print, second colour]
  const LOOK = [['#2F3E9E', 'ajrakh', '#F4EBD9'], ['#F2A900', 'booti', '#B5322B'], ['#B5322B', 'bandhani', '#FFE7B8'], ['#00727B', 'leheriya', '#F7D774'], ['#CF1B66', 'booti', '#FFE3C2'],
    ['#EADFC8', 'ajrakh', '#8C2F39'], ['#6A3B8C', 'bandhani', '#F6C945'], ['#4C8A3F', 'khadi', '#F3F0D7'], ['#F0C9D6', 'ikat', '#A81755'], ['#5FA8C9', 'leheriya', '#FFFFFF'],
    ['#27348B', 'ikat', '#F2A900'], ['#C65A2E', 'khadi', '#FBE6C8'], ['#8A8F98', 'booti', '#F4F4F2'], ['#0E7C66', 'ajrakh', '#F6E3B4'], ['#D94F70', 'leheriya', '#FFF1DC'], ['#3B2A6B', 'booti', '#F3B7CF']];
  const PRINT = {
    booti: d => ['26 26', `<g fill="${d}"><circle cx="13" cy="8.4" r="2.7"/><circle cx="13" cy="15.6" r="2.7"/><circle cx="9.4" cy="12" r="2.7"/><circle cx="16.6" cy="12" r="2.7"/><circle cx="0" cy="25" r="1.7"/><circle cx="26" cy="25" r="1.7"/></g>`],
    bandhani: d => ['17 17', `<circle cx="8.5" cy="8.5" r="3.3" fill="none" stroke="${d}" stroke-width="1.8"/><circle cx="8.5" cy="8.5" r="1" fill="${d}"/>`],
    leheriya: d => ['30 17', `<path d="M-1 13.5 L7.5 5 L15 12.5 L22.5 5 L31 13.5" fill="none" stroke="${d}" stroke-width="3.4"/>`],
    ikat: (d, c) => ['26 34', `<path d="M13 1 L24 17 L13 33 L2 17Z" fill="${d}"/><path d="M13 9 L18.500 17 L13 25 L7.500 17Z" fill="${c}"/><path d="M0 6V28M26 6V28" stroke="${d}" stroke-width="1.6"/>`],
    ajrakh: d => ['32 32', `<g fill="none" stroke="${d}" stroke-width="2"><rect x="8" y="8" width="16" height="16"/><rect x="8" y="8" width="16" height="16" transform="rotate(45 16 16)"/></g><circle cx="16" cy="16" r="3" fill="${d}"/><circle cx="0" cy="0" r="2.6" fill="${d}"/><circle cx="32" cy="0" r="2.6" fill="${d}"/><circle cx="0" cy="32" r="2.6" fill="${d}"/><circle cx="32" cy="32" r="2.6" fill="${d}"/>`],
    khadi: d => ['14 14', `<path d="M4 0V14" stroke="${d}" stroke-width="2.2"/><path d="M10 0V14" stroke="${d}" stroke-width=".9"/>`]
  };
  const look = i => LOOK[((i % LOOK.length) + LOOK.length) % LOOK.length];
  const cloth = (id, [c, p, d], zoom = 1) => { const [size, art] = PRINT[p](d, c), [w, h] = size.split(' '); return `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse" patternTransform="scale(${zoom})"><rect width="${w}" height="${h}" fill="${c}"/>${art}</pattern>`; };
  const BODY = 'M76 26Q100 41 124 26L150 36Q161 41 166 52L191 105L161 119L143 86Q142 150 153 224Q100 239 47 224Q58 150 57 86L39 119L9 105L34 52Q39 41 50 36Z';
  function shape(i) {
    const L = look(i), id = 'k' + ++n, trim = L[2];
    return `<defs>${cloth(id, L, .86)}<clipPath id="${id}c"><path d="${BODY}"/></clipPath></defs>
      <path d="${BODY}" fill="url(#${id})"/>
      <g clip-path="url(#${id}c)"><path d="M47 208Q100 223 153 208V240H47Z" fill="${trim}"/><path d="M5 96L41 112L36 124L2 110Z" fill="${trim}"/><path d="M195 96L159 112L164 124L198 110Z" fill="${trim}"/>
        <path d="M128 20Q118 120 134 240H200V20Z" fill="#2B0F2E" opacity=".16"/><path d="M66 92Q60 150 66 226M88 130Q84 180 88 230" fill="none" stroke="#2B0F2E" stroke-width="1.6" opacity=".22"/></g>
      <path d="M93 34H107V96Q100 101 93 96Z" fill="${trim}"/><g fill="#2B0F2E"><circle cx="100" cy="48" r="2"/><circle cx="100" cy="63" r="2"/><circle cx="100" cy="78" r="2"/></g>
      <path d="M76 26Q100 41 124 26L121 17Q100 30 79 17Z" fill="${trim}"/><path d="M52 184L47 224M148 184L153 224" stroke="#2B0F2E" stroke-width="2" opacity=".5"/>`;
  }
  const kurta = i => `<svg class="kurta" viewBox="0 0 200 244" aria-hidden="true">${shape(i)}</svg>`;
  // what the customer's photo shows, close up
  const HARM = {
    torn: () => '<path d="M22 44L38 40L46 52L60 47L70 60L84 58L72 70L58 66L50 78L42 64L28 66L34 54Z" fill="#241026"/><path d="M38 40L42 30M60 47L66 36M50 78L46 88M28 66L18 72" stroke="#fff" stroke-width="1.6" opacity=".8"/>',
    stitch: () => '<path d="M50 0V30M50 74V100" stroke="#fff" stroke-width="2.6" stroke-dasharray="6 4"/><path d="M50 28Q64 52 50 76Q36 52 50 28Z" fill="#241026"/><path d="M50 30C72 26 60 8 80 14S92 34 84 40" fill="none" stroke="#fff" stroke-width="2.2"/>',
    bleed: (_, c) => `<path d="M14 34Q26 16 46 26Q66 14 74 32Q94 40 82 60Q84 82 60 78Q42 92 32 74Q8 68 14 34Z" fill="#fff" opacity=".62"/><path d="M40 78Q38 92 44 100M62 78Q66 90 62 100" stroke="${c}" stroke-width="5" opacity=".6" fill="none"/>`,
    wrong: () => '<rect width="100" height="100" fill="#DCCFE0"/><path d="M36 20L18 32L27 48L34 43V82H66V43L73 48L82 32L64 20Q50 32 36 20Z" fill="#2E8BC0"/><path d="M52 27Q58 26 64 20L82 32L73 48L66 43V82H54Z" fill="#2B0F2E" opacity=".16"/>',
    rash: () => '<rect width="100" height="100" fill="#D9A47E"/><g fill="#C2453D" opacity=".75"><circle cx="30" cy="34" r="6"/><circle cx="46" cy="50" r="8"/><circle cx="64" cy="36" r="5"/><circle cx="70" cy="62" r="7"/><circle cx="36" cy="70" r="5"/><circle cx="54" cy="74" r="4"/></g>'
  };
  function photo(i, why) { const L = look(i), id = 'p' + ++n; return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs>${cloth(id, L, 1.7)}</defs><rect width="100" height="100" fill="url(#${id})"/>${(HARM[why] || (() => ''))(i, L[0])}</svg>`; }
  const swatch = i => { const id = 's' + ++n; return `<svg viewBox="0 0 44 44" aria-hidden="true"><defs>${cloth(id, look(i))}</defs><path d="M0 6L6 0H38L44 6V44H0Z" fill="url(#${id})"/><circle cx="22" cy="7" r="3" fill="#fff"/></svg>`; };
  // the shop's clothes line on the first screen
  const line = () => { const at = (i, x, y, s, r) => `<g transform="translate(${x} ${y}) rotate(${r} ${100 * s} 0) scale(${s})">${shape(i)}<path d="M100 22L64 34M100 22L136 34M100 22V0" stroke="#2B0F2E" stroke-width="4" fill="none" stroke-linecap="round"/></g>`, cast = (x, y, s, r) => `<g transform="translate(${x + 14} ${y + 12}) rotate(${r} ${100 * s} 0) scale(${s})"><path d="${BODY}" fill="#EBA900"/></g>`;
    const hung = [[4, -118, 74, 1.42, -3], [3, 262, 70, 1.4, 4], [0, 54, 92, 1.44, 1.5]];
    return `<svg class="line" viewBox="0 0 390 470" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${hung.map(([, ...a]) => cast(...a)).join('')}<path d="M-10 54Q195 116 400 48" fill="none" stroke="#2B0F2E" stroke-width="3"/>${hung.map(a => at(...a)).join('')}</svg>`; };
  const ico = d => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const icon = { yes: ico('<path d="M4 13l5 5L20 6"/>'), no: ico('<path d="M6 6l12 12M18 6L6 18"/>'), warn: ico('<path d="M12 4L2.500 20.500H21.500Z"/><path d="M12 10v4.500M12 17.600v.1"/>'), pause: ico('<path d="M8 5v14M16 5v14"/>'), play: ico('<path d="M7 4.500L19 12L7 19.500Z"/>'), back: ico('<path d="M15 5l-7 7 7 7"/>'), wait: ico('<path d="M6 12h12"/>'), look: ico('<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21"/>'), up: ico('<path d="M6 15l6-6 6 6"/>'), chat: ico('<path d="M4 5h16v11H11l-5 4v-4H4Z"/>'),
    home: ico('<path d="M4 11l8-7 8 7v9H4Z"/>'), rules: ico('<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.500" fill="currentColor"/><circle cx="15" cy="17" r="2.500" fill="currentColor"/>'), try: ico('<path d="M9 3h6M10 3v6L4.500 20h15L14 9V3"/>'), right: ico('<path d="M4 12h15M13 6l6 6-6 6"/>'), left: ico('<path d="M20 12H5M11 6l-6 6 6 6"/>') };
  return { kurta, photo, swatch, line, icon };
})();
