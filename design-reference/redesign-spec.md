# olivialund-site redesign — implementation spec

You are redesigning an existing personal website. The repo is already cloned locally (`olivialund-site`) and deploys to Netlify from `main`. Work within the existing Svelte/Vite ecosystem — do not migrate frameworks, do not add a meta-framework, do not restructure the build or deploy pipeline.

## 0. Reference images

Four mocks live in `design-reference/` at the repo root (absolute path on Olivia's machine: `C:\Users\olund\Workspace\olivialund-site\design-reference\`):

| File | Shows |
|---|---|
| `design-reference/home-light-mock.png` | Landing page orrery, light mode |
| `design-reference/home-dark-mock.png` | Landing page orrery, dark mode |
| `design-reference/vagueness-popup-mock.png` | Popup modal for the orb, including the × |
| `design-reference/groundzero-popup-mock.png` | Popup modal for the star |

Read all four before writing any code.

**Where a mock and this document disagree, this document wins.** Known deliberate divergences:

- The mocks show a nav item labeled `menu`. The correct nav is `Home  Projects  Links` (§2).
- `home-dark-mock.png` uses a pure-black background. The correct dark background is `#161616` (§1).
- The mocks are lightly annotated; nothing in parentheses is content.

There are intentionally **no mocks for the Projects or Links pages.** The older mocks of those pages show tag chips, filter/sort controls, a wrong date, and a wrong link order — all of which contradict §3 and §4. Build those two pages from the text spec only.

## 0.1 Discovery first (do this before writing any code)

1. Read the repo structure. Determine whether this is SvelteKit or plain Vite + Svelte, how routing works, and where static assets live (`static/` for SvelteKit, `public/` for Vite). Every path below written as `/blue-green-orb.png` means "the static-assets URL for that file" — resolve it against what the repo actually uses.
2. Confirm these two assets exist: `blue-green-orb.png` and `star-comet.png` in the static assets folder. If either is missing, stop and report — do not substitute placeholder art.
3. Identify how dark/light mode currently works (toggle component, `prefers-color-scheme`, or nothing). Preserve the existing mechanism if one exists; if none exists, implement `prefers-color-scheme` only — do not build a toggle.
4. Note existing pages/routes so nothing is orphaned when the nav changes.

## 1. Global styles

- **Font:** Times New Roman everywhere. Stack: `font-family: "Times New Roman", Times, Georgia, serif;`. Do not self-host a webfont; the system stack is acceptable. Remove any existing webfont imports (Google Fonts links, `@font-face`, font packages) so nothing overrides it.
- **Backgrounds:** solid colors only. Remove all gradients.
  - Light mode: background `#FAFAF8` (near-white), text `#111111`.
  - Dark mode: background `#161616` (dark dark grey, not pure black), text `#F2F2F0`.
- **Accent palette:** define accents as CSS custom properties in one place, using OKLCH so lightness/chroma are uniform and only hue varies. Base set (used later for tags; define now):
  - Dark mode accents: `oklch(0.85 0.10 H)` for H = 160 (green), 250 (blue), 330 (pink).
  - Light mode accents: `oklch(0.55 0.12 H)`, same hues.
  - No other ad-hoc colors anywhere in the site. If an existing component uses a one-off color, migrate it to the nearest variable.
- **Favicons:** remove all favicon `<link>` tags and delete the favicon asset files. Add a single transparent 1×1 `favicon.ico` (or an inline empty SVG data-URI link) so browsers don't log 404s. No apple-touch-icons, no manifest icons.
- **Social links:** remove every social-media link/icon from the top nav and from any footer. They exist only on the Links page. If removing them leaves an empty footer component, delete the footer entirely.

## 2. Navigation

Top bar, all pages:
- Top-left: `Olivia Lund` — plain text, links to `/`.
- Top-right: `Home  Projects  Links` in that order, linking to `/`, `/projects`, `/links`.
- Same serif, no underline on nav items except on hover. No hamburger unless the existing site already has responsive nav; if items don't fit on a ~375px viewport, let them wrap or shrink slightly rather than adding a menu system.
- Remove any nav item called "menu" from the old design.

## 3. Links page (`/links`)

Heading `Links`, then a plain vertical list of underlined text links, in exactly this order, each opening in a new tab (`target="_blank" rel="noopener noreferrer"`):

1. LinkedIn → https://www.linkedin.com/in/olivialund13/
2. Substack → https://olivialund.substack.com/
3. Instagram → https://www.instagram.com/_olivialund
4. Spotify → https://open.spotify.com/user/lundi_?si=4760bbcb754445d5
5. Goodreads → https://www.goodreads.com/olund
6. Strava → https://www.strava.com/athletes/lund_olivia

Lowercase display labels (`linkedin`, `substack`, …) to match the existing mock's style. No icons.

## 4. Projects page (`/projects`)

- Heading `Projects`.
- No filters, no sort controls, no tag chips yet. Do not build hidden/commented scaffolding for them either — keep the page minimal; tags come in a later pass.
- Each row: project title (underlined link) + date to its right.
- Date format `July 6, 2026`. Dates rendered at reduced opacity: `opacity: 0.55` (fine to tune ±0.1 for contrast, but keep AA contrast against the background).
- Content: **only published pieces.** Right now that is:
  - `Colors are vague` — July 6, 2026 — linking to the existing vagueness piece's route.
  - Do NOT carry over the unpublished/future-dated entries from the old mock (Musical genres, Summer travels, Unlearning is hard, Modeling gallery). A public index should not list things that don't exist yet.
- Store project entries as a data array (title, date ISO string, href, and a `slug`), not hardcoded markup — the orrery (below) will reference the same data.

## 5. Home page orrery (`/`)

Replace the current home page body with an "orrery": a full-viewport (minus nav) scene where milestone objects orbit around a central text block.

### Center text
Centered in the viewport:

> Welcome to my world.
> See what I've been
> working on here.

`here` is an underlined link to `/projects`. The text is the center of the orbital system — there is no sun graphic. Text must remain selectable and clickable; orbiting objects render behind it or around it, never intercepting pointer events over the text (use `pointer-events` carefully: the canvas/SVG layer should be `pointer-events: none` except on the objects themselves).

### Objects (initial two)

Define objects in a single config array so future milestones are one-entry additions:

```js
const objects = [
  {
    slug: "ground-zero",
    label: "Ground Zero",
    img: "/star-comet.png",
    epoch: "2026-06-29",       // milestone date
    a: 0.38,                   // semi-major axis, fraction of min(vw,vh)
    e: 0.35,                   // comet: visibly eccentric
    omega: 210 * Math.PI/180,  // argument of periapsis, radians
    T: 75,                     // orbital period, seconds
    size: 34,                  // rendered px at 1x, scale on small screens
  },
  {
    slug: "vagueness",
    label: "Vagueness",
    img: "/blue-green-orb.png",
    epoch: "2026-07-06",
    a: 0.24,
    e: 0.18,
    omega: 40 * Math.PI/180,
    T: 45,
    size: 30,
  },
];
```

Treat `a`, `omega`, `T`, `size` as tunable — eyeball against the layout and adjust so paths don't collide with the center text at periapsis. `e` and `epoch` are content, not style; don't change them.

### Orbit math (closed-form Kepler — do NOT write a physics/N-body simulation)

Per animation frame, for each object:

1. `t = (Date.now() - Date.parse(epoch)) / 1000` — real-clock seconds since the milestone. Positions are a deterministic function of the actual current time; no random seeds, no stored state.
2. Mean anomaly: `M = 2π * (t / T) % 2π`
3. Solve Kepler's equation `M = E − e·sin(E)` for eccentric anomaly `E` with Newton–Raphson, `E₀ = M`, iterate `E ← E − (E − e·sinE − M)/(1 − e·cosE)` — 4 iterations is plenty at these eccentricities.
4. `r = a(1 − e·cos E)`
5. True anomaly: `ν = 2·atan2(√(1+e)·sin(E/2), √(1−e)·cos(E/2))`
6. Position relative to center: `x = r·cos(ν+ω)`, `y = r·sin(ν+ω)` (center = focus of the ellipse, i.e. the text block).

Render with a single `requestAnimationFrame` loop updating CSS transforms on absolutely-positioned `<img>`/`<button>` elements, or draw in one SVG — implementer's choice, but the objects themselves must be real focusable elements (buttons), not canvas pixels, for accessibility and the click behavior below.

Behind each object, draw a **trailing arc** — the path segment the object has just traversed, fading to transparent at the tail end, in a color derived from the object itself (teal for the orb, purple for the star). Roughly 25–40° of arc. Do **not** draw the full closed orbital ellipse; the mocks show trails, not complete orbit rings, and the trail alone communicates direction and motion.

### Motion hygiene (required)

- Pause the rAF loop on `document.visibilitychange` (hidden) and resume on visible.
- Respect `prefers-reduced-motion: reduce`: freeze objects at their current computed position (still clickable), no animation.
- No layout thrash: transforms only, no top/left animation.

### Hover + click behavior

- **Desktop hover:** tooltip near the object with its `label` ("Vagueness" / "Ground Zero"). Small serif text, theme-appropriate background, no delay gimmicks.
- **Click (all devices):** opens a modal popup. On touch devices, tap goes straight to the modal — no tooltip step.
- **Modal layout** — see `design-reference/vagueness-popup-mock.png` and `design-reference/groundzero-popup-mock.png`. Match them.
  - Card centered over a dimmed backdrop. The card uses the **page background color for the current theme** — near-white `#FAFAF8` with black text in light mode, `#1E1E1E` (slightly lifted off the page background) with near-white text in dark mode. Not a dark card in light mode.
  - Generously rounded corners (~24px radius) and a soft, wide, low-opacity drop shadow. Landscape proportions, roughly 16:9; max-width ~760px, width ~90vw.
  - Left ~35–40% of the card: the object's PNG, centered vertically, rotating slowly and continuously (CSS `animation: spin 24s linear infinite`). Applies to both the orb and the star. Honor `prefers-reduced-motion` by disabling the spin.
  - Right column, left-aligned: title (the `label`) in large bold serif; date line directly beneath at `opacity: 0.5`; a blank line; then the body text.
  - Upper-right corner of the card: an `×` close button (this is an addition relative to the mocks — they have no close button; add one). Plain serif glyph, no circle or chrome around it.
  - Close on: × click, backdrop click, and `Escape`. Trap focus inside the modal while open; return focus to the originating object on close. `role="dialog"` `aria-modal="true"` `aria-labelledby` the title.
- **Modal content** comes from the same config array (`title`, `date`, `body`). There is **no link/CTA in the popup** — do not add one.
  - **The literal placeholder body text for both objects is:**

    ```
    Explanatory text will go here
                  ·
                  ·
                  ·
                  ·
    to here
    ```

    i.e. the line `Explanatory text will go here`, four centered interpuncts on their own lines, then the line `to here`. Ship exactly this for both objects. Olivia replaces it later.
  - **The `(50% opacity)` visible in the reference images is an annotation, not content.** Render only `July 6, 2026` / `June 29, 2026` at 50% opacity. Do not print the words "50% opacity".

## 6. What NOT to do

- No new dependencies for the orrery, tooltip, or modal (no three.js, no UI libraries). Plain Svelte + CSS.
- No link, button, or call-to-action inside the popup beyond the × close control.
- No physics engine, no gravity simulation.
- No filter/sort/tag UI on Projects.
- No favicon set, no social icons in nav/footer.
- Don't touch the vagueness piece's own page/content.
- Don't change the Netlify config or build commands.

## 7. Acceptance checklist

- [ ] Every page renders in Times New Roman with solid backgrounds in both modes.
- [ ] Nav shows `Olivia Lund` left; `Home Projects Links` right; nothing else.
- [ ] Links page shows the six links in the specified order, opening in new tabs.
- [ ] Projects page shows only `Colors are vague — July 6, 2026`, date at reduced opacity.
- [ ] Home shows center text with working `here` link; two objects orbiting on visible faint elliptical paths; both complete a full orbit in under ~80s.
- [ ] Reloading the page at a different time shows the objects at different positions (real-clock driven), with no randomness in code.
- [ ] Hover tooltips on desktop; click/tap opens the modal; modal matches the reference images, closes via ×, backdrop, and Escape; focus is trapped and restored.
- [ ] Popup card follows the theme (near-white in light mode), image spins on the left, date at 50% opacity, literal placeholder body text, no CTA link, and the string "50% opacity" appears nowhere on screen.
- [ ] `prefers-reduced-motion` freezes all motion; tab-hidden pauses the loop.
- [ ] No console errors, no 404s (including favicon), Lighthouse accessibility ≥ 95 on all three pages.
- [ ] `npm run build` succeeds; preview locally before committing.
