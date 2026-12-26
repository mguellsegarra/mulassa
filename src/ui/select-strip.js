// Shared HTML helpers and pixel-art/vector SVG portrait rendering for selectors and pickers.

// pixel art as an SVG: each cell a square, the cells round the shape a dark rim
export function pixelSvg(art, palette, rim) {
  // One path per colour, not a rect per pixel: ~200 nodes a card made every selector restyle walk thousands of elements.
  const h = art.length, w = art[0].length, on = (x, y) => (art[y]?.[x] ?? '.') !== '.', paths = new Map([[rim, '']]);
  const cell = (fill, x, y) => paths.set(fill, (paths.get(fill) ?? '') + `M${x + 1} ${y + 1}h1.02v1.02h-1.02z`);
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) cell(rim, x, y);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) cell(palette[art[y][x]], x, y);
  return `<svg viewBox="0 0 ${w + 2} ${h + 2}" shape-rendering="crispEdges" aria-hidden="true">${[...paths].filter(([, d]) => d).map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join('')}</svg>`;
}

export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// A card's vector portrait as one <img>: its ~30 paths inline (1,600 across the strip) made every forced layout of the selector walk them.
export const svgImg = (svg, cls = svg.match(/^<svg[^>]*?\sclass="([^"]*)"/)?.[1] ?? '') => svg.startsWith('<svg')
  ? `<img class="${cls}" src="data:image/svg+xml,${encodeURIComponent(svg.includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'))}" alt="" decoding="async">`
  : svg;
