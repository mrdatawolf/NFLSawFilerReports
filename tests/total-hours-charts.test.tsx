import React, { type ReactNode } from 'react';
import { expect, test, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TotalHoursChart } from '../src/components/total-hours-charts';
// Inspect chart configuration without pretending SSR tests establish browser layout.
vi.mock('recharts', () => Object.fromEntries(['Bar', 'BarChart', 'CartesianGrid', 'Cell', 'ResponsiveContainer', 'Scatter', 'ScatterChart', 'Tooltip', 'XAxis', 'YAxis', 'ZAxis'].map(name => [name,
  ({ children, ...props }: { children?: ReactNode }) => <div data-component={name} data-config={JSON.stringify(props)}>{children}</div>])));
const points = [{ sawId: 'a', sawNumber: 'A', times: 4, hours: 16, longest: 5, early: 1, known: 4, averageEarly: 0.25, averageHours: 4 }];
test('bubble uses total hours, runs and early-average size; longest bars use maximum, not average', () => {
  const bubble = renderToStaticMarkup(<TotalHoursChart points={points} kind="bubble" />);
  expect(bubble).toContain('&quot;dataKey&quot;:&quot;hours&quot;');
  expect(bubble).toContain('&quot;dataKey&quot;:&quot;times&quot;');
  expect(bubble).toContain('&quot;bubbleSize&quot;:0.25');
  expect(bubble).toContain('&quot;range&quot;:[30,300]');
  expect(bubble).not.toContain('&quot;dataKey&quot;:&quot;averageHours&quot;');
  const longest = renderToStaticMarkup(<TotalHoursChart points={points} kind="longest" />);
  expect(longest).toContain('Longest Saw Ran by Saw Number');
  expect(longest).toContain('&quot;dataKey&quot;:&quot;longest&quot;');
  expect(longest).toContain('&quot;dataKey&quot;:&quot;sawNumber&quot;');
  expect(longest).toContain('&quot;domain&quot;:[0,5]');
  expect(longest).toContain('<td>5.00</td>');
});
