export * from './context/index.js';
export * from './types/index.js';
export {
  loadBarChart,
  loadChart,
  loadLineChart,
  loadAreaChart,
  loadAreaGroupedBarChart,
  loadCombinedChart,
  loadLollipop,
  loadStepLineChart,
  loadSparkLineChart,
  loadSparkAreaChart,
  loadScatterSparklineChart,
  loadChartRenderer,
  loadHistogramChart,
  loadPunchcardChart,
  loadMatrixChart,
  loadBoxPlotChart,
  loadViolinChart,
  loadWaterfallChart,
  loadSankeyChart,
  loadFlowSankeyChart,
  loadAdvancedSankeyChart,
  loadDentalChart,
  loadChordFlowChart,
  loadChordNetworkChart,
  loadArcDiagramChart,
  loadGanttChart,
  loadDotStripChart,
  loadHeatStripChart,
  loadParallelCoordinatesChart,
  loadPieChart,
  loadBandUtilizationChart,
  loadDonutChart,
  loadPolarAreaChart,
  loadScatterPlotChart,
  loadNetworkGraph,
  loadBiasVarianceTradeoffChart,
  loadBubbleChart,
  loadRadarChart,
  loadRadialBarChart,
  loadTreemapChart,
  loadPartialDependenceChart,
  loadKpiWidget,
  loadGiniImpurityEntropyChart,
  loadMapChart,
  loadCustomWidget,
  loadTable,
  loadText,
  loadImage,
  loadEventTimeline,
  loadEvidencePanel,
  loadEntityDetail,
  loadTextInput,
  loadNumberInput,
  loadSelect,
  loadMultiSelect,
  loadCheckbox,
  loadDateInput,
  loadButton,
  loadForm,
  loadApprovalBar,
  type ChartKind,
} from './lazy/index.js';

import { registerBarChart, Ui9000BarChart } from './components/bar-chart/index.js';
import { registerLineChart, Ui9000LineChart } from './components/line-chart/index.js';
import {
  registerAreaChart,
  Ui9000AreaChart,
} from './components/area-chart/index.js';
import {
  registerAreaGroupedBarChart,
  Ui9000AreaGroupedBarChart,
} from './components/area-grouped-bar-chart/index.js';
import { registerCombinedChart, Ui9000CombinedChart } from './components/combined-chart/index.js';
import { registerLollipop, Ui9000Lollipop } from './components/lollipop/index.js';
import {
  registerStepLineChart,
  Ui9000StepLineChart,
} from './components/step-line-chart/index.js';
import {
  registerSparkLineChart,
  Ui9000SparkLineChart,
} from './components/spark-line-chart/index.js';
import {
  registerSparkAreaChart,
  Ui9000SparkAreaChart,
} from './components/spark-area-chart/index.js';
import {
  registerScatterSparklineChart,
  Ui9000ScatterSparklineChart,
} from './components/scatter-sparkline-chart/index.js';
import {
  registerChartRenderer,
  Ui9000ChartRenderer,
} from './components/chart-renderer/index.js';
import {
  registerHistogramChart,
  Ui9000HistogramChart,
} from './components/histogram-chart/index.js';
import {
  registerPunchcardChart,
  Ui9000PunchcardChart,
} from './components/punchcard-chart/index.js';
import {
  registerMatrixChart,
  Ui9000MatrixChart,
} from './components/matrix-chart/index.js';
import {
  registerBoxPlotChart,
  Ui9000BoxPlotChart,
} from './components/box-plot-chart/index.js';
import {
  registerViolinChart,
  Ui9000ViolinChart,
} from './components/violin-chart/index.js';
import {
  registerWaterfallChart,
  Ui9000WaterfallChart,
} from './components/waterfall-chart/index.js';
import {
  registerSankeyChart,
  Ui9000SankeyChart,
} from './components/sankey-chart/index.js';
import {
  registerFlowSankeyChart,
  Ui9000FlowSankeyChart,
} from './components/flow-sankey-chart/index.js';
import {
  registerAdvancedSankeyChart,
  Ui9000AdvancedSankeyChart,
} from './components/advanced-sankey-chart/index.js';
import { registerDentalChart, Ui9000DentalChart } from './components/dental-chart/index.js';
import {
  registerChordFlowChart,
  Ui9000ChordFlowChart,
} from './components/chord-flow-chart/index.js';
import {
  registerChordNetworkChart,
  Ui9000ChordNetworkChart,
} from './components/chord-network-chart/index.js';
import {
  registerArcDiagramChart,
  Ui9000ArcDiagramChart,
} from './components/arc-diagram-chart/index.js';
import { registerGanttChart, Ui9000GanttChart } from './components/gantt-chart/index.js';
import { registerDotStripChart, Ui9000DotStripChart } from './components/dot-strip-chart/index.js';
import { registerHeatStripChart, Ui9000HeatStripChart } from './components/heat-strip-chart/index.js';
import {
  registerParallelCoordinatesChart,
  Ui9000ParallelCoordinatesChart,
} from './components/parallel-coordinates-chart/index.js';
import {
  registerPieChart,
  Ui9000PieChart,
} from './components/pie-chart/index.js';
import {
  registerBandUtilizationChart,
  Ui9000BandUtilizationChart,
} from './components/band-utilization-chart/index.js';
import {
  registerDonutChart,
  Ui9000DonutChart,
} from './components/donut-chart/index.js';
import {
  registerPolarAreaChart,
  Ui9000PolarAreaChart,
} from './components/polar-area-chart/index.js';
import {
  registerScatterPlot,
  Ui9000ScatterPlot,
} from './components/scatter-plot-chart/index.js';
import {
  registerNetworkGraph,
  Ui9000NetworkGraph,
} from './components/network-graph/index.js';
import {
  registerBiasVarianceTradeoffChart,
  Ui9000BiasVarianceTradeoffChart,
} from './components/bias-variance-tradeoff-chart/index.js';
import {
  registerBubbleChart,
  Ui9000BubbleChart,
} from './components/bubble-chart/index.js';
import {
  registerRadarChart,
  Ui9000RadarChart,
} from './components/radar-chart/index.js';
import {
  registerRadialBarChart,
  Ui9000RadialBarChart,
} from './components/radial-bar-chart/index.js';
import {
  registerTreemapChart,
  Ui9000TreemapChart,
} from './components/treemap-chart/index.js';
import {
  registerPartialDependenceChart,
  Ui9000PartialDependenceChart,
} from './components/partial-dependence-chart/index.js';
import {
  registerKpiWidget,
  Ui9000KpiWidget,
} from './components/kpi-widget/index.js';
import {
  registerIncidentsReviewCard,
  Ui9000IncidentsReviewCard,
} from './components/incidents-review-card/index.js';
import {
  registerLossIndicator,
  Ui9000LossIndicator,
} from './components/loss-indicator/index.js';
import {
  registerStatusGaugeWidget,
  Ui9000StatusGaugeWidget,
} from './components/status-gauge-widget/index.js';
import {
  registerPowerPathCard,
  Ui9000PowerPathCard,
} from './components/power-path-card/index.js';
import {
  registerComponentAssetCard,
  Ui9000ComponentAssetCard,
} from './components/component-asset-card/index.js';
import {
  registerGoalsPerimeterChart,
  Ui9000GoalsPerimeterChart,
} from './components/goals-perimeter/index.js';
import { registerBipartiteGraph, Ui9000BipartiteGraph } from './components/bipartite-graph/index.js';
import {
  registerReasoningOrchestrationGraph,
  Ui9000ReasoningOrchestrationGraph,
} from './components/reasoning-orchestration-graph/index.js';
import {
  registerGoalsDependencyGraph,
  Ui9000GoalsDependencyGraph,
} from './components/goals-dependency-graph/index.js';
import {
  registerAssetHealthOverview,
  Ui9000AssetHealthOverview,
} from './components/asset-health-overview/index.js';
import { registerGoalsInsights, Ui9000GoalsInsights } from './components/goals-insights/index.js';
import { registerGoalBurst, Ui9000GoalBurst } from './components/goal-burst/index.js';
import {
  registerGiniImpurityEntropyChart,
  Ui9000GiniImpurityEntropyChart,
} from './components/gini-impurity-entropy-chart/index.js';
import { registerMapChart, Ui9000MapChart } from './components/map-chart/index.js';
import {
  registerCustomWidget,
  Ui9000CustomWidget,
} from './components/custom-widget/index.js';
import {
  registerTable,
  Ui9000Table,
} from './components/table/index.js';
import {
  registerText,
  Ui9000Text,
} from './components/text/index.js';
import {
  registerImage,
  Ui9000Image,
} from './components/image/index.js';
import {
  registerEventTimeline,
  Ui9000EventTimeline,
} from './components/event-timeline/index.js';
import {
  registerEvidencePanel,
  Ui9000EvidencePanel,
} from './components/evidence-panel/index.js';
import {
  registerEntityDetail,
  Ui9000EntityDetail,
} from './components/entity-detail/index.js';
import {
  registerTextInput,
  Ui9000TextInput,
} from './components/text-input/index.js';
import {
  registerNumberInput,
  Ui9000NumberInput,
} from './components/number-input/index.js';
import {
  registerSelect,
  Ui9000Select,
} from './components/select/index.js';
import {
  registerMultiSelect,
  Ui9000MultiSelect,
} from './components/multi-select/index.js';
import {
  registerCheckbox,
  Ui9000Checkbox,
} from './components/checkbox/index.js';
import {
  registerDateInput,
  Ui9000DateInput,
} from './components/date-input/index.js';
import {
  registerButton,
  Ui9000Button,
} from './components/button/index.js';
import {
  registerForm,
  Ui9000Form,
} from './components/form/index.js';
import {
  registerApprovalBar,
  Ui9000ApprovalBar,
} from './components/approval-bar/index.js';

export {
  Ui9000BarChart,
  registerBarChart,
  Ui9000LineChart,
  registerLineChart,
  Ui9000AreaChart,
  registerAreaChart,
  Ui9000AreaGroupedBarChart,
  registerAreaGroupedBarChart,
  Ui9000CombinedChart,
  registerCombinedChart,
  Ui9000Lollipop,
  registerLollipop,
  Ui9000StepLineChart,
  registerStepLineChart,
  Ui9000SparkLineChart,
  registerSparkLineChart,
  Ui9000SparkAreaChart,
  registerSparkAreaChart,
  Ui9000ScatterSparklineChart,
  registerScatterSparklineChart,
  Ui9000ChartRenderer,
  registerChartRenderer,
  Ui9000HistogramChart,
  registerHistogramChart,
  Ui9000PunchcardChart,
  registerPunchcardChart,
  Ui9000MatrixChart,
  registerMatrixChart,
  Ui9000BoxPlotChart,
  registerBoxPlotChart,
  Ui9000ViolinChart,
  registerViolinChart,
  Ui9000WaterfallChart,
  registerWaterfallChart,
  Ui9000SankeyChart,
  registerSankeyChart,
  Ui9000FlowSankeyChart,
  registerFlowSankeyChart,
  Ui9000AdvancedSankeyChart,
  registerAdvancedSankeyChart,
  Ui9000DentalChart,
  registerDentalChart,
  Ui9000ChordFlowChart,
  registerChordFlowChart,
  Ui9000ChordNetworkChart,
  registerChordNetworkChart,
  Ui9000ArcDiagramChart,
  registerArcDiagramChart,
  Ui9000GanttChart,
  registerGanttChart,
  Ui9000DotStripChart,
  registerDotStripChart,
  Ui9000HeatStripChart,
  registerHeatStripChart,
  Ui9000ParallelCoordinatesChart,
  registerParallelCoordinatesChart,
  Ui9000PieChart,
  registerPieChart,
  Ui9000BandUtilizationChart,
  registerBandUtilizationChart,
  Ui9000DonutChart,
  registerDonutChart,
  Ui9000PolarAreaChart,
  registerPolarAreaChart,
  Ui9000ScatterPlot,
  registerScatterPlot,
  Ui9000NetworkGraph,
  registerNetworkGraph,
  Ui9000BiasVarianceTradeoffChart,
  registerBiasVarianceTradeoffChart,
  Ui9000BubbleChart,
  registerBubbleChart,
  Ui9000RadarChart,
  registerRadarChart,
  Ui9000RadialBarChart,
  registerRadialBarChart,
  Ui9000TreemapChart,
  registerTreemapChart,
  Ui9000PartialDependenceChart,
  registerPartialDependenceChart,
  Ui9000KpiWidget,
  registerKpiWidget,
  Ui9000IncidentsReviewCard,
  registerIncidentsReviewCard,
  Ui9000LossIndicator,
  registerLossIndicator,
  Ui9000StatusGaugeWidget,
  registerStatusGaugeWidget,
  Ui9000PowerPathCard,
  registerPowerPathCard,
  Ui9000ComponentAssetCard,
  registerComponentAssetCard,
  Ui9000GoalsPerimeterChart,
  registerGoalsPerimeterChart,
  Ui9000BipartiteGraph,
  registerBipartiteGraph,
  Ui9000ReasoningOrchestrationGraph,
  registerReasoningOrchestrationGraph,
  Ui9000GoalsDependencyGraph,
  registerGoalsDependencyGraph,
  Ui9000AssetHealthOverview,
  registerAssetHealthOverview,
  Ui9000GoalsInsights,
  registerGoalsInsights,
  Ui9000GoalBurst,
  registerGoalBurst,
  Ui9000GiniImpurityEntropyChart,
  registerGiniImpurityEntropyChart,
  Ui9000MapChart,
  registerMapChart,
  Ui9000CustomWidget,
  registerCustomWidget,
  Ui9000Table,
  registerTable,
  Ui9000Text,
  registerText,
  Ui9000Image,
  registerImage,
  Ui9000EventTimeline,
  registerEventTimeline,
  Ui9000EvidencePanel,
  registerEvidencePanel,
  Ui9000EntityDetail,
  registerEntityDetail,
  Ui9000TextInput,
  registerTextInput,
  Ui9000NumberInput,
  registerNumberInput,
  Ui9000Select,
  registerSelect,
  Ui9000MultiSelect,
  registerMultiSelect,
  Ui9000Checkbox,
  registerCheckbox,
  Ui9000DateInput,
  registerDateInput,
  Ui9000Button,
  registerButton,
  Ui9000Form,
  registerForm,
  Ui9000ApprovalBar,
  registerApprovalBar,
};

/** Register all published chart web components (eager). Prefer lazy imports in MCP hosts. */
export function registerAllCharts(): void {
  registerLineChart();
  registerAreaChart();
  registerAreaGroupedBarChart();
  registerCombinedChart();
  registerLollipop();
  registerStepLineChart();
  registerSparkLineChart();
  registerSparkAreaChart();
  registerScatterSparklineChart();
  registerChartRenderer();
  registerBarChart();
  registerHistogramChart();
  registerPunchcardChart();
  registerMatrixChart();
  registerBoxPlotChart();
  registerViolinChart();
  registerWaterfallChart();
  registerSankeyChart();
  registerFlowSankeyChart();
  registerAdvancedSankeyChart();
  registerDentalChart();
  registerChordFlowChart();
  registerChordNetworkChart();
  registerArcDiagramChart();
  registerGanttChart();
  registerDotStripChart();
  registerHeatStripChart();
  registerParallelCoordinatesChart();
  registerPieChart();
  registerBandUtilizationChart();
  registerDonutChart();
  registerPolarAreaChart();
  registerScatterPlot();
  registerNetworkGraph();
  registerBiasVarianceTradeoffChart();
  registerBubbleChart();
  registerRadarChart();
  registerRadialBarChart();
  registerTreemapChart();
  registerPartialDependenceChart();
  registerKpiWidget();
  registerIncidentsReviewCard();
  registerLossIndicator();
  registerStatusGaugeWidget();
  registerPowerPathCard();
  registerComponentAssetCard();
  registerGoalsPerimeterChart();
  registerBipartiteGraph();
  registerReasoningOrchestrationGraph();
  registerGoalsDependencyGraph();
  registerAssetHealthOverview();
  registerGoalsInsights();
  registerGoalBurst();
  registerGiniImpurityEntropyChart();
  registerMapChart();
  registerCustomWidget();
  registerTable();
  registerText();
  registerImage();
  registerEventTimeline();
  registerEvidencePanel();
  registerEntityDetail();
  registerTextInput();
  registerNumberInput();
  registerSelect();
  registerMultiSelect();
  registerCheckbox();
  registerDateInput();
  registerButton();
  registerForm();
  registerApprovalBar();
}

export {
  normalizeBarData,
  renderBarChart,
  type BarChartData,
  type BarHoverEntry,
  type BarLayout,
  type BarOrientation,
  type BarPoint,
  type BarSeries,
  barChartMetadata,
} from './components/bar-chart/index.js';

export {
  normalizeLineData,
  renderLineChart,
  type LineChartData,
  type LineCurve,
  type LinePoint,
  type LineSeries,
  lineChartMetadata,
} from './components/line-chart/index.js';

export {
  normalizeAreaData,
  renderAreaChart,
  collectXDomain,
  type AreaChartData,
  type AreaLayout,
  type AreaModel,
  type AreaPoint,
  type AreaSeries,
  areaChartMetadata,
} from './components/area-chart/index.js';

export {
  normalizeAreaGroupedBarData,
  renderAreaGroupedBarChart,
  areaGroupedBarYDomain,
  type AreaGroupedBarChartInput,
  type AreaGroupedBarGroup,
  type AreaGroupedBarLinePoint,
  type AreaGroupedBarModel,
  areaGroupedBarChartMetadata,
} from './components/area-grouped-bar-chart/index.js';

export {
  normalizeCombinedData,
  renderCombinedChart,
  type CombinedChartInput,
  type CombinedLayerInput,
  type CombinedLayerType,
  type CombinedModel,
  type CombinedPayload,
  combinedChartMetadata,
} from './components/combined-chart/index.js';

export {
  normalizeLollipopData,
  renderLollipopChart,
  type LollipopChartData,
  type LollipopOrientation,
  type LollipopPoint,
  type LollipopSeries,
  lollipopMetadata,
} from './components/lollipop/index.js';

export {
  normalizeStepLineData,
  renderStepLineChart,
  type StepLineChartData,
  type StepLineGrafType,
  type StepLineHoverEntry,
  type StepLinePoint,
  type StepLineSeries,
  stepLineChartMetadata,
} from './components/step-line-chart/index.js';

export {
  normalizeSparkLineData,
  renderSparkLineChart,
  type SparkLineChartData,
  type SparkLineHoverEntry,
  type SparkLinePoint,
  type SparkLineSeries,
  sparkLineChartMetadata,
} from './components/spark-line-chart/index.js';

export {
  normalizeSparkLineData as normalizeSparkAreaData,
  renderSparkLineChart as renderSparkAreaChart,
  type SparkLineChartData as SparkAreaChartData,
  type SparkLineHoverEntry as SparkAreaHoverEntry,
  type SparkLinePoint as SparkAreaPoint,
  type SparkLineSeries as SparkAreaSeries,
  sparkAreaChartMetadata,
} from './components/spark-area-chart/index.js';

export {
  normalizeScatterSparklineData,
  renderScatterSparklineChart,
  type ScatterSparklineChartData,
  type ScatterSparklineModel,
  type ScatterSparklineRawPoint,
  scatterSparklineChartMetadata,
} from './components/scatter-sparkline-chart/index.js';

export {
  canRenderChartType,
  resolveChartTarget,
  resolveWidgetChartType,
  SUPPORTED_CHART_TYPES,
  type ChartTarget,
  chartRendererMetadata,
} from './components/chart-renderer/index.js';

export {
  normalizeHistogramData,
  renderHistogramChart,
  type HistogramBin,
  type HistogramModel,
  type HistogramStack,
  histogramChartMetadata,
} from './components/histogram-chart/index.js';

export {
  normalizePunchcardData,
  renderPunchcardChart,
  type PunchcardCell,
  type PunchcardModel,
  punchcardChartMetadata,
} from './components/punchcard-chart/index.js';

export {
  normalizeMatrixData,
  renderMatrixChart,
  matrixColorRanges,
  matrixView,
  renderHeatmapGrid,
  heatmapTokens,
  type HeatmapGridOptions,
  type HeatmapTokens,
  type MatrixCell,
  type MatrixModel,
  matrixChartMetadata,
} from './components/matrix-chart/index.js';

export {
  normalizeBoxPlotData,
  renderBoxPlotChart,
  type BoxPlotBox,
  type BoxPlotModel,
  type BoxPlotOrientation,
  boxPlotChartMetadata,
} from './components/box-plot-chart/index.js';

export {
  normalizeViolinData,
  renderViolinChart,
  type ViolinGroup,
  type ViolinModel,
  type ViolinOrientation,
  violinChartMetadata,
} from './components/violin-chart/index.js';

export {
  normalizeWaterfallData,
  renderWaterfallChart,
  type WaterfallModel,
  type WaterfallOrientation,
  type WaterfallStep,
  waterfallChartMetadata,
} from './components/waterfall-chart/index.js';

export {
  normalizeSankeyData,
  renderSankeyChart,
  type SankeyLinkDatum,
  type SankeyModel,
  type SankeyNodeDatum,
  sankeyChartMetadata,
} from './components/sankey-chart/index.js';

export {
  normalizeFlowSankeyData,
  renderFlowSankeyChart,
  MAX_FLOW_LINKS,
  type FlowGraphPayload,
  type FlowLinkDatum,
  type FlowNodeDatum,
  type FlowSankeyFusePayload,
  type FlowSankeyInput,
  type FlowSankeyModel,
  flowSankeyChartMetadata,
} from './components/flow-sankey-chart/index.js';

export {
  normalizeAdvancedSankeyData,
  renderAdvancedSankeyChart,
  applyColumnFilters,
  MAX_ADVANCED_SANKEY_LINKS,
  type AdvancedSankeyColumn,
  type AdvancedSankeyFusePayload,
  type AdvancedSankeyGraphPayload,
  type AdvancedSankeyInput,
  type AdvancedSankeyLinkDatum,
  type AdvancedSankeyModel,
  type AdvancedSankeyNodeDatum,
  advancedSankeyChartMetadata,
} from './components/advanced-sankey-chart/index.js';

export {
  normalizeDentalData,
  layoutFront as layoutDentalFront,
  layoutArch as layoutDentalArch,
  type DentalInput,
  type DentalModel,
  type DentalNumbering,
  type DentalToothDatum,
  type DentalToothInput,
  type DentalToothSelectDetail,
  type DentalView,
  dentalChartMetadata,
} from './components/dental-chart/index.js';

export {
  normalizeChordFlowData,
  renderChordFlowChart,
  MAX_CHORD_LINKS,
  type ChordFlowFusePayload,
  type ChordFlowGraphPayload,
  type ChordFlowHover,
  type ChordFlowInput,
  type ChordFlowLinkDatum,
  type ChordFlowModel,
  chordFlowChartMetadata,
} from './components/chord-flow-chart/index.js';

export {
  normalizeChordNetworkData,
  renderChordNetwork,
  MAX_NETWORK_LINKS,
  type ChordNetworkFusePayload,
  type ChordNetworkGraphPayload,
  type ChordNetworkHover,
  type ChordNetworkInput,
  type ChordNetworkLinkDatum,
  type ChordNetworkModel,
  chordNetworkChartMetadata,
} from './components/chord-network-chart/index.js';

export {
  normalizeArcDiagramData,
  renderArcDiagram,
  layoutArcDiagram,
  MAX_ARC_LINKS,
  type ArcDiagramFusePayload,
  type ArcDiagramGraphPayload,
  type ArcDiagramHandle,
  type ArcDiagramHover,
  type ArcDiagramInput,
  type ArcDiagramLinkDatum,
  type ArcDiagramModel,
  type ArcDiagramFocus,
  type ArcDiagramReadout,
  type ArcDiagramView,
  arcDiagramChartMetadata,
} from './components/arc-diagram-chart/index.js';

export {
  normalizeGanttData,
  renderGanttChart,
  MAX_GANTT_TASKS,
  type GanttFusePayload,
  type GanttGraphPayload,
  type GanttHover,
  type GanttInput,
  type GanttModel,
  type GanttTask,
  type GanttTaskDatum,
  ganttChartMetadata,
} from './components/gantt-chart/index.js';

export {
  normalizeDotStripData,
  renderDotStripChart,
  dotStripShades,
  type DotStripDatum,
  type DotStripFusePayload,
  type DotStripGraphPayload,
  type DotStripHover,
  type DotStripInput,
  type DotStripModel,
  type DotStripPeriod,
  dotStripChartMetadata,
} from './components/dot-strip-chart/index.js';

export {
  normalizeHeatStripData,
  renderHeatStripChart,
  heatStripShades,
  type HeatStripDatum,
  type HeatStripFusePayload,
  type HeatStripGraphPayload,
  type HeatStripHover,
  type HeatStripInput,
  type HeatStripModel,
  type HeatStripRow,
  type HeatStripSort,
  heatStripChartMetadata,
} from './components/heat-strip-chart/index.js';

export {
  normalizeParallelCoordinatesData,
  renderParallelCoordinatesChart,
  type ParallelCoordinatesModel,
  type ParallelCoordinatesOrientation,
  type ParallelCoordinatesRow,
  parallelCoordinatesChartMetadata,
} from './components/parallel-coordinates-chart/index.js';

export {
  normalizePieData,
  renderPieChart,
  legendSlicesFromPieOrder,
  type PieChartData,
  type PieSlice,
  type PieModel,
  pieChartMetadata,
} from './components/pie-chart/index.js';

export {
  normalizeBandUtilization,
  renderBandUtilization,
  formatShare,
  unitCaption,
  BAND_WHOLE,
  type BandModel,
  type BandRow,
  type BandSegment,
  type BandSeries,
  bandUtilizationChartMetadata,
} from './components/band-utilization-chart/index.js';

export {
  normalizeDonutData,
  renderDonutChart,
  legendSlicesFromDonutOrder,
  computeDonutInnerRadius,
  MIN_DONUT_THICKNESS,
  DONUT_THICKNESS_RATIO,
  type DonutChartData,
  type DonutModel,
  type DonutChartSlice,
  donutChartMetadata,
} from './components/donut-chart/index.js';

export {
  normalizePolarAreaData,
  renderPolarAreaChart,
  polarLabelAnchor,
  polarRadialTicks,
  polarSectorAngles,
  type PolarAreaChartData,
  type PolarAreaLegendEntry,
  type PolarAreaModel,
  type PolarAreaSector,
  polarAreaChartMetadata,
} from './components/polar-area-chart/index.js';

export {
  normalizeScatterData,
  renderScatterPlot,
  type ScatterChartData,
  type ScatterModel,
  type ScatterPoint,
  scatterPlotChartMetadata,
} from './components/scatter-plot-chart/index.js';

export {
  normalizeNetworkGraphData,
  renderNetworkGraph,
  stopNetworkGraph,
  visibleNodeIds,
  legendRanges,
  type MetricPoint,
  type NetworkGraphModel,
  type NetworkLabels,
  type NetworkLink,
  type NetworkNode,
  type NetworkRange,
  type NetworkTopic,
  type RankingEntry,
  type TopicMetric,
  networkGraphMetadata,
} from './components/network-graph/index.js';

export {
  normalizeBiasVarianceData,
  renderBiasVarianceChart,
  biasVarianceXDomain,
  biasVarianceXValues,
  biasVarianceYDomain,
  formatTradeoffValue,
  type BiasVarianceChartData,
  type BiasVarianceDomainLimit,
  type BiasVarianceHoverEntry,
  type BiasVarianceModel,
  type BiasVariancePoint,
  type BiasVarianceSeries,
  biasVarianceTradeoffChartMetadata,
} from './components/bias-variance-tradeoff-chart/index.js';

export {
  normalizeBubbleData,
  renderBubbleChart,
  type BubbleChartData,
  type BubbleModel,
  type BubblePoint,
  bubbleChartMetadata,
} from './components/bubble-chart/index.js';

export {
  normalizeRadarData,
  renderRadarChart,
  type RadarChartData,
  type RadarModel,
  type RadarPoint,
  type RadarSeries,
  radarChartMetadata,
} from './components/radar-chart/index.js';

export {
  normalizeRadialBarData,
  renderRadialBarChart,
  radialBarAngleScale,
  radialBarArcWidth,
  radialBarLabelLimit,
  RADIAL_BAR_SWEEP,
  formatRadialBarCategory,
  formatRadialBarValue,
  type RadialBarChartData,
  type RadialBarDatum,
  type RadialBarModel,
  radialBarChartMetadata,
} from './components/radial-bar-chart/index.js';

export {
  normalizeTreemapData,
  renderTreemapChart,
  treemapGridTemplate,
  treemapRangeColors,
  treemapValueRanges,
  type TreemapChartData,
  type TreemapGroupCard,
  type TreemapMode,
  type TreemapModel,
  type TreemapTile,
  treemapChartMetadata,
} from './components/treemap-chart/index.js';

export {
  normalizePartialDependenceData,
  renderPartialDependenceChart,
  type IcePoint,
  type IceSeries,
  type PartialDependenceChartData,
  type PartialDependenceModel,
  partialDependenceChartMetadata,
} from './components/partial-dependence-chart/index.js';

export {
  normalizeKpiData,
  extractCardsFromKpi,
  isAdvancedKpiItem,
  formatKpiValue,
  splitFormattedKpiValue,
  getKpiGridColumns,
  getKpiGridScrollAxis,
  getAdvancedSplitLayout,
  MIN_KPI_CELL_WIDTH,
  type AdvancedSplitLayout,
  type KpiCardModel,
  type KpiGridScrollAxis,
  type KpiStatusBadge,
  type KpiValueLabel,
  type KpiWidgetData,
  type KpiWidgetLayout,
  type KpiWidgetModel,
  type RawKpiItem,
  kpiWidgetMetadata,
} from './components/kpi-widget/index.js';

export {
  normalizeIncidentsReview,
  formatIncidentCount,
  type IncidentsReviewCount,
  type IncidentsReviewFilter,
  type IncidentsReviewModel,
  type IncidentsReviewPayload,
  type IncidentsReviewTone,
  type IncidentsReviewTotal,
  incidentsReviewCardMetadata,
} from './components/incidents-review-card/index.js';

export {
  normalizeLossIndicator,
  formatLossNumber,
  type LossBand,
  type LossIndicatorInput,
  type LossIndicatorModel,
  type LossLevel,
  type LossTrend,
  lossIndicatorMetadata,
} from './components/loss-indicator/index.js';

export {
  normalizeStatusGauge,
  formatStatusNumber,
  type StatusGaugeItem,
  type StatusGaugeModel,
  type StatusGaugePayload,
  type StatusLevel,
  statusGaugeWidgetMetadata,
} from './components/status-gauge-widget/index.js';

export {
  normalizePowerPath,
  formatPowerPathMeasure,
  type PowerPathHealth,
  type PowerPathLevel,
  type PowerPathMetric,
  type PowerPathModel,
  type PowerPathPayload,
  type PowerPathThresholds,
  powerPathCardMetadata,
} from './components/power-path-card/index.js';

export {
  normalizeComponentAsset,
  formatAssetMeasure,
  type ComponentAssetDelta,
  type ComponentAssetLevel,
  type ComponentAssetMetric,
  type ComponentAssetModel,
  type ComponentAssetPayload,
  type ComponentAssetThresholds,
  type ComponentAssetTrendPoint,
  componentAssetCardMetadata,
} from './components/component-asset-card/index.js';

export {
  normalizeGoalsPerimeter,
  type AgentNode as GoalsPerimeterAgent,
  type AgentState as GoalsPerimeterAgentState,
  type GoalsPerimeterModel,
  type GoalsPerimeterPayload,
  type PerimeterGoal,
  goalsPerimeterChartMetadata,
} from './components/goals-perimeter/index.js';

export {
  normalizeBipartiteGraph,
  type BipartiteGraphModel,
  type BipartiteGraphPayload,
  type BipartiteResource,
  bipartiteGraphMetadata,
} from './components/bipartite-graph/index.js';

export {
  normalizeReasoningOrchestration,
  type PathSelectDetail,
  type ReasoningModel,
  type ReasoningNode,
  type ReasoningOrchestrationModel,
  type ReasoningOrchestrationPayload,
  type ReasoningPath,
  type ReasoningStage,
  reasoningOrchestrationGraphMetadata,
} from './components/reasoning-orchestration-graph/index.js';

export {
  normalizeGoalsDependencyGraph,
  type GoalsDependencyGraphModel,
  type GoalsDependencyGraphPayload,
  type GraphEdge as GoalsDependencyGraphEdge,
  type GraphGoal as GoalsDependencyGraphGoal,
  type GraphResource as GoalsDependencyGraphResource,
  goalsDependencyGraphMetadata,
} from './components/goals-dependency-graph/index.js';

export {
  normalizeAssetHealth,
  formatAssetHealthCount,
  type AssetHealthCategoryInput,
  type AssetHealthGoal,
  type AssetHealthModel,
  type AssetHealthPayload,
  type AssetHealthProblemInput,
  type AssetHealthSection,
  type AssetHealthTrouble,
  assetHealthOverviewMetadata,
} from './components/asset-health-overview/index.js';

export {
  normalizeGoalsInsights,
  type ClaimInput as GoalsInsightsClaimInput,
  type GoalInput as GoalsInsightsGoalInput,
  type GoalsInsightsModel,
  type GoalsInsightsPayload,
  goalsInsightsMetadata,
} from './components/goals-insights/index.js';

export {
  normalizeGoalBurst,
  type GoalBurstCategoryInput,
  type GoalBurstModel,
  type GoalBurstPayload,
  goalBurstMetadata,
} from './components/goal-burst/index.js';

export {
  normalizeCustomWidget,
  normalizeTableModel,
  isContentChartType,
  paneFlexDirection,
  KPI_ROW_HEIGHT,
  MAX_PANES,
  PANE_GAP,
  customWidgetMetadata,
  type ArrangingDirection,
  type CustomPane,
  type CustomPaneKind,
  type CustomTableModel,
  type CustomWidgetArranging,
  type CustomWidgetModel,
  type CustomWidgetPayload,
} from './components/custom-widget/index.js';

export {
  normalizeGiniImpurityEntropyData,
  renderGiniImpurityEntropyChart,
  giniImpurity,
  splitAnnotation,
  type GiniHoverEntry,
  type GiniImpurityEntropyChartData,
  type GiniImpurityEntropyFusePayload,
  type GiniImpurityEntropyModel,
  type GiniOverlayFlags,
  type GiniOverlays,
  type GiniSeries,
  type GiniSeriesPoint,
  type SplitAnnotation,
  giniImpurityEntropyChartMetadata,
} from './components/gini-impurity-entropy-chart/index.js';

export {
  normalizeMapData,
  renderMapChart,
  stopMapChart,
  GEOJSON_KEYS,
  type MapChartInput,
  type MapHoverEntry,
  type MapLayerModel,
  type MapModel,
  mapChartMetadata,
} from './components/map-chart/index.js';

export {
  getUniversalFormatting,
  getUniversalMarkers,
  getFormattingKeys,
  formattingInputFromWidget,
  resolveWidgetFormatting,
  resolveWidgetMarkers,
  type UniversalFormattingInput,
  type ChartFormattingItem,
  type ChartMarkerItem,
  type ChartMarkerShape,
} from './utils/chart-formatting/index.js';

export type { WidgetHeaderVariant } from './element/widget-header.js';

export {
  loadEngineCatalog,
  evaluateCatalog,
  ENGINE_TARGET_IDS,
  collectPortMetadata,
} from './catalog/index.js';
