# Cinematic assets

The world engine loads every clip and plate from this folder through `manifest.json`.

`standIn` is false. Desktop files are 1280x720. Mobile clips are 720x1280. Some mobile plates are the matching 9:16 crops.

`notes.json` stores normalized `[x0, y0, x1, y1]` boxes and `[x, y]` points. The manifest copies the hit areas the engine uses.

Mobile street and Social Club playback use the wide desktop plate and idle loop, because the 9:16 crops leave doorways and seated people off screen.

Character portraits live in `characters/`. Seated people are already in the Social Club footage. ElCamino, Duckman, and Loveboat Luciano are not in that plate and are not composited into it.

Rack overlays in `rack/` hang the real Benny garments on the photographed boutique rail. The engine draws those overlays in the filmed light, then brings the real merch photograph forward when a piece is pulled.
