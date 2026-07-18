import React, { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import db from '../db';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, ReferenceLine, CartesianGrid } from 'recharts';

const TrendView = () => {
  const referrals = useLiveQuery(() => db.referralEvents.toArray(), []);
  const tickets = useLiveQuery(() => db.repairTickets.toArray(), []);

  const data = useMemo(() => {
    if (!referrals || !tickets) return { chartData: [], closedTickets: [] };

    const now = new Date();
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
    const msPerWeek = 7 * 24 * 60 * 60 * 1000;

    // Build weekly buckets
    const weeks = [];
    for (let i = 0; i < 9; i++) {
      const weekStart = new Date(sixtyDaysAgo.getTime() + i * msPerWeek);
      if (weekStart > now) break;
      const weekEnd = new Date(weekStart.getTime() + msPerWeek);
      weeks.push({
        name: weekStart.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        start: weekStart,
        end: weekEnd,
        total: 0,
        completed: 0,
      });
    }

    // Assign referrals to weeks
    referrals.forEach(r => {
      const rDate = new Date(r.createdAt);
      for (const week of weeks) {
        if (rDate >= week.start && rDate < week.end) {
          week.total++;
          if (r.status === 'completed' || r.status === 'arrived') {
            week.completed++;
          }
          break;
        }
      }
    });

    const chartData = weeks.map(w => ({
      name: w.name,
      rate: w.total > 0 ? Math.round((w.completed / w.total) * 100) : null,
      date: w.start,
    }));

    // Find closed tickets for reference lines
    const closedTickets = tickets
      .filter(t => t.status === 'closed' && t.updatedAt && new Date(t.updatedAt) >= sixtyDaysAgo)
      .map(t => {
        const tDate = new Date(t.updatedAt);
        let closest = chartData[0]?.name;
        let minDiff = Infinity;
        chartData.forEach(w => {
          const diff = Math.abs(tDate.getTime() - w.date.getTime());
          if (diff < minDiff) {
            minDiff = diff;
            closest = w.name;
          }
        });
        return { title: t.title, week: closest, baseline: t.baselineValue, after: t.afterValue };
      });

    return { chartData, closedTickets };
  }, [referrals, tickets]);

  if (!referrals) return <div className="conduit-explorer" style={{ minHeight: 300 }} />;

  return (
    <div>
      <div className="section-header">Completion Trend</div>
      <div className="conduit-explorer">
        <p style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)', marginBottom: '1rem' }}>
          First-attempt completion rate over the last 60 days
        </p>
        <div style={{ height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.chartData} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: 'var(--color-ink-muted)', fontSize: 11 }}
                axisLine={{ stroke: 'var(--color-border)' }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fill: 'var(--color-ink-muted)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={val => `${val}%`}
              />
              <Tooltip
                contentStyle={{
                  background: 'white',
                  border: '1px solid var(--color-border)',
                  borderRadius: 8,
                  fontFamily: 'var(--font-display)',
                }}
                formatter={value => value !== null ? [`${value}%`, 'Completion Rate'] : ['-', 'No data']}
              />

              {data.closedTickets.map((ticket, i) => (
                <ReferenceLine
                  key={i}
                  x={ticket.week}
                  stroke="#3F7D4F"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  label={{
                    position: 'insideTopRight',
                    value: `✓ Repair closed`,
                    fill: '#3F7D4F',
                    fontSize: 10,
                    fontWeight: 600,
                  }}
                />
              ))}

              <Line
                type="monotone"
                dataKey="rate"
                stroke="#1B4B66"
                strokeWidth={3}
                dot={{ r: 5, fill: '#1B4B66', strokeWidth: 0 }}
                activeDot={{ r: 7, fill: '#1B4B66', stroke: 'white', strokeWidth: 2 }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default TrendView;
