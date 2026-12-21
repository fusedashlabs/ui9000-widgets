# FuseDash data-viz motion

One motion language for every chart, ported from UI9000 (which carried it over from the RASED dashboard work): calm, precise, geometric.
The card settles, then the frame draws, then the data builds, then the figures count. Hover focuses
without moving the layout. Updates are quiet: the old picture dissolves into the new one and marks glide
to their new size.

## Sequence (normal speed) — two layers

**Layer 1 · the body** builds first and has fully settled by ~600 ms, before any data moves:

| t (ms) | What | How |
|---|---|---|
| 0 | Card | rises 10 px from 98.5 % scale, fades in (460 ms) |
| 60 | Title, subtitle | wipe in left → right while coming into focus |
| 60 | X / Y axis lines | draw out from the origin (vertical from the bottom, horizontal from the left) |
| 110 | Grid | horizontal lines draw left → right, vertical lines bottom → top (≤ 150 ms stagger, dashes never squash) |
| 120 | Legend items | rise 4 px, 40 ms apart |
| 150 | Axis labels, tick marks | rise 4 px |

**Layer 2 · the content** starts at 600 ms:

| t (ms) | What | How |
|---|---|---|
| 600 | **Data** | the chart's own build (below) |
| ~1240 | Value labels, annotations | rise in once their marks have landed |
| 660+ | Figures | count up from 0 to the real text |

A whole chart settles in about 2 s. Staggers are capped, so 300 points take as long as 10.

## Polish effects (all self-removing)

- **Soft-edged wipes** — areas, sankey ribbons and dashed rules are revealed through a mask whose leading
  edge is a gradient (~22 % of the travel), never a hard straight cut.
- **Bar tip light** — a soft light rides the growing tip of each standalone bar and fades as it lands;
  bars and cells arrive slightly brighter and settle into their colour.
- **Line glow** — a soft glow in the series colour trails the drawing pen and fades once the line lands.
- **Landing ripple** — dots (≤ 30 per chart), bubbles and nodes pop from nothing with a settle; one faint
  ring spreads from each as it lands.
- **Ring sweeps** — the leading edge is feathered over 12° (six soft steps); full rings (pie, donut,
  polar) carry a soft glint along the rim of the leading edge.

## How each family builds

| Family | Build |
|---|---|
| Bars, histogram, waterfall | grow from the baseline with a soft settle and a light riding the tip, a wave across categories; a stack rises as one bar from the baseline (proportions hold); negatives grow down |
| Lines, step lines, sparklines, model curves | trace left → right with a soft dot riding the tip and a glow trailing it; series 160 ms apart; markers pop (and ripple) as the tip reaches them |
| Areas | fill revealed left → right through a soft edge, together with their line |
| Pie, donut, radial bar, polar area, gauges | clockwise sweep from twelve o'clock |
| Lollipop | stem grows, then the head pops |
| Matrix, punchcard, treemap, heatmap cells | wave in (diagonal / row order), scale .86 → 1 |
| Scatter, bubble | points pop in left → right |
| Sankey, flow, network links | ribbons wipe in along the flow direction; nodes pop first |
| Radar | spokes draw, polygons grow out of the centre, dots pop |
| Parallel coordinates | axes draw, then each record traces across |
| Box plot, violin | boxes/bodies grow from the median line, whiskers draw outwards, outliers pop |
| KPI, gauges, loss indicator, cards | blocks rise in, figures count up, meters fill, needles swing in and settle |
| Tables, timelines, lists | rows rise in, 45 ms apart |

## Interaction

- **Hover**: the focused mark stays at full strength, the rest step back (opacity eases 220 ms). Nothing
  changes size or pushes the layout. Pie and donut slices lift out 6 px along their own angle.
- **Tooltip**: rises 4 px from 96 % scale (200 ms, ease-out); while open it glides with the pointer.
- **Data / option change** (`data`, `layout`, `orientation`…): marks with a `key` glide from their old
  geometry to the new one (560 ms); the rest of the old picture dissolves (280 ms); keyed figures count
  from the old value to the new one. Nothing rebuilds from zero.
- **Theme switch**: soft crossfade.
- **Resize**: instant, never replays.
- **Off-screen charts** (Docs pages, long dashboards) hold their entrance until they scroll into view.
- **Reduced motion** (OS setting) or Motion: off → everything is shown at once.

## Curves

| Token | cubic-bezier | Used for |
|---|---|---|
| out | .22, 1, .36, 1 | anything arriving |
| inOut | .65, 0, .35, 1 | grid, sweeps |
| settle | .3, 1.25, .5, 1 | bars, stems (one soft overshoot) |
| pop | .34, 1.56, .64, 1 | dots, nodes, chips |
| draw | .33, 1, .68, 1 | lines and ribbons |

Never: neon flashes, light blades crossing cards, everything igniting at once, ping-pong loops,
marks flying diagonally across a card, layout that grows on hover.

## Implementation

- `src/motion/tokens.ts` — timing, curves, staggers; `globalThis.__FD_MOTION__ = { speed, enabled }`.
- `src/motion/engine.ts` — builds one Web Animations timeline per chart from role tags. Every effect is
  `fill: backwards` or self-removing: when it ends (or is cancelled) the chart **is** its static render.
- `src/motion/tag.ts` — `motion(selection, role, opts)` for d3 draw code; roles are listed there.
- `src/motion/controller.ts` — per chart: enter / update / theme / none, held until visible, Replay.
- `Ui9000ChartElement` owns a `motion` controller. Draw-based charts wrap their render:

  ```ts
  const snap = this.motion.before(root);
  renderXxxChart(root, { … });
  this.motion.after(root, snap);
  ```
  Template widgets call `this.motion.after(this.shadowRoot!)` after their first render.
  `python3 -I scripts/wrap-motion.py <element.ts> <renderFn>` adds the wrapping to an element.
- Grid lines (`[class*=grid] line`), `.baseline`, and axis text (`[class*=axis] text`) are tagged
  automatically — also when they sit outside the plot root (a bottom axis pinned under a scrolling
  plot); chart code tags its data marks.
- Timing control without fighting the engine: elements of one role that share a `slot` start together
  (a stack, a box with its whiskers); `slot: 0` on a whole group turns the engine stagger off so the
  chart's own `d` delays are the whole schedule. Every role's stagger is capped.
- Entrances end at the element's own opacity (faint ICE curves, dimmed series stay faint — no flash).
- Sweeps: `span` (degrees, e.g. 270 for radial bars and gauges) so the reveal eases out where the arcs
  end; `dir: 'ccw'`; `spanNeg` grows the other way from the zero angle for negative values.
- Marks a chart paints itself (a canvas) take the `progress` role through `onMotionProgress(el, paint, { d, dur })`:
  the engine only keeps time and calls `paint(p)` every frame, 0 → 1 from `marks + d` over `dur` (0 while the entrance
  is held, 1 when it ends or is cancelled), so they follow visibility, Replay, speed and reduced motion like any tag.
- Wipes (dashed lines and rules, filled ribbons, areas) start from side `o`: left (default), right,
  top or bottom. `reveal` shows an element through a disc growing from `cx`,`cy` (dashed radar spokes).
- Updates: plain marks resize + move (FLIP); groups, text and HTML blocks (or `glide: 'move'`) only
  move, so labels never squash; a keyed mark that stays put but changes colour crossfades.
- `buildEnter` measures every tagged element (style, opacity, path length) before it creates any
  animation — one style pass, so a 4,700-cell matrix still builds in ~60 ms.
- Template widgets (KPI, gauges, cards) call `motion.after(shadowRoot)` after their first render;
  `src/utils/template-motion.ts` handles their data updates (figures count from old to new, meters / needles
  glide), keeps counting figures from nudging their neighbours (`FigureHold`), and keeps rising blocks from
  flashing a scrollbar (`QuietOverflow`).

## Coverage

**Charts ported from UI9000** build as the table above says: bar, lollipop, line, area, area and bars, radial bar,
polar area, pie, donut, treemap, band utilization, step line, spark line, spark area, scatter sparkline, histogram,
box plot, violin, scatter, bubble, matrix, punchcard, radar, parallel coordinates, sankey, flow sankey, waterfall,
network graph, partial dependence, bias and variance, gini and entropy. Maps animate their card and legend only.

**Charts only this repo has**, on the same engine:

| Chart | Build |
|---|---|
| Chord flow | arcs wave in round the ring from twelve o'clock, ribbons wipe across from source to target, names rise |
| Chord network | the rim draws, bars grow out of it in angle order, hairlines draw across, names rise |
| Arc diagram | the line draws, the bars grow out of it along the line, every arc (one canvas) grows from its left or top end in its own time, the ones further along later (`progress` role); a view switch draws the arcs in again; group names rise and the total counts up |
| Gantt | table rows rise, task bars grow from their start date row by row, milestones pop, dependencies wipe in, the today line draws |
| Reasoning orchestration | the root pops, a disc spreading from it reveals hairlines, nodes, candidate paths and the highlighted chain in turn, notes rise |

The matrix chart's grid (`heatmap-grid.ts`) is tagged for the engine (`motionTags`); the network graph's heatmap view,
which opens inside the chart, keeps the grid's own CSS column reveal (`reveal`).

**Cards**, ported from UI9000: KPI, status gauge, loss indicator, component asset, incidents review, power path and
custom widget. Blocks rise in, figures count up, meters fill, the gauge needle swings in and settles; a data change
counts each figure from its old value to its new one and glides meters and needles.

**Own animations, not on the engine:** goal burst, goals perimeter, goals dependencies, goals insights, bipartite
graph and asset health overview keep the entrances they were built with.



## Checks

Both scripts drive a running Storybook (`yarn storybook`, http://localhost:6006; `--base=` for another URL) through
Chrome with playwright-core.

```bash
node scripts/motion-check.mjs [prefix]           # settled frame == static render, no page errors
node scripts/motion-frames.mjs <story-id>        # filmstrip at ×4 slow motion (motion-out/)
node scripts/motion-frames.mjs <id> --action=update:layout=stacked   # film a state change
```

In Storybook: **Motion** toolbar (normal / slow ×4 / off) and the **Replay** pill on the canvas.
