import React, { useState, useRef } from 'react';
import { projectsApi } from '../services/api';

const s = {
  overlay: {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
  },
  modal: {
    background: '#161b22', border: '1px solid #30363d', borderRadius: 10,
    padding: 28, width: 480, maxWidth: '90vw',
  },
  title: { fontSize: 17, fontWeight: 600, marginBottom: 16, color: '#e6edf3' },
  dropzone: (dragging, hasFile) => ({
    border: `2px dashed ${dragging ? '#58a6ff' : hasFile ? '#3fb950' : '#30363d'}`,
    borderRadius: 8, padding: '36px 24px', textAlign: 'center', cursor: 'pointer',
    background: dragging ? '#21262d' : 'transparent', transition: 'all .2s',
    marginBottom: 16,
  }),
  hint: { fontSize: 13, color: '#8b949e', marginTop: 6 },
  fileName: { color: '#3fb950', fontWeight: 500, fontSize: 14, marginTop: 8 },
  row: { display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 },
  btn: (v) => ({
    padding: '7px 16px', borderRadius: 6, fontSize: 13, border: 'none',
    cursor: 'pointer', fontWeight: 500,
    background: v === 'primary' ? '#238636' : '#21262d', color: '#c9d1d9',
  }),
  result: (ok) => ({
    marginTop: 12, padding: '10px 14px', borderRadius: 6,
    background: ok ? '#1a3a25' : '#3a1a1a',
    border: `1px solid ${ok ? '#238636' : '#b91c1c'}`,
    fontSize: 13, color: ok ? '#3fb950' : '#ff6b6b',
  }),
};

export default function UploadModal({ project, onClose, onUploaded }) {
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const inputRef = useRef();

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) setFile(f);
  };

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await projectsApi.upload(project.id, file);
      setResult({ ok: true, ...res.data });
      onUploaded();
    } catch (e) {
      const msg = e.response?.data?.detail || e.message;
      setResult({ ok: false, message: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={s.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={s.modal}>
        <div style={s.title}>Upload Burp XML — {project.name}</div>

        <div
          style={s.dropzone(dragging, !!file)}
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current.click()}
        >
          <div style={{ fontSize: 28, marginBottom: 8 }}>📄</div>
          <div style={{ color: '#8b949e', fontSize: 14 }}>
            Drag & drop Burp XML export here, or click to browse
          </div>
          {file && <div style={s.fileName}>✓ {file.name} ({(file.size / 1024).toFixed(1)} KB)</div>}
          <div style={s.hint}>
            Export from Burp Suite: Proxy → HTTP history → Right-click → Save items
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".xml,text/xml,application/xml"
          style={{ display: 'none' }}
          onChange={e => setFile(e.target.files[0])}
        />

        {result && (
          <div style={s.result(result.ok)}>
            {result.ok
              ? `✓ Imported ${result.added} endpoints (${result.skipped} duplicates skipped)`
              : `✗ ${result.message}`
            }
          </div>
        )}

        <div style={s.row}>
          <button style={s.btn()} onClick={onClose}>Close</button>
          <button
            style={s.btn('primary')}
            onClick={handleUpload}
            disabled={!file || loading}
          >
            {loading ? 'Uploading…' : 'Upload'}
          </button>
        </div>
      </div>
    </div>
  );
}
