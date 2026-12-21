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

## Layout

| Path | What |
|---|---|
| `index.html` | Main page: logo, project carousel, about, contact |
| `about.html` | About me / CV: intro, skills, experience, education, other projects, contact |
| `projects/*.html` | One page per project |
| `css/style.css` | All styles |
| `js/site.js` | Carousel and gallery image viewer |
| `assets/logo.svg` | The logo, cropped to the wordmark with a transparent background (header and intro) |
| `assets/favicon.svg` | The logo on a black rounded square, for the browser tab |
| `assets/brand/` | The original logo file, untouched |
| `assets/img/<project>/` | Renders copied from each project's repo, resized to WebP |
| `assets/img/other/` | Images for the other projects on the About me page |

Placeholder text is marked with `<!-- PLACEHOLDER -->` comments in the HTML, and with a dashed
underline (`class="ph"`) where it shows on the page.

## Run it locally

```sh
python -m http.server 8123
```

Then open http://localhost:8123.

## Add a project

1. Put its renders in `assets/img/<name>/`.
2. Copy one of the pages in `projects/` and change the text and images.
3. In `index.html`, add an `<article class="slide">` to the carousel and a button to the tabs
   above it, in the same position.

## Style

Black and white only, taken from the logo: square corners, thick white strokes, thin grey
rules, and section titles in solid white bars (like the bar under the wordmark). Headings and
labels use Space Mono, body text uses Inter. The product renders are the only colour on the
page.

## Publish with GitHub Pages

In the repository's **Settings → Pages**, set the source to the `main` branch, root folder.

## Effects layer

An effects layer sits on top of the plain site, in `css/fx.css` and `js/fx.js` (first built on the `experimental` branch):
a boot screen on the first visit, an animated logo, a ridgeline field that reacts to the mouse, opt-in generated sound with an LED spectrum meter,
a custom cursor, scroll reveals, text scramble, marquees, counters, a carousel autoplay and page wipes.
It respects `prefers-reduced-motion`, and the plain site still works without JavaScript.

### Colour layer (experimental branch only)

`css/chroma.css` and `js/chroma.js` add colour on top of the effects layer. Each page has an accent colour
(microDAC lime, paraSustain orange, paraRoom cyan, About violet, home magenta), and on the home page it follows the carousel.
It adds a WebGL aurora behind the hero, coloured cursor sparks, holographic foil on images, TV colour bars on the About photo, and a hidden paranoia mode:
type "paranoia" on any page, or tap the big footer logo five times.
