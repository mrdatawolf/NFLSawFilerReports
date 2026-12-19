'use client';
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts';
import type { SawPoint } from '../lib/reports/early-changes';
type Kind = 'bubble' | 'early-average' | 'early-total' | 'bar';
// Stable across filters and both pages; labels/tooltips distinguish similar hues.
export function sawColor(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `hsl(${(hash * 137) % 360} calc(var(--saturation) - ${(hash >>> 12) % 20}%) calc(var(--lightness) - ${(hash >>> 20) % 5}%))`;
}
const titles: Record<Kind, string> = {
  bubble: '# of Times Ran vs Avg Hours Ran', 'early-average': '# times Ran vs Avg times Changed Early',
  'early-total': 'TimeRanHours vs # of times changed early', bar: 'Average Hours Ran by Saw',
};
function PointTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: SawPoint }> }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return <div className="summary-panel"><strong>Saw {point.sawNumber}</strong><p>Total Times Ran: {point.times}<br />Total Hours Ran: {point.hours.toFixed(2)}<br />Avg Hours Ran: {point.averageHours.toFixed(2)}<br />Times Changed Early: {point.early}<br />Avg Times Changed Early: {point.averageEarly?.toFixed(3) ?? 'Unknown'}</p></div>;
}
export function ComparisonChart({ points, kind, averageHours }: { points: SawPoint[]; kind: Kind; averageHours?: number | null }) {
  const data = kind === 'early-average' ? points.filter(s => s.averageEarly !== null) : points;
  const xKey = kind === 'early-total' ? 'hours' : 'times';
  const yKey = kind === 'early-total' ? 'early' : kind === 'early-average' ? 'averageEarly' : 'averageHours';
  const xLabel = kind === 'early-total' ? 'TimeRanHours' : '# of Times Ran';
  const yLabel = kind === 'early-total' ? '# of times changed early' : kind === 'early-average' ? 'Avg times Changed Early' : 'Avg Hours Ran';
  return <section className="chart-panel"><h2>{titles[kind]}</h2>
    {kind === 'bubble' && <p className="chart-help">Bubble area = 30 + 270 × Avg Times Changed Early (0–1). Zero and unknown averages use the minimum size; unknown flags have a gray outline. Color identifies the saw.</p>}
    {kind === 'early-total' && <p className="chart-help">One point per saw: total capped hours and the count of true early-change flags.</p>}
    {!data.length ? <p>No known early-change flags match these filters.</p> :
      <div className="chart" style={{ height: kind === 'bubble' || kind === 'early-average' ? 360 : 300, overflowX: kind === 'bar' ? 'auto' : undefined }}>
        <div style={{ height: '100%', minWidth: kind === 'bar' ? Math.max(400, data.length * 26) : 0 }}>
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 1, height: 1 }}>
            {kind === 'bar' ? <BarChart data={data} margin={{ top: 20, right: 20, bottom: 55, left: 10 }} accessibilityLayer>
              <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="sawNumber" interval={0} angle={-65} textAnchor="end" height={65} label={{ value: 'Saw', position: 'insideBottom', offset: -45 }} />
              <YAxis domain={[0,8]} unit=" h" /><Tooltip content={<PointTooltip />} />
              <Bar dataKey="averageHours" name="Average Hours Ran" fill="var(--series)" isAnimationActive={false} />
            </BarChart> : <ScatterChart margin={{ top: 25, right: 25, bottom: 30, left: 30 }} accessibilityLayer>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey={xKey} name={xLabel} type="number" domain={[0,'auto']} label={{ value: xLabel, position: 'insideBottom', offset: -20 }} />
              <YAxis dataKey={yKey} name={yLabel} type="number" domain={kind === 'early-average' ? [0,1] : kind === 'bubble' ? [0,8] : [0,'auto']} label={{ value: yLabel, angle: -90, position: 'insideLeft', offset: -15 }} />
              {kind === 'bubble' && <ZAxis dataKey="bubbleSize" name="Avg Times Changed Early" domain={[0,1]} range={[30,300]} />}
              <Tooltip content={<PointTooltip />} />
              {kind === 'bubble' && averageHours != null && <ReferenceLine y={averageHours} stroke="var(--reference)" strokeDasharray="4 4" label={{ value: `Overall avg: ${averageHours.toFixed(2)} h`, position: 'insideTopRight' }} />}
              <Scatter data={data.map(s => ({ ...s, bubbleSize: s.averageEarly ?? 0 }))} isAnimationActive={false}>
                {data.map(s => <Cell key={s.sawId} fill={sawColor(s.sawId)} fillOpacity={0.75} stroke={s.averageEarly === null ? 'var(--muted)' : sawColor(s.sawId)} />)}
              </Scatter>
            </ScatterChart>}
          </ResponsiveContainer>
        </div>
      </div>}
    <details><summary>View chart data{kind !== 'bar' && ' and saw color key'}</summary><div className="table-scroll"><table><thead><tr><th>Saw</th><th>Total Times Ran</th><th>Total Hours Ran</th><th>Avg Hours Ran</th><th>Times Changed Early</th><th>Avg Times Changed Early</th></tr></thead><tbody>{data.map(s => <tr key={s.sawId}><td><span aria-hidden="true" style={{ color: sawColor(s.sawId) }}>● </span>{s.sawNumber}</td><td>{s.times}</td><td>{s.hours.toFixed(2)}</td><td>{s.averageHours.toFixed(2)}</td><td>{s.early}</td><td>{s.averageEarly?.toFixed(3) ?? 'Unknown'}</td></tr>)}</tbody></table></div></details>
  </section>;
}
