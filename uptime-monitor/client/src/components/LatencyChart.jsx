// Dependency-free SVG bar chart. One bar per ping, coloured by state.
export default function LatencyChart({ pings, slowThresholdMs }) {
  if (!pings.length) return <p className="muted">No checks yet. Click “Ping Now”.</p>;

  const data = [...pings].reverse(); // API returns newest first -> chronological
  const W = 600, H = 140, PAD = 4;
  const max = Math.max(...data.map((p) => p.responseTime), slowThresholdMs) * 1.1;
  const barW = (W - PAD * 2) / data.length;
  const y = (ms) => H - (ms / max) * (H - 8);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Latency history">
      <line
        x1="0" x2={W} y1={y(slowThresholdMs)} y2={y(slowThresholdMs)}
        className="threshold"
      />
      {data.map((p, i) => {
        const h = Math.max(H - y(p.responseTime), 3);
        return (
          <rect
            key={p._id}
            x={PAD + i * barW + 1}
            y={H - h}
            width={Math.max(barW - 2, 1)}
            height={h}
            rx="2"
            className={`bar bar-${p.state}`}
          >
            <title>
              {`${new Date(p.checkedAt).toLocaleString()}\n${p.statusCode ?? p.error} · ${p.responseTime} ms`}
            </title>
          </rect>
        );
      })}
    </svg>
  );
}
