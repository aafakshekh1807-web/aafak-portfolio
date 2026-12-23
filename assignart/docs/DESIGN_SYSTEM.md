# Design system

**Idea:** the finished file is the product, so it is shown like one. A fan of realistic 3D files stands beside a quick price box, so a visitor can see a price and order from the first screen. Scrolling brings the blue file forward, takes it apart, writes a page and closes it again.

## Colour (`client/src/styles.css`)

| Name | Value | Use |
|---|---|---|
| ink | `#1d1d1f` | Text, dashboard sidebar |
| soft | `#636368` | Secondary text |
| white, wash, black | `#ffffff`, `#f5f5f7`, `#000000` | Section backgrounds |
| line | see the file | Thin borders |
| blue | `#1a4fe0` | The only action colour: buttons, links, progress |
| marigold, green, red | see the file | Status only, always with words next to them |

The other colours come from the file covers, one per service. Each service keeps its pale tint everywhere (`tintOf` in `components/ServiceGrid.tsx`).

## Type

Inter, self-hosted. Headings are semibold and tight, body text is regular. Kalam appears only as the handwriting on the 3D pages.

## Parts

- **Buttons** are pills. `Button`, `ButtonLink` in `components/ui.tsx`.
- **Tiles** are large rounded panels in wash or white.
- **Quick order** (`home/QuickOrder.tsx`): work, pages, price and Order in one box. The price comes from the server.
- **Tab bar** on phones: Home, Prices, Order, Track, Chat. It is hidden in the order form, where the total and Continue button take its place.
- **Order form**: four steps, Work, Details, Delivery, Confirm.
- **Fields** always have a visible label. Errors appear under the field in words.
- **Dialog, Notice, Toggle** in `components/ui.tsx` and `admin/kit.tsx`.

## Motion

- `home/Film.tsx` pins the first section and plays `scene/film.ts` by scroll position. It runs backwards too.
- As the homepage opens, the three files spread once and settle.
- `home/CityFilm.tsx` fills the screen with a 3D Jodhpur (`scene/city.ts`). Scrolling takes one order through its four steps, from morning to evening. Each step can also be picked. Without live 3D, `home/Journey.tsx` shows the same steps with pictures.
- `home/Perks.tsx` has four small moving models (`scene/perks.ts`), all drawn on one canvas. `home/Finale.tsx` lines the files up at the end (`scene/shelf.ts`).
- `Title` in `components/ui.tsx` lifts a heading word by word as it scrolls in.
- Cards stand up as they scroll in (`.stand`), and service covers lean towards the mouse. Both are plain CSS.
- The file in the price calculator can be dragged to turn it. In the calculator it gets thicker as pages are added.
- Page changes use the browser's own view transitions where supported.
- With "reduce motion" on, the film and the city become still pictures with the same words. Stills are also used with data saver on, without WebGL 2, or when the device has no graphics chip. Set `window.force3d = true` before the page loads to test 3D on such a machine.

## 3D (`client/src/scene`)

| File | Job |
|---|---|
| `file.ts` | Builds the file, and holds the cover colour and title for each service |
| `paper.ts` | Draws the covers and pages |
| `set.ts` | Camera, light, and drawing only when something changes |
| `film.ts` | Homepage positions, one list for wide screens and one for phones |
| `city.ts` | The model of Jodhpur. One number, `t` from 0 to 4, sets everything on screen |
| `viewer.ts`, `Stage.tsx` | The draggable file, and when to load or drop it |

There are no model downloads. If a device draws slowly, the scene lowers its sharpness, then turns shadows off. After changing a model or cover, run `scripts/render-stills.mjs` to update the pictures.

## Words

Short, plain sentences. Say what happens next. No claims we cannot prove: no invented student counts, ratings or reviews.

## Design references

The brief for this version was a premium product-launch style, like Apple's product pages. The style is the reference. No Apple picture, font, text or code is used.

| Reference | Status |
|---|---|
| GSAP | Used, for scroll and entrance motion |
| React Bits, 60fps, Landdding | Homepages viewed for the first version, as a comparison. Nothing taken. Most of the pictures on 60fps and Landdding did not load in the build environment |
| Modulify, Motionin, Footer.design, Trickle, MotionSites | Not viewed: not reachable from the build environment |
| shadcn/ui, Magic UI, Aceternity and the other component libraries in the brief | Not installed. The site needs about a dozen small parts, and building them kept one style and a smaller download |
