// Loads SVG-overlay templates from the design track (design/templates.json, v1):
// photos are drawn into slots, then a full-size SVG with transparent holes goes on top.
// The first <text> in the SVG is the title (replaced by the user's caption),
// the second is the subtitle (kept as designed).

// Layout key = shape + photo count, e.g. 'strip-4', 'grid-4', 'grid-6'.
// Tall 2x6 cards count as 'strip', everything else as 'grid'.
function layoutGroup(geo) {
  return `${geo.height / geo.width >= 2 ? 'strip' : 'grid'}-${geo.slots.length}`;
}
// Joon approved the picked frames and the five new options (Dec 18). Anything marked
// dropped/rejected/draft stays hidden unless ?preview is in the URL.
const HIDDEN = ['dropped', 'rejected', 'draft'];
function visible(t, showAll) { return showAll || !HIDDEN.includes(t.status); }

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
  return m ? m[1] : null;
}
function setAttr(tag, name, value) {
  const re = new RegExp(`\\s${name}="[^"]*"`);
  if (value == null) return tag.replace(re, '');
  return re.test(tag) ? tag.replace(re, ` ${name}="${value}"`) : tag.replace(/^<text/, `<text ${name}="${value}"`);
}

// Turns the design JSON into template objects the compositor understands.
export function templatesFromDesign(json, baseUrl, { showAll = false } = {}) {
  const byId = new Map();
  for (const t of json.templates || []) {
    const geo = json.layouts && json.layouts[t.layout];
    if (!geo || !visible(t, showAll)) continue;
    const layoutKey = layoutGroup(geo);
    let tpl = byId.get(t.id);
    if (!tpl) {
      tpl = {
        id: t.id,
        name: t.name,
        status: t.status || 'picked',
        kind: 'svg',
        description: t.description || '',
        defaultCaption: (t.default_text && t.default_text.title) || 'Merry Christmas',
        swatch: t.swatch || null,
        layouts: {},
      };
      byId.set(t.id, tpl);
    }
    tpl.layouts[layoutKey] = {
      W: geo.width, H: geo.height, slots: geo.slots, caption: geo.caption,
      url: new URL(t.overlay, baseUrl).href,
      svgText: null,
    };
  }
  return [...byId.values()];
}

// Replace the title text with the caption, shrinking it to fit the designer's width.
export function personalizeSvg(svg, caption, measure) {
  let n = 0;
  return svg.replace(/(<text\b[^>]*>)([\s\S]*?)(<\/text>)/g, (all, open, body, close) => {
    n++;
    if (n !== 1 || caption == null) return all;
    const text = caption.trim();
    let tag = open;
    const designedWidth = parseFloat(attr(open, 'textLength')) || null;
    tag = setAttr(tag, 'textLength', null);
    tag = setAttr(tag, 'lengthAdjust', null);
    if (measure && designedWidth && text) {
      const size = parseFloat(attr(open, 'font-size')) || 40;
      const font = `${attr(open, 'font-style') || 'normal'} ${attr(open, 'font-weight') || 'normal'} ${size}px ${(attr(open, 'font-family') || 'serif').replace(/&apos;|&#39;/g, "'")}`;
      const w = measure(text, font);
      const maxW = Math.max(designedWidth * 1.05, 1);
      if (w > maxW) tag = setAttr(tag, 'font-size', (size * maxW / w).toFixed(1));
    }
    return tag + esc(text) + close;
  });
}

// Swatch colors for the picker: first two distinct fills in the SVG.
export function guessSwatch(svg) {
  const fills = [...svg.matchAll(/fill="(#[0-9a-fA-F]{3,8})"/g)].map((m) => m[1].toUpperCase());
  const uniq = [...new Set(fills)];
  return [uniq[0] || '#b3132b', uniq.find((c) => c !== uniq[0] && c !== '#FFFFFF') || '#ffffff'];
}
