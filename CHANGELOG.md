# Changelog

## Unreleased

### Added

- **dental-chart** (`ui9000-dental-chart`, chartType `dentalChart`, Figma 4236:48531): a tooth map of the 32 permanent teeth, drawn in SVG. The front view shows every tooth with its roots and biting surface, grouped Molar / Premolar / Canine / Incisors; the arch view shows both arches from above. A status colours the crown (the data's colour, or the next one of the palette), ceramic and metal crowns and implants draw in their material, and a missing tooth is a dashed outline. Probing depth (blue) and gingival margin (red) run across the teeth, three buccal sites each, and pockets of 4 mm or deeper are filled. Tooth numbers in FDI, Universal or Palmer, read from `numbering` or detected from the data. Takes `{ teeth }`, a plain list of teeth, or FuseDash rows keyed by the first `arrangeBy` column. Emits `tooth-select` and `view-change`. Also at `@fusedashlabs/widgets/dental-chart` and `/lazy/dental-chart`.

## 0.14.0 — 2026-12-24

### Added

- **advanced-sankey-chart** (`ui9000-advanced-sankey-chart`, Figma 15606:52881): a column Sankey where each column has a dimension picker and an All filter, gradient node bars captioned with share and value, translucent ribbons, and grey "muted" nodes and flows. Takes a graph (`columns`, `dimensions`, `nodes`, `links`), a plain link list, or FuseDash rows (`arrangeBy` + `display`). With `editable` it emits `column-change`, `column-filter`, `column-add`, `column-remove` and `node-select`. Also at `@fusedashlabs/widgets/advanced-sankey-chart` and `/lazy/advanced-sankey-chart`.

## 0.13.0 — 2026-12-22

### Added

- **arc-diagram-chart** (`ui9000-arc-diagram-chart`, chartType `arcDiagramChart`): the Arc Diagram design. Nodes sit on a line, grouped and in order (groups and nodes in the order the rows first name them), and every link is a half circle between its two nodes, so neighbours get small arcs and far-apart nodes big ones. The arcs are thin and translucent on one canvas, so where many overlap the colour builds into a density map (adding up as light on a dark card, where the arcs in focus are painted over the rest so a highlight still stands out where they pile up); an arc takes its source's group colour, and a link whose target group comes before its source's (one that points back up the stack) is drawn in the warning colour and counted in the headline. Each node has a bar sized by its links.
  - Controls: A switch in the card turns the line upright (`view="vertical"`, with the node names beside the bars when the rows have room), and from 520 px wide a slider keeps only the arcs that skip at least N nodes. Hover an arc (the one whose circle passes closest to the pointer), a bar or a group name to light its links and read it on the line under the header; click holds it, click on empty space releases it; a held group lists where its links go.
  - Motion: As in the design, every arc grows from its left (top) end in its own time, the ones further along the line later, while the bars grow; a view switch draws them in again. The motion engine keeps the time through a new `progress` role (`onMotionProgress` in `src/motion/tag.ts`) for marks a chart paints itself, so the canvas waits until the chart is in view, follows Replay and the speed setting, and stays still with reduced motion.
  - Data: It takes a list of `{ source, target, value?, sourceGroup?, targetGroup? }` links, a graph payload (`links`, `nodeLabel`, `valueLabel`, `groupLabel`) or a FuseDash widget (`xAxe` [source, target, source group, target group], `yAxe` [weight]; without a weight each row counts once), and `palette.customColors` sets the group colours. Repeated source → target rows are summed into one arc.
  - Speed: Once drawn in, the arcs at rest and the arcs dimmed behind a focus are each painted once into a cached layer, so a hover only strokes the arcs in focus, and moving from bar to bar goes straight to the next one; a hover on a graph of thousands of arcs no longer repaints them all. The arcs are stroked in batches of one colour, strength and width, the upward ones last: stroking them one by one let Safari paint arcs in the warning colour of one before them, which turned a dark card orange as the span filter thinned the arcs. A held bar, group or arc stays held through the span filter, a view switch and a resize (an arc the filter hides is let go).
  - Wiring: It ships from the package root, `./arc-diagram-chart` and `./lazy/arc-diagram-chart`; `registerAllCharts` registers it, and it has a page in the docs site. D3, SVG and a 2D canvas, no new dependencies.
- **dot-strip-chart** (`ui9000-dot-strip-chart`, chartType `dotStripChart`): the Dot Strip design ("winners and losers"). One column per period, one rounded square per category: the ones that rose stack up from the zero line, the ones that fell stack down, the unchanged sit in their own row at the bottom, the biggest changes furthest from zero. The shade is the size of the change, in eight steps from the page's sequential ramps 3 (falling) and 2 (rising), saturating at a round number near the 95th percentile; the key at the top right shows it. A line follows rising minus falling (a 3-period average from 24 periods) with the latest value in a pill, and stretches of two periods or more where more fell than rose are shaded and labelled NET DECLINE. Hover a square to mark its category in every column, hover a column to read it in the summary above, click a square to pin its category with how often it rose. When columns would be narrower than 4 px only the latest periods are shown. It takes a list of `{ period, category, change }`, a payload with `changes`, or a FuseDash widget (`xAxe` [period, category], `yAxe` [change]). It ships from the package root, `./dot-strip-chart` and `./lazy/dot-strip-chart`; `registerAllCharts` registers it, and it has a page in the docs site under a new Change category. D3 and SVG, no new dependencies. A period given as a timestamp reads as a date in seconds as well as in milliseconds. `show-legend` and `show-tooltip` turn off with the value `false`.
- **heat-strip-chart** (`ui9000-heat-strip-chart`, chartType `heatStripChart`): the Heat Strip design, a range heatmap. A distribution per category: one row each, the value axis cut into cells as wide as the smallest gap between two values, each cell shaded by how many fall there on seven classes of the page's first sequential ramp (palest = 1–5, then roughly geometric, rounded; turned round in dark). The first and last value sit at each row's ends and a thin mark in the card colour shows the median. Hover a cell for its value and count, hover a row to bring it forward and read its total, range, median and peak in place of the key, click to hold it. The rows sort by data order, name, median or range at any width: the buttons sit beside the key while it fits on one line next to them, and move under it, still at the right, before the key would wrap. Rows are 12–22 px tall and scroll under the value axis when they don't fit. It takes a list of `{ category, value, count? }`, a payload with `records`, or a FuseDash widget (`xAxe` [category, value], `yAxe` [count], optional: without it every row counts once). It ships from the package root, `./heat-strip-chart` and `./lazy/heat-strip-chart`; `registerAllCharts` registers it, and it has a page in the docs site under Distribution. D3 and SVG, no new dependencies. Values that would draw more than 120 cells (decimals, samples that were never binned) are snapped onto round steps and their counts summed, instead of drawing hairlines. `show-legend` and `show-tooltip` turn off with the value `false`.
- **chart-theme**: `SEQUENTIAL_2` and `SEQUENTIAL_3`, the client's `SequentialColors2` and `SequentialColors3` per page style; `sequentialPalette(styleId, ramp)` reads them.
- **network-graph**: the legend has two sections that fold on their own: the node types under "Legend", each with a checkbox that hides or shows its nodes and their links, as the size filter does; then the size filter under "Node size". The checkboxes are the map chart's legend checkboxes, now shared (`src/element/legend-check-styles.ts`), and both section titles read at the size of the rows, in sentence case. A hidden node is no longer selected, but its selection comes back when it shows again (its tag, links and connections list too), unless another node or a topic was picked meanwhile; the timeline hides and brings it back the same way. Several types are always listed; a single one only when the data names its words, as before.
- **network-graph**: a selected topic brings its nodes forward in the graph, in every layout: they glow harder and the other nodes and links dim, more gently than for a selected node. While a node is selected its own dimming and links take over, but the topic's nodes stay as with the topic alone: undimmed, with their glow and names. A topic with no node on the graph (none of its own, or all hidden) has a dashed border on its selected card, and dims the whole graph slightly instead. A topic without a colour of its own or a node to take one from has a grey ring instead of the accent colour; a coloured ring fades, as a hidden legend row does, while the filters hide all of the topic's nodes, and so does the link count of a topic built from the node types.
- **network-graph**: a click on the legend's title "Legend" (not its arrow) folds the whole legend to its header, and opens it again with its sections as they were; with the legend folded already, it opens it as its arrow does. The arrow beside "Legend" now folds only the node types, leaving the size section as it is. The size section never scrolls: when the legend runs out of height, the node types scroll instead. While the details under a narrow graph are open, the legend may grow up to just under the zoom buttons instead of half the graph's height, so the node types keep some room.
- **network-graph**: hovering a node brightens its links (near white in dark, near black in light), so its connections show before a click; nothing else about them changes. While a node or topic is selected, the hovered node's links brighten the same way, apart from links of the selected node, which keep their selected look.
- **network-graph**: a **Reset view** button slides out from under the zoom-in button once the view or the layout leaves how the graph opened (a zoom, a pan, a dragged node), and back under it when clicked. It eases the nodes back to where they opened and the view to its opening zoom and place, and the graph slides clear of an open connections list again; that slide never shows the button. A double click with cmd (macOS) or alt (Windows, Linux; either works on both) resets the view alone and leaves dragged nodes where they are. A plain double click still zooms in, and the clicks of the reset neither select nor clear a node.
- **network-graph**: the selected node's tag can be collapsed into its name: hovering the tag shows a badge on the middle of its right edge ("Collapse label") that hides the tag and shows the node's name under it in bold, still selected; hovering that name and value shows a badge beside it ("Expand label") that brings the tag back. Both badges work from the keyboard. The choice holds for later selections in the graph; `selected-label` (`tag`, the default, or `name`) sets how it starts. The tag now takes the pointer, so it no longer passes clicks to what lies under it.
- **network-graph**: `selected: true` on a node selects it when the graph opens. The docs site has a **Selected node** preset that opens on one.
- **network-graph**: `show-connections` (default off) shows the list of the selected node's connections beside the graph. While a node is selected, a **Connections list** checkbox by the zoom buttons lets the viewer turn it on or off. The list is only as wide as its widest row, so its hover highlight and fade cover no more than the names; past 250px, names wrap. Pointing at a row (or focusing it) marks its node in the graph: a soft disc behind it, with the ring, name and bright links of a hovered node; hovering a node in the graph lights its row. The docs site's **With panels** preset opens with it on.

- **aircraft seat map** (`ui9000-aircraft-seat-map`, chartType `aircraftSeatMap`), for aviation: a plane's cabin from above, for the Boeing 737 MAX 10, the Airbus A320 and the A318, laid out from its rows. `aircraft` (`737-max-10`, `a320` or `a318`) draws the real plane, with its rows, exits, rooms and missing seats, and every other field replaces its part of it. `businessRows` and `economyRows` make it longer or shorter; its overwing exits then move to fit, and its exit doors and missing seats are left out. The rows set the length of the fuselage, the wings and engines stay on the overwing exits, where the real planes have them, and wings, engines and tail keep their size, as on the short versions of real planes. The title names the plane: the data's `name`, such as "Airbus A319", or the aircraft's own. Under it stand the counts, after the data's `subtitle` (or `chart-subtitle`), such as the route, if there is one. `booked`, `selected`, `restricted` (only some people can have it, such as crew, so it can't be picked: grey with a dash), `keptEmpty` (nobody will sit there: an outline, unless it is booked after all) and `removed` (a gap, out of every count) list seats by number, and hovering a seat reads its class and status. `accessible` marks seats suited to passengers with reduced mobility with a wheelchair symbol, whatever their status. `overwingExits` and `exitDoors` list the rows with an exit in front of them (the wings follow the overwing ones), and `front`, `beforeRearDoors` and `back` say which lavatories and galleys go at each end of the cabin. `businessLetters` renames the four business seats of a row for airlines that do not use A, C, D, F (such as A, B, E, F), everywhere seats are named; six letters put economy's six seats a row in business, with the middle ones kept empty unless `blockMiddleBusinessSeats` is `false`. Clicking a free seat selects it and clicking it again lets it go (Enter or Space from the keyboard, arrow keys to move between seats); each change sends `ui9000-select` with the seat's `id`, `seatClass`, `selected` and all selected `seats`. The selection holds when new data comes in, until the data's own `selected` list changes or the host calls `resetSelection()` (`selectionChanged` says whether there is anything to reset); `selectable="false"` turns it off. `maxSelected` limits how many seats can be selected at once: 1 unless the data says otherwise, 0 for no limit, never fewer than the data's own `selected` lists and never more than there are seats to pick. The header counts towards it. With a limit of 1, picking another seat moves the selection to it; with more, once it is reached a seat has to be let go before another can be picked. The map draws 15 to 50 rows, both cabins together, and the header says so when that changes the number. The network graph's zoom buttons, now shared (`src/element/zoom-controls.ts`), enlarge it up to 8 times, as do a pinch, a double click and Ctrl or Cmd with the wheel; zooming keeps the plane's centre line where it is on screen; zoomed in, dragging pans, scrolling moves along the plane (a scroll that starts at the end of the plane, or elsewhere on the page, still scrolls the page; a finger's swipe keeps to the direction it starts in) and a reset button goes back to the whole plane (`show-zoom="false"` turns it off). On load the plane arrives closed and opens from nose to tail, the seats appearing as it does. It is as tall as the plane needs, or as the page sets: the plane shrinks to a `height` or `max-height`. The legend sits beside the tail; when it would cover the wing there, the plane makes room for half the legend's height, or for all of it in a narrow card, such as on a phone, where the legend goes under the plane. Zoomed in, the plane then fills the card behind it. A click on its title folds it to the title, and opens it again. Its colours come from the design system and follow the host's scheme: the primary colour (or the page style) for free seats and galleys, the surface and text colours for the plane, while exits stay yellow. Lit, `tier: "host"`; it ships from the package root, `./aircraft-seat-map` and `./lazy/aircraft-seat-map`, and has a page in the docs site (`#/industry/aircraft-seat-map`) under Aviation, in a new Industry section.

### Changed

- **network-graph**: a selected node's links are as wide as their values, take the colour of the node at their far end, fade away from the selection, carry a chevron pattern that points from the link's source to its target, and carry their value in a dark tag. The selected node glows and shows its name and value in a dark tag beside it; every node's value sits under its name. Well-linked nodes are pulled toward the middle, so a hub's links fan out instead of crowding at the rim. Nodes not linked to the selection dim less, so their names stay readable.
- **network-graph**: links at rest are stronger, more so in light, where they were faint: 70% of the link grey in light and 48% in dark (from 40% in both). A selected topic's links stand out more against them: the darker label grey in light, 88% of the link grey in dark (from 70%); the gentle dim of a topic with no shown node moves up with them. The links a selection dims stay in view: 40% in light and 30% in dark while a node is selected (from 12%), 44% and 32% outside a selected topic (from 14%).
- **network-graph**: every node has a faint glow in its own colour; the selected node's glow stays stronger.
- **network-graph**: the controls, the legend, the trends panel and the connections list sit 8px from the stage's edges (from 12px, 16px for the legend and 24px for the list), all set by one `--graph-edge` value.
- **network-graph**: the connections list keeps clear of the legend, or of the trends panel on the left, while one sits under it: it ends above it and centres in the room left, scrolling if its rows do not fit, and glides there and back as the panel opens and closes, its curves following. The list's title scrolls with its rows, so a scrolled list shows a row more. A list with rows out of sight fades at its foot while more lie below, and at its top edge once scrolled; each curve fades with its row.
- **network-graph**: with no room for its label beside the view toggle, the connections list toggle becomes a round button with a list icon, filled in the primary colour while the list is on, its name in a tooltip; it is still the checkbox for the keyboard and screen readers. Its checkbox is the legend's (the shared legend checkbox), not the browser's.
- **network-graph**: the focus view shows the topic picked in its bar: linked nodes outside it dim to 30% with their curves, as the main graph dims what is not in the topic, and the one picked for the card stays clear. Before, the picker changed the topic only behind the view. Its list keeps "All topics" once a topic is picked, and picking it clears the topic. It offers only the topics of the linked nodes in view (another would dim them all), and the selected topic, faded when none of them is in it. A linked node picked for the card is let go with a click on empty space or on the centre node, and the card shows the centre node again; the centre goes back to the network only when nothing is picked. Below 900px, the first pick of a focus view unfolds the details under it, so the picked node's card shows; later picks leave them as the viewer set them, until the next focus view. While those details are open the view is short, so its "Events:" and "Connections:" headings are left out rather than cut. In those folded details a node's card gives its rows the room: its name and role move to the panel's header, the lists' column names are kept for screen readers only, and headings and rows sit closer, so a short list shows whole. Open, those details keep one height whichever node is picked (what the view leaves above its 380px, up to 280px), so the view doesn't jump between picks. A card longer than that scrolls: while rows are left below, its foot fades out, and the last row has a little room under it, so the end of the list is clear. A node's card lists all its topics, connections and ranking rows: the "View all" button that opened a list past its first five rows is gone, as the card scrolls anyway.
- **network-graph**: the zoom buttons ease into the new zoom (320 ms), as a reset eases back, instead of jumping; quick clicks add up. Off with reduced motion. Pans, resets and zooms no longer start with a slight step back when the first frame's time falls before the start.
- **network-graph**: every node's name has a strong shadow in the page colour, so it stays readable where links or value tags run under it. The names of the selected node's neighbours are no longer semibold, only brighter: the selected node's own name, once its tag is collapsed, is the one bold name.
- **network-graph**: `show-legend`, `show-tooltip` and `show-connections` turn off with the value `false`, as `ui9000-chart-renderer` sets them; before, any value counted as on.
- **network-graph**: the untangling step gives every node an equal share of its work budget. On a graph of about a hundred nodes or more it had spent the whole budget on the first few nodes in the data, so which nodes could trade places depended on their order.
- **network-graph**: fewer links cross. Once the layout settles, nodes of about the same size (up to 2.2 times the radius) trade places wherever that leaves fewer links crossing or running over a node, and the forces then relax the links. The best linked nodes never trade, and hubs are pulled to the middle harder (`HUB_PULL` 3, from 1), so the main hub sits near the middle with its links spreading every way. Nodes keep the spots the layout gave them, so the graph keeps its shape and spacing: Default opens with no crossings (from 1), Selected node with 5 (from 17) and Panels with 2 (from 3).
- **network-graph**: the graph's text is larger, so names read at the default zoom: node names are 24, 23 and 22 (from 19, 15 and 12) on the graph's canvas, nearly one size whatever the node's size, wrapping at 300 (from 210); the selected node's tag and the link value tags grow with them. In the 640px docs widget the names now show at about 9 to 10px (from 5 to 8). Nodes and names may take 75% of the layout circle (from 60%) before it grows, so a crowded graph keeps more of that size.
- **network-graph**: the heatmap no longer shows the floating "Trends by Topics" list, which covered its last rows and picked nothing there; the topics in the timeline row stay, as they pick the details beside the heatmap.
- **network-graph**: the fade at the bottom of the heatmap goes once its last row is in view, so it no longer covers that row, and it does not show when every row fits.
- **network-graph**: the legend, node types and size filter both, stays over the heatmap, since it filters the heatmap too; the heatmap leaves room under its rows for it, so its last rows scroll clear of the legend, folded or open, and the legend moves in clear of the heatmap's scrollbars. In the network view it keeps its place. The heatmap keeps room for its vertical scrollbar, so the one that opening the legend can bring in no longer adds a horizontal one.
- **network-graph**: under a narrow graph, the folded details of a topic with no metrics of its own are titled with the ranking they hold (`labels.ranking`, else "Ranking"), not with the topic's name.

### Fixed

- **Motion**: an update that drops keyed marks (fewer rows or categories than before) no longer makes the old picture blink. The old marks that dissolve were shown only after the ghost was laid out, so their hover transition faded them back in from nothing while the ghost faded out; they now have their final opacity before the ghost enters the page.
- **network-graph**: the curves to the connections list are drawn in the same frame as the list and the graph, so a new selection no longer shows the last one's curves for a moment, and they no longer trail the graph while it slides clear of the list; a new selection's list also opens on its own side at once instead of the last one's for a frame.
- **network-graph**: when the graph opens on a selected node, the value tags and chevrons on its links wait for the entrance to draw each link, then fade in, instead of showing before their links. The same holds when the entrance replays.
- **network-graph**: ctrl or cmd and the wheel over the connections list zooms the graph, as it does anywhere else on it. Panning the graph or dragging a node no longer selects the names it passes over.
- **network-graph**: the curves to the connections list no longer run through the selected node's name tag: they leave from the tag's far edge, or from the node's left edge when the list's dots are on its left.
- **network-graph**: the connections list sits on the side of the graph away from the selected node, mirrored on the left so its dots face the graph, over a fade that keeps its names readable and deepens while the pointer is over the list. The graph then slides away from the list until the nodes and names beside it clear it, as far as the room on the other side of the stage allows (16px from its edge); the selected node and its tag always clear it, if the stage is wide enough. When the list is turned off, the graph glides back to where it opened, unless the viewer has zoomed, panned or dragged since; a cleared selection leaves it where it is, ready for the next one.
- **network-graph**: the hover area of a node's expand badge covers the whole badge, so the badge no longer fades while the pointer is on its far half.
- **network-graph**, **aircraft seat map**: quick taps on the zoom buttons on a phone zoom the chart each time, instead of counting as a double tap that zooms the page.

## 0.12.0 — 2026-12-03

### Added

- **Motion**: every chart has an entrance, ported from UI9000's motion engine (`src/motion`, spec in `docs/motion-spec.md`). The card settles, the axes and grid draw, then the data builds (bars grow, lines trace, rings sweep, cells wave in, nodes pop); a data or option change glides keyed marks to their new place, a theme change crossfades, a resize never replays. A chart off-screen waits until it scrolls into view. Reduced motion, or `globalThis.__FD_MOTION__ = { enabled: false }`, shows it at once. The chord flow, chord network, gantt and reasoning orchestration charts get entrances of their own on the same engine.
- **Motion for the cards**: the KPI, status gauge, loss indicator, component asset, incidents review, power path and custom widget cards build in (blocks rise, figures count up, meters fill, the gauge needle swings in). A data change counts each figure from its old value to the new one and glides meters and needles.


### Changed

- **Chart tooltip**: a pointer move over the same mark only moves the hover card. It no longer reads the theme variables and rebuilds the rows on every move, which cost a few milliseconds a move on every chart.
- **matrix-chart**: its columns wave in through the motion engine instead of the CSS column reveal. **bias-variance-tradeoff-chart** and **partial-dependence-chart** dim curves with `stroke-opacity`, so a hover during the entrance still shows.
- **Docs site**: https://mcp.ui9000.com/storybook/ now serves the docs site (`yarn dev:site`), in place of the hosted Storybook.

### Fixed

- **punchcard-chart**: in the dark theme every label is white. The figures on the bubbles were black, so they disappeared on the dark background.


## 0.11.0 — 2026-12-01

### Fixed

- **bubble-chart**: the value in a bubble is white with a black outline (it was black with a white one). The X axis labels take the Y axis's colour and size; **scatter-plot-chart** had the same mismatch and gets the same fix. The rule is in `docs/THEMING.md` and `src/components/tests/axis-text.test.ts` checks it.
- **area-grouped-bar-chart**: categories no longer touch: the last bar of one stands a gutter away from the first of the next (the grouped bar chart's band padding), and the bars of a group stand its 1px gap apart.
- **histogram-chart**: the bins are spaced by `optimalBucketCount` when the payload sends it, so empty buckets that send no rows no longer stretch the bars along the axis.

### Added

- **radial-bar-chart**: pointing at a ring's label, or at its name in the legend, lights its arc and dims the others. `renderRadialBarChart` returns `{ highlight(index) }`.

## 0.10.0 — 2026-11-30

### Breaking

- **reasoning-orchestration-graph**: the stage chart above the plot is gone, with its `show-top-chart` attribute and `top-chart` part, and the payload's `summary`, `summaryLabel` and `criterion` are no longer read. The refinement pipeline and compute scaling panels are gone too, and the payload's `pipeline` and `scaling` are no longer read. `renderTopChart`, `renderScalingChart`, `breadthByDepth`, `ComputeScaling` and `Pipeline` are no longer exported from `@fusedashlabs/widgets/reasoning-orchestration-graph`. `orchestrationPalette` no longer returns `pathMid`: the highlighted path's middle now follows its two ends.

### Added

- **chord-flow-chart** (`ui9000-chord-flow-chart`, chartType `chordFlowChart`): the Chord Flow design, in the style of the other flow charts. The sources fill the left half of a disc and the targets the right, each arc as long as its share, and a ribbon as wide as the flow joins each pair, in the target's colour. Labels stand outside with a leader to their arc: the source's name and count on the left, the target's name, count and share on the right. Hover a ribbon or a name to light it and what it touches; click to hold the highlight, click again (or on empty space) to release it. Short on room, labels lose their names before the disc shrinks; past what the rows can hold, the smallest nodes fold into Other. It takes a list of `{ source, target, value }` links, a graph payload (`links`, `sourceLabel`, `targetLabel`, `valueLabel`) or a FuseDash widget (`xAxe` source, `groupBy` target, `yAxe` value; without a value each row counts once), and `palette.customColors` sets the target colours. It ships from the package root, `./chord-flow-chart` and `./lazy/chord-flow-chart`; `registerAllCharts` registers it, and it has a page in the docs site. D3 and SVG, no new dependencies.

- **chord-network-chart** (`ui9000-chord-network-chart`, chartType `chordNetworkChart`): the Chord Network design, version 2 of the chord flow for tens to hundreds of names. Every node sits in a slot of the same size round a circle, sources on the left and targets on the right, a thin line for each connection and a radial bar for each node (its own measure, or its total). Sources take the colour of their category and the targets stay grey; the legend names the categories. Names stand at the rim when they fit, and otherwise show only on the node in focus. Hover a node or a line to isolate it and read it in the centre (name, total, connections); click holds it, click again releases it. Past the slots the circle holds, the smallest nodes fold into Other. It takes a list of `{ source, target, value, category?, sourceMeasure?, targetMeasure? }` links, a graph payload, or a FuseDash widget (`xAxe` [source, category], `groupBy` target, `yAxe` [value, source measure, target measure]). It ships from the package root, `./chord-network-chart` and `./lazy/chord-network-chart`; `registerAllCharts` registers it, and it has a page in the docs site. D3 and SVG, no new dependencies.
- **gantt-chart** (`ui9000-gantt-chart`, chartType `ganttChart`): the Gantt Chart design. A table of the tasks (name, start, duration; with `#`, assignee and effort hours from 1000 px) stands beside a timeline of bars, grouped by phase and coloured by it. A task with no end is a milestone, drawn as a diamond; `progress` fills the bar; dashed elbows join a task to the ones it waits for. Months run along the top with a Today badge and a line down the plot, and a faint line marks each Monday once a week is wide enough. Click a phase to collapse its tasks into one summary bar; click a bar or its row to trace its dependency chain, which fades the rest of the plan until a second click or a click on empty space. Below 600 px the table goes and the names stand beside the bars. It takes a list of `{ name, start, end?, group?, dependsOn?, progress?, assignee?, effort? }` tasks, a payload with `tasks`, or a FuseDash widget (`xAxe` [task, start, end, dependsOn, assignee], `yAxe` [progress, effort], `groupBy` the phase). The `today` attribute pins the Today marker. It ships from the package root, `./gantt-chart` and `./lazy/gantt-chart`; `registerAllCharts` registers it, and it has a page in the docs site. D3 and SVG, no new dependencies.

### Changed

- **reasoning-orchestration-graph**: simpler, closer to the design. The stage names down the right edge now carry the stage metric (`SAMPLE · D0–4 · 30.8%`), and `stageMetric` picks which one. Step entropy and the benchmarks stay under the plot. Hovering a stage name shows what the stage chart's hover did: its depths, node count, status, model and every metric it carries. Clicking a stage name fades all of them, so the nodes under them can be hovered, until the pointer leaves the plot, a click lands on empty plot, or the highlighted path is clicked again. A click on the highlighted path (on one of its nodes or near its line) now picks that path again instead of the path to the node clicked. Selecting anything other than the active path fades the refinement notes that are not on it, so they cover nothing; selecting the active path again, or returning to it, brings them back. Hovering a candidate path, or a node off the highlighted path, previews what a click would highlight: drawn like the highlighted path at half opacity. The legend fades out while the pointer is over it, so the nodes under it show and stay hoverable, and comes back when the pointer leaves. Its background stays solid behind the colour keys and thins to 0.4 opacity on the right.
- **reasoning-orchestration-graph**: its capitals (stage names, notes, model labels, legend and panels) are in the subtitle style the other graphs' labels use, 10px with its tracking and line height, instead of 12px with wider tracking; values no longer use the off-scale 500 weight, and the line under the title keeps the shared header's case.
- **reasoning-orchestration-graph**: its colours come from the design system (a model's own `color` from the payload still wins): pruned and failed nodes take the dataViz orange-red the goals graphs use for a blocked status and for claims against a goal, deepened on light so it holds as text as theirs is; a path with no model ends in the first model colour; ink, labels, rules, notes and chips take its grays. Benchmark deltas use the goals graphs' green and orange-red the same way. A highlighted path that ends on a pruned or failed node, a clicked one included, turns red at its far end instead of its model's colour, in the plot, the hover preview and the legend.
- **reasoning-orchestration-graph**: stage names take keyboard focus, which shows their details as a hover does, and Enter or Space fades them as a click does; a tap shows the details, since touch has no hover. A model `color` blends into the highlighted path's middle as `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()`/`rgba()` or `hsl()`/`hsla()`; a named colour keeps the path's start ink.

## 0.9.0 — 2026-11-04

### Breaking

- **goals-perimeter**: clicking a goal no longer opens it. The open-goal view is gone, with its `goal-open` and `goal-close` events and the `GoalOpenDetail` type. `fitBoard` and `COMPACT_SCALE` are no longer exported from `@fusedashlabs/widgets/goals-perimeter`.
- **asset-health-overview** no longer fires `show-agents` or `open-rule`, and no longer exports `normalizeWall`, `WALL_SLOTS`, `drawAssetHealthOverview`, `assetHealthPalette`, `DARK_PALETTE`, `LIGHT_PALETTE` or their types (`AssetHealthWallSlot`, `AssetHealthWallSlotInput`, `AssetHealthShowAgentsDetail`, `AssetHealthOpenRuleDetail`, `AssetHealthCategory`, `AssetHealthProblem`, `AssetHealthSeverity`, `AssetHealthPalette`, `AssetHealthMode`). The payload's `wall` and `errors` give way to a `day` on each category.
- **matrix-chart**: `matrixLayout`, `MatrixLayout` and the `top-axis` part are gone, and `renderMatrixChart` no longer takes `margin`, `theme`, `bodyHeight` or `topAxisContainer`.
- **network-graph**: `NetworkGraphController` is gone, and `renderNetworkGraph` no longer takes `width`, `height` or `theme`: it draws on a fixed canvas and takes `themeMode` and `fontFamily`.
- **network-graph**: the second argument of `formatLegendValue` is now `integersOnly` (a boolean), not a number of decimals.

### Added

- Page style `palette5` with the colours of the Network + Heatmap design: its group colours, blues and the shared neutrals. Hosts select it with `styleId: 'palette5'` (`--ui9000-style-id`) once the client offers it as a page style.

### Added

- **goals-dependency-graph** (`ui9000-goals-dependency-graph`, chartType `goalsDependencyGraph`, `GoalsDependencyGraph`): the Agent operations Graph view. Every goal is a tree rooted on a baseline, one tip per agent in its state's mark, drawn by the goals perimeter's WebGL painter (canvas fallback); the resource groups hang in a row over the trees, and a line rises from each goal's root to every group it draws on, in the colour of the agents held there, with light running up it as fast as the goal's calls. The goal at the centre grows its full tree, shows its readings and has its worst line traced with a callout (cause, held, for, rule, owner). Click a goal to glide it to the centre, a group or a line to trace it; drag to pan, scroll to zoom, double-click to reset; `problems-only` keeps only what is held. It takes the goals perimeter's payload, plus an optional row of groups and `center`. Colours follow the page style and the dataViz status hues; every word is in the chart face and type scale. The legend opens inside the chart's shell, so it stays beside its button on the Storybook docs page. D3 and WebGL, `tier: "host"`; mounts through chart-renderer and `@fusedashlabs/widgets/lazy/goals-dependency-graph`.
- **goals-insights** (`ui9000-goals-insights`, chartType `goalsInsights`, `goalInsights`, `insights` or `evidenceColumn`): the Agent operations Goals & insights column, the evidence behind one goal. The goal stands over the apex, its agents in a glass sphere and its confidence lit on the ring round it; under it a ring every two hours, now at the top and 66 hours back in the tail, every fourth lit and labelled. Each claim its agents filed is a diamond on the ring of the hour it was filed — empty in ink when it supports the goal, grey on a single source, a yellow dot when disputed, solid orange when it argues against it — larger with more evidence records, nearer the axis the more it moves the goal, and round the column by subject, with faint lines between claims on one subject and between claims about one kind of asset filed within six hours. Up to two goals it shares evidence with stand either side with their priority, confidence and claims; claims with three or more sources run up to the goal they were filed under, and the connected goals' other claims stand faintly in the column. Under the SVG the column's light — smoke, the glass blanket, the lit rings, a light round each claim, the sources rising up the axis, the rings' dust — is drawn in WebGL with the goals perimeter's bloom and grade (the SVG keeps its own glass and particles where WebGL 2 is missing). Only the legend button sits at the bottom left; the line under the title reads the goal's code, status, agents and held, with the claims' colour key on the right. It turns slowly on its own and holds still under the pointer; drag to turn it and open or close its rings, scroll to zoom (zoomed in, each claim names the asset it is about), double-click to reset, click a claim or a connected goal to pick it out; `flat` lays every ring flat and `problems-only` leaves only the claims against the goal and the disputed standing out. Every mark explains itself in the shared chart tooltip. It takes a `goal`, its `connected` goals and their `claims` (`goal`, `also`, `theme`, `age` in hours, `polarity`, `state`, `sources`, optional `records` (without it, the diamond is the usual size and its tip names no records), `weight`, `asset`, `agent`); up to 120 claims are drawn, the goal's own first, and the line under the title says how many were left out. It shares the asset health arena's stylesheet and legend and the goals perimeter's palette, so it follows the page style and theme the same way. WebGL and Lit, no new dependencies; mounts through chart-renderer and `@ui9000/widgets/lazy/goals-insights`.
- **bipartite-graph** (`ui9000-bipartite-graph`, chartType `bipartiteGraph` or `bipartite`): the Agent operations bipartite layout. The goals stand in a column on the left, each the goals perimeter's cloud of its agents with its progress ring and callout, against the resource groups they draw on in a column on the right. Each group is a diamond (empty when traffic flows, dotted when slowed, solid in the colour of the worst hold) with its name, status and instances (31,204 cameras), and a readout of goals, calls a minute and agents held. A ribbon joins each goal to each of its groups: the wider, the more calls a minute; in the held agents' colour, yellow where traffic is only slowed; light runs along it. Pointing at a goal or a group lights what it is tied to, and every mark explains itself in the shared chart tooltip. Drag to pan, scroll to zoom, double-click to reset; `problems-only` leaves only what is held standing out. A “Reading the map” legend button sits at the bottom left, the line under the title reads goals, agents and held with the ribbons' colour key on the right, and the map's corner says which of the fleet's groups are drawn (7 of 21). Readouts fold away under ~90% of the design size, and every label under ~45%. It takes the goals perimeter's payload, plus an optional `resourceGroups` catalog (`count`, `unit`, `healthy` / `degraded` / `impaired`) and `resourceGroupTotal`. It shares the goals perimeter's painter, palette and stylesheet, so it follows the page style and theme the same way. D3 and WebGL, no new dependencies; mounts through chart-renderer and `@ui9000/widgets/lazy/bipartite-graph`.
- **goal-burst** (`ui9000-goal-burst`, chartType `goalBurst` or `burst`): the Agent operations goal burst, one goal drawn as its traffic. Its agents are the goals perimeter's cloud, one dot an agent in its glass, with the progress ring round it; out of the cloud its calls are thrown as spikes into one sector per resource group it draws on, as wide as the group's share of the calls. A spike is as long as its call took to be answered on the clock the floor carries (dotted rings at 0.1s, 0.5s, 1s and 2s, their figures in the aisle facing the viewer): white where it got through, amber where it was throttled, and where it did not get through it runs on to the asset that stops it in the held agents' colour, so the calls held up on one asset fan into it. An arc across each sector marks where 95% of its calls are answered, and a band round it carries the group's assets, a tick each, with a ringed mark on each asset in trouble. A label beside the burst reads each group: its status, its assets (9 systems of record), calls a minute, 95% within, held up, and a line per asset in trouble; readouts fold away under the design size, and every label on a card too narrow for them. Only the legend button sits at the bottom left; the line under the title reads the goal's code, status, agents and held, with the spikes' colour key on the right, and the map's corner reads the groups drawn of the fleet's, their assets and calls a minute (5 of 21 resource groups · 56 assets · 16.7K calls /min). Drag to turn, scroll to zoom, shift-drag to pan, double-click to reset, click a sector to pick it out; `flat` is the plan view and `problems-only` leaves only what is held standing out. Every mark explains itself in the shared chart tooltip. It takes the asset health overview's payload, plus an optional `kind` per group (camera, store, system, app, tool, model, human: its usual answer time, and what its assets are called), `latency` (`p50`, `p95`; without it the kind's usual is drawn, and read as about: ~0.7s), `bytes`, `sharedWith`, and `resourceGroupTotal`. It shares the asset health arena's camera, labels and stylesheet and the goals perimeter's painter and palette, so it follows the page style and theme the same way. WebGL and Lit, no new dependencies; mounts through chart-renderer and `@ui9000/widgets/lazy/goal-burst`.

### Changed

- **network-graph** is rebuilt on the network design: the graph fills a dashed circle on a fixed canvas that scales with the widget, small nodes are rings and larger ones filled, every node is named under its circle, and names neither overlap each other nor lie on other nodes. A selected node dims the rest, gets a "+" badge (`onOpenFocus`) and lists its connections beside the graph, joined to it by dotted curves. The canvas has zoom buttons; a plain wheel stays with the page unless `wheel-zoom` is set.
- **network-graph** gains the panels of the network design. `topics` in the payload (node types otherwise) fill a topic list, and a picked topic opens a details column with its metrics, a chart per period and a `ranking`. Dates on nodes and links add a timeline that shows the graph as it stood on a date. The "+" of a selected node opens a focus view: the node in the middle, its `events` on the left, its links on the right, and a card with `metrics`, `bio`, topics, connections and the ranking. `labels` carry the words of the data. Below 900 px the details go under the graph, folded, and the topic list folds to its header; it goes above the legend only when the two do not fit side by side. The period and topic pickers use the chart menu's list. The legend starts folded. A `data-control` slot and a `message` property leave the data picker to the host.
- **network-graph** gains the Network / Heatmap views: the heatmap shows the graph as a node × node matrix on the matrix chart's grid, the most connected nodes first, and a row picked there stays selected in the graph. Node types take the page palette in order of first appearance.
- **network-graph** shows node values and legend values as plain numbers (`2,686`, not `$2686.00`), and legend values are compact only from 10,000.
- **network-graph** reads numbers of topics, ranking and metrics written as text (`"62.5"`) as numbers, and drops entries without a usable number or name; a topic without a value still shows as 0. A node or topic `color` is kept only when it is a plain colour (hex, name, `rgb()`/`hsl()` or `var(--…)`); anything else takes the page palette.
- **matrix-chart** is rebuilt on the Network + Heatmap design: a column header, column totals, row totals, row names over a bar chart of the row totals, cells whose opacity follows the value, and rows that scroll under a sticky header. A few rows shrink to fit a low widget. Categories go largest total first; numbers, dates and weekdays keep their order. Rows whose categories differ only in spaces are one row, and their values are combined the way the widget aggregates. Cells and totals follow the page style, and text and surfaces the host's tokens. `renderHeatmapGrid` draws the same grid for other widgets.
- **goals-perimeter** is rebuilt on the Agent operations design. The goals are clouds of their agents — one point an agent: white at work, grey idle, a purple ring awaiting, an orange dot blocked, a red cross failed, a yellow triangle degraded — drawn in WebGL with smoke, glass vessels, depth of field, sparks and bloom (a plain canvas where WebGL 2 is missing), under hairline instruments: a progress ring on a tick scale, an orbit of the resource groups the goal draws on (a diamond empty, dotted or solid in the held agents' colour with their count), lines joining goals that share a group (in a held colour when the same trouble holds both ends), and a callout with the goal's code, status and name, plus AGENTS / PROGRESS / BURN / HELD when the board is drawn at 90% of its design size or more. One orbit camera: drag to turn, shift-drag to pan, scroll to zoom, double-click to reset; `problems-only` leaves only what is held standing out; a “Reading the map” legend button sits at the bottom left, and the line under the title reads goals, agents and held. Every mark and control explains itself in the shared chart tooltip — a title, a line, the figures as rows — that follows the pointer. It fills the card and follows the page's light or dark theme: by day the picture is laid down in ink on a pale room. Its colours follow the page style like every other chart: SequentialColors1 lights the scene (glow, glass, healthy agents, hairlines, floor) and the secondary colour carries the traffic; held states keep the design system's dataViz hues. Goal names and readings are set in FuseDash's chart face and type scale (design-system body md and sm), and the subtitle line, codes and captions in its body/xs like every chart's subtitle; diamond names stay in mono. It takes goals (optional `code`, `statusLabel`, and a `position` with depth and radius), agent nodes (`id`, `state`, including `awaiting`), resource groups (`held`, `calls`), optional links and an exception count; with no links it joins goals through the groups they share. D3 and WebGL, no new dependencies.
- **asset-health-overview** is rebuilt on the Agent operations goal rings (AM-6). One goal opens as an arena: its agents, one dot each, sit in the section of the asset category their work is with, the held ones in front against the category's gate (white where calls get through, coloured for the share held up); behind the gate one cell per asset, problems lit with a beam; behind that the category's last 24 hours as a wall of bars when `day` is sent; the goal's progress as a ring in the middle; a label beside each section. The title reads the goal's code, status, agents and held count, and a legend button sits at the bottom left. Drag to turn, scroll to zoom, shift-drag to pan, double-click to reset, click a section to pick it out; `flat` is the plan view and `problems-only` dims what flows. Agents are drawn with WebGL 2, falling back to a canvas painter; status colours come from the design system's dataViz palette, the rest follows the page style. The shared chart tooltip gains an optional `body` line.

## 0.8.0 — 2026-10-26

### Breaking

- `WidgetHeaderHandlers` is no longer exported, and `headerHandlers` is no longer a property on chart elements or `ui9000-chart-renderer`. Hosts draw header buttons into the `actions` slot. With nothing slotted, the header keeps Download image and emits `ui9000-download`. On `header-variant="dash"`, slotted buttons stay hidden until the chart is hovered or focused, or the slotted element sets `data-open` (menu open) or `data-persist` (always visible, such as a public page).

### Added

- **goals-perimeter** (`ui9000-goals-perimeter`, chartType `goalsPerimeter`, `GoalsPerimeterChart`): the Agents Management goals perimeter (AM-2). Many agents arranged around a shared goal: each goal is a cloud of its agents inside a perimeter whose arc is the goal's health (green, amber below 80%, rose below 25%). Healthy, degraded, blocked and failed agents differ by colour and by marker (△, ⊘, ✕); resource-group diamonds sit at the centre, and ticks outside the ring grow with the exception count. Lines join goals, agents and external dependencies, red with a ⊘ where a connection is down. It takes goals, agent nodes (`id`, `state`), optional links and an exception count; the state legend and the exception count sit in the shell. Every mark explains itself on hover. A click on a cluster expands it: the goal fills the plot with its agents in one sector per health state, the reasons beside each, its resource groups named, and the goals and dependencies it is joined to around it; “All goals” or Escape zooms back out. Opening dispatches `goal-open`, closing `goal-close`. D3, `tier: "host"`; mounts through chart-renderer and `@ui9000/widgets/lazy/goals-perimeter`.
- **reasoning-orchestration-graph** (`ui9000-reasoning-orchestration-graph`, chartType `reasoningOrchestrationGraph`, `ReasoningOrchestrationGraph`): the Agents Management reasoning orchestration graph (AM-1). Reasoning stages, candidate paths, models and refinement steps, with the active path highlighted. The root sits at the bottom centre and depth grows outward: the widest stage (the exploration frontier) spans the plot as an arc and deeper stages climb toward the top, with the stage names down the right edge. Links are hairlines in their model's colour, red and dashed into a pruned node; candidate paths sit above them, subordinate; the active path glows from the root and warms to its model's colour. Independent resamples grow as small fans on the baseline. Model labels sit in the top corners, the legend bottom right, and up to three refinement notes hang off their nodes. The top chart compares a stage metric across depth over the breadth at each depth; step entropy, the refinement pipeline and compute scaling sit in panels under the plot. It takes stages, nodes, links, paths, an active path (by id or node ids), annotations and optional supporting metrics. Hover explains a node, a path or a stage; a click highlights a path, or the path to a node (`path-select`), and Escape returns to the active path. D3, `tier: "host"`; mounts through chart-renderer and `@ui9000/widgets/lazy/reasoning-orchestration-graph`.
- **asset-health-overview** (`ui9000-asset-health-overview`, chartType `assetHealthOverview`): the Agents Management asset health overview from Figma 278:52365. Agents sit on a stepped core with one state ring per step, assets are tiled in category sectors, the last 24h is the outer wall only when the payload sends error slots, and problems rise as beams with a callout and a detail card firing `show-agents` / `open-rule`. Drag to orbit, click a tile or header to isolate a category. Lit, `tier: "host"`; mounts through chart-renderer and `@ui9000/widgets/lazy/asset-health-overview`.

### Changed

- Chart text uses the FuseLab design-system type scale. HTML chrome mounts Typography, and SVG labels use the same Inter sizes, so a token change updates every chart. `@fuselab-creative/design-system` is a peer dependency and stays out of the published bundle.
- Series colors come from one page palette. A style change redraws bar, matrix, map, punchcard, reasoning, and network charts together.

## 0.7.5 — 2026-10-15

### Fixed

- Treemap and flow-sankey redraw when the host theme changes (live light/dark toggle without remount).
- Flow-sankey percentage gutter and stage headers use `fdColors(mode)` instead of the light-only `FD` ink.
- Flow-sankey inherited mode follows `paintMode` (same gate as other charts), not a light-default CSS var read.
- Flow-sankey ignores `data-theme` on `<html>` (FuseDash app chrome) so host `--ui9000-*` tokens still apply; only a local wrapper or the `theme` prop owns the stock palette.

### Changed

- `notifyHostTheme` / `HOST_THEME_EVENT` / `subscribeHostTheme` are exported from `@fusedashlabs/widgets/context` so hosts can signal a theme change after writing CSS variables on a chart element.

## 0.7.4 — 2026-10-06

### Added

- **incidents-review-card** (`ui9000-incidents-review-card`, chartType `incidentsReviewCard`): the Optivion incidents summary from Figma 34:24312. A title, an optional filter (a distance draws the scale mark), aggregated counts by state and an optional total. The counts are headlines and are never summed. One lifecycle track sits under the numbers, a segment per state sized by its count and grey ticks under the total, drawn only when incidents have a lifecycle. Two to six states share one layout. Lit, `tier: "host"`; mounts through chart-renderer and `@ui9000/widgets/lazy/incidents-review-card`.
- **power-path-card** (`ui9000-power-path-card`, chartType `powerPathCard`): the Optivion power-path card from Figma 34:23675. Title and asset badge, an existing health score with a compact line, a fault banner only while a fault is active, and a variable list of metrics whose status shows only with a level, status or thresholds. Lit, `tier: "host"`; mounts through chart-renderer and `@ui9000/widgets/lazy/power-path-card`.

- **component-asset-card** (`ui9000-component-asset-card`, chartType `componentAssetCard`): the Optivion component-asset card from Figma 34:23967. Asset image, name and id, one primary metric, an optional delta and an optional short trend (level-coloured line and track, breach pins, a cap for the latest reading) drawn only when history exists. The status mark shows only with a level or thresholds. Lit, `tier: "host"`; mounts through chart-renderer and `@ui9000/widgets/lazy/component-asset-card`.

- `ui9000-flow-sankey-chart`: stage columns joined by severity-colored ribbons, with a percentage gutter and click-to-highlight of a node's full cause-to-impact path. It takes a graph payload (`nodes`, `links`, `stages`) or a FuseDash widget whose `arrangeBy` lists the stage fields. `registerAllCharts` registers it. It ships from the package root, `./flow-sankey-chart`, and `./lazy/flow-sankey-chart`.
- FuseDash rows that share a stage pair fold into one ribbon colored by the severity carrying most of its value. Nodes take their severity the same way, so Info appears in the legend only when some flow is unclassified. A blank stage is bridged instead of dropping the row.
- Past 1,500 links the chart keeps the largest and notes how many it left out.
- The shell header takes an optional `subtitle` and `aside`, and can drop its actions. The HTML legend takes an optional title. Charts that pass neither keep their current DOM.
- `readThemeFromElement` takes an optional base palette. It defaults to the painted mode, as before.

## 0.7.3 — 2026-10-06

### Added

- `<ui9000-band-utilization-chart>` (`@fusedashlabs/widgets/band-utilization-chart`) draws one horizontal band per entity. Segments are shares of a 100% whole (`yAxe` is the row, `xAxe` is the share, `groupBy` is the segment). A row that does not sum to 100 is not rescaled.

## 0.7.2 — 2026-10-06

### Added

- `<ui9000-loss-indicator>` (`@fusedashlabs/widgets/loss-indicator`) reads one metric from a `WidgetItem`: `name`, `yAxe`, `data`, `axisDetails`, `limitsDomains`, and `domainsLimits`. Ticks past the marker stay grey. The trend arrow comes from the row, or from the previous row of the same metric.

## 0.7.1 — 2026-10-02

### Added

- Dark maps use `mapbox-dark-token`, `MAPBOX_DARK_TOKEN`, or `STORYBOOK_MAPBOX_DARK_TOKEN`. The dark style is a different Mapbox account, so the light token cannot load it. Terrain keeps the light token.

## 0.7.0 — 2026-10-02

### Added

- `mode: 'auto'` resolves to light or dark from `prefers-color-scheme`. `resolveElementMode` picks an inline `--ui9000-mode`, then the computed value, then `data-theme`, then the media query.
- Dark shell tokens (`surface`, `text`, `grid`, `border`) and `fdColors`, so axis, polar, specialty, and map ink can follow the host.
- Charts redraw when the host theme changes.

### Fixed

- Charts ignored the host theme and stayed on the light card. Dark paint waits until the host writes the surface token, so `data-theme` alone cannot put light ink on a white card.
- Status gauge, KPI card, inspector, and the chart menu follow the same host surface and text tokens. The gauge has no separate dark variant.
- Two series colors that failed on the dark card are lifted. The inspector starts collapsed, and the chooser badge stays readable on a dark surface.

### Changed

- Storybook groups charts by the engine families. Playground (engine and inspector) is last. The JSON tester and the render component sit under the introduction.

### Bundle

- Combined entry set: 13.55 KB gz / all dist JS 392.96 KB gz — **GO** (500 KB budget).

## 0.6.2 — 2026-10-01

### Fixed

- Chart rows stay in memory. A host that rewrites the `data` attribute after the plot is drawn no longer clears the chart while the header stays. Custom widget keeps the same in-memory payload.

## 0.6.1 — 2026-09-29

### Changed

- Status gauge dial: slightly rounded caps, green-to-red fill and rail, hairlines every 2%, ticks every 20%, beads at 25/50/75, and a value cut that extends 2px past the band.

## 0.6.0 — 2026-09-25

### Added

- `<ui9000-inspector>` (`@fusedashlabs/widgets/inspector`) renders one frozen decision trace: objective, profile keys, candidates, winner, rejections, actions, risk band, and outcome. Dataset rows in the trace are refused. v1 traces still render; an out-of-enum risk band is shown as itself.
- `<ui9000-status-gauge-widget>` (`@fusedashlabs/widgets/status-gauge-widget`) renders one gauge plus metric cards in light and dark themes, on the shared chart palette.
- Chart headers and tooltips match the FuseDash client: the same header actions, and a hover tip that stays visible inside the page cell.

### Changed

- Bar objects keep distinct axes and grouping. A series column becomes `groupBy` only when it is not the category, and long category lists flip horizontal.
- Histogram, map, KPI, and network follow the mcp-ui field rules: axes stay unique, histogram bins use an object id, and network links drop self-edges.
- Fixtures, stories, and traces fail closed when they carry raw dataset rows.

### Fixed

- Hosted Storybook (`/storybook/`) no longer tree-shakes custom-element registrations, so charts and engine playground widgets render. Map stories load GeoJSON/PMTiles from the Storybook base path, not origin `/pmtiles` (404 on mcp.ui9000.com).

### Bundle

- Engine catalog lazy entries (19 ids, map excluded): **4.32 KB gz**. `map-chart` is **0.38 KB gz**. Combined entry set: 13.46 KB gz / all dist JS 386.53 KB gz — **GO** (500 KB budget).

## 0.5.0 — 2026-09-09

### Added

- **Engine catalog** (`@fusedashlabs/widgets/catalog`): `loadEngineCatalog()` / `ENGINE_TARGET_IDS`. Twenty beachhead ids carry eligibility, disqualify reasons, closed `DataProfile` eval cases, and a11y notes. BI charts stay `substrate`; `custom-widget` and `chart-renderer` are `host`.
- Primitives **table**, **text**, **image** as standalone elements. Custom widget panes mount them (no duplicated markup).
- Cyber surfaces: **event-timeline**, **evidence-panel**, **entity-detail**.
- Form controls: text/number/select/multi-select/checkbox/date, **form** (`ui9000-submit`), **button** / **approval-bar** (`ui9000-action`). Unlabelled controls do not render. Approval bar is display-only in a foreign host.

### Changed

- README documents engine vs substrate vs host. Storybook `Engine/Playground` has one story per engine id (20).

### Bundle

- Engine catalog lazy entries (19 ids, map excluded): **4.33 KB gz**. `map-chart` is **0.39 KB gz** and stays out of the D3 500 KB budget (`MAP_DECISION.md`). Combined entry set: 13.02 KB gz / all dist JS 371.11 KB gz — **GO**.

## 0.4.5 — 2026-09-08

### Added

- Custom widget panes now render **table**, **text**, and **image** (plus existing KPI band and chart panes). Table columns follow FuseDash `headers[].contains.source` (`dataset` via `tablePreviewRows`, `chart` via `data`, `static` via `tableData`). Text is read-only markdown; images require an `http(s)` URL.

## 0.4.4 — 2026-09-08

### Fixed

- Country join indexes `Czechia` against Natural Earth `Czech Rep.` / `Czech Republic`.

## 0.4.3 — 2026-09-07

### Fixed

- KPI widget unwraps signed data-link envelopes (`data.items` / `config.items`) instead of treating the persist wrapper as a single empty KPI.

## 0.4.2 — 2026-09-07

### Fixed

- Map chart: set host attrs before connecting the custom element, read `MAP_GEOJSON_BASE_URL` from `__RUNTIME_CONFIG__`, and do not cache failed GeoJSON fetches. Empty state distinguishes a failed boundaries download from a missing host URL.

## 0.4.1 — 2026-09-07

### Added

- KPI widget layouts now match FuseDash: **single**, **grid**, and **advanced** (nested chart + supporting KPIs underneath). Storybook stories are the client types: `single_value`, `trend`, `overall`, `comparison`, `high/low`, `high/low_overall`, `high/low_trend`, plus advanced with supporting KPIs.
- `<ui9000-partial-dependence-chart>` — D3 port of FuseDash PartialDependenceChart (ICE curves + dashed average) for MCP chat (FUS-4004).

### Changed

- Map `usageConditions.hostReady` is now `true`. `canRenderChartType('mapChart' | 'UniversalMap')` is open so MCP hosts can inline `<ui9000-map-chart>` once they pass `mapbox-token` / `geojson-base-url` / `pmtiles-base-url`.

### Fixed

- Keep every `lit` / `lit/*` import external in the published dist. KPI's `style-map` directive was missing from the Rollup externals list, so Vite rewrote it to `../../../node_modules/lit-html/...` and FuseDash / pnpm hosts failed to resolve it.

## 0.4.0 — 2026-09-04

### Removed

- `<ui9000-donut-group-chart>` — port of an unwired client widget (`DonutGroupChart` is not in `WIDGETS`). Use `<ui9000-donut-chart>` for a donut.

### Added

- `<ui9000-map-chart>` — FuseDash MapBox / UniversalMap as a Shadow DOM web component (choropleth, bubbles, markers, spikes). `mapbox-gl` is an optional peer, loaded only from the map entry. Centroid GeoJSON is fetched at runtime (`geojson-base-url`); choropleth polygon fills come from PMTiles (`pmtiles-base-url`), not from those GeoJSON files. Overlay legend lists every layer (name, checkbox, average) with dual thumbs that filter value zones without rebuilding the map.
- Lazy entry `@fusedashlabs/widgets/lazy/map-chart`; `resolveChartTarget` routes `mapChart` / `UniversalMap`. `canRenderChartType` stays false until host wiring (`usageConditions.hostReady`).
- Storybook stories with `map.fusedash.json` (FuseDash `DEFAULT_MAP`).
- `<ui9000-matrix-chart>` — D3 port of FuseDash MatrixChart (heatmap) for MCP chat (FUS-3992).
- `<ui9000-treemap-chart>` on `main` (FUS-3989) — already documented under 0.3.0; now shipped in this release.

### Fixed

- Map host gate stays closed so mcp-ui does not inline an empty map before token / GeoJSON / PMTiles are wired. `<ui9000-chart-renderer>` forwards `mapbox-token`, `geojson-base-url`, and `pmtiles-base-url`.
- Missing `mapbox-gl` peer fails closed with an empty-state reason instead of a blank chart root.

## 0.3.1 — 2026-09-01

### Fixed

- Publish to `https://registry.npmjs.org` (`npmPublishRegistry`). `v0.3.0` tagged but never reached npm (still 0.2.0).

## 0.3.0 — 2026-09-01

### Fixed

- Chart shell and per-chart plot layouts use explicit min-heights so MCP/chat hosts that only set `:host { min-height }` no longer collapse the plot to zero.
- Package `sideEffects` lists custom-element / lazy entrypoints so bundlers do not tree-shake `customElements.define` (blank host).

### Changed

- Package manager is Yarn Berry 4.x only (`yarn.lock`); npm/pnpm lockfiles removed.
- npm package renamed to `@fusedashlabs/widgets` (custom element tags remain `ui9000-*`).

### Added

- `<ui9000-network-graph>` — D3 force-directed network graph (nodes, links, drag, hover tooltips).
- Lazy entry `@fusedashlabs/widgets/lazy/network-graph`; `networkGraphChart` dispatch in `<ui9000-chart-renderer>`.
- `<ui9000-sankey-chart>` — D3 port of FuseDash SankeyChart (node/link flow, horizontal layout).
- Lazy entry `@fusedashlabs/widgets/lazy/sankey-chart`.
- `<ui9000-radial-bar-chart>` — D3 port of FuseDash RadialBarChart (one ring per category over a 270° sweep, negative values run back from zero).
- Lazy entry `@fusedashlabs/widgets/lazy/radial-bar-chart`.
- Storybook stories with `radial-bar.fusedash.json` fixture.
- `formatCapitalizedWords` / `formatFuseNumber` / `formatValueWithUnit` moved to shared `utils/format-text.ts` (sankey now re-exports them).
- `<ui9000-bias-variance-tradeoff-chart>` — D3 port of FuseDash BiasVarianceTradeoffChart (continuous x, monotone curves, crosshair hover that dims sibling curves, `domainsLimits` reference bands).
- Lazy entry `@fusedashlabs/widgets/lazy/bias-variance-tradeoff-chart`.
- Storybook stories with the `bias-variance-tradeoff.fusedash.json` and `bias-variance-tradeoff-limits.fusedash.json` fixtures.
- `<ui9000-gini-impurity-entropy-chart>` — D3 port of FuseDash GiniImpurityEntropyChart (entropy / Gini / misclassification curves over the class probability p, optional p-hat, confidence-interval and split annotations).
- Lazy entry `@fusedashlabs/widgets/lazy/gini-impurity-entropy-chart`, and `giniImpurityEntropyChart` dispatch in `<ui9000-chart-renderer>`.
- Storybook stories with `gini-impurity-entropy.fusedash.json` fixture.
- `<ui9000-spark-line-chart>` — D3 port of FuseDash SparkLineChart (datetime x, multi-series groupBy, crosshair hover).
- Lazy entry `@fusedashlabs/widgets/lazy/spark-line-chart`.
- Storybook stories with `spark-line.fusedash.json` fixture.
- `<ui9000-spark-area-chart>` — D3 port of FuseDash SparkAreaChart (SparkLine + area fill to y=0 at opacity 0.1).
- Lazy entry `@fusedashlabs/widgets/lazy/spark-area-chart`.
- Storybook stories with `spark-area.fusedash.json` fixture.
- `<ui9000-scatter-sparkline-chart>` — D3 port of FuseDash ScatterSparklineChart (aggregated datetime line + gradient fill + jittered scatter markers).
- Lazy entry `@fusedashlabs/widgets/lazy/scatter-sparkline-chart`.
- Storybook stories with `scatter-sparkline.fusedash.json` fixture.
- `<ui9000-chart-renderer>` — FuseDash ChartRenderer dispatcher (chartType → lazy chart mount).
- Lazy entry `@fusedashlabs/widgets/lazy/chart-renderer`.
- Storybook stories dispatching line, pie, spark-line, and scatter-sparkline fixtures.
- `<ui9000-radar-chart>` — D3 port of FuseDash RadarChart (single + grouped, polar grid, marker hover).
- Lazy entry `@fusedashlabs/widgets/lazy/radar-chart`.
- Storybook stories with `radar.fusedash.json` and `radar-grouped.fusedash.json` fixtures.
- `<ui9000-waterfall-chart>` — D3 port of FuseDash WaterfallChart (horizontal/vertical, cumulative levels + delta-flag fixtures).
- Lazy entry `@fusedashlabs/widgets/lazy/waterfall-chart`.
- Storybook stories with `waterfall.fusedash.json` fixture.
- `<ui9000-violin-chart>` — D3 port of FuseDash ViolinChart (horizontal/vertical KDE + box overlay).
- Lazy entry `@fusedashlabs/widgets/lazy/violin-chart`.
- Storybook stories with `violin.fusedash.json` fixture.
- `<ui9000-area-grouped-bar-chart>` — D3 port of FuseDash AreaGroupedBarChart (grouped bars + area/line overlay, vertical).
- Lazy entry `@fusedashlabs/widgets/lazy/area-grouped-bar-chart`.
- Storybook stories with `area-grouped-bar.fusedash.json` fixture.
- `<ui9000-treemap-chart>` — D3 port of FuseDash Treemap (`treemapBinary` tiles, single area-proportional layout or the grouped card mosaic when `subgroup` adds a second dimension, magnitude color bands, `Low → High` palette legend).
- Lazy entry `@fusedashlabs/widgets/lazy/treemap-chart`, and `treemapChart` dispatch in `<ui9000-chart-renderer>`.
- Storybook stories with `treemap.fusedash.json` fixture.
- `<ui9000-area-chart>` — D3 port of FuseDash AreaChart (grouped + stacked, gradient fill).
- Lazy entry `@fusedashlabs/widgets/lazy/area-chart`.
- Storybook stories with `area.fusedash.json` fixture.
- `<ui9000-donut-chart>` — D3 port of FuseDash DonutChart (pie + inner hole, 30% / min 25px ring).
- Lazy entry `@fusedashlabs/widgets/lazy/donut-chart`.
- Storybook stories with `donut.fusedash.json` fixture.
- `<ui9000-kpi-widget>` — Lit port of FuseDash KPI cards (`single_value` grid + `high/low_overall`).
- Lazy entry `@fusedashlabs/widgets/lazy/kpi-widget`.
- Storybook stories with `kpis.fusedash.json` and `kpi-high-low.fusedash.json` fixtures.
- `<ui9000-pie-chart>` — D3 port of FuseDash PieChart (full disc + donut via `inner-radius-ratio`).
- Lazy entry `@fusedashlabs/widgets/lazy/pie-chart`.
- Storybook stories with `pie.fusedash.json` fixture.
- `<ui9000-polar-area-chart>` — D3 port of FuseDash PolarAreaChart (equal-angle wedges on a five-ring radial grid).
- Lazy entry `@fusedashlabs/widgets/lazy/polar-area-chart`.
- Storybook stories with `polar-area.fusedash.json` fixture.
- `<ui9000-scatter-plot>` — D3 port of FuseDash ScatterPlot (groupBy markers, optional reference line).
- Lazy entry `@fusedashlabs/widgets/lazy/scatter-plot-chart`.
- Storybook stories with `scatter.fusedash.json` fixture.
- `<ui9000-bubble-chart>` — D3 port of FuseDash BubbleChart (linear X/Y, abs(y) radius bands, groupBy fill).
- Lazy entry `@fusedashlabs/widgets/lazy/bubble-chart`.
- Storybook stories with `bubble.fusedash.json` fixture.
- `<ui9000-donut-group-chart>` — D3 port of FuseDash DonutGroupChart (KPI gauges against `maximalValue`, breakdown donuts, status badges).
- Lazy entry `@fusedashlabs/widgets/lazy/donut-group-chart`.
- Storybook stories, playground panel and `docs/DONUT_GROUP_CHART.md`.
- `<ui9000-parallel-coordinates-chart>` — D3 port of FuseDash ParallelCoordinatesChart (one linear axis per dimension, a polyline per record, horizontal and vertical orientations, click an axis to move the colour ramp onto it).
- Lazy entry `@fusedashlabs/widgets/lazy/parallel-coordinates-chart`.
- Storybook stories (Horizontal, Vertical, ChatRows) and the FuseDash Iris fixture `src/stories/fixtures/parallel-coordinates.fusedash.json`.

### Changed

- `<ui9000-parallel-coordinates-chart>` renders its colour ramp as an SVG gutter legend rather than the usual HTML legend above the plot — a documented exception to the house rule, kept so the widget matches the client's layout. Recorded in the chart's `metadata.json` under `divergences`.

### Fixed

- `<ui9000-parallel-coordinates-chart>` vertical orientation puts the axis maximum at the top. The client's `VerticalParallelCoordinatesChart` transposed the horizontal variant without flipping the SVG y range, so its axes ran inverted and contradicted its own colour ramp. Horizontal is the acceptance path; the vertical divergence is deliberate.

### Changed

- `docs/BUNDLE_SIZE_REPORT.json` is no longer tracked in git. `npm run build` still
  writes it locally and CI uploads it as a workflow artifact.

### Publish

Push tag `v0.3.0` on `main` to run `.github/workflows/release.yml` (`yarn npm publish`).

## 0.2.0 — 2026-08-26

### Added

- `<ui9000-step-line-chart>` — D3 port of FuseDash StepLineChart (KS/ROC overlays, multi-series, time/categorical x).
- Lazy entry `@fusedashlabs/widgets/lazy/step-line-chart`.
- Storybook stories and `docs/STEP_LINE_CHART.md`.

### Fixed

- ESLint flat config: browser/vitest/node globals (CI `lint` step).
- `yarn build` now refreshes `docs/BUNDLE_SIZE_REPORT.json`.

### Publish

Requires `NPM_TOKEN` in GitHub repo secrets. Push tag `v0.2.0` on `main` to run `.github/workflows/release.yml`.

## 0.1.0 — 2026-08-24

- Initial publish: line chart, lollipop, context, lazy loaders.
