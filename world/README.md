# Montana Ave cinematic world

This folder is a separate experience from the root 2D demo. The live root pages are unchanged.

## Run locally

From the repository root:

```bash
python3 -m http.server 8080
```

Open [http://localhost:8080/world/](http://localhost:8080/world/).

The engine reads the roster and album data, and the album covers in `assets/albums/`.

## Footage

Desktop and mobile clips and plates in `assets/cinematic/` are the photoreal filmed pass. Positions for doorways, the boutique rail, the record crate, and the Social Club seats are in `assets/cinematic/notes.json`.

On a phone, the street and The Social Club pan across the wide plates so every doorway and every seated person can be reached. The 9:16 crops cannot show the whole block or the whole table.

In The Social Club, drag sideways to turn from Benny at the head of the table to the side corner, where ElCamino, Duckman, and Loveboat Luciano are sitting. Drag back to return to Benny. Approach a person to open Instagram or Spotify.

Inside a room, Back to Montana Ave returns to the street. Escape and a downward pull from the top do the same. The hairline room links, and the BSF menu, move between Montana Ave, the Boutique, the Record Store, the Social Club, and the Walkthrough.

Cutscenes and doorway clips hand off on two video buffers, so the next clip fades in only after its first frame is painted. The Social Club idle is a forward loop: smoke rises, and the glass reach does not play backward.

Boutique garments are the photographed pieces on wooden hangers, hung on the filmed rail. Drag a piece along the rail and pull it forward. The red Carnicero hoodie plays the filmed slide, then the piece hangs forward from the rail. Record-store sleeves use the real album covers, seated in the filmed crate.

## Reachable pages

- Consumer world: `world/index.html`
- World walkthrough with Benny as the protagonist: `world/walkthrough.html`
- Original executive walkthrough: `walkthrough.html`
- Label OS: `label-os.html`
