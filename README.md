# Particle Morph

[Launch the interactive demo](https://vovkafor.github.io/particle-morph/)

A WebGL study based on the particle chamber in [my portfolio](https://vovkafor.github.io/neural-portfolio/). Move across the sculpture to scatter nearby beads. Switch between **Orbit**, **Knot**, and **Lattice** to see the same particles drift apart and settle into a different form.

- A single instanced mesh shades individual beads as translucent spheres.
- Pointer motion is projected into the scene. Distance to the pointer path and pointer speed determine the local impulse.
- Each bead has a position in the selected shape. Damping and spring forces return disturbed beads, while staggered timing produces a wave when changing shapes.
- The demo runs in the browser without a service. It respects the system's reduced-motion preference.

## Run locally

```sh
npm ci
npm test
npm run build
python3 -m http.server 4179 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:4179/. The `gh-pages` branch serves the files in `dist/`.
