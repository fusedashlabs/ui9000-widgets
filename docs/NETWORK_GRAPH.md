# NetworkGraph — D3 port (FUS-4001, FUS-4301)

## Source → target

| FuseDash | ui9000-widgets |
|----------|----------------|
| `Widgets/NetworkGraph` (`useForceGraph`, Redux, fixed 2000×1375 canvas) | `<ui9000-network-graph>` |
| `components/GraphSvg.tsx`, `hooks/useForceGraph.ts` | `render/draw.ts` |
| `components/Legend/Legends.tsx` (two-thumb size filter) | HTML legend in `element/ui9000-network-graph.ts` |
| `components/FocusView.tsx` | `render/focus-view.ts`, `renderFocusHeader` in `element/panels.ts` |
| `components/panels/MetricChart.tsx` | `render/metric-chart.ts` |
| `components/panels/*` (topics, timeline, sidebar, node card) | Lit templates in `element/panels.ts`, CSS in `element/panel-styles.ts` |
| `components/NetworkPanels.styles.ts` | `element/panel-styles.ts`: `--ui9000-*` tokens and the design-system type scale, not the client's hexes |
| `utils/{graphUtils,nodeUtils,linkUtils,filterUtils}.ts` | `lib/domain.ts`, `lib/fit.ts` |
| `utils/{timeline,topics,nodeDetails,series,initials,formatMetric}.ts` | `lib/timeline.ts`, `lib/topics.ts` |
| `components/ProjectDatasetNetwork.tsx`, `DatasetPicker.tsx` | Stay in the host: it fills the `data-control` slot and sets `message` |

## Stack

**D3 only** — `d3-force`, `d3-drag`, `d3-zoom`, `d3-selection`, `d3-scale`, `d3-shape`. No Visx, no `import * as d3`.
Charts are drawn by D3 under `render/`; the panels around them are Lit templates fed by props.

## API

```html
<ui9000-network-graph
  data='{"nodes":[{"id":"a","label":"A","value":10,"type":"cloud"}],
         "links":[{"source":"a","target":"b","value":1200}]}'
  chart-title="Exposure network"
  show-legend
  show-tooltip
></ui9000-network-graph>
```

Also accepts a FuseDash widget payload (graph in `data[0]`) and a bare links array,
from which the nodes are derived. Caps: `MAX_NETWORK_NODES` 250, `MAX_NETWORK_LINKS` 600.

| Attribute / slot | Purpose |
|------------------|---------|
| `show-connections` | The selected node's connections listed beside the graph (default off). While a node is selected, a **Connections list** checkbox by the zoom buttons lets the viewer turn it on or off |
| `selected-label` | How the selected node shows its name and value: `tag`, a dark tag beside it (default), or `name`, its name under it in bold. A badge on the tag's right edge ("Collapse label") or beside the bold name ("Expand label") lets the viewer switch, on hover or with the keyboard; their choice holds for later selections |
| `wheel-zoom` | A plain wheel zooms. Set it on dashboards, never in the chat |
| `message` | Text over the stage while the host has no graph to give |
| `slot="data-control"` | Host control in the top row, between the view toggle and the zoom buttons; left out when there is no room |

## Panels

Each panel appears only when the data has what it shows. The full shape is in
`propsSchema` of `metadata.json`.

| Payload | Adds |
|---------|------|
| none | Topic list from the node types, with their link counts |
| `topics` | Topic list with values and trends; `selected` picks one on open |
| `topics[].metrics`, `ranking` | Details column: metric tiles, chart by period, ranking |
| `date` on nodes or links, two or more dates | Timeline; the graph opens on the latest date |
| `events`, `metrics`, `bio`, `role` on nodes | Focus view arcs and the node card |
| `labels` | The data's own words, and a single node type in the legend (several are always listed) |
| `selected: true` on a node | That node is selected when the graph opens |

| Width of the widget | Layout |
|---------------------|--------|
| 900 px and up | Details in a column beside the graph |
| below 900 px | Details under the graph, folded to one line titled with the topic, or with the ranking's title (`labels.ranking`) when the topic has no metrics and only the ranking shows; the topic list folds to its header |
| below 560 px | Topic list over the graph instead of in the timeline row |
| topic list and legend too wide together | Topic list above the legend |

## Visual parity (plot)

- Nodes fill a dashed circle on a fixed canvas that the SVG view box scales to the widget
- Node radius from quantile breakpoints over node values (`NODE_SIZES`, 7 buckets)
- Small nodes are rings, larger ones filled; node types take the page palette in order of first appearance
- Every node is named under its circle; names do not overlap each other or other nodes
- Every node glows faintly in its colour. A selected node dims the rest, glows harder, gets a "+" badge and a dark tag with its name and value. With `show-connections` (or the **Connections list** checkbox), it lists its connections beside the graph: on the side of the stage away from the node (mirrored on the left, dots facing the graph), over a fade of the graph (deeper while hovered), with the graph slid aside when the node would still sit under the list. Placed once per selection, not on every pan
- A selected topic (in "Trends by Topics", the focus view or the node card) brings its nodes forward: they glow harder and keep full colour and strong names, the other nodes dim, and the links between two of its nodes darken while the others fade. Its nodes are those of its type, those that list it in `topics`, and the node named after it. A selected node takes over the dimming and the links, but its dimming leaves the topic's nodes as they are: their glow, colour and names stay as with the topic alone. A topic with no shown node has a dashed border on its selected card and dims the whole graph slightly instead (`topicEmptyOpacity`): nothing on it belongs to the topic. A topic's ring takes its `color`, else its first node's colour, else grey: nothing in the graph matches it. A coloured ring fades to 45%, as a hidden legend row does, while the filters hide all of the topic's nodes; so does the value of a topic built from the node types (a count of its links on the graph), not a value the data gives
- Its links widen with their value (`scaleLinkWidthByMax`, client parity), take the far node's colour fading away from the selection, show their direction with a chevron pattern from `source` to `target` (bands bent in the middle, edge to edge of the line: `ACTIVE_LINK_CHEVRON`; pinned to the selected node's end and cut off at the line's ends, so dragging a node does not shift them), and carry their value in a dark tag at the middle
- Every node's value is under its name; a node's footprint makes room for it
- Hubs are pulled toward the middle harder with each link (`HUB_PULL`), so the links of a selection fan out
- Legend: two sections that fold on their own, both folded on open. Folded, only "Legend" shows; opening it opens the size section too, until that is folded by hand. The "Legend" arrow folds only the types: an open size section stays. A click on the title "Legend" itself (not its arrow) folds the whole legend to its header and, clicked again (or its arrow), opens it as it was; with the legend folded already, it opens it as its arrow does. Under "Legend", the node types, each with a checkbox that hides or shows its nodes and their links when there are several. Under "Node size" (with `labels.nodeValue` after it), half-bubble buckets over a tinted track and the two-thumb size filter; titled "Legend" itself when there are no types
- Node names are drawn on the scaled canvas, so their on-screen size follows the widget; they are the one text outside the type scale

## Layout: fixed canvas

As in the client, the graph is laid out on a fixed canvas and the view box scales
it to the widget, so a resize never touches the layout. A card is read at a glance
rather than watched, so the simulation is stepped to rest before the first paint;
dragging a node restarts it, and a released node eases back inside the circle.

## Interaction never rebuilds the plot

Per the [port-chart skill](../.cursor/skills/port-chart/SKILL.md), only data,
theme and public property changes go through a full render. Everything else is
applied in place through the controller returned by `renderNetworkGraph`:

| Interaction | Path | Cost |
|-------------|------|------|
| Hover / select | `setNetworkGraphActive()` → `refresh()` | attribute writes |
| Legend size filter and type checkboxes, timeline | `updateNetworkGraphVisibility()` → `setVisible()` | opacity + `pointer-events` |
| Heatmap row, focus item | `setHeatmapSelectedRow()`, `setFocusViewSelection()` | attribute writes |
| Container resize | `resizeNetworkGraph()` | none: the view box scales |
| Drag / zoom | `d3-drag` / `d3-zoom` | simulation `alphaTarget` |
| Heatmap, focus view | drawn over the graph, which stays laid out underneath | their own draw, once |

Filtered-out nodes and links **stay in the simulation** — hiding them is a paint
change only, so the layout holds steady and the camera does not jump (client
parity). A resize re-frames the settled layout and never re-runs the force ticks.

`_activeNodeId`, `_range`, `_date` and the other panel state are `@state` because
the panels re-render with them; `chartPropsChanged()` keeps them out of the redraw
path. A new date redraws the heatmap, whose rows change with it.

## Chat-safe zoom

By default a plain wheel scrolls the transcript and zoom needs ctrl/cmd + wheel;
hosts opt in to plain-wheel zoom with `wheel-zoom`. Drag-to-pan is ignored over a
node so node dragging still works.

Once the view or the layout leaves how the graph opened (a zoom, a pan, a dragged
node), a **Reset view** button slides out from under the zoom-in button (and back
under it when clicked): it eases the nodes
back to where they opened and the view back to its opening zoom and place, and the
graph slides clear of an open connections list again. That slide counts as part of
the opening view, so it never shows the button, and when the list is turned off
the graph glides back from it to where it opened, unless the viewer has moved the
view or a node since. A cleared selection leaves the slide, ready for the next one.

A double click with cmd (macOS) or alt (Windows, Linux; either works on both)
resets the view alone, for nodes arranged on purpose; a plain double click still
zooms in. Ctrl is left out: on macOS ctrl and a click opens the context menu. The
clicks of that double click neither select nor clear a node.

## Host wiring

The client already maps `networkGraphChart` to this element, and `mcp-ui` renders
it in the chat. To take the panels up, hosts pass the graph with its `topics`,
`ranking` and `labels` in `data[0]` and set `wheel-zoom` on dashboards. The dataset
picker of a blank-page network goes in the `data-control` slot.
