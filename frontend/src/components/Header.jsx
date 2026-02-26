import React, { useState } from 'react';
import { projectsApi } from '../services/api';

const s = {
  header: {
    display: 'flex', alignItems: 'center', gap: 12,
    padding: '0 16px', height: 52,
    background: '#161b22', borderBottom: '1px solid #30363d',
    flexShrink: 0,
  },
  logo: { color: '#ff6b6b', fontWeight: 700, fontSize: 18, letterSpacing: 1, marginRight: 8 },
  select: {
    background: '#21262d', color: '#c9d1d9', border: '1px solid #30363d',
    borderRadius: 6, padding: '4px 8px', fontSize: 13, cursor: 'pointer', minWidth: 200,
  },
  btn: (variant = 'default') => ({
    padding: '5px 12px', borderRadius: 6, fontSize: 13, cursor: 'pointer', border: 'none',
    fontWeight: 500,
    background: variant === 'primary' ? '#238636' : variant === 'danger' ? '#b91c1c' : '#21262d',
    color: '#c9d1d9',
  }),
  stats: { marginLeft: 'auto', display: 'flex', gap: 16, fontSize: 12, color: '#8b949e' },
  stat: (color) => ({ color, fontWeight: 600 }),
};

export default function Header({ projects, currentProject, onSelectProject, onProjectsChanged, onUpload }) {
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const stats = currentProject?._stats;

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const res = await projectsApi.create(newName.trim());
      setNewName('');
      setShowNew(false);
      onProjectsChanged(res.data.id);
    } catch (e) {
      alert('Failed to create project');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!currentProject) return;
    if (!confirm(`Delete project "${currentProject.name}"?`)) return;
    try {
      await projectsApi.delete(currentProject.id);
      onProjectsChanged(null);
    } catch {
      alert('Failed to delete project');
    }
  };

  return (
    <header style={s.header}>
      <span style={s.logo}>⬡ BurpMap</span>

      <select
        style={s.select}
        value={currentProject?.id || ''}
        onChange={e => onSelectProject(e.target.value)}
      >
        <option value="" disabled>Select project…</option>
        {projects.map(p => (
          <option key={p.id} value={p.id}>{p.name} ({p.endpoint_count})</option>
        ))}
      </select>

      {showNew ? (
        <>
          <input
            autoFocus
            style={{ ...s.select, minWidth: 160 }}
            placeholder="Project name…"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleCreate(); if (e.key === 'Escape') setShowNew(false); }}
          />
          <button style={s.btn('primary')} onClick={handleCreate} disabled={creating}>
            {creating ? '…' : 'Create'}
          </button>
          <button style={s.btn()} onClick={() => setShowNew(false)}>Cancel</button>
        </>
      ) : (
        <button style={s.btn()} onClick={() => setShowNew(true)}>+ New Project</button>
      )}

      {currentProject && (
        <>
          <button style={s.btn('primary')} onClick={onUpload}>↑ Upload XML</button>
          <button style={s.btn('danger')} onClick={handleDelete}>Delete Project</button>
        </>
      )}

      {stats && (
        <div style={s.stats}>
          <span>Total: <b style={s.stat('#c9d1d9')}>{stats.total}</b></span>
          <span>Reviewed: <b style={s.stat('#3fb950')}>{stats.reviewed}</b></span>
          <span>Interesting: <b style={s.stat('#ff6b6b')}>{stats.interesting}</b></span>
          <span>Coverage: <b style={s.stat('#58a6ff')}>{stats.coverage}%</b></span>
        </div>
      )}
    </header>
  );
}
