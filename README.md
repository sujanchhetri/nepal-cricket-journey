<div align="center">

# 🏏 The Rhinos' Journey · नेपाली क्रिकेटको यात्रा

**Nepal cricket, from 1946 to today, on one animated timeline. Every milestone has its own share card.**

[![Live site](https://img.shields.io/badge/live-sujanchhetri.github.io%2Fnepal--cricket--journey-dc143c?style=for-the-badge)](https://sujanchhetri.github.io/nepal-cricket-journey/)

![Rust](https://img.shields.io/badge/Rust-builder-000?logo=rust)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/hosted%20on-GitHub%20Pages-222?logo=github)
![Check](https://github.com/sujanchhetri/nepal-cricket-journey/actions/workflows/check.yml/badge.svg)
![Visitors](https://hits.sh/sujanchhetri.github.io/nepal-cricket-journey.svg?label=visitors&color=dc143c)

<img src="assets/preview-desktop.png" alt="The Rhinos' Journey on desktop" width="720">

</div>

## What's on it

- **20 milestones** spanning 1946 to 2026: the Cricket Association of Nepal's founding, ODI status, Kirtipur's crowds, Anjali Chand's 6 for 0, the 314-run T20I, Airee's six sixes, the West Indies series and the 2026 T20 World Cup.
- **Six filters** (Foundations, Big stage, Famous wins, World records, Women's cricket, Growth) that animate the timeline as they change.
- **A share card for every milestone.** It draws a 1080×1080 image in the browser that you can download, send through your phone's share sheet, or link straight to (`#m-airee-six-sixes`).
- **Player cards** for Airee, Kushal Malla, Rohit Paudel, Anjali Chand, Sandeep Lamichhane, Sompal Kami, Aasif Sheikh and Subash Khakurel, each linked to their milestones.
- **Night-stadium motion:** floodlight beams, an animated scoreboard, and a cricket ball that rolls down the pitch as you scroll. Everything respects `prefers-reduced-motion`.
- **Sources on every card.** Each milestone links to the report it came from.

<p align="center"><img src="assets/preview-mobile.png" alt="Mobile view" width="260"></p>

## How it's built

```
data/milestones.toml   ← every milestone: date, kind, headline stat, story, source
data/players.toml      ← players, linked to milestones by id
templates/page.html    ← page layout and styles
src/main.rs            ← Rust builder: validates the data and writes index.html
ts/*.ts                ← TypeScript: filters, scroll animation, share cards
assets/js/             ← compiled JavaScript (committed, served by Pages)
```

The Rust builder checks that milestones are in date order, that ids are unique, that every source is `https://`, and that each player links to a real milestone. If anything is wrong it stops with a clear message, so nothing broken gets published.

## Add a milestone

1. Add a `[[milestone]]` block to `data/milestones.toml` in date order:

   ```toml
   [[milestone]]
   id = "my-new-moment"
   date = "2026-12-01"          # YYYY, YYYY-MM or YYYY-MM-DD
   kind = "win"                  # foundation · debut · win · record · women · growth
   title = "What happened"
   stat = "100"
   stat_label = "what the number means"
   body = "A sentence or two of context."
   source = "ESPNcricinfo"
   source_url = "https://..."
   ```

2. Rebuild:

   ```bash
   npm ci && npm run build      # TypeScript → assets/js
   cargo run --release          # data + template → index.html
   ```

3. Commit `data/`, `index.html` and `assets/js/`. GitHub Actions runs `cargo run --release -- --check` and confirms the compiled JavaScript is up to date.

## Run locally

The page loads ES modules, so serve it rather than opening the file:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Contributing

Spotted a missing moment or a wrong date? Open an issue or a pull request with a source link. Women's cricket and domestic milestones are especially welcome.

## Credits

Built by [Sujan Chhetri](https://github.com/sujanchhetri) · [Najus Digital](https://najusdigital.com). Facts are drawn from the linked sources; this is a fan project and is not affiliated with the Cricket Association of Nepal or the ICC.

Licensed under [MIT](LICENSE).
