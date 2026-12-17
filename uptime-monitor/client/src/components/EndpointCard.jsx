import { useEffect, useState } from 'react';
import { api } from '../api.js';
import StatusBadge from './StatusBadge.jsx';
import LatencyChart from './LatencyChart.jsx';

const fmtUptime = (v) => (v === null || v === undefined ? '—' : `${v}%`);
const fmtMs = (v) => (v === null || v === undefined ? '—' : `${v} ms`);

export default function EndpointCard({ endpoint, onPing, onDelete, refreshKey }) {
  const [open, setOpen] = useState(false);
  const [pings, setPings] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    api.history(endpoint._id).then(setPings).catch((e) => setError(e.message));
  }, [open, endpoint._id, endpoint.lastCheckedAt, refreshKey]);

  const ping = async () => {
    setBusy(true);
    setError('');
    try {
      await onPing(endpoint._id);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const { stats } = endpoint;
  const failing = endpoint.lastState === 'down';
  const slow = endpoint.lastState === 'slow';

  return (
    <div className={`card endpoint ${failing ? 'flag-down' : slow ? 'flag-slow' : ''}`}>
      <div className="endpoint-head">
        <div>
          <h3>
            {endpoint.name} <StatusBadge state={endpoint.lastState} />
          </h3>
          <a className="url" href={endpoint.url} target="_blank" rel="noreferrer">
            {endpoint.method} {endpoint.url}
          </a>
        </div>
        <div className="actions">
          <button className="btn primary" onClick={ping} disabled={busy}>
            {busy ? 'Pinging…' : 'Ping Now'}
          </button>
          <button className="btn" onClick={() => setOpen(!open)}>
            {open ? 'Hide history' : 'History'}
          </button>
          <button
            className="btn danger"
            onClick={() => window.confirm(`Delete "${endpoint.name}" and its history?`) && onDelete(endpoint._id)}
          >
            Delete
          </button>
        </div>
      </div>

      <div className="metrics">
        <div><span>Last status</span><b>{endpoint.lastStatusCode ?? (endpoint.lastCheckedAt ? 'Timeout / error' : '—')}</b></div>
        <div><span>Last latency</span><b>{fmtMs(endpoint.lastResponseTime)}</b></div>
        <div><span>Avg latency (24h)</span><b>{fmtMs(stats.avgResponseTime)}</b></div>
        <div><span>Uptime (24h)</span><b>{fmtUptime(stats.uptimePct)}</b></div>
        <div><span>Checks (24h)</span><b>{stats.checks24h}</b></div>
      </div>

      {error && <p className="error">{error}</p>}

      {open && (
        <div className="history">
          <LatencyChart pings={pings} slowThresholdMs={endpoint.slowThresholdMs} />
          <table>
            <thead>
              <tr><th>Time</th><th>State</th><th>Status</th><th>Latency</th></tr>
            </thead>
            <tbody>
              {pings.slice(0, 10).map((p) => (
                <tr key={p._id}>
                  <td>{new Date(p.checkedAt).toLocaleString()}</td>
                  <td><StatusBadge state={p.state} /></td>
                  <td>{p.statusCode ?? p.error}</td>
                  <td>{p.responseTime} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
