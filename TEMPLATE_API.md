# Photo booth template API

The app (in ``) is plain HTML + ES modules, no build step. A template is one JS object.
To add one: put a file in `templates/`, export the object, and add it to the list in
`templates/index.js`. Order in that list = order of the picker; the first one is the default.

## Output layouts (canvas pixels)

| layout | size        | photos                         | footer (caption area) |
|--------|-------------|--------------------------------|-----------------------|
| strip  | 600 x 1800  | 4 stacked, each 520 x ~386     | bottom 170 px         |
| grid   | 1200 x 1500 | 2 x 2, each 530 x ~593         | bottom 230 px         |

Margins: strip 40 px, grid 56 px. Gaps: 24 / 28 px. Every hook gets `L`:

```
L = { id: 'strip'|'grid', W, H, margin, gap,
      slots: [{x, y, w, h}, ...4],   // where photos go
      footer: {x, y, w, h},          // caption area under the photos
      u }                            // scale unit: 1 on the strip, 2 on the grid
```
Design in "units" (multiply sizes by `L.u`) so one template works for both layouts.

## Template object

```js
export default {
  id: 'snowy-night',            // unique, kebab-case
  name: 'Snowy Night',          // shown in the picker
  swatch: ['#0e2347', '#fff'],  // two colors for the picker chip
  photoRadius: 6,               // photo corner radius in units (optional)
  colors: { caption: '#fff', date: 'rgba(255,255,255,.8)', shadow: 'rgba(0,0,0,.5)' }, // optional
  fonts: { caption: '700 {size}px "Mountains of Christmas", serif',
           date: '600 {size}px "Fredoka", sans-serif' },                               // optional

  // All hooks optional. ctx state is saved/restored around each call.
  background(ctx, L, rng) {},           // fill the whole card
  beforePhoto(ctx, slot, i, L, rng) {}, // under each photo (border, mat, shadow)
  afterPhoto(ctx, slot, i, L, rng) {},  // over each photo (stickers, corner snow)
  overlay(ctx, L, rng) {},              // over everything, before the caption
  caption(ctx, L, text, dateText, rng) {} // replaces the default caption renderer
};
```

Draw order: white fill, background, then per photo (beforePhoto, photo clipped to
photoRadius, afterPhoto), overlay, caption.

`rng()` is a seeded random (0..1), so the preview and the saved file match.
Helpers in `templates/helpers.js`: `snowflake`, `star`, `dots`, `clipBorder`, `photoShadow`.
`drawDefaultCaption(ctx, L, template, text, dateText)` is exported from `js/compose.js`.

Rules: original artwork only (canvas drawing, or your own SVG/PNG drawn with drawImage once
loaded). No copyrighted characters or brand art. Keep afterPhoto decorations near the photo
edges so faces stay clear. Fonts: the page loads Google Fonts "Mountains of Christmas" and
"Fredoka"; to use another font, tell the app thread so it gets loaded in index.html.

Preview tool: `node tools/render-previews.mjs` writes PNGs of every template, both
layouts, to `previews/` (uses @napi-rs/canvas from /opt/node-tools).
