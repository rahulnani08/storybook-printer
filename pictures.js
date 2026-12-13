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

export function turnPicture(sheets, face) {
  const n = Math.min(sheets, 3);
  const faceDown = face !== 'up';
  // Face-up pile, sheet 1 on top: the sheets behind peek out to the upper right.
  const pile = [];
  for (let i = n; i >= 2; i--) {
    const d = (i - 1) * 9;
    pile.push(`<rect x="${66 + d}" y="${54 - d}" width="68" height="92" rx="3" fill="#fff" stroke="#2f5d8a" stroke-width="2"/>`);
  }
  pile.push(sheet(100, 100, 'SHEET 1', { arrow: true }));
  // After turning sideways: blank back on top, the arrow is underneath at the same (top) edge.
  const turned = `
    <g transform="translate(300,100)">
      <rect x="-34" y="-46" width="68" height="92" rx="3" fill="#fff" stroke="#2f5d8a" stroke-width="2"/>
      <path d="M0 -44 l8 9 h-5 v7 h-6 v-7 h-5z" fill="none" stroke="#1d2733" stroke-dasharray="2 2"/>
      <text x="0" y="0" font-size="11" text-anchor="middle" fill="#5b6876">blank side</text>
      <text x="0" y="14" font-size="11" text-anchor="middle" fill="#5b6876">on top</text>
    </g>
    <path d="M245 40 q55 -30 110 0" stroke="#d9670d" stroke-width="2.5" fill="none" marker-end="url(#b)"/>`;
  return `
  <svg viewBox="0 0 600 225" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Sheet 1 on top with pictures up, turn the pile over sideways, arrow edge into the printer">
    ${pile.join('')}
    ${caption(100, n > 1 ? 'Pictures up, sheet 1 on top' : 'Pictures up')}
    <path d="M168 100 h36" stroke="#2f5d8a" stroke-width="3" marker-end="url(#a)"/>
    ${faceDown ? turned : sheet(300, 100, '', { arrow: true })}
    ${caption(300, faceDown ? 'Turn over sideways' : 'Do not turn it over')}
    <path d="M368 100 h36" stroke="#2f5d8a" stroke-width="3" marker-end="url(#a)"/>
    <rect x="440" y="6" width="120" height="44" rx="8" fill="#5b6876"/>
    <rect x="462" y="44" width="76" height="8" fill="#1d2733"/>
    <text x="500" y="34" font-size="13" fill="#fff" text-anchor="middle" font-weight="700">PRINTER</text>
    <g transform="translate(500,122)">
      <rect x="-34" y="-46" width="68" height="92" rx="3" fill="#fff" stroke="#2f5d8a" stroke-width="2"/>
      <path d="M0 -44 l8 9 h-5 v7 h-6 v-7 h-5z" ${faceDown ? 'fill="none" stroke="#1d2733" stroke-dasharray="2 2"' : 'fill="#1d2733"'}/>
    </g>
    <path d="M500 72 v-12" stroke="#d9670d" stroke-width="3" marker-end="url(#b)"/>
    ${caption(500, 'Arrow edge in first')}
    <defs>
      <marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10z" fill="#2f5d8a"/></marker>
      <marker id="b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10z" fill="#d9670d"/></marker>
    </defs>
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
