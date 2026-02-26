import React, { useState, useEffect } from 'react';
import { endpointsApi } from '../services/api';

const METHOD_COLORS = {
  GET: '#61b7d9', POST: '#4bc87b', PUT: '#f39c12',
  PATCH: '#9b59b6', DELETE: '#e74c3c', HEAD: '#8b949e',
};

function statusColor(code) {
  if (!code) return '#8b949e';
  if (code < 300) return '#3fb950';
  if (code < 400) return '#58a6ff';
  if (code < 500) return '#d29922';
  return '#ff6b6b';
}

const s = {
  panel: {
    width: 520, flexShrink: 0, background: '#0d1117', borderLeft: '1px solid #30363d',
    display: 'flex', flexDirection: 'column', overflow: 'hidden',
  },
  header: {
    padding: '10px 14px', borderBottom: '1px solid #30363d',
    display: 'flex', flexDirection: 'column', gap: 6, background: '#161b22', flexShrink: 0,
  },
  titleRow: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  methodBadge: (m) => ({
    fontSize: 12, fontWeight: 700, color: METHOD_COLORS[m] || '#8b949e',
    background: (METHOD_COLORS[m] || '#8b949e') + '22',
    padding: '2px 8px', borderRadius: 4,
  }),
  statusBadge: (code) => ({
    fontSize: 12, fontWeight: 600, color: statusColor(code),
    padding: '2px 6px', borderRadius: 4, background: statusColor(code) + '22',
  }),
  url: { fontSize: 12, color: '#8b949e', wordBreak: 'break-all' },
  params: { display: 'flex', flexWrap: 'wrap', gap: 4 },
  paramChip: { fontSize: 11, padding: '1px 6px', borderRadius: 10, background: '#21262d', color: '#d29922' },
  actions: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  btn: (active, color) => ({
    fontSize: 12, padding: '3px 10px', borderRadius: 5, border: `1px solid ${color}33`,
    cursor: 'pointer', fontWeight: 500,
    background: active ? color + '33' : 'transparent',
    color: active ? color : '#8b949e',
    transition: 'all .15s',
  }),
  tabs: { display: 'flex', borderBottom: '1px solid #30363d', background: '#161b22', flexShrink: 0 },
  tab: (active) => ({
    padding: '8px 16px', fontSize: 13, cursor: 'pointer', border: 'none',
    background: 'none', color: active ? '#c9d1d9' : '#8b949e',
    borderBottom: `2px solid ${active ? '#58a6ff' : 'transparent'}`,
    fontWeight: active ? 600 : 400, transition: 'all .15s',
  }),
  body: { flex: 1, overflow: 'auto', padding: 0 },
  pre: {
    fontFamily: "'Fira Code', 'Courier New', monospace",
    fontSize: 12, lineHeight: 1.6, whiteSpace: 'pre-wrap', wordBreak: 'break-all',
    padding: '14px 16px', margin: 0, color: '#c9d1d9', background: 'transparent',
  },
  notesArea: {
    width: '100%', flex: 1, minHeight: 200,
    background: '#21262d', color: '#c9d1d9', border: 'none', outline: 'none',
    fontFamily: 'inherit', fontSize: 13, padding: 14, resize: 'none',
  },
  saveBtn: {
    margin: '8px 14px', padding: '6px 16px', background: '#238636',
    border: 'none', borderRadius: 6, color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 500,
  },
  comment: { padding: '10px 14px', color: '#d29922', fontSize: 12, fontStyle: 'italic' },
  empty: { display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, color: '#8b949e', fontSize: 13 },
};

// Syntax highlighting for HTTP request/response
function highlight(text) {
  if (!text) return [];
  const lines = text.split('\n');
  return lines.map((line, i) => {
    let color = '#c9d1d9';
    // First line: method/status
    if (i === 0) color = '#58a6ff';
    // Header lines (contain ':')
    else if (line.includes(':') && !line.startsWith(' ') && !line.startsWith('{')) {
      const [key] = line.split(':', 1);
      return (
        <div key={i}>
          <span style={{ color: '#79c0ff' }}>{key}</span>
          <span style={{ color: '#8b949e' }}>:</span>
          <span style={{ color: '#e6edf3' }}>{line.slice(key.length + 1)}</span>
        </div>
      );
    }
    // Empty line (header/body separator)
    else if (line.trim() === '') return <div key={i}>&nbsp;</div>;
    // JSON-like body
    else if (line.match(/^\s*["{\[\]]/)) color = '#a8d8a8';

    return <div key={i} style={{ color }}>{line || ' '}</div>;
  });
}

export default function DetailPanel({ endpoint, projectId, onUpdated }) {
  const [tab, setTab] = useState('request');
  const [detail, setDetail] = useState(null);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!endpoint) { setDetail(null); return; }
    endpointsApi.get(projectId, endpoint.id).then(r => {
      setDetail(r.data);
      setNotes(r.data.notes || '');
    });
  }, [endpoint?.id]);

  if (!endpoint) {
    return (
      <div style={{ ...s.panel, alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ color: '#8b949e', fontSize: 13, textAlign: 'center' }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>←</div>
          Select an endpoint to view details
        </div>
      </div>
    );
  }

  const params = (() => { try { return JSON.parse(endpoint.param_names || '[]'); } catch { return []; } })();

  const toggle = async (field) => {
    const val = !endpoint[field];
    try {
      const res = await endpointsApi.update(projectId, endpoint.id, { [field]: val });
      onUpdated(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const saveNotes = async () => {
    setSaving(true);
    try {
      const res = await endpointsApi.update(projectId, endpoint.id, { notes });
      onUpdated(res.data);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={s.panel}>
      {/* Header */}
      <div style={s.header}>
        <div style={s.titleRow}>
          <span style={s.methodBadge(endpoint.method)}>{endpoint.method}</span>
          <span style={s.statusBadge(endpoint.status_code)}>{endpoint.status_code}</span>
          <span style={{ fontSize: 13, color: '#c9d1d9', wordBreak: 'break-all', flex: 1 }}>
            {endpoint.path}
          </span>
        </div>
        <div style={s.url}>{endpoint.url}</div>

        {params.length > 0 && (
          <div style={s.params}>
            {params.map(p => <span key={p} style={s.paramChip}>{p}</span>)}
          </div>
        )}

        <div style={s.actions}>
          <button
            style={s.btn(endpoint.is_interesting, '#d29922')}
            onClick={() => toggle('is_interesting')}
          >
            {endpoint.is_interesting ? '★ Interesting' : '☆ Mark interesting'}
          </button>
          <button
            style={s.btn(endpoint.is_reviewed, '#3fb950')}
            onClick={() => toggle('is_reviewed')}
          >
            {endpoint.is_reviewed ? '✓ Reviewed' : '○ Mark reviewed'}
          </button>
          {endpoint.mime_type && (
            <span style={{ fontSize: 11, color: '#8b949e', marginLeft: 'auto' }}>
              {endpoint.mime_type}
            </span>
          )}
          {endpoint.response_length > 0 && (
            <span style={{ fontSize: 11, color: '#8b949e' }}>
              {(endpoint.response_length / 1024).toFixed(1)}KB
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div style={s.tabs}>
        {['request', 'response', 'notes'].map(t => (
          <button key={t} style={s.tab(tab === t)} onClick={() => setTab(t)}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Body */}
      <div style={s.body}>
        {tab === 'request' && (
          <>
            {endpoint.comment && <div style={s.comment}>💬 {endpoint.comment}</div>}
            <pre style={s.pre}>{detail ? highlight(detail.request) : 'Loading…'}</pre>
          </>
        )}

        {tab === 'response' && (
          <pre style={s.pre}>{detail ? highlight(detail.response) : 'Loading…'}</pre>
        )}

        {tab === 'notes' && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <textarea
              style={s.notesArea}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Add notes about this endpoint…"
            />
            <button style={s.saveBtn} onClick={saveNotes} disabled={saving}>
              {saving ? 'Saving…' : 'Save Notes'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
