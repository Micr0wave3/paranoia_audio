# paranoia audio

The showcase website for paranoia audio's open-source audio hardware. It's a plain static site
(HTML, CSS and a little JavaScript, no build step).

| Project | Repository |
|---|---|
| microDAC Zver Edition: MagSafe-sized USB-C DAC | [Micr0wave3/microDAC_Zver_Edition](https://github.com/Micr0wave3/microDAC_Zver_Edition) |
| paraSustain: guitar sustainer | [Micr0wave3/paraSustain](https://github.com/Micr0wave3/paraSustain) |
| paraRoom: room-correction box | [Micr0wave3/paraRoom](https://github.com/Micr0wave3/paraRoom) |
| paraPortaGuitar: USB-C guitar interface for phones | [Micr0wave3/paraPortaGuitar](https://github.com/Micr0wave3/paraPortaGuitar) |
| paraIntercom: Wi-Fi push-to-talk intercom | [Micr0wave3/paraIntercom](https://github.com/Micr0wave3/paraIntercom) |

## This branch: Frutiger Aero

`frutiger-aero` ignores the house style on purpose. `main` and `experimental` keep the original designs.

| Path | What |
|---|---|
| `index.html` | Desktop: hero with gadgets, cover flow, paraDefender, paraPlayer, about, contact |
| `about.html` | About me / CV |
| `projects/*.html` | One page per project, each with its own scenery and its own list of threats |
| `css/aero.css` | All styles: glass windows, gel buttons, taskbar |
| `js/scene.js` | The scenery (WebGL sky, hills, water and sea floor) plus bubbles and fish |
| `js/aero.js` | The desktop: windows, start menu, cover flow, scanner, music, messenger |
| `assets/icons.svg` | Icon sprite |
| `assets/img/` | Renders copied from each project's repo, resized to WebP |

- **Scenery:** each page picks one with `data-scene` on `<html>` (`day`, `lagoon`, `sunset`, `aurora`). A visitor's choice in the start menu overrides it.
- **Sound:** generated in the browser, and silent until the visitor asks for it.
- **Slow machines:** the scenery runs at 30 fps and drops to a lighter mode when frames take too long. It holds still with `prefers-reduced-motion`.
- **paraDefender:** the jokes about other products are in the HTML as `<article class="threat">`. The same text is on `index.html` and on the matching project page, so change both. Prices and product facts were checked in December 2026 and will go stale.

### Secrets (spoilers)

`js/secrets.js` hides five. The visitor's score is kept in their browser, and finding them all changes the sticker on the home page.

| Secret | How |
|---|---|
| Paranoia mode | Type `paranoia`, or tap the big logo five times. Do it again, or press Esc, to stop |
| Dongle storm | Konami code, type `dongle`, or tap the orange sticker five times |
| Donglesweeper | Type `minesweeper` |
| Jack, your assistant | Type `help` |
| The blue screen | Close every window on a page |

The words also work in the start menu search, which is the way in on phones.

Placeholder text is marked with `<!-- PLACEHOLDER -->` comments in the HTML.

## Run it locally

```sh
python -m http.server 8123
```

Then open http://localhost:8123. The icons need a server, so opening the files directly won't show them.
