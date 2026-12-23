# Montana Ave cinematic world

This folder is a separate experience from the root 2D demo. The live root pages are unchanged.

## Run locally

From the repository root:

```bash
python3 -m http.server 8080
```

Open [http://localhost:8080/world/](http://localhost:8080/world/).

The engine reads `../data.js` and the merch and album photographs in `../assets/`.

## Footage

Desktop and mobile clips and plates in `assets/cinematic/` are the photoreal filmed pass. Positions for doorways, the boutique rail, the record crate, and the Social Club seats are in `assets/cinematic/notes.json`.

On a phone, the street and The Social Club pan across the wide plates so every doorway and every seated person can be reached. The 9:16 crops cannot show the whole block or the whole table.

ElCamino, Duckman, and Loveboat Luciano are not seated in the Social Club plate. Their studio portraits are in `assets/cinematic/characters/`. They are not pasted into the filmed room, because a portrait overlay would read as a sticker rather than a person in the footage.

Boutique garments are the real merch, hung on the filmed rail in the photographed light. Pulling a piece brings the real garment forward and opens the official listing. Record-store sleeves use the real album covers, seated in the filmed crate.

## Reachable pages

- Consumer world: `world/index.html`
- World walkthrough with Benny as the protagonist: `world/walkthrough.html`
- Original executive walkthrough: `walkthrough.html`
- Label OS: `label-os.html`
