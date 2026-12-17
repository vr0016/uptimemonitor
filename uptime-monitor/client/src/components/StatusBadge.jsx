const LABELS = { up: 'Up', slow: 'Slow', down: 'Down', unknown: 'No data' };

export default function StatusBadge({ state = 'unknown' }) {
  return <span className={`badge badge-${state}`}>{LABELS[state] || state}</span>;
}
