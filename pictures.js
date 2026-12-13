// Simple drawings for the "put the sheets back in" and "make the book" steps.

const sheet = (x, y, label, opts = {}) => `
  <g transform="translate(${x},${y}) rotate(${opts.rot || 0})">
    <rect x="-34" y="-46" width="68" height="92" rx="3" fill="${opts.blank ? '#fff' : '#fff'}" stroke="#2f5d8a" stroke-width="2"/>
    ${opts.blank ? '' : `
      <rect x="-26" y="-34" width="52" height="26" rx="2" fill="#f4c95d"/>
      <rect x="-26" y="8" width="52" height="26" rx="2" fill="#8fc1e3"/>
      <line x1="-34" y1="0" x2="34" y2="0" stroke="#999" stroke-dasharray="3 2"/>`}
    ${opts.arrow ? `<path d="M${label ? -22 : 0} -44 l8 9 h-5 v7 h-6 v-7 h-5z" fill="#1d2733"/>` : ''}
    ${label ? `<text x="${label && opts.arrow ? 6 : 0}" y="${opts.blank ? 6 : -38}" font-size="${opts.blank ? 13 : 9}" font-weight="700" text-anchor="middle" fill="#1d2733">${label}</text>` : ''}
  </g>`;

const caption = (x, text) => `<text x="${x}" y="216" font-size="14" text-anchor="middle" fill="#1d2733" font-weight="600">${text}</text>`;

// How the pile must sit in the printer for side 2, with the three checks labelled.
export function turnPicture(sheets, face) {
  const up = face === 'up';
  const pile = sheets > 1;
  const badge = (x, y, n) =>
    `<circle cx="${x}" cy="${y}" r="13" fill="#2f5d8a"/><text x="${x}" y="${y + 5}" font-size="15" font-weight="800" fill="#fff" text-anchor="middle">${n}</text>`;
  const label = (x, y, lines, anchor = 'start') =>
    lines.map((t, i) => `<text x="${x}" y="${y + i * 19}" font-size="16" ${i === 0 ? 'font-weight="700"' : ''} fill="#1d2733" text-anchor="${anchor}">${t}</text>`).join('');
  const behind = pile
    ? `<rect x="233" y="96" width="150" height="200" rx="3" fill="#fff" stroke="#9fb3c8" stroke-width="2"/>
       <rect x="229" y="92" width="150" height="200" rx="3" fill="#fff" stroke="#9fb3c8" stroke-width="2"/>`
    : '';
  const top = up
    ? `<rect x="225" y="88" width="150" height="200" rx="3" fill="#fff" stroke="#2f5d8a" stroke-width="2.5"/>
       <rect x="237" y="112" width="126" height="70" rx="2" fill="#f4c95d"/>
       <rect x="237" y="200" width="126" height="70" rx="2" fill="#8fc1e3"/>
       <path d="M300 92 l10 11 h-6 v9 h-8 v-9 h-6z" fill="#1d2733"/>`
    : `${pile
        ? '<path d="M225 91 a3 3 0 0 1 3 -3 h144 a3 3 0 0 1 3 3 v152 l-45 45 h-102 a3 3 0 0 1 -3 -3z" fill="#fff" stroke="#2f5d8a" stroke-width="2.5"/>'
        : '<rect x="225" y="88" width="150" height="200" rx="3" fill="#fff" stroke="#2f5d8a" stroke-width="2.5"/>'}
       <path d="M300 92 l10 11 h-6 v9 h-8 v-9 h-6z" fill="none" stroke="#5b6876" stroke-width="1.5" stroke-dasharray="3 2"/>
       <text x="300" y="128" font-size="11" fill="#8a96a3" text-anchor="middle">(arrow is underneath)</text>
       <text x="300" y="190" font-size="15" fill="#8a96a3" text-anchor="middle">blank side</text>
       ${pile ? `<path d="M375 243 l-45 45 l6 -38 z" fill="#f4c95d" stroke="#2f5d8a" stroke-width="2"/>
       <text x="349" y="262" font-size="9" font-weight="800" fill="#1d2733" transform="rotate(-45 349 262)">SHEET 1</text>` : ''}`;
  return `
  <svg viewBox="0 0 600 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${up ? 'Pictures up' : 'Pictures down'}, arrow end into the printer first${pile ? ', sheet 1 on top' : ''}">
    <rect x="170" y="6" width="260" height="56" rx="10" fill="#5b6876"/>
    <text x="300" y="40" font-size="17" fill="#fff" text-anchor="middle" font-weight="700">PRINTER</text>
    <rect x="205" y="58" width="190" height="9" rx="2" fill="#1d2733"/>
    <path d="M300 84 v-12" stroke="#d9670d" stroke-width="4" marker-end="url(#tp)"/>
    ${behind}
    ${top}
    ${badge(30, 186, 1)}
    ${label(50, 182, up ? ['Pictures UP', 'do not flip'] : ['Pictures DOWN', 'blank side up'])}
    <path d="M175 186 h40" stroke="#2f5d8a" stroke-width="2" stroke-dasharray="4 3"/>
    ${badge(452, 74, 2)}
    ${label(472, 70, ['Arrow end', 'goes in first'])}
    <path d="M440 82 L318 94" stroke="#2f5d8a" stroke-width="2" stroke-dasharray="4 3"/>
    ${pile ? `${badge(452, 262, 3)}${label(472, 258, ['Sheet 1', 'on top'])}<path d="M440 262 h-82" stroke="#2f5d8a" stroke-width="2" stroke-dasharray="4 3"/>` : ''}
    <defs><marker id="tp" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 L10 5 L0 10z" fill="#d9670d"/></marker></defs>
  </svg>`;
}

export function finishPicture() {
  return `
  <svg viewBox="0 0 600 220" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Tear each sheet, stack top halves on bottom halves, staple the left edge">
    ${sheet(80, 100, '')}
    ${caption(80, 'Tear on the dashed line')}
    <path d="M130 100 h40" stroke="#2f5d8a" stroke-width="3" marker-end="url(#m)"/>
    <g>
      <rect x="200" y="40" width="92" height="56" rx="3" fill="#fff" stroke="#2f5d8a" stroke-width="2"/>
      <rect x="207" y="47" width="78" height="42" rx="2" fill="#f4c95d"/>
      <text x="246" y="72" font-size="12" text-anchor="middle" font-weight="700">top halves</text>
      <rect x="200" y="112" width="92" height="56" rx="3" fill="#fff" stroke="#2f5d8a" stroke-width="2"/>
      <rect x="207" y="119" width="78" height="42" rx="2" fill="#8fc1e3"/>
      <text x="246" y="144" font-size="12" text-anchor="middle" font-weight="700">bottom halves</text>
      <path d="M310 70 q30 0 30 30" stroke="#d9670d" stroke-width="2.5" fill="none" marker-end="url(#n)"/>
    </g>
    ${caption(246, 'Top pile goes on top')}
    <path d="M360 100 h40" stroke="#2f5d8a" stroke-width="3" marker-end="url(#m)"/>
    <g>
      <rect x="430" y="64" width="120" height="76" rx="3" fill="#fff" stroke="#2f5d8a" stroke-width="2"/>
      <rect x="440" y="72" width="102" height="60" rx="2" fill="#f4c95d"/>
      <rect x="434" y="78" width="3" height="14" fill="#1d2733"/>
      <rect x="434" y="112" width="3" height="14" fill="#1d2733"/>
      <circle cx="436" cy="102" r="6" fill="#fff" stroke="#888"/>
      <text x="436" y="106" font-size="9" text-anchor="middle">1</text>
    </g>
    ${caption(490, 'Staple the left edge')}
    <defs>
      <marker id="m" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10z" fill="#2f5d8a"/></marker>
      <marker id="n" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10z" fill="#d9670d"/></marker>
    </defs>
  </svg>`;
}
