# The Probability of Nature

An interactive Three.js artwork. Four worlds (flowers, fish, ice, abstract objects) grow from one probabilistic model:
`N ~ Poisson(λ)`, each object independently assigned a category by `p`, so `Xᵢ ~ Poisson(λpᵢ)`.

    npm install
    npm run dev      # open the printed address
    npm test         # statistical engine
    npm run build    # static site in dist/
    npm run deploy   # build and publish to the gh-pages branch

Drag or hold the arrow keys to look around; scroll or hold `+` / `-` to zoom. The buttons at the bottom centre do the same. `R` regenerates, `Space` pauses, `H` hides the controls.

## Layout

| Path | Role |
|---|---|
| `src/stats/` | Random streams, exact Poisson sampler, spatial processes, morphing, experiments. No rendering code. |
| `src/geometry/` | Procedural geometry |
| `src/worlds/` | One module per world: materials, light, placement and motion |
| `src/render/` | Instanced field, watercolour shader, paper and edge passes, skies, camera |
| `src/ui/` | Controls, expected/actual view, repeated-sampling chart, notes |
| `src/experience.js` | Connects model, world and interface |

## Model notes

- Counts are never adjusted towards expected values.
- A seed plus the settings fully determines a sample's counts and base positions. Scenery (grass, dust) is not seeded or counted.
- Morphing thins falling categories and adds Poisson arrivals to rising ones. Each fixed setting has the right distribution, but morphed states are correlated with each other. Regenerate draws an independent sample.
- Drawn objects are nudged apart so they do not pass through each other (`src/render/separation.js`). Counts, categories and sampled positions are untouched, but the drawn positions are slightly more regular than a Poisson process.
- Clustered mode clusters positions only. `N` is still Poisson(λ), but the points are not a Poisson process.

## Look

Watercolour over natural landscapes and light, all in shaders:

- `src/render/paper.js`: one generated texture with paper tooth, soft washes and drying lines, plus the shared GLSL for diluting pigment, splatter and skylines.
- `src/render/materials.js`: the paint. Sunlight, skylight and light through petals, laid down as washes.
- `src/render/stage.js`: wavering wet edges, slivers of bare paper, then focus blur in the worlds that ask for it (flowers, fish, ice) (`look.blur`), then pigment settling into the paper grain.
- `src/worlds/*`: a hill meadow, a shallow reef, a polar lake in deep night with softly glowing crystals and a misty mountain lake, with each world's markings.

Earlier styles are kept in `archive/`: `watercolor-1.tar.gz`, `anime-style.tar.gz` and `realistic-style.tar.gz`.

The humuhumunukunukuāpuaʻa (*Rhinecanthus rectangulus*) was modelled from plates and a reef photo on [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Rhinecanthus_rectangulus) and descriptions by [Reef Life Survey](https://reeflifesurvey.com/species/rhinecanthus-rectangulus).

## Rendering tiers

`src/render/quality.js` picks a tier from the GPU name, device type, cores and memory. Scene > Rendering overrides it.

| Tier | For | Drawing |
|---|---|---|
| Simple | Phones, weak or software GPUs | Low-poly shapes, simple washes on paper, no edge pass, focus blur, bloom or cast shadows |
| Standard | Average computers, and anything unrecognised | Wet edges, paper grain, bloom, full scenery |
| Rich | Powerful GPUs | Finer shapes, a second layer of paint, denser scenery, cast shadows on the meadow |

On Auto, frames that stay slow lower the resolution first, then the tier. Switching tiers redraws the same sample: counts and positions do not change.
If the browser itself holds the frame rate down (battery saving, a 30 Hz screen), quality is left alone.
