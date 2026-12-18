# Holiday Photo Booth

A Christmas photo booth that runs in the phone's browser. Pick a frame (4-photo strips and cards,
or 6-photo 2x3 cards), strike that many poses back to back (3-2-1 countdown with a flash), reshoot
any you don't like, tap your photos in the order you want while the frame fills in live, then edit
the caption and save to Photos or share.

- Plain HTML + ES modules, no build step. Deploys as a static site (Vercel: framework "Other", no build command).
- Photos never leave the device: everything is drawn on a canvas in the browser.
- Needs HTTPS for the camera. If the camera can't open (in-app browsers), people can pick photos from their phone instead.
- Frames: SVG overlays in `design/` (see `design/templates.json`); text-free JS templates in `templates/` are the fallback.
- `?preview` in the URL also shows frames marked dropped, rejected or draft in `design/templates.json`.
- `?demo` in the URL swaps the camera for a fake moving picture, for testing on a computer.

Tools (Node, need `@napi-rs/canvas`): `tools/render-design.mjs` renders every frame with sample photos to `previews/`.
