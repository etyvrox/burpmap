import React from 'react';

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'];
const STATUS_GROUPS = ['2xx', '3xx', '4xx', '5xx'];

const METHOD_COLORS = {
  GET: '#61b7d9', POST: '#4bc87b', PUT: '#f39c12',
  PATCH: '#9b59b6', DELETE: '#e74c3c', HEAD: '#8b949e',
};

const s = {
  panel: {
    width: 200, flexShrink: 0, background: '#161b22',
    borderRight: '1px solid #30363d', padding: '12px 10px',
    overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 18,
  },
  section: { display: 'flex', flexDirection: 'column', gap: 6 },
  label: { fontSize: 11, fontWeight: 700, color: '#8b949e', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 2 },
  row: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', padding: '2px 0' },
  cb: { width: 14, height: 14, cursor: 'pointer', accentColor: '#58a6ff' },
  methodBadge: (m) => ({
    fontSize: 11, fontWeight: 700, color: METHOD_COLORS[m] || '#8b949e',
    minWidth: 50,
  }),
  search: {
    width: '100%', background: '#21262d', color: '#c9d1d9',
    border: '1px solid #30363d', borderRadius: 6, padding: '5px 8px', fontSize: 13,
  },
  divider: { borderBottom: '1px solid #21262d' },
  clearBtn: {
    marginTop: 4, fontSize: 12, color: '#8b949e', background: 'none',
    border: 'none', cursor: 'pointer', padding: '2px 0', textDecoration: 'underline',
  },
};

export default function FilterPanel({ filters, onChange }) {
  const toggle = (key, value) => {
    const current = filters[key] || [];
    const next = current.includes(value)
      ? current.filter(v => v !== value)
      : [...current, value];
    onChange({ ...filters, [key]: next });
  };

  const toggleBool = (key) => onChange({ ...filters, [key]: !filters[key] });

  const clearAll = () => onChange({
    methods: [...METHODS],
    statuses: [...STATUS_GROUPS],
    search: '',
    interestingOnly: false,
    unreviewedOnly: false,
  });

  return (
    <aside style={s.panel}>
      {/* Search */}
      <div style={s.section}>
        <div style={s.label}>Search</div>
        <input
          style={s.search}
          placeholder="path, host…"
          value={filters.search || ''}
          onChange={e => onChange({ ...filters, search: e.target.value })}
        />
      </div>

      <div style={s.divider} />

      {/* Methods */}
      <div style={s.section}>
        <div style={s.label}>Methods</div>
        {METHODS.map(m => (
          <label key={m} style={s.row}>
            <input
              type="checkbox"
              style={s.cb}
              checked={(filters.methods || METHODS).includes(m)}
              onChange={() => toggle('methods', m)}
            />
            <span style={s.methodBadge(m)}>{m}</span>
          </label>
        ))}
      </div>

      <div style={s.divider} />

      {/* Status codes */}
      <div style={s.section}>
        <div style={s.label}>Status</div>
        {STATUS_GROUPS.map(sg => (
          <label key={sg} style={s.row}>
            <input
              type="checkbox"
              style={s.cb}
              checked={(filters.statuses || STATUS_GROUPS).includes(sg)}
              onChange={() => toggle('statuses', sg)}
            />
            <span style={{ fontSize: 13, color: statusColor(sg) }}>{sg}</span>
          </label>
        ))}
      </div>

      <div style={s.divider} />

      {/* Flags */}
      <div style={s.section}>
        <div style={s.label}>Show</div>
        <label style={s.row}>
          <input type="checkbox" style={s.cb}
            checked={!!filters.interestingOnly}
            onChange={() => toggleBool('interestingOnly')}
          />
          <span style={{ fontSize: 13, color: '#ff6b6b' }}>★ Interesting only</span>
        </label>
        <label style={s.row}>
          <input type="checkbox" style={s.cb}
            checked={!!filters.unreviewedOnly}
            onChange={() => toggleBool('unreviewedOnly')}
          />
          <span style={{ fontSize: 13 }}>Unreviewed only</span>
        </label>
      </div>

      <button style={s.clearBtn} onClick={clearAll}>Reset filters</button>
    </aside>
  );
}

function statusColor(sg) {
  if (sg === '2xx') return '#3fb950';
  if (sg === '3xx') return '#58a6ff';
  if (sg === '4xx') return '#d29922';
  if (sg === '5xx') return '#ff6b6b';
  return '#8b949e';
}
