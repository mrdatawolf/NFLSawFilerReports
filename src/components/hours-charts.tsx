'use client';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts';
import type { HoursReport } from '../lib/reports/hours-ran';
const dateLabel = (value: number) => new Date(value).toISOString().slice(0,10);
export function HoursCharts({ trends, singleSaw }: { trends: HoursReport['trends']; singleSaw: boolean }) {
  const x = <XAxis dataKey="timestamp" type="number" domain={['dataMin','dataMax']} tickFormatter={dateLabel} label={{ value: 'Date On', position: 'insideBottom', offset: -10 }} minTickGap={45} />;
  return <div className="charts">
    {singleSaw && <section className="chart-panel"><h2>Total Hours Ran and Total Minutes ON by Date On</h2>
      <p className="chart-help">Bubble area represents total minutes on (hours × 60).</p>
      <div className="chart"><ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 1, height: 1 }}><ScatterChart margin={{ top: 10, right: 20, bottom: 25, left: 5 }} accessibilityLayer>
        <CartesianGrid strokeDasharray="3 3" />{x}<YAxis dataKey="hours" name="Total Hours Ran" unit=" h" />
        <ZAxis dataKey="minutes" name="Total Minutes ON" range={[25,180]} />
        <Tooltip labelFormatter={v=>dateLabel(Number(v))} /><Scatter data={trends} fill="var(--series)" isAnimationActive={false} />
      </ScatterChart></ResponsiveContainer></div></section>}
    {(['hours','average'] as const).map(key=><section className="chart-panel" key={key}>
      <h2>{key === 'hours' ? 'Total' : 'Average'} Hours Ran</h2>
      <div className="chart"><ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 1, height: 1 }}><LineChart data={trends} margin={{ top: 10, right: 20, bottom: 25, left: 5 }} accessibilityLayer>
        <CartesianGrid strokeDasharray="3 3" />{x}<YAxis unit=" h" domain={[0,'auto']} />
        <Tooltip labelFormatter={v=>dateLabel(Number(v))} formatter={v=>[Number(v).toFixed(2), key === 'hours' ? 'Total hours' : 'Average hours']} />
        <Line type="linear" dataKey={key} stroke="var(--series)" strokeWidth={1.5} dot={trends.length === 1} isAnimationActive={false} />
      </LineChart></ResponsiveContainer></div>
    </section>)}
    <details><summary>View daily chart data</summary><div className="table-scroll"><table><thead><tr><th>Date On</th><th>Total Hours Ran</th><th>Average Hours Ran</th>{singleSaw && <th>Total Minutes ON</th>}</tr></thead><tbody>{trends.map(d=><tr key={d.day}><td>{d.day}</td><td>{d.hours.toFixed(2)}</td><td>{d.average.toFixed(2)}</td>{singleSaw && <td>{d.minutes.toFixed(2)}</td>}</tr>)}</tbody></table></div></details>
  </div>;
}
