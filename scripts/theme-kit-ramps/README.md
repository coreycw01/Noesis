# Theme-kit stage ramps

Generates the seven loop-stage hues for each video theme kit look, and the two
prototype pages that show them.

```
node scripts/theme-kit-ramps/build.cjs    # solve the ramps -> ramps.json
node scripts/theme-kit-ramps/emit.cjs     # -> prototypes/theme-kit-stage-ramps.css
node scripts/theme-kit-ramps/page.cjs     # -> prototypes/theme-kit-stage-ramps.html
node scripts/theme-kit-ramps/mockup.cjs   # -> prototypes/theme-kit-workspace-mockup.html
node scripts/theme-kit-ramps/emit-app.cjs # -> src/app/theme-kit.css  (the shipped theme)
```

`emit-app.cjs` is the only one that writes into `src/`. It builds the
"Noesis Study" pair the app can opt into: Paper Study in light, Thinking Room
in dark. Turn it on in Settings -> Appearance -> Theme kit.

`color.cjs` holds sRGB/OKLCH/CIE Lab conversion, WCAG contrast and CIEDE2000;
no dependencies. `pages.cjs` holds the four looks and the six mocked screens.

Hue anchors live in `build.cjs` under `PLANS`. Each stage either locks onto a
kit colour (`lockHex`) or takes a hue and chroma; lightness is always solved,
never typed, so every hue clears 4.5:1 against its own surface.

Source palettes: `coreycw01/video-theme-kit`, `src/kit/options.js`.
