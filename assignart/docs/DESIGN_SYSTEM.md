# Design system

**Idea:** Jodhpur, the Blue City, built out of stationery. The fort stands on a hill of books with pencil towers and eraser battlements. Houses are stacked books with arched doors. The clock tower shows the real time, clouds are crumpled paper and the ground is a ruled page. It says "study work" and "Jodhpur" without a stock photo.

## Colour (`client/src/styles.css`)

| Name | Value | Use |
|---|---|---|
| ink | `#0b1b4d` | Text, footer, dashboard sidebar |
| blue | `#1f5eff` | Main action, links |
| sky | `#7db7ff` | Page tops, order tracking |
| marigold | `#ffb21a` | Highlights, action on blue |
| pink, green | `#ff6f97`, `#2ccf97` | Section colours |
| wash, pale, line | `#edf4ff`, `#cfe5ff`, `#d3dff5` | Backgrounds and borders |
| soft | `#46537f` | Secondary text |

Status always has words next to the colour. Pale text is not used on blue because it misses the 4.5:1 contrast target.

## Type

Anek Latin, an Indian type family, self-hosted. One variable font does every job: headings are wide and heavy, body text is regular width.

## Parts

- **Buttons** are keyboard keys: a face, a darker edge, and a real press. `Button`, `ButtonLink` in `components/ui.tsx`.
- **Tiles** are white cards with a 2 px line.
- **Fields** always have a visible label. Errors appear under the field in words.
- **Dialog, Notice, Toggle** in `components/ui.tsx` and `admin/kit.tsx`.

## Motion

- The homepage scroll moves the camera through the city from morning to evening.
- Buttons press, route lines draw, the paper plane follows the order's progress, confetti marks a placed order.
- Page changes use the browser's own view transitions where supported.
- With "reduce motion" on, the 3D is replaced by a still image and scroll effects are off. The still is also used with data saver on or without WebGL 2.

## 3D

Everything is built in code in `scene/kit.ts`. There are no model downloads. Pixel density is capped at 1.75, and drawing stops when the scene is off screen or the tab is hidden. If you change a model, run `scripts/render-stills.mjs` to update the still images.

## Words

Short, plain sentences. Say what happens next. No claims we cannot prove: no invented student counts, ratings or reviews.

## Design references

The look is original. No layout, artwork or component was copied from a reference site.

| Reference | Status |
|---|---|
| GSAP | Used, for scroll and entrance motion |
| React Bits, 60fps, Landdding | Homepages viewed after the design was built, as a comparison. Nothing taken. Most of the pictures on 60fps and Landdding did not load in the build environment |
| Modulify, Motionin, Footer.design, Trickle, MotionSites | Not viewed: not reachable from the build environment |
| shadcn/ui, Magic UI, Aceternity and the other component libraries in the brief | Not installed. The site needs about a dozen small parts, and building them kept one style and a smaller download |
