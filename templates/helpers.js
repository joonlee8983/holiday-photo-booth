// Drawing helpers templates can import. All sizes are in canvas pixels.

export function snowflake(ctx, x, y, r, color = '#fff', lw = 2) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55); ctx.lineTo(-r * 0.25, -r * 0.8);
    ctx.moveTo(0, -r * 0.55); ctx.lineTo(r * 0.25, -r * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

export function star(ctx, x, y, r, color, points = 5, inner = 0.45) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 ? r * inner : r;
    const a = (Math.PI / points) * i - Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function dots(ctx, L, rng, { count = 80, color = '#fff', min = 1, max = 4 } = {}) {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    ctx.beginPath();
    ctx.arc(rng() * L.W, rng() * L.H, (min + rng() * (max - min)) * L.u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Border band around the whole card, clipped so it never covers the middle.
export function clipBorder(ctx, L, b) {
  ctx.beginPath();
  ctx.rect(0, 0, L.W, L.H);
  ctx.rect(b, b, L.W - 2 * b, L.H - 2 * b);
  ctx.clip('evenodd');
}

export function photoShadow(ctx, s, u, { color = 'rgba(0,0,0,0.35)', blur = 10, pad = 0, fill = '#fff', radius = 6 } = {}) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * u;
  ctx.shadowOffsetY = 3 * u;
  ctx.fillStyle = fill;
  const p = pad * u, r = radius * u;
  const x = s.x - p, y = s.y - p, w = s.w + 2 * p, h = s.h + 2 * p;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.fill();
  ctx.restore();
}
