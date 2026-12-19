export function SkeletonDashboard() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }} aria-label="Loading dashboard">
      <div className="skeleton-block" style={{ height: 38, borderRadius: 12, background: '#232521' }} />

      <div className="kpi-row">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`kpi-card ${i === 0 ? 'hero-dark' : ''}`}
            style={{ minHeight: 132 }}
          >
            <div className="skeleton-block" style={{ width: '48%', height: 14, opacity: i === 0 ? 0.25 : 1 }} />
            <div className="skeleton-block" style={{ width: '68%', height: 32, opacity: i === 0 ? 0.25 : 1 }} />
            <div className="skeleton-block" style={{ width: '85%', height: 14, opacity: i === 0 ? 0.2 : 1 }} />
          </div>
        ))}
      </div>

      <div className="row-analytics">
        <div className="card" style={{ minHeight: 320 }}>
          <div className="skeleton-block" style={{ width: '40%', height: 18 }} />
          <div className="skeleton-block" style={{ width: '100%', height: 220, marginTop: 8 }} />
        </div>
        <div className="card" style={{ minHeight: 320 }}>
          <div className="skeleton-block" style={{ width: '55%', height: 18 }} />
          <div className="skeleton-block" style={{ width: '100%', height: 56 }} />
          <div className="skeleton-block" style={{ width: '100%', height: 56 }} />
          <div className="skeleton-block" style={{ width: '100%', height: 56 }} />
        </div>
      </div>
    </div>
  );
}
