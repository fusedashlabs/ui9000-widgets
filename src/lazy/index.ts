export type ChartKind =
  | 'line-chart'
  | 'area-chart'
  | 'area-grouped-bar-chart'
  | 'lollipop'
  | 'step-line-chart'
  | 'spark-line-chart'
  | 'spark-area-chart'
  | 'scatter-sparkline-chart'
  | 'chart-renderer'
  | 'bar-chart'
  | 'histogram-chart'
  | 'punchcard-chart'
  | 'matrix-chart'
  | 'box-plot-chart'
  | 'violin-chart'
  | 'waterfall-chart'
  | 'sankey-chart'
  | 'flow-sankey-chart'
  | 'advanced-sankey-chart'
  | 'dental-chart'
  | 'chord-flow-chart'
  | 'chord-network-chart'
  | 'arc-diagram-chart'
  | 'gantt-chart'
  | 'dot-strip-chart'
  | 'heat-strip-chart'
  | 'parallel-coordinates-chart'
  | 'pie-chart'
  | 'band-utilization-chart'
  | 'donut-chart'
  | 'polar-area-chart'
  | 'scatter-plot-chart'
  | 'network-graph'
  | 'bias-variance-tradeoff-chart'
  | 'bubble-chart'
  | 'radar-chart'
  | 'radial-bar-chart'
  | 'treemap-chart'
  | 'partial-dependence-chart'
  | 'kpi-widget'
  | 'incidents-review-card'
  | 'loss-indicator'
  | 'status-gauge-widget'
  | 'power-path-card'
  | 'aircraft-seat-map'
  | 'component-asset-card'
  | 'goals-perimeter'
  | 'bipartite-graph'
  | 'reasoning-orchestration-graph'
  | 'goals-dependency-graph'
  | 'asset-health-overview'
  | 'goals-insights'
  | 'goal-burst'
  | 'gini-impurity-entropy-chart'
  | 'map-chart'
  | 'custom-widget'
  | 'table'
  | 'text'
  | 'image'
  | 'event-timeline'
  | 'evidence-panel'
  | 'entity-detail'
  | 'text-input'
  | 'number-input'
  | 'select'
  | 'multi-select'
  | 'checkbox'
  | 'date-input'
  | 'button'
  | 'form'
  | 'approval-bar';

export interface LazyChartModule {
  register: () => void;
}

const loaders: Record<ChartKind, () => Promise<LazyChartModule>> = {
  'line-chart': async () => {
    const mod = await import('../components/line-chart/index.js');
    return { register: mod.registerLineChart };
  },
  'area-chart': async () => {
    const mod = await import('../components/area-chart/index.js');
    return { register: mod.registerAreaChart };
  },
  'area-grouped-bar-chart': async () => {
    const mod = await import('../components/area-grouped-bar-chart/index.js');
    return { register: mod.registerAreaGroupedBarChart };
  },
  lollipop: async () => {
    const mod = await import('../components/lollipop/index.js');
    return { register: mod.registerLollipop };
  },
  'step-line-chart': async () => {
    const mod = await import('../components/step-line-chart/index.js');
    return { register: mod.registerStepLineChart };
  },
  'spark-line-chart': async () => {
    const mod = await import('../components/spark-line-chart/index.js');
    return { register: mod.registerSparkLineChart };
  },
  'spark-area-chart': async () => {
    const mod = await import('../components/spark-area-chart/index.js');
    return { register: mod.registerSparkAreaChart };
  },
  'scatter-sparkline-chart': async () => {
    const mod = await import('../components/scatter-sparkline-chart/index.js');
    return { register: mod.registerScatterSparklineChart };
  },
  'chart-renderer': async () => {
    const mod = await import('../components/chart-renderer/index.js');
    return { register: mod.registerChartRenderer };
  },
  'bar-chart': async () => {
    const mod = await import('../components/bar-chart/index.js');
    return { register: mod.registerBarChart };
  },
  'histogram-chart': async () => {
    const mod = await import('../components/histogram-chart/index.js');
    return { register: mod.registerHistogramChart };
  },
  'punchcard-chart': async () => {
    const mod = await import('../components/punchcard-chart/index.js');
    return { register: mod.registerPunchcardChart };
  },
  'matrix-chart': async () => {
    const mod = await import('../components/matrix-chart/index.js');
    return { register: mod.registerMatrixChart };
  },
  'box-plot-chart': async () => {
    const mod = await import('../components/box-plot-chart/index.js');
    return { register: mod.registerBoxPlotChart };
  },
  'violin-chart': async () => {
    const mod = await import('../components/violin-chart/index.js');
    return { register: mod.registerViolinChart };
  },
  'waterfall-chart': async () => {
    const mod = await import('../components/waterfall-chart/index.js');
    return { register: mod.registerWaterfallChart };
  },
  'sankey-chart': async () => {
    const mod = await import('../components/sankey-chart/index.js');
    return { register: mod.registerSankeyChart };
  },
  'advanced-sankey-chart': async () => {
    const mod = await import('../components/advanced-sankey-chart/index.js');
    return { register: mod.registerAdvancedSankeyChart };
  },
  'dental-chart': async () => {
    const mod = await import('../components/dental-chart/index.js');
    return { register: mod.registerDentalChart };
  },
  'flow-sankey-chart': async () => {
    const mod = await import('../components/flow-sankey-chart/index.js');
    return { register: mod.registerFlowSankeyChart };
  },
  'chord-flow-chart': async () => {
    const mod = await import('../components/chord-flow-chart/index.js');
    return { register: mod.registerChordFlowChart };
  },
  'chord-network-chart': async () => {
    const mod = await import('../components/chord-network-chart/index.js');
    return { register: mod.registerChordNetworkChart };
  },
  'arc-diagram-chart': async () => {
    const mod = await import('../components/arc-diagram-chart/index.js');
    return { register: mod.registerArcDiagramChart };
  },
  'gantt-chart': async () => {
    const mod = await import('../components/gantt-chart/index.js');
    return { register: mod.registerGanttChart };
  },
  'dot-strip-chart': async () => {
    const mod = await import('../components/dot-strip-chart/index.js');
    return { register: mod.registerDotStripChart };
  },
  'heat-strip-chart': async () => {
    const mod = await import('../components/heat-strip-chart/index.js');
    return { register: mod.registerHeatStripChart };
  },
  'parallel-coordinates-chart': async () => {
    const mod = await import('../components/parallel-coordinates-chart/index.js');
    return { register: mod.registerParallelCoordinatesChart };
  },
  'pie-chart': async () => {
    const mod = await import('../components/pie-chart/index.js');
    return { register: mod.registerPieChart };
  },
  'band-utilization-chart': async () => {
    const mod = await import('../components/band-utilization-chart/index.js');
    return { register: mod.registerBandUtilizationChart };
  },
  'donut-chart': async () => {
    const mod = await import('../components/donut-chart/index.js');
    return { register: mod.registerDonutChart };
  },
  'polar-area-chart': async () => {
    const mod = await import('../components/polar-area-chart/index.js');
    return { register: mod.registerPolarAreaChart };
  },
  'scatter-plot-chart': async () => {
    const mod = await import('../components/scatter-plot-chart/index.js');
    return { register: mod.registerScatterPlot };
  },
  'network-graph': async () => {
    const mod = await import('../components/network-graph/index.js');
    return { register: mod.registerNetworkGraph };
  },
  'bias-variance-tradeoff-chart': async () => {
    const mod = await import('../components/bias-variance-tradeoff-chart/index.js');
    return { register: mod.registerBiasVarianceTradeoffChart };
  },
  'bubble-chart': async () => {
    const mod = await import('../components/bubble-chart/index.js');
    return { register: mod.registerBubbleChart };
  },
  'radar-chart': async () => {
    const mod = await import('../components/radar-chart/index.js');
    return { register: mod.registerRadarChart };
  },
  'radial-bar-chart': async () => {
    const mod = await import('../components/radial-bar-chart/index.js');
    return { register: mod.registerRadialBarChart };
  },
  'treemap-chart': async () => {
    const mod = await import('../components/treemap-chart/index.js');
    return { register: mod.registerTreemapChart };
  },
  'partial-dependence-chart': async () => {
    const mod = await import('../components/partial-dependence-chart/index.js');
    return { register: mod.registerPartialDependenceChart };
  },
  'custom-widget': async () => {
    const mod = await import('../components/custom-widget/index.js');
    return { register: mod.registerCustomWidget };
  },
  'kpi-widget': async () => {
    const mod = await import('../components/kpi-widget/index.js');
    return { register: mod.registerKpiWidget };
  },
  'incidents-review-card': async () => {
    const mod = await import('../components/incidents-review-card/index.js');
    return { register: mod.registerIncidentsReviewCard };
  },
  'loss-indicator': async () => {
    const mod = await import('../components/loss-indicator/index.js');
    return { register: mod.registerLossIndicator };
  },
  'status-gauge-widget': async () => {
    const mod = await import('../components/status-gauge-widget/index.js');
    return { register: mod.registerStatusGaugeWidget };
  },
  'power-path-card': async () => {
    const mod = await import('../components/power-path-card/index.js');
    return { register: mod.registerPowerPathCard };
  },
  'aircraft-seat-map': async () => {
    const mod = await import('../components/aircraft-seat-map/index.js');
    return { register: mod.registerAircraftSeatMap };
  },
  'component-asset-card': async () => {
    const mod = await import('../components/component-asset-card/index.js');
    return { register: mod.registerComponentAssetCard };
  },
  'goals-perimeter': async () => {
    const mod = await import('../components/goals-perimeter/index.js');
    return { register: mod.registerGoalsPerimeterChart };
  },
  'bipartite-graph': async () => {
    const mod = await import('../components/bipartite-graph/index.js');
    return { register: mod.registerBipartiteGraph };
  },
  'reasoning-orchestration-graph': async () => {
    const mod = await import('../components/reasoning-orchestration-graph/index.js');
    return { register: mod.registerReasoningOrchestrationGraph };
  },
  'goals-dependency-graph': async () => {
    const mod = await import('../components/goals-dependency-graph/index.js');
    return { register: mod.registerGoalsDependencyGraph };
  },
  'asset-health-overview': async () => {
    const mod = await import('../components/asset-health-overview/index.js');
    return { register: mod.registerAssetHealthOverview };
  },
  'goals-insights': async () => {
    const mod = await import('../components/goals-insights/index.js');
    return { register: mod.registerGoalsInsights };
  },
  'goal-burst': async () => {
    const mod = await import('../components/goal-burst/index.js');
    return { register: mod.registerGoalBurst };
  },
  'gini-impurity-entropy-chart': async () => {
    const mod = await import('../components/gini-impurity-entropy-chart/index.js');
    return { register: mod.registerGiniImpurityEntropyChart };
  },
  'map-chart': async () => {
    const mod = await import('../components/map-chart/index.js');
    return { register: mod.registerMapChart };
  },
  'table': async () => {
    const mod = await import('../components/table/index.js');
    return { register: mod.registerTable };
  },
  'text': async () => {
    const mod = await import('../components/text/index.js');
    return { register: mod.registerText };
  },
  'image': async () => {
    const mod = await import('../components/image/index.js');
    return { register: mod.registerImage };
  },
  'event-timeline': async () => {
    const mod = await import('../components/event-timeline/index.js');
    return { register: mod.registerEventTimeline };
  },
  'evidence-panel': async () => {
    const mod = await import('../components/evidence-panel/index.js');
    return { register: mod.registerEvidencePanel };
  },
  'entity-detail': async () => {
    const mod = await import('../components/entity-detail/index.js');
    return { register: mod.registerEntityDetail };
  },
  'text-input': async () => {
    const mod = await import('../components/text-input/index.js');
    return { register: mod.registerTextInput };
  },
  'number-input': async () => {
    const mod = await import('../components/number-input/index.js');
    return { register: mod.registerNumberInput };
  },
  'select': async () => {
    const mod = await import('../components/select/index.js');
    return { register: mod.registerSelect };
  },
  'multi-select': async () => {
    const mod = await import('../components/multi-select/index.js');
    return { register: mod.registerMultiSelect };
  },
  'checkbox': async () => {
    const mod = await import('../components/checkbox/index.js');
    return { register: mod.registerCheckbox };
  },
  'date-input': async () => {
    const mod = await import('../components/date-input/index.js');
    return { register: mod.registerDateInput };
  },
  'button': async () => {
    const mod = await import('../components/button/index.js');
    return { register: mod.registerButton };
  },
  'form': async () => {
    const mod = await import('../components/form/index.js');
    return { register: mod.registerForm };
  },
  'approval-bar': async () => {
    const mod = await import('../components/approval-bar/index.js');
    return { register: mod.registerApprovalBar };
  },
};

const loaded = new Set<ChartKind>();

/** Dynamically import and register a single chart web component. */
export async function loadChart(kind: ChartKind): Promise<LazyChartModule> {
  if (loaded.has(kind)) {
    return { register: () => undefined };
  }
  const mod = await loaders[kind]();
  mod.register();
  loaded.add(kind);
  return mod;
}

export async function loadLineChart(): Promise<LazyChartModule> {
  return loadChart('line-chart');
}

export async function loadAreaChart(): Promise<LazyChartModule> {
  return loadChart('area-chart');
}

export async function loadAreaGroupedBarChart(): Promise<LazyChartModule> {
  return loadChart('area-grouped-bar-chart');
}

export async function loadLollipop(): Promise<LazyChartModule> {
  return loadChart('lollipop');
}

export async function loadStepLineChart(): Promise<LazyChartModule> {
  return loadChart('step-line-chart');
}

export async function loadSparkLineChart(): Promise<LazyChartModule> {
  return loadChart('spark-line-chart');
}

export async function loadSparkAreaChart(): Promise<LazyChartModule> {
  return loadChart('spark-area-chart');
}

export async function loadScatterSparklineChart(): Promise<LazyChartModule> {
  return loadChart('scatter-sparkline-chart');
}

export async function loadChartRenderer(): Promise<LazyChartModule> {
  return loadChart('chart-renderer');
}

export async function loadBarChart(): Promise<LazyChartModule> {
  return loadChart('bar-chart');
}

export async function loadHistogramChart(): Promise<LazyChartModule> {
  return loadChart('histogram-chart');
}

export async function loadPunchcardChart(): Promise<LazyChartModule> {
  return loadChart('punchcard-chart');
}

export async function loadMatrixChart(): Promise<LazyChartModule> {
  return loadChart('matrix-chart');
}

export async function loadBoxPlotChart(): Promise<LazyChartModule> {
  return loadChart('box-plot-chart');
}

export async function loadViolinChart(): Promise<LazyChartModule> {
  return loadChart('violin-chart');
}

export async function loadWaterfallChart(): Promise<LazyChartModule> {
  return loadChart('waterfall-chart');
}

export async function loadSankeyChart(): Promise<LazyChartModule> {
  return loadChart('sankey-chart');
}

export async function loadAdvancedSankeyChart(): Promise<LazyChartModule> {
  return loadChart('advanced-sankey-chart');
}

export async function loadDentalChart(): Promise<LazyChartModule> {
  return loadChart('dental-chart');
}

export async function loadFlowSankeyChart(): Promise<LazyChartModule> {
  return loadChart('flow-sankey-chart');
}

export async function loadChordFlowChart(): Promise<LazyChartModule> {
  return loadChart('chord-flow-chart');
}

export async function loadChordNetworkChart(): Promise<LazyChartModule> {
  return loadChart('chord-network-chart');
}

export async function loadArcDiagramChart(): Promise<LazyChartModule> {
  return loadChart('arc-diagram-chart');
}

export async function loadGanttChart(): Promise<LazyChartModule> {
  return loadChart('gantt-chart');
}

export async function loadDotStripChart(): Promise<LazyChartModule> {
  return loadChart('dot-strip-chart');
}

export async function loadHeatStripChart(): Promise<LazyChartModule> {
  return loadChart('heat-strip-chart');
}

export async function loadParallelCoordinatesChart(): Promise<LazyChartModule> {
  return loadChart('parallel-coordinates-chart');
}

export async function loadPieChart(): Promise<LazyChartModule> {
  return loadChart('pie-chart');
}

export async function loadBandUtilizationChart(): Promise<LazyChartModule> {
  return loadChart('band-utilization-chart');
}

export async function loadDonutChart(): Promise<LazyChartModule> {
  return loadChart('donut-chart');
}

export async function loadPolarAreaChart(): Promise<LazyChartModule> {
  return loadChart('polar-area-chart');
}

export async function loadScatterPlotChart(): Promise<LazyChartModule> {
  return loadChart('scatter-plot-chart');
}

export async function loadNetworkGraph(): Promise<LazyChartModule> {
  return loadChart('network-graph');
}

export async function loadBiasVarianceTradeoffChart(): Promise<LazyChartModule> {
  return loadChart('bias-variance-tradeoff-chart');
}

export async function loadBubbleChart(): Promise<LazyChartModule> {
  return loadChart('bubble-chart');
}

export async function loadRadarChart(): Promise<LazyChartModule> {
  return loadChart('radar-chart');
}

export async function loadRadialBarChart(): Promise<LazyChartModule> {
  return loadChart('radial-bar-chart');
}

export async function loadTreemapChart(): Promise<LazyChartModule> {
  return loadChart('treemap-chart');
}

export async function loadPartialDependenceChart(): Promise<LazyChartModule> {
  return loadChart('partial-dependence-chart');
}

export async function loadKpiWidget(): Promise<LazyChartModule> {
  return loadChart('kpi-widget');
}

export async function loadIncidentsReviewCard(): Promise<LazyChartModule> {
  return loadChart('incidents-review-card');
}

export async function loadLossIndicator(): Promise<LazyChartModule> {
  return loadChart('loss-indicator');
}

export async function loadStatusGaugeWidget(): Promise<LazyChartModule> {
  return loadChart('status-gauge-widget');
}

export async function loadPowerPathCard(): Promise<LazyChartModule> {
  return loadChart('power-path-card');
}

export async function loadAircraftSeatMap(): Promise<LazyChartModule> {
  return loadChart('aircraft-seat-map');
}

export async function loadComponentAssetCard(): Promise<LazyChartModule> {
  return loadChart('component-asset-card');
}

export async function loadGoalsPerimeterChart(): Promise<LazyChartModule> {
  return loadChart('goals-perimeter');
}

export async function loadBipartiteGraph(): Promise<LazyChartModule> {
  return loadChart('bipartite-graph');
}

export async function loadReasoningOrchestrationGraph(): Promise<LazyChartModule> {
  return loadChart('reasoning-orchestration-graph');
}

export async function loadGoalsDependencyGraph(): Promise<LazyChartModule> {
  return loadChart('goals-dependency-graph');
}

export async function loadAssetHealthOverview(): Promise<LazyChartModule> {
  return loadChart('asset-health-overview');
}

export async function loadGoalsInsights(): Promise<LazyChartModule> {
  return loadChart('goals-insights');
}

export async function loadGoalBurst(): Promise<LazyChartModule> {
  return loadChart('goal-burst');
}

export async function loadGiniImpurityEntropyChart(): Promise<LazyChartModule> {
  return loadChart('gini-impurity-entropy-chart');
}

export async function loadMapChart(): Promise<LazyChartModule> {
  return loadChart('map-chart');
}

export async function loadCustomWidget(): Promise<LazyChartModule> {
  return loadChart('custom-widget');
}

export async function loadTable(): Promise<LazyChartModule> {
  return loadChart('table');
}

export async function loadText(): Promise<LazyChartModule> {
  return loadChart('text');
}

export async function loadImage(): Promise<LazyChartModule> {
  return loadChart('image');
}

export async function loadEventTimeline(): Promise<LazyChartModule> {
  return loadChart('event-timeline');
}

export async function loadEvidencePanel(): Promise<LazyChartModule> {
  return loadChart('evidence-panel');
}

export async function loadEntityDetail(): Promise<LazyChartModule> {
  return loadChart('entity-detail');
}

export async function loadTextInput(): Promise<LazyChartModule> {
  return loadChart('text-input');
}

export async function loadNumberInput(): Promise<LazyChartModule> {
  return loadChart('number-input');
}

export async function loadSelect(): Promise<LazyChartModule> {
  return loadChart('select');
}

export async function loadMultiSelect(): Promise<LazyChartModule> {
  return loadChart('multi-select');
}

export async function loadCheckbox(): Promise<LazyChartModule> {
  return loadChart('checkbox');
}

export async function loadDateInput(): Promise<LazyChartModule> {
  return loadChart('date-input');
}

export async function loadButton(): Promise<LazyChartModule> {
  return loadChart('button');
}

export async function loadForm(): Promise<LazyChartModule> {
  return loadChart('form');
}

export async function loadApprovalBar(): Promise<LazyChartModule> {
  return loadChart('approval-bar');
}

export { loaders };
