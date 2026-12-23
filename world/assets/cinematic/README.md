# Cinematic assets

The world engine loads every clip and plate from this folder through `manifest.json`.

Current files in `desktop/` and `mobile/` are **temporary stand-ins**. They are camera moves and crops of the existing scene photographs in `assets/scenes`. They are not the final photoreal filmed cutscenes.

## Swap in final footage

1. Drop desktop 16:9 files into `desktop/`.
2. Drop mobile 9:16 files into `mobile/`.
3. Keep the filenames listed in `manifest.json`, or update the paths in that file.
4. Set `"standIn": false` after the real plates and clips are in place.
5. Optional roles, when the asset pass delivers them:
   - `characters.<id>.closeup` and `characters.<id>.idle`
   - `interactions.garmentDrag` and `interactions.recordPull`

Expected roles:

- Opening: arrival, Benny steps out, walk down the block, settle into standing street view
- Street playable plate with three doorways
- Boutique interior with a clothing rack
- Record store interior with vinyl crates
- Social Club interior with Benny and the crew seated
- Transition clips from the street into each interior
- Idle loops of characters in the Social Club
- Character close-ups
- Optional interaction footage for dragging garments and pulling records

Desktop should be 16:9. Mobile should be 9:16. Compress video (H.264, faststart) and keep clips short enough to preload the next shot.
