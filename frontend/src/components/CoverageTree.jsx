import React, { useState, useMemo } from 'react';

const METHOD_COLORS = {
  GET: '#61b7d9', POST: '#4bc87b', PUT: '#f39c12',
  PATCH: '#9b59b6', DELETE: '#e74c3c', HEAD: '#8b949e',
  OPTIONS: '#4d4d4d',
};

function statusColor(code) {
  if (!code) return '#8b949e';
  if (code < 300) return '#3fb950';
  if (code < 400) return '#58a6ff';
  if (code < 500) return '#d29922';
  return '#ff6b6b';
}

// Build nested tree from flat endpoint list
function buildTree(endpoints) {
  const hosts = {};
  for (const ep of endpoints) {
    const host = ep.host || 'unknown';
    if (!hosts[host]) hosts[host] = {};
    const node = hosts[host];

    const segments = (ep.path || '/').split('/').filter(Boolean);
    let cur = node;
    const parts = segments.length ? segments : [''];
    for (let i = 0; i < parts.length; i++) {
      const seg = '/' + parts.slice(0, i + 1).join('/');
      if (!cur[seg]) cur[seg] = { _endpoints: [], _children: {} };
      if (i === parts.length - 1) {
        cur[seg]._endpoints.push(ep);
      }
      cur = cur[seg]._children;
    }
  }
  return hosts;
}

function countAll(node) {
  let total = node._endpoints?.length || 0;
  let reviewed = node._endpoints?.filter(e => e.is_reviewed).length || 0;
  for (const child of Object.values(node._children || {})) {
    const c = countAll(child);
    total += c.total;
    reviewed += c.reviewed;
  }
  return { total, reviewed };
}

const s = {
  tree: { flex: 1, overflowY: 'auto', padding: '8px 0' },
  hostRow: (expanded) => ({
    display: 'flex', alignItems: 'center', gap: 6, padding: '5px 10px',
    cursor: 'pointer', userSelect: 'none', fontSize: 13, fontWeight: 600,
    color: '#e6edf3', background: expanded ? '#21262d' : 'transparent',
    borderLeft: '2px solid transparent',
  }),
  pathRow: (depth, expanded) => ({
    display: 'flex', alignItems: 'center', gap: 6,
    padding: `4px 10px 4px ${10 + depth * 16}px`,
    cursor: 'pointer', userSelect: 'none', fontSize: 13,
    color: '#8b949e', background: expanded ? '#161b22' : 'transparent',
    borderLeft: '2px solid transparent',
  }),
  endpointRow: (selected, depth) => ({
    display: 'flex', alignItems: 'center', gap: 6,
    padding: `3px 10px 3px ${10 + depth * 16}px`,
    cursor: 'pointer', fontSize: 12, borderLeft: '2px solid transparent',
    background: selected ? '#1f6feb22' : 'transparent',
    borderLeftColor: selected ? '#58a6ff' : 'transparent',
    ':hover': { background: '#21262d' },
  }),
  methodBadge: (m) => ({
    fontSize: 10, fontWeight: 700, color: METHOD_COLORS[m] || '#8b949e',
    background: METHOD_COLORS[m] + '22',
    padding: '1px 5px', borderRadius: 3, minWidth: 44, textAlign: 'center',
    flexShrink: 0,
  }),
  statusBadge: (code) => ({
    fontSize: 10, color: statusColor(code), minWidth: 28,
    flexShrink: 0, textAlign: 'right',
  }),
  chevron: (open) => ({
    fontSize: 9, transition: 'transform .15s',
    transform: open ? 'rotate(90deg)' : 'rotate(0deg)',
    color: '#8b949e', flexShrink: 0,
  }),
  stars: { color: '#d29922', fontSize: 11, flexShrink: 0 },
  check: { color: '#3fb950', fontSize: 11, flexShrink: 0 },
  coveragePill: (pct) => ({
    marginLeft: 'auto', fontSize: 10, padding: '1px 5px', borderRadius: 10, flexShrink: 0,
    background: pct === 100 ? '#1a3a25' : pct > 50 ? '#1a2a3a' : '#2a1a1a',
    color: pct === 100 ? '#3fb950' : pct > 50 ? '#58a6ff' : '#8b949e',
  }),
  pathLabel: { color: '#c9d1d9', fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  paramBadge: {
    fontSize: 9, color: '#8b949e', background: '#21262d',
    padding: '1px 4px', borderRadius: 3, flexShrink: 0,
  },
  empty: { color: '#8b949e', fontSize: 13, textAlign: 'center', marginTop: 60 },
};

function EndpointRow({ ep, depth, selectedId, onSelect }) {
  const params = (() => {
    try { return JSON.parse(ep.param_names || '[]'); } catch { return []; }
  })();

  return (
    <div
      style={{
        ...s.endpointRow(ep.id === selectedId, depth),
        background: ep.id === selectedId ? '#1f6feb22' : undefined,
      }}
      onClick={() => onSelect(ep)}
      onMouseEnter={e => { if (ep.id !== selectedId) e.currentTarget.style.background = '#21262d'; }}
      onMouseLeave={e => { if (ep.id !== selectedId) e.currentTarget.style.background = 'transparent'; }}
    >
      <span style={s.methodBadge(ep.method)}>{ep.method}</span>
      <span style={s.statusBadge(ep.status_code)}>{ep.status_code || '?'}</span>
      <span style={s.pathLabel} title={ep.path}>{ep.path || '/'}</span>
      {params.length > 0 && (
        <span style={s.paramBadge} title={params.join(', ')}>{params.length}p</span>
      )}
      {ep.is_interesting && <span style={s.stars}>★</span>}
      {ep.is_reviewed && <span style={s.check}>✓</span>}
    </div>
  );
}

function PathNode({ seg, node, depth, selectedId, onSelect, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen || depth < 2);
  const segLabel = '/' + seg.split('/').filter(Boolean).pop();
  const { total, reviewed } = countAll(node);
  const pct = total ? Math.round(reviewed / total * 100) : 0;

  return (
    <>
      <div
        style={{ ...s.pathRow(depth, open), background: open ? '#0d111700' : undefined }}
        onClick={() => setOpen(o => !o)}
        onMouseEnter={e => e.currentTarget.style.background = '#21262d'}
        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
      >
        <span style={s.chevron(open)}>▶</span>
        <span style={{ color: '#8b949e' }}>{'/'}</span>
        <span style={s.pathLabel}>{seg.split('/').filter(Boolean).pop()}</span>
        <span style={{ color: '#4d4d4d', fontSize: 11, marginLeft: 2 }}>({total})</span>
        <span style={s.coveragePill(pct)}>{pct}%</span>
      </div>
      {open && (
        <>
          {node._endpoints?.map(ep => (
            <EndpointRow key={ep.id} ep={ep} depth={depth + 1} selectedId={selectedId} onSelect={onSelect} />
          ))}
          {Object.entries(node._children || {}).map(([childSeg, childNode]) => (
            <PathNode
              key={childSeg} seg={childSeg} node={childNode}
              depth={depth + 1} selectedId={selectedId} onSelect={onSelect}
            />
          ))}
        </>
      )}
    </>
  );
}

function HostNode({ host, node, selectedId, onSelect }) {
  const [open, setOpen] = useState(true);
  let total = 0, reviewed = 0;
  for (const n of Object.values(node)) { const c = countAll(n); total += c.total; reviewed += c.reviewed; }
  const pct = total ? Math.round(reviewed / total * 100) : 0;

  return (
    <>
      <div
        style={s.hostRow(open)}
        onClick={() => setOpen(o => !o)}
        onMouseEnter={e => e.currentTarget.style.background = '#21262d'}
        onMouseLeave={e => e.currentTarget.style.background = open ? '#21262d' : 'transparent'}
      >
        <span style={s.chevron(open)}>▶</span>
        <span style={{ color: '#e6edf3' }}>{host}</span>
        <span style={{ color: '#4d4d4d', fontSize: 11, marginLeft: 2 }}>({total})</span>
        <span style={s.coveragePill(pct)}>{pct}%</span>
      </div>
      {open && Object.entries(node).map(([seg, n]) => (
        <PathNode key={seg} seg={seg} node={n} depth={1} selectedId={selectedId} onSelect={onSelect} />
      ))}
    </>
  );
}

export default function CoverageTree({ endpoints, selectedId, onSelect }) {
  const tree = useMemo(() => buildTree(endpoints), [endpoints]);

  if (!endpoints.length) {
    return <div style={s.empty}>No endpoints. Upload a Burp XML file to get started.</div>;
  }

  return (
    <div style={s.tree}>
      {Object.entries(tree).map(([host, node]) => (
        <HostNode key={host} host={host} node={node} selectedId={selectedId} onSelect={onSelect} />
      ))}
    </div>
  );
}
