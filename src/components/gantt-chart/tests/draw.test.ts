import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_THEME } from '../../../types/index.js';
import fixture from '../../../stories/fixtures/gantt.default.json';
import { normalizeGanttData, toDay, type GanttFusePayload } from '../lib/index.js';
import { renderGanttChart, type GanttHover } from '../render/draw.js';

const model = normalizeGanttData(fixture as unknown as GanttFusePayload);
const TODAY = toDay('2026-11-30')!;

function draw(width = 1100, height = 520, onHover?: (h: GanttHover) => void): HTMLElement {
  const container = document.createElement('div');
  renderGanttChart(container, {
    model,
    width,
    height,
    theme: DEFAULT_THEME,
    colorFor: (group) => (group === 'Research' ? '#4f46e5' : '#14b8a6'),
    today: TODAY,
    onHover,
  });
  return container;
}

const bars = (c: HTMLElement) => [...c.querySelectorAll<SVGGElement>('.gantt-plot > g')].filter((g) => g.querySelector('.mark'));

describe('renderGanttChart', () => {
  it('draws a row per phase and task, a bar or diamond per task, and a line for each dependency', () => {
    const container = draw();
    expect(container.querySelectorAll('.gantt-body .gantt-row')).toHaveLength(23);
    expect(bars(container)).toHaveLength(18);
    expect(container.querySelectorAll('.mark path.shape')).toHaveLength(3);
    expect(container.querySelectorAll('.dependencies path')).toHaveLength(18);
  });

  it('heads the table and marks today in the header and down the plot', () => {
    const container = draw();
    expect([...container.querySelectorAll('.gantt-head-cell')].map((c) => c.textContent)).toEqual(['#', 'Task name', 'Assignee', 'EH', 'Start', 'Dur.']);
    expect(container.querySelector('.gantt-head svg')!.textContent).toContain('Today');
    expect(container.querySelector('line.today')).not.toBeNull();
    expect(container.querySelector('.gantt-head svg')!.textContent).toContain('Nov 2026');
  });

  it('has no table, and no Today when it is off the plan, in a narrow frame', () => {
    const container = document.createElement('div');
    renderGanttChart(container, {
      model,
      width: 480,
      height: 400,
      theme: DEFAULT_THEME,
      colorFor: () => '#000',
      today: TODAY + 400,
    });
    expect(container.querySelectorAll('.gantt-table')).toHaveLength(0);
    expect(container.querySelector('line.today')).toBeNull();
    expect(container.querySelectorAll('.mark')).toHaveLength(18);
  });

  it('collapses a phase on a click on its row, and opens it again', () => {
    const container = draw();
    const rows = () => [...container.querySelectorAll<HTMLElement>('.gantt-body .gantt-row')];
    const design = rows().find((r) => r.textContent === 'Design')!;
    design.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(rows()).toHaveLength(19);
    expect(container.querySelectorAll('.mark')).toHaveLength(14);
    rows().find((r) => r.textContent === 'Design')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(rows()).toHaveLength(23);
  });

  it('traces a bar’s dependency chain and releases it on a second click or on empty space', () => {
    const container = draw();
    const mark = (name: string) => bars(container).find((g) => g.querySelector('text')?.textContent === name)!.querySelector('.mark')!;
    mark('QA test plan').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const faded = () => bars(container).filter((g) => g.getAttribute('opacity') === '0.2');
    expect(faded()).toHaveLength(17);

    mark('QA test plan').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(faded()).toHaveLength(0);

    mark('Visual design').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(faded().length).toBeGreaterThan(0);
    container.querySelector('.gantt-plot')!.dispatchEvent(new MouseEvent('click'));
    expect(faded()).toHaveLength(0);
  });

  it('reports the task under the pointer', () => {
    const onHover = vi.fn();
    const container = draw(1100, 520, onHover);
    bars(container)[0]!.querySelector('.mark')!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(onHover).toHaveBeenCalledWith(expect.objectContaining({ task: expect.objectContaining({ name: 'Market research and insights' }) }));
  });

  it('draws nothing in a frame too small for a timeline', () => {
    expect(draw(100, 50).querySelector('.gantt')).toBeNull();
  });
});
