'use client';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts';
import type { SawPoint } from '../lib/reports/early-changes';
import { sawColor } from './comparison-charts';

function SawTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: SawPoint }> }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return <div className="summary-panel"><strong>Saw {point.sawNumber}</strong><p>Times Ran: {point.times}<br />Total Hours Ran: {point.hours.toFixed(2)}<br />Times Changed Early: {point.early}<br />Avg Times Changed Early: {point.averageEarly?.toFixed(3) ?? 'Unknown'}<br />Longest Saw Ran: {point.longest.toFixed(2)} h</p></div>;
}

export function TotalHoursChart({ points, kind }: { points: SawPoint[]; kind: 'bubble' | 'longest' }) {
  const bubble = kind === 'bubble';
  return <section className="chart-panel">
    <h2>{bubble ? 'Times Ran, Total Hours Ran and Average of Changed Early Count by Saw and Saw' : 'Longest Saw Ran by Saw Number'}</h2>
    {bubble && <p className="chart-help">Bubble area = 30 + 270 × Avg Times Changed Early (0–1). Zero and unknown averages use the minimum size; unknown flags have a gray outline. Color identifies the saw.</p>}
    <div className="chart" style={{ height: bubble ? 360 : 300, overflowX: bubble ? undefined : 'auto' }}>
      <div style={{ height: '100%', minWidth: bubble ? 0 : Math.max(400, points.length * 26) }}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 1, height: 1 }}>
          {bubble ? <ScatterChart margin={{ top: 25, right: 25, bottom: 30, left: 30 }} accessibilityLayer>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="times" name="Times Ran" type="number" domain={[0, 'auto']} label={{ value: 'Times Ran', position: 'insideBottom', offset: -20 }} />
            <YAxis dataKey="hours" name="Total Hours Ran" type="number" domain={[0, 'auto']} label={{ value: 'Total Hours Ran', angle: -90, position: 'insideLeft', offset: -15 }} />
            <ZAxis dataKey="bubbleSize" name="Avg Times Changed Early" domain={[0, 1]} range={[30, 300]} />
            <Tooltip content={<SawTooltip />} />
            <Scatter data={points.map(s => ({ ...s, bubbleSize: s.averageEarly ?? 0 }))} isAnimationActive={false}>
              {points.map(s => <Cell key={s.sawId} fill={sawColor(s.sawId)} fillOpacity={0.75} stroke={s.averageEarly === null ? 'var(--muted)' : sawColor(s.sawId)} />)}
            </Scatter>
          </ScatterChart> : <BarChart data={points} margin={{ top: 20, right: 20, bottom: 55, left: 10 }} accessibilityLayer>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="sawNumber" interval={0} angle={-65} textAnchor="end" height={65} label={{ value: 'Saw Number', position: 'insideBottom', offset: -45 }} />
            <YAxis domain={[0, 5]} unit=" h" />
            <Tooltip content={<SawTooltip />} />
            <Bar dataKey="longest" name="Longest Saw Ran" fill="var(--series)" isAnimationActive={false} />
          </BarChart>}
        </ResponsiveContainer>
      </div>
    </div>
    <details><summary>View chart data{bubble && ' and saw color key'}</summary><div className="table-scroll"><table>
      <thead><tr><th>Saw Number</th><th>Total Hours Ran</th><th>Times Changed Early</th><th>Times Ran</th><th>Avg Times Changed Early</th><th>Longest Saw Ran (hours)</th></tr></thead>
      <tbody>{points.map(s => <tr key={s.sawId}><td><span aria-hidden="true" style={{ color: sawColor(s.sawId) }}>● </span>{s.sawNumber}</td><td>{s.hours.toFixed(2)}</td><td>{s.early}</td><td>{s.times}</td><td>{s.averageEarly?.toFixed(3) ?? 'Unknown'}</td><td>{s.longest.toFixed(2)}</td></tr>)}</tbody>
    </table></div></details>
  </section>;
}
