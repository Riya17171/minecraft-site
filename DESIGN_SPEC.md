# Voxel-world personal website: design spec

Captured 2026-12-19 from two reference images. Nothing has been built yet; this is the brief to build from.

- `reference/ref-A-sunset-centered.png` (1672×941): sunset hero, centred title, "Hello World_", play button, name tag.
- `reference/ref-B-day-night-left.png` (1672×941): two stacked panels with the same scene at **sunset** (top) and **night** (bottom), with the text block left-aligned.
- `reference/a_*.png` and `reference/b_*.png`: zoomed crops of each UI element.

All measurements below are in pixels on the 1672 px wide reference. Scale them with `vw` or `clamp()`.

---

## 1. Concept

A full-screen hero for a personal portfolio, set in a cinematic voxel (block-built) landscape. The look is AI-rendered and painterly, with depth of field and bloom, not flat pixel art. The UI is pixel and monospace type in white, with frosted-glass "game menu" buttons on top. The mood is cozy and dreamy, like an evening outdoors.

**Confirmed by the user: one layout, two themes.** There is a single page layout. A **day/night toggle button** switches the theme between **day (sunset)** and **night**. The toggle changes the background scene and the theme colours. It never changes the layout: all text, buttons and positions stay exactly the same in both themes. Ref B's two panels show this: the same page with the toggle in each state.

---

## 2. The background scene (same composition in both themes)

Reading left to right:

| Element | Detail |
|---|---|
| Left frame | A huge voxel oak tree. Its trunk sits at the far left edge and its leaf canopy fills the top-left corner, overhanging the logo. |
| Sun (ref A) | A **square, blocky sun** behind the trees at upper-left-centre (~x395, y370). It is warm white (#FCF5D7) with a big soft peach and orange bloom. |
| Sun (ref B) | Sits low on the horizon at centre (~x850, y280) and reflects in the lake. |
| Midground left | A cozy two-storey **wooden cottage** with a dark shingled roof and warm glowing windows. It stands among trees on a hill, with a few more small glowing houses by the shore. |
| Centre | A **river or lake** winding from the foreground into the distance, reflecting the sky. In ref B there is a pier or bridge. |
| Right background | **Snow-capped mountains**, pink and lavender lit at sunset and blue-lit at night. Forested slopes below them. |
| Sky | Voxel cubic clouds that are pink and orange at sunset and dark navy at night. At night there are stars. |
| Right foreground | A **voxel girl** sitting on a grass-block cliff edge with her back to the viewer, looking at the lake. She has long dark-brown hair, a white t-shirt, dark shorts and a large dark backpack. |
| Next to her | A **glowing lantern** on a block (a warm orange light source) and a dirt/grass block pillar. |
| Right frame | A second tree trunk at the far right edge with leaves at top-right. |
| Foreground | Grass blocks covered in **flowers**: purple (most), yellow, white and orange. They are blurred, giving depth of field. |
| Night extras | Fireflies or glowing particles along the shore. Moonlight shimmers on the water. The windows and lantern still glow warm. |

The background must be clean art with no baked-in text. Plan: generate two matching plates (sunset and night) at ≥2560×1440 with **identical composition**, so the theme switch can crossfade. A stretch goal is to split them into parallax layers: sky, mountains, midground, the girl on her cliff, and the foreground flowers.

---

## 3. Colour palette (sampled from the images, then curated)

### Sunset / day
| Token | Hex | Where |
|---|---|---|
| sky-top | `#284690` | Deep royal blue at the very top |
| sky-upper | `#2F50A1` | |
| sky-mid | `#5B77C3` | Periwinkle |
| sky-violet | `#665A9A` / `#9E689E` | Mauve band (ref B) |
| horizon-pink | `#DC9E9C` | Near the sun |
| sun-halo | `#E6A394` → `#F6A55A` | Peach to orange bloom |
| sun-core | `#FCF5D7` | |
| cloud | `#7D73B8` / `#A7668C` | Lavender and pink voxel clouds |
| snow-shadow | `#6D73BC` | Lavender snow |
| lake | `#767EA3` | Reflection `#A94825` at sunset |
| warm-glow | `#E16F2A` → `#FFC46B` | Windows and lantern |
| leaf-dark / leaf-light | `#232416` / `#7FA83B` | |
| dirt | `#B16447` | Grass-block side |
| flower-purple | `#8E4FD0` | Shadowed `#52216F` |

### Night
| Token | Hex |
|---|---|
| night-sky-top | `#081338` |
| night-sky-mid | `#071642` |
| night-horizon | `#0E266D` |
| moon | `#F7F9FC`, with pale-blue blocky crater patches `#B9CCF0` |
| moon-halo | `#2348AC` |
| night-cloud | `#14256C` |
| night-lake | `#081740`, shimmer `#142F72` → `#6E8FE0` |
| night-leaf | `#091B34` (blue-tinted foliage) |
| warm-glow | Same warm orange `#FF9A3C`. The windows and lantern are the warm accents against the blue. |

The moon is a **square block moon** at top-centre (~x970 in the night panel). It is white with pale-blue blotchy pixel craters and a big soft blue glow.

### UI colours
| Token | Value |
|---|---|
| text | `#FFFFFF` |
| nav-inactive | `rgba(255,255,255,0.82)` |
| btn-fill | `rgba(60,60,55,0.55)` + `backdrop-filter: blur(6px)` (sampled ≈ `#57574E` over the scene) |
| btn-border | `rgba(210,205,200,0.6)`, 2 px (sampled ≈ `#7A7570`) |
| nametag-fill | `rgba(25,28,28,0.65)` (sampled ≈ `#363A38`) |
| play-fill | `rgba(255,255,255,0.12)` + blur |
| play-ring | `rgba(255,255,255,0.35)` |
| text-shadow | `0 2px 10px rgba(0,0,0,0.35)` for legibility on the busy art |

---

## 4. Typography

Two families:

1. **Pixel monospace** for the logo, big title, subtitle, "Hello World_" and the name tag. Use **Monocraft** (OFL, self-host from github.com/IdreesInc/Monocraft). It matches the glyphs closely: square monospace letters with notched pixel corners, and an "M" with a pixel step. Fallback: `"Pixelify Sans"` (Google Fonts).
2. **Humanist sans** for the nav, buttons, the italic tagline and "Enter world". Use **Noto Sans**: 400, 600 and 400 italic.

| Text | Font | Size @1672 | Weight / style | Notes |
|---|---|---|---|---|
| Logo "MINECRAFT" (top-left) | Pixel mono | ~22 px | Bold | Uppercase, white |
| Nav items | Noto Sans | ~16 px | HOME 600; others 400 | Uppercase, letter-spacing ~0.04em |
| Hero title | Pixel mono | ~120 px (cap height ≈ 88 px) | Bold | Uppercase, tight tracking |
| Subtitle "inspired personal website" | Pixel mono | ~36 px | Regular | Lowercase, letter-spacing ~0.1em |
| Tagline "with figma agent" | Noto Sans | ~26 px | Italic 400 | White ~90% |
| "Hello World_" | Pixel mono | ~96 px (cap ≈ 70 px), line-height ~85 px | Regular/Bold | Two lines; the trailing `_` is a cursor |
| Buttons | Noto Sans | ~19 px | 500 | Sentence case, with a → arrow |
| Name tag "reinesana" | Pixel/mono | ~22 px | Regular | Lowercase |
| "Enter world" | Noto Sans | ~20 px | 400 | Chevron ⌄ below it |

---

## 5. Components

### Header (both refs)
- Transparent and sitting over the image. No bar or background.
- Logo at left: 48 px, top ~38 px.
- Nav on the right: right padding ~50 px, gaps ~40 px. Items: **HOME** (active), ABOUT, PROJECTS, CONTACT.
- Active state: white, weight 600, with a **2–3 px white underline bar** the full width of the word, ~10 px below the baseline.
- Hover (to design): the underline grows from the centre, and the text goes to full white.

### Day/night toggle button (confirmed requirement)
- **Placement:** in the header, to the right of CONTACT and vertically centred with the nav. It is visible on every page and section.
- **Look:** a frosted-glass pill (~64×32), styled like the menu buttons: dark translucent fill, 2 px light-grey border, small radius. A square knob slides inside it and holds a **block sun icon** (day) or a **block moon icon** (night), drawn as pixel art to match the scene's square sun and moon.
- **What it changes when switched:**
  - Crossfades the background plate between sunset and night over ~1.2 s.
  - Swaps the sun for the moon, and adds stars and fireflies at night.
  - Swaps the theme CSS variables (`[data-theme="day"|"night"]`): sky tints, glow colours, and button and panel tint (slightly bluer glass at night).
  - Restyles the later sections (About, Projects, Contact) with the same theme colours.
- **What it never changes:** the layout, the text, or the positions of anything.
- **Behaviour:**
  - Day is the default on first visit, and the choice is remembered in `localStorage`.
  - It is keyboard-accessible: a `button` with `aria-pressed` and the label "Switch to night/day".
  - With `prefers-reduced-motion`, the theme swaps instantly instead of crossfading.

### Menu buttons (2×2 grid)
- Labels: **About Me →**, **My Projects →**, **Explore →**, **Contact →**.
- Size ~186×50 (ref A) or ~160×40 (ref B). Column gap ~12 px, row gap ~11 px.
- Style: a frosted dark-grey glass slab with a 2 px light-grey border and ~4 px radius. There is a faint inner top highlight, which is a nod to the stone game-menu buttons.
- Text is left-aligned (padding-left ~26 px). The arrow is right-aligned (padding-right ~24 px) as a thin → glyph.
- Hover (to design): the border brightens to white and the fill lightens a little. The arrow slides 4 px right, and the button lifts 1 px.

### Play button (ref A only)
- A circle ~108 px in diameter at screen centre (~x835, y470). It is frosted glass with a ~4 px translucent white ring and a solid white play triangle (~34 px).
- What it does is to be decided: play an ambient video loop of the scene and background music (calm piano), or open a showreel modal.

### Name tag (ref A only)
- A small dark translucent rectangle (~155×39, radius 3 px) with white monospace text. It floats just above the girl's head, like a player name plate in a voxel game.
- Replace "reinesana" with your own handle. It could bob slightly (floating animation).

### "Hello World_" (ref A only)
- Big two-line pixel text at the left (x≈133, from y≈435), above the buttons.
- The underscore is a **blinking cursor**: typewriter-type "Hello World" on load, then blink.

### Scroll cue
- "Enter world" centred at the bottom (y≈850), with a thin chevron-down below it.
- Gentle bounce animation. Clicking it scrolls to the About section.

---

## 6. Text placement: A or B (separate from day/night)

Day and night are **not** separate layouts. They are one layout plus the toggle (section 5). The only open layout question is where the hero text sits, because the two references place it differently:

**Layout A (ref A, centred):** the title, subtitle and tagline are centred at the top-centre (title spans x505–1215, y152–240; subtitle y262–292; tagline y≈330). The play button is at screen centre. "Hello World_" and the 2×2 buttons sit at the left (x133–519, buttons y641–750). The name tag is over the girl at the right, and "Enter world" is at the bottom centre.

**Layout B (ref B, left-aligned, the cleaner iteration):** one text block in the left ~40%, starting at x≈205:
- Title (x205–703)
- Subtitle under it (x202–617)
- Tagline indented and roughly centred under the subtitle (x308–492)
- 2×2 buttons below (x205–532)

There is no Hello World, play button or name tag. "Enter world" is at the bottom centre. Its sunset and night panels are the same page with the theme toggled.

---

## 7. Motion and interaction

These are implied by the design and are ours to build:
- **Day/night toggle** (confirmed): see section 5. Crossfade the plates, swap the sun and moon, and swap the theme variables, with the layout untouched.
- **Ambient life**:
  - Drifting voxel clouds (slow translateX).
  - Fireflies or pollen particles: warm dots at night, floating petals by day.
  - Lantern and window glow flicker.
  - Water shimmer.
  - Stars twinkle at night.
- **Parallax**: layers shift a little with the mouse and on scroll, if the background is split into layers.
- **Typewriter "Hello World_"** with a blinking cursor.
- **Load-in**: the title drops in block by block (pixel reveal), then the buttons stagger up.
- **Scroll cue** bounce. "Enter world" scrolls into the next sections.

---

## 8. Pages and sections beyond the hero (not in the references, to design to match)

The nav implies **About, Projects and Contact**. Ideas that keep to the voxel theme:
- About: a frosted "game panel" with a pixel-heading bio, skill "inventory slots" as icon tiles, and a short timeline.
- Projects: cards laid out like an inventory or chest grid. On hover a card lifts and shows a tooltip-style panel.
- Contact: a frosted panel form styled like the menu buttons, with a "Send" button in the same style.
- Use the same frosted-glass UI language and pixel headings throughout.

---

## 9. Placeholders to replace before going public

- **"MINECRAFT" wordmark** (logo and hero title): that is Mojang's trademark. A public personal site should use **your own name or handle** in the same pixel font, with "voxel-inspired" wording if you want the reference.
- **"reinesana"** (the original designer's handle): change it to your handle.
- **"with figma agent"** (the original designer's caption): change it to your own tagline.
- The background art must be newly generated, not cropped from the reference screenshots.

---

## 10. Suggested build stack

Next.js (App Router) + Tailwind + Framer Motion, self-hosted fonts, background plates as AVIF/WebP with a blur placeholder, deployed on Vercel. Optional: a small three.js or canvas layer for particles and fireflies.
