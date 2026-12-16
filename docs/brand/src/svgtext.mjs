// Typeset Onest (variable WOFF2 from @fontsource-variable/onest) into SVG outlines.
// fontkit is taken from the local DeepSeek Harness install (no external downloads).
// Usage: node svgtext.mjs request.json  ->  prints JSON with outlined runs.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const FONTKIT = process.env.VOLNA_FONTKIT
  || 'C:/Users/User/AppData/Local/Programs/DeepSeek Harness/resources/app.asar.unpacked/dsh/node_modules/fontkit/dist/main.cjs';
const fontkit = require(FONTKIT);

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FONT_DIR = path.resolve(HERE, '../../../node_modules/@fontsource-variable/onest/files');
const fonts = {
  latin: fontkit.openSync(path.join(FONT_DIR, 'onest-latin-wght-normal.woff2')),
  cyrillic: fontkit.openSync(path.join(FONT_DIR, 'onest-cyrillic-wght-normal.woff2')),
};

// Onest's WOFF2 variable axes cannot be instanced through fontkit 2.0.4 (WOFF2 glyph
// decoder misses variation support), so we use the 400-weight outlines and optionally
// "embolden" them with a same-colour stroke. This is deterministic and looks clean.
const UPM = fonts.latin.unitsPerEm; // 1000

function pickFont(ch) {
  const cp = ch.codePointAt(0);
  if (cp >= 0x0400 && cp <= 0x04ff) return fonts.cyrillic;
  return fonts.latin;
}

/**
 * Typeset one line.
 * opts: { size, tracking (em), bold (em added stroke), color, opacity, id, x, y (baseline), align }
 * returns { svg, width, bbox: {x0,y0,x1,y1} } in absolute SVG user units.
 */
export function typeLine(text, opts = {}) {
  const size = opts.size ?? 32;
  const tracking = (opts.tracking ?? 0) * size; // em -> px
  const bold = (opts.bold ?? 0) * size; // em -> px stroke width
  const scale = size / UPM;
  const baseline = opts.y ?? 0;
  const xStart = opts.x ?? 0;

  // layout in per-character runs by script coverage
  let x = 0;
  const glyphEls = [];
  let i = 0;
  while (i < text.length) {
    const f = pickFont(text[i]);
    let j = i + 1;
    while (j < text.length && pickFont(text[j]) === f) j++;
    const run = f.layout(text.slice(i, j));
    for (let k = 0; k < run.glyphs.length; k++) {
      const g = run.glyphs[k];
      const pos = run.positions[k];
      const gx = (x + (pos.xOffset || 0)) * scale;
      const gy = baseline - ((pos.yOffset || 0) * scale);
      const d = g.path.toSVG();
      if (d) {
        const el = `<path d="${d}" transform="translate(${gx.toFixed(2)} ${gy.toFixed(2)}) scale(${scale.toFixed(5)} ${(-scale).toFixed(5)})"/>`;
        glyphEls.push(el);
      }
      x += (pos.xAdvance ?? g.advanceWidth) + tracking / scale;
    }
    i = j;
  }
  const width = x * scale - (text.length ? tracking : 0);

  // reference ink bbox relative to the left edge of the line (baseline coords)
  const asc = fonts.latin.ascent * scale;
  const desc = fonts.latin.descent * scale;
  const pad = bold / 2;
  let tx = xStart;
  if (opts.align === 'center') tx = xStart - width / 2;
  if (opts.align === 'right') tx = xStart - width;
  const ink = { x0: tx - pad, y0: baseline - asc - pad, x1: tx + width + pad, y1: baseline - desc + pad };

  const style = `fill="${opts.color ?? '#F5F3EE'}"` +
    (opts.opacity != null ? ` fill-opacity="${opts.opacity}"` : '') +
    (bold > 0 ? ` stroke="${opts.color ?? '#F5F3EE'}" stroke-width="${bold}" stroke-linejoin="round" stroke-linecap="round"` : '');
  const id = opts.id ? ` id="${opts.id}"` : '';
  const svg = `<g${id} transform="translate(${tx.toFixed(2)} 0)" ${style}>${glyphEls.join('')}</g>`;
  return { svg, width, x: tx, baseline, ink };
}

export function measure(text, size = 32, tracking = 0) {
  return typeLine(text, { size, tracking }).width;
}

if (process.argv[2]) {
  const reqs = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const out = reqs.map((r) => typeLine(r.text, r.opts || {}));
  console.log(JSON.stringify(out));
}
