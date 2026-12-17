import { useState } from 'react';

const initial = { name: '', url: '', method: 'GET', timeoutMs: 5000, slowThresholdMs: 800 };

export default function EndpointForm({ onCreate }) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onCreate({
        ...form,
        timeoutMs: Number(form.timeoutMs),
        slowThresholdMs: Number(form.slowThresholdMs),
      });
      setForm(initial);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card form" onSubmit={submit}>
      <h2>Add endpoint</h2>
      <div className="row">
        <label>
          Name
          <input value={form.name} onChange={set('name')} placeholder="Payments API" required maxLength={60} />
        </label>
        <label className="grow">
          URL
          <input value={form.url} onChange={set('url')} placeholder="https://api.example.com/health" required />
        </label>
      </div>
      <div className="row">
        <label>
          Method
          <select value={form.method} onChange={set('method')}>
            <option>GET</option>
            <option>HEAD</option>
          </select>
        </label>
        <label>
          Timeout (ms)
          <input type="number" min="500" max="30000" value={form.timeoutMs} onChange={set('timeoutMs')} />
        </label>
        <label>
          Slow above (ms)
          <input type="number" min="50" max="30000" value={form.slowThresholdMs} onChange={set('slowThresholdMs')} />
        </label>
        <button className="btn primary" disabled={busy}>
          {busy ? 'Adding…' : 'Add'}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
