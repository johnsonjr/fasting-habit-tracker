import type { AppState } from '../types'
import { getInsights, MIN_DAYS } from '../utils/insights'

export default function Insights({ state, today }: { state: AppState; today: string }) {
  const insights = getInsights(state, today)

  return (
    <section className="card chart-card" aria-labelledby="insights-heading">
      <div className="section-heading"><div><p className="eyebrow">From your own data</p><h2 id="insights-heading">Weekly insights</h2></div></div>
      {insights.length === 0 ? (
        <div className="empty-chart">Keep logging. Comparisons appear once there are at least {MIN_DAYS} days on each side.</div>
      ) : (
        <>
          <ul className="insight-list">
            {insights.map((insight) => (
              <li key={insight.id}><p>{insight.text}</p><p className="muted small">{insight.sample}</p></li>
            ))}
          </ul>
          <p className="muted small">These compare days side by side. They do not show that one thing causes another.</p>
        </>
      )}
    </section>
  )
}
