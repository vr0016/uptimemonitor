import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import EndpointForm from './components/EndpointForm.jsx';
import EndpointCard from './components/EndpointCard.jsx';

const POLL_MS = 15000;

export default function App() {
  const [endpoints, setEndpoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    try {
      setEndpoints(await api.list());
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // initial load + periodic refresh (picks up scheduled checks)
  useEffect(() => {
    load();
    const t = setInterval(load, POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  const handleCreate = async (data) => {
    await api.create(data);
    await load();
  };
  const handlePing = async (id) => {
    await api.ping(id);
    await load();
    setRefreshKey((k) => k + 1);
  };
  const handleDelete = async (id) => {
    try {
      await api.remove(id);
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  const down = endpoints.filter((e) => e.lastState === 'down').length;
  const slow = endpoints.filter((e) => e.lastState === 'slow').length;

  return (
    <main className="container">
      <header>
        <h1>Endpoint Health Monitor</h1>
        <p className="muted">
          {endpoints.length} monitored ·{' '}
          <span className="txt-down">{down} down</span> · <span className="txt-slow">{slow} slow</span>
        </p>
      </header>

      <EndpointForm onCreate={handleCreate} />
      {error && <p className="error banner">{error}</p>}
      {loading && <p className="muted">Loading…</p>}
      {!loading && endpoints.length === 0 && !error && (
        <p className="muted">No endpoints yet. Add a public URL above to start monitoring.</p>
      )}

      {endpoints.map((e) => (
        <EndpointCard
          key={e._id}
          endpoint={e}
          onPing={handlePing}
          onDelete={handleDelete}
          refreshKey={refreshKey}
        />
      ))}
    </main>
  );
}
