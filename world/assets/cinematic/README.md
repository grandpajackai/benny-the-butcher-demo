# Cinematic assets

The world engine loads every clip and plate from this folder through `manifest.json`.

`standIn` is false. Desktop files are 1280x720. Mobile clips are 720x1280. Some mobile plates are the matching 9:16 crops.

`notes.json` stores normalized `[x0, y0, x1, y1]` boxes and `[x, y]` points. The manifest copies the hit areas the engine uses.

Mobile street and Social Club playback use the wide desktop plate and idle loop, because the 9:16 crops leave doorways and seated people off screen.

Character portraits live in `characters/`. The head-of-table plate seats Benny with Fuego Base, Sule, Flames Dot Malik, Heem B$F, OT the Real, and Rick Hyde. The side view in `social-club-side.jpg`, reached by `club-turn-to-side.mp4`, seats ElCamino, Duckman, and Loveboat Luciano. `club-turn-to-head.mp4` is that turn played back to the head of the table.

`merch-hanging/` holds the photographed garments on wooden hangers. The engine hangs those on the boutique rail. The boutique stills and idle loops show the empty chrome rack and brick wall, so the filmed coats do not show between the hung pieces. Pulling a garment forward inspects that photographed piece on the same rack.

`social-club-idle.mp4` is the forward half of the filmed take, with a short crossfade at the loop seam. The second half of the original file was the same motion in reverse. `transition-*-exit.mp4` is the matching doorway clip played back out to the street.
