import type { Preview } from '@storybook/web-components';
import { html } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { applyWidgetContext } from '../src/context/widget-context.js';
import { MOTION_REPLAY_EVENT } from '../src/motion/controller.js';
import './preview.css';

/**
 * Motion toolbar values, read by the engine from `globalThis.__FD_MOTION__`.
 * Normal and slow only set the speed: `enabled: true` would ignore prefers-reduced-motion.
 * Off forces the chart static.
 */
const MOTION = {
  on: { speed: 1 },
  slow: { speed: 4 },
  off: { speed: 1, enabled: false },
} as const;

const replay = (): void => {
  window.dispatchEvent(new Event(MOTION_REPLAY_EVENT));
};

function applyStoryTheme(mode: 'light' | 'dark'): void {
  const root = document.documentElement;
  root.dataset.theme = mode;
  applyWidgetContext(root, { mode });
}

/**
 * The docs page's own preview document, when this story is framed inside it
 * (`docs.story.inline: false`). Such a frame gets no globals from the toolbar,
 * so it follows the docs page's theme instead.
 */
function docsPage(): Document | null {
  try {
    if (window.parent === window || !window.parent.location.pathname.endsWith('iframe.html')) return null;
    return window.parent.document;
  } catch {
    return null;
  }
}

let followingDocs = false;

/** Themes a framed story like the docs page around it, and again whenever the page's theme changes. */
function followDocsTheme(page: Document): 'light' | 'dark' {
  const read = (): 'light' | 'dark' => (page.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  if (!followingDocs) {
    followingDocs = true;
    new MutationObserver(() => applyStoryTheme(read())).observe(page.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
  }
  return read();
}

const preview: Preview = {
  parameters: {
    layout: 'padded',
    controls: { expanded: true },
    options: {
      storySort: {
        order: [
          'Introduction',
          'Render component',
          'Test your chart JSON',
          'Comparison',
          ['Bar', 'Lollipop', 'Line', 'Area', 'Radial bar', 'Polar area'],
          'Part of a whole',
          ['Pie', 'Donut', 'Treemap'],
          'Ordered series',
          ['Step line', 'Spark line', 'Spark area', 'Scatter sparkline'],
          'Distribution',
          ['Histogram', 'Box plot', 'Violin', 'Heat Strip'],
          'Two measures',
          ['Scatter', 'Bubble'],
          'Combined',
          ['Combined chart', 'Area and bars'],
          'Two-way magnitude',
          ['Matrix', 'Punchcard'],
          'Many metrics',
          ['Radar', 'Parallel coordinates'],
          'Flow',
          'Contribution',
          'Change',
          ['Dot Strip'],
          'Spatial',
          'Anatomy',
          'Graph',
          'Headline',
          ['KPIs', 'Status gauge'],
          'Model dependence',
          'Model error',
          'Model impurity',
          'Widgets',
          'Playground',
          ['Engine', 'Inspector'],
        ],
      },
    },
    backgrounds: {
      default: 'light',
      values: [
        { name: 'light', value: '#f9fafb' },
        { name: 'dark', value: '#13161D' },
        { name: 'white', value: '#ffffff' },
      ],
    },
  },
  decorators: [
    (story, context) => {
      const page = docsPage();
      const mode = page ? followDocsTheme(page) : context.globals.theme === 'dark' ? 'dark' : 'light';
      applyStoryTheme(mode);
      globalThis.__FD_MOTION__ = MOTION[(context.globals.motion as keyof typeof MOTION) ?? 'on'] ?? MOTION.on;
      const replayPill =
        context.viewMode === 'docs'
          ? null
          : html`<button class="fd-replay" type="button" @click=${replay} title="Play the entrance again">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3.2h-3.2" /></svg>
              Replay
            </button>`;
      return html`<div
        style=${styleMap({
          minHeight: '360px',
          height: '420px',
          width: '100%',
          maxWidth: '880px',
          boxSizing: 'border-box',
        })}
      >${story()}</div>${replayPill}`;
    },
  ],
  globalTypes: {
    theme: {
      name: 'Theme',
      description: 'WidgetContext light/dark',
      defaultValue: 'light',
      toolbar: {
        icon: 'circlehollow',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
    motion: {
      name: 'Motion',
      description: 'Chart motion: normal, slowed down for review, or off',
      defaultValue: 'on',
      toolbar: {
        icon: 'play',
        items: [
          { value: 'on', title: 'Motion: normal' },
          { value: 'slow', title: 'Motion: slow ×4' },
          { value: 'off', title: 'Motion: off' },
        ],
        dynamicTitle: true,
      },
    },
  },
};

export default preview;
