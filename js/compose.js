// Composites captured photos into a finished strip or grid on a canvas.
// No DOM access at module level, so it also runs in Node (for previews/tests).

export const LAYOUTS = {
  strip: { id: 'strip', label: 'Strip', W: 600, H: 1800, cols: 1, rows: 4, margin: 40, gap: 24, footer: 170 },
  grid:  { id: 'grid',  label: 'Grid',  W: 1200, H: 1500, cols: 2, rows: 2, margin: 56, gap: 28, footer: 230 },
};


// Geometry handed to every template hook.
export function computeLayout(id) {
  const d = LAYOUTS[id] || LAYOUTS[String(id).split('-')[0]] || LAYOUTS.strip;
  const { W, H, cols, rows, margin: m, gap, footer } = d;
  const w = (W - 2 * m - (cols - 1) * gap) / cols;
  const h = (H - m - footer - (rows - 1) * gap) / rows;
  const slots = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      slots.push({ x: m + c * (w + gap), y: m + r * (h + gap), w, h });
    }
  }
  const photosBottom = m + rows * h + (rows - 1) * gap;
  return {
    id: d.id, W, H, slots, margin: m, gap,
    footer: { x: 0, y: photosBottom, w: W, h: H - photosBottom },
    u: W / 600,            // 1 design unit = 1px on the 600px-wide strip
    aspect: w / h,         // photo aspect, used for the live preview crop
  };
}

// Small seeded RNG so decorations look identical in every render.
export function makeRng(seed = 1) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function srcSize(img) {
  return {
    w: img.videoWidth || img.naturalWidth || img.width,
    h: img.videoHeight || img.naturalHeight || img.height,
  };
}

// Draw img to fill (x,y,w,h) like CSS object-fit: cover.
export function drawCover(ctx, img, x, y, w, h) {
  const s = srcSize(img);
  if (!s.w || !s.h) return;
  const scale = Math.max(w / s.w, h / s.h);
  const sw = w / scale, sh = h / scale;
  const sx = (s.w - sw) / 2, sy = (s.h - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function seedFor(id) {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function formatDate(d = new Date()) {
  const m = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()];
  return `${m} ${d.getDate()}, ${d.getFullYear()}`;
}

function fitFont(ctx, text, maxW, size, fontTpl) {
  let s = size;
  ctx.font = fontTpl.replace('{size}', s);
  while (s > 10 && ctx.measureText(text).width > maxW) {
    s -= 2;
    ctx.font = fontTpl.replace('{size}', s);
  }
  return s;
}

export const DEFAULT_FONTS = {
  caption: '700 {size}px "Mountains of Christmas", "Georgia", serif',
  date: '600 {size}px "Fredoka", "Helvetica Neue", Arial, sans-serif',
};

// Default caption: big title + small date, centered in the footer.
export function drawDefaultCaption(ctx, L, t, caption, dateText) {
  const f = { ...DEFAULT_FONTS, ...(t.fonts || {}) };
  const c = { caption: '#ffffff', date: 'rgba(255,255,255,0.85)', ...(t.colors || {}) };
  const { footer, u, W } = L;
  const big = (L.id === 'grid' ? 40 : 50) * u;     // caption size
  const small = (L.id === 'grid' ? 13 : 16) * u;   // date size
  const gap = 0.35 * big;
  const hasCap = !!(caption && caption.trim());
  const blockH = (hasCap ? big : 0) + (hasCap && dateText ? gap : 0) + (dateText ? small : 0);
  let y = footer.y + (footer.h - blockH) / 2;
  const cx = W / 2;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (c.shadow) { ctx.shadowColor = c.shadow; ctx.shadowBlur = 6 * u; ctx.shadowOffsetY = 2 * u; }
  if (hasCap) {
    const s = fitFont(ctx, caption, W - 2 * L.margin - 20 * u, Math.round(big), f.caption);
    ctx.fillStyle = c.caption;
    ctx.fillText(caption, cx, y + big / 2 + (big - s) * 0);
    y += big + gap;
  }
  if (dateText) {
    ctx.font = f.date.replace('{size}', Math.round(small));
    ctx.fillStyle = c.date;
    ctx.fillText(dateText.toUpperCase().split('').join('\u200A'), cx, y + small / 2);
  }
  ctx.restore();
}

// Photo for slot i: an explicit null means "not chosen yet" (draw a numbered placeholder);
// if there are fewer photos than slots, they repeat.
function photoFor(photos, i) {
  if (!photos.length) return null;
  if (i < photos.length) return photos[i];
  const real = photos.filter(Boolean);
  return real.length ? real[i % real.length] : null;
}
function placeholder(ctx, x, y, w, h, n) {
  ctx.fillStyle = '#3a2a2c';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `700 ${Math.round(Math.min(w, h) * 0.32)}px "Inter", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(n), x + w / 2, y + h / 2);
}

// Number of photo spots in a template/layout.
export function slotCount(t, layout) {
  if (t && t.kind === 'svg') {
    const g = t.layouts[layout] || Object.values(t.layouts)[0];
    return g.slots.length;
  }
  return computeLayout(layout).slots.length;
}

// Main entry. photos: array of canvas/ImageBitmap/HTMLImageElement (any length >= 1).
export function compose(canvas, opts) {
  if (opts.template && opts.template.kind === 'svg') return composeSvg(canvas, opts);
  const { photos, template, layout = 'strip', caption = '', dateText = '' } = opts;
  const L = computeLayout(layout);
  canvas.width = L.W;
  canvas.height = L.H;
  const ctx = canvas.getContext('2d');
  const t = template || {};
  const rng = makeRng(seedFor((t.id || 'x') + L.id));
  const radius = (t.photoRadius ?? 6) * L.u;

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, L.W, L.H);
  ctx.restore();

  const hook = (name, ...args) => {
    if (typeof t[name] === 'function') { ctx.save(); t[name](ctx, ...args); ctx.restore(); }
  };

  hook('background', L, rng);
  L.slots.forEach((s, i) => {
    hook('beforePhoto', s, i, L, rng);
    const img = photoFor(photos, i);
    ctx.save();
    roundRectPath(ctx, s.x, s.y, s.w, s.h, radius);
    ctx.clip();
    ctx.fillStyle = '#222';
    ctx.fillRect(s.x, s.y, s.w, s.h);
    if (img) drawCover(ctx, img, s.x, s.y, s.w, s.h);
    else placeholder(ctx, s.x, s.y, s.w, s.h, i + 1);
    ctx.restore();
    hook('afterPhoto', s, i, L, rng);
  });
  hook('overlay', L, rng);
  if (typeof t.caption === 'function') hook('caption', L, caption, dateText, rng);
  else drawDefaultCaption(ctx, L, t, caption, dateText);
  return canvas;
}

// Layouts a template can render ('strip-4', 'grid-4', 'grid-6', ...).
export function templateLayouts(t) {
  return t && t.kind === 'svg' ? Object.keys(t.layouts) : ['strip-4', 'grid-4'];
}

// Photo aspect for the live preview crop.
export function slotAspect(t, layout) {
  if (t && t.kind === 'svg') {
    const g = t.layouts[layout] || Object.values(t.layouts)[0];
    return g.slots[0].w / g.slots[0].h;
  }
  return computeLayout(layout).aspect;
}

// SVG-overlay templates (design track): photos in slots, then the overlay on top.
// opts.overlay must be a loaded image of the (personalized) SVG.
function composeSvg(canvas, { photos, template, layout, overlay }) {
  const g = template.layouts[layout] || Object.values(template.layouts)[0];
  canvas.width = g.W;
  canvas.height = g.H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, g.W, g.H);
  g.slots.forEach((s, i) => {
    const img = photoFor(photos, i);
    ctx.save();
    // optional slot settings: rotate (degrees clockwise about the centre), shape 'circle'
    ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
    if (s.rotate) ctx.rotate((s.rotate * Math.PI) / 180);
    ctx.beginPath();
    if (s.shape === 'circle') ctx.arc(0, 0, Math.min(s.w, s.h) / 2, 0, Math.PI * 2);
    else ctx.rect(-s.w / 2, -s.h / 2, s.w, s.h);
    ctx.clip();
    ctx.fillStyle = '#222'; ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
    if (img) drawCover(ctx, img, -s.w / 2, -s.h / 2, s.w, s.h);
    else placeholder(ctx, -s.w / 2, -s.h / 2, s.w, s.h, i + 1);
    ctx.restore();
  });
  if (overlay) ctx.drawImage(overlay, 0, 0, g.W, g.H);
  return canvas;
}

// Button label for a layout key.
export function layoutLabel(key) {
  const [shape, n] = String(key).split('-');
  return `${n} photos · ${shape === 'strip' ? 'strip' : 'card'}`;
}
