import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';

const METHOD_COLORS = {
  GET: '#61b7d9',
  POST: '#4bc87b',
  PUT: '#f39c12',
  PATCH: '#9b59b6',
  DELETE: '#e74c3c',
  HEAD: '#8b949e',
};

function statusColor(code) {
  if (!code) return '#484f58';
  if (code < 300) return '#3fb950';
  if (code < 400) return '#58a6ff';
  if (code < 500) return '#d29922';
  return '#ff6b6b';
}

/* ── Tree builder ─────────────────────────────────────────────────────────── */

// Returns { hostA: { _endpoints: [], _children: { seg: { _endpoints: [], _children: {} } } } }
function buildMapTree(endpoints) {
  const hosts = {};
  for (const ep of endpoints) {
    const host = ep.host || 'unknown';
    if (!hosts[host]) hosts[host] = { _endpoints: [], _children: {} };

    const segments = (ep.path || '/').split('/').filter(Boolean);
    if (segments.length === 0) {
      hosts[host]._endpoints.push(ep);
      continue;
    }

    let cur = hosts[host]._children;
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      if (!cur[seg]) cur[seg] = { _endpoints: [], _children: {} };
      if (i === segments.length - 1) {
        cur[seg]._endpoints.push(ep);
      } else {
        cur = cur[seg]._children;
      }
    }
  }
  return hosts;
}

function countAll(node) {
  let n = node._endpoints.length;
  for (const child of Object.values(node._children)) n += countAll(child);
  return n;
}

/* ── Layout constants ─────────────────────────────────────────────────────── */

const ENDPOINT_W = 214;
const SEGMENT_W  = 160;
const HOST_W     = 190;
const CONNECTOR  = 28;
const BRANCH_GAP = 10;

/* ── Shared styles ───────────────────────────────────────────────────────── */

const btnStyle = {
  background: 'none', border: 'none', color: '#8b949e',
  cursor: 'pointer', fontSize: 14, padding: '2px 7px',
  borderRadius: 4, lineHeight: 1, transition: 'color 0.1s',
};

const HLine = ({ width, color = '#30363d' }) => (
  <div style={{ width, height: 2, background: color, flexShrink: 0 }} />
);

/* ── Endpoint leaf card ──────────────────────────────────────────────────── */

function EndpointCard({ ep, selectedId, onSelect }) {
  const [hov, setHov] = useState(false);
  const sel = selectedId === ep.id;
  const mc  = METHOD_COLORS[ep.method] || '#8b949e';
  const params = (() => { try { return JSON.parse(ep.param_names || '[]'); } catch { return []; } })();

  return (
    <div
      onClick={() => onSelect(ep)}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: ENDPOINT_W,
        background: '#161b22',
        border: `1.5px solid ${sel ? mc : hov ? '#3d444d' : '#30363d'}`,
        borderRadius: 9,
        overflow: 'hidden',
        flexShrink: 0,
        cursor: 'pointer',
        transition: 'border-color 0.15s, box-shadow 0.15s',
        boxShadow: sel
          ? `0 0 0 2px ${mc}35, 0 2px 8px rgba(0,0,0,0.4)`
          : hov ? '0 2px 8px rgba(0,0,0,0.35)' : '0 1px 3px rgba(0,0,0,0.3)',
      }}
    >
      {/* Method accent bar */}
      <div style={{ height: 3, background: mc }} />

      <div style={{ padding: '7px 9px' }}>
        {/* Top row: method + status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 5 }}>
          <span style={{
            fontSize: 9, fontWeight: 700, fontFamily: 'monospace', letterSpacing: '0.5px',
            color: mc, background: mc + '20', padding: '1px 5px', borderRadius: 3,
          }}>{ep.method}</span>

          <div style={{ width: 6, height: 6, borderRadius: '50%', background: statusColor(ep.status_code), flexShrink: 0 }} title={`HTTP ${ep.status_code}`} />
          <span style={{ color: '#6e7681', fontSize: 10 }}>{ep.status_code || '?'}</span>

          <div style={{ flex: 1 }} />
          {ep.is_interesting && <span style={{ color: '#d29922', fontSize: 10 }} title="Interesting">★</span>}
          {ep.is_reviewed && <span style={{ color: '#3fb950', fontSize: 10 }} title="Reviewed">✓</span>}
        </div>

        {/* Path */}
        <div style={{
          color: '#c9d1d9', fontSize: 11, fontFamily: 'monospace',
          wordBreak: 'break-all', lineHeight: 1.4,
          marginBottom: params.length ? 5 : 0,
        }} title={ep.path}>
          {ep.path || '/'}
        </div>

        {/* Param badges */}
        {params.length > 0 && (
          <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
            {params.slice(0, 4).map((p, i) => (
              <span key={i} style={{
                fontSize: 9, fontFamily: 'monospace',
                background: '#21262d', color: '#8b949e',
                padding: '1px 4px', borderRadius: 3,
              }}>{p}</span>
            ))}
            {params.length > 4 && (
              <span style={{ fontSize: 9, color: '#6e7681' }}>+{params.length - 4}</span>
            )}
          </div>
        )}

        {/* Comment */}
        {ep.comment && (
          <div style={{
            marginTop: 4, fontSize: 10, color: '#6e7681',
            fontStyle: 'italic', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }} title={ep.comment}>{ep.comment}</div>
        )}
      </div>
    </div>
  );
}

/* ── Path segment card ───────────────────────────────────────────────────── */

function SegmentCard({ label, count, expanded, onToggle }) {
  const [hov, setHov] = useState(false);
  return (
    <div
      onClick={onToggle}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: SEGMENT_W,
        background: '#161b22',
        border: `1.5px solid ${hov ? '#3d444d' : '#30363d'}`,
        borderRadius: 7,
        padding: '6px 9px',
        display: 'flex', alignItems: 'center', gap: 6,
        cursor: 'pointer', flexShrink: 0,
        transition: 'border-color 0.15s, box-shadow 0.15s',
        boxShadow: hov ? '0 2px 6px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.25)',
      }}
    >
      <span style={{ color: '#58a6ff', fontSize: 9, flexShrink: 0 }}>{expanded ? '▾' : '▸'}</span>
      <span style={{
        color: '#c9d1d9', fontSize: 11, fontFamily: 'monospace',
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1,
      }} title={`/${label}`}>/{label}</span>
      <span style={{
        background: '#21262d', color: '#6e7681', fontSize: 9,
        padding: '1px 5px', borderRadius: 10, flexShrink: 0,
      }}>{count}</span>
    </div>
  );
}

/* ── Host root card ──────────────────────────────────────────────────────── */

function HostCard({ host, count, expanded, onToggle }) {
  const [hov, setHov] = useState(false);
  return (
    <div
      onClick={onToggle}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: HOST_W,
        background: '#161b22',
        border: `1.5px solid ${hov ? '#58a6ff' : '#30363d'}`,
        borderRadius: 10,
        padding: '10px 12px',
        display: 'flex', alignItems: 'center', gap: 8,
        cursor: 'pointer', flexShrink: 0,
        transition: 'border-color 0.15s, box-shadow 0.15s',
        boxShadow: hov
          ? '0 0 0 1px #58a6ff25, 0 4px 12px rgba(0,0,0,0.4)'
          : '0 2px 6px rgba(0,0,0,0.35)',
      }}
    >
      {/* Globe icon */}
      <div style={{
        width: 28, height: 28, borderRadius: 6,
        background: '#58a6ff18', border: '1px solid #58a6ff30',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0, fontSize: 13,
      }}>🌐</div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          color: '#e6edf3', fontSize: 12, fontWeight: 600,
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }} title={host}>{host}</div>
        <div style={{ color: '#6e7681', fontSize: 10, marginTop: 1 }}>
          {count} endpoint{count !== 1 ? 's' : ''}
        </div>
      </div>

      <span style={{ color: '#58a6ff', fontSize: 9, flexShrink: 0 }}>{expanded ? '▾' : '▸'}</span>
    </div>
  );
}

/* ── Branch renderer (shared for host and segment children) ─────────────── */

function BranchChildren({ endpoints, segments, selectedId, onSelect, depth }) {
  const connectorColor = '#30363d';

  // Interleave direct endpoints first, then child segments
  const kids = [
    ...endpoints.map(ep => ({ type: 'ep', ep })),
    ...segments.map(([key, node]) => ({ type: 'seg', key, node })),
  ];

  if (!kids.length) return null;

  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      <HLine width={CONNECTOR} color={connectorColor} />

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {kids.map((kid, idx) => {
          const isFirst = idx === 0;
          const isLast  = idx === kids.length - 1;
          const isOnly  = kids.length === 1;

          return (
            <div
              key={idx}
              style={{
                display: 'flex', alignItems: 'center',
                position: 'relative',
                paddingTop: BRANCH_GAP / 2,
                paddingBottom: BRANCH_GAP / 2,
              }}
            >
              {!isOnly && (
                <>
                  {!isFirst && (
                    <div style={{
                      position: 'absolute', left: 0, top: 0, bottom: '50%',
                      width: 2, background: connectorColor,
                    }} />
                  )}
                  {!isLast && (
                    <div style={{
                      position: 'absolute', left: 0, top: '50%', bottom: 0,
                      width: 2, background: connectorColor,
                    }} />
                  )}
                </>
              )}
              <HLine width={BRANCH_GAP} color={connectorColor} />

              {kid.type === 'ep'
                ? <EndpointCard ep={kid.ep} selectedId={selectedId} onSelect={onSelect} />
                : <SegmentNode segKey={kid.key} node={kid.node} depth={depth} selectedId={selectedId} onSelect={onSelect} />
              }
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Segment node ────────────────────────────────────────────────────────── */

function SegmentNode({ segKey, node, depth, selectedId, onSelect }) {
  const [expanded, setExpanded] = useState(depth < 3);
  const total    = countAll(node);
  const childSegs = Object.entries(node._children);
  const hasKids  = node._endpoints.length > 0 || childSegs.length > 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      <SegmentCard
        label={segKey}
        count={total}
        expanded={expanded}
        onToggle={() => setExpanded(e => !e)}
      />
      {hasKids && expanded && (
        <BranchChildren
          endpoints={node._endpoints}
          segments={childSegs}
          selectedId={selectedId}
          onSelect={onSelect}
          depth={depth + 1}
        />
      )}
    </div>
  );
}

/* ── Host node ───────────────────────────────────────────────────────────── */

function HostNode({ host, node, selectedId, onSelect }) {
  const [expanded, setExpanded] = useState(true);
  const total = countAll(node);
  const childSegs = Object.entries(node._children);
  const hasKids = node._endpoints.length > 0 || childSegs.length > 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      <HostCard
        host={host}
        count={total}
        expanded={expanded}
        onToggle={() => setExpanded(e => !e)}
      />
      {hasKids && expanded && (
        <BranchChildren
          endpoints={node._endpoints}
          segments={childSegs}
          selectedId={selectedId}
          onSelect={onSelect}
          depth={1}
        />
      )}
    </div>
  );
}

/* ── Root export ─────────────────────────────────────────────────────────── */

export default function MindMapView({ endpoints, selectedId, onSelect }) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 40, y: 32 });
  const isDragging = useRef(false);
  const hasDragged = useRef(false);
  const dragStart  = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const tree = useMemo(() => buildMapTree(endpoints), [endpoints]);

  const handleMouseDown = useCallback((e) => {
    if (e.target.closest('button, input, [role="button"]')) return;
    isDragging.current  = true;
    hasDragged.current  = false;
    dragStart.current   = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    e.preventDefault();
  }, [pan]);

  const handleMouseMove = useCallback((e) => {
    if (!isDragging.current) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) hasDragged.current = true;
    setPan({ x: dragStart.current.panX + dx, y: dragStart.current.panY + dy });
  }, []);

  const handleMouseUp = useCallback(() => { isDragging.current = false; }, []);

  useEffect(() => {
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  if (!endpoints.length) {
    return (
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#8b949e', fontSize: 13,
      }}>
        No endpoints. Upload a Burp XML file to get started.
      </div>
    );
  }

  const hosts = Object.entries(tree);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', position: 'relative' }}>

      {/* Zoom controls */}
      <div style={{
        position: 'absolute', top: 8, right: 8, zIndex: 10,
        display: 'flex', alignItems: 'center', gap: 1,
        background: '#21262d', border: '1px solid #30363d',
        borderRadius: 6, padding: '2px 3px',
      }}>
        <button
          style={btnStyle}
          onClick={() => setZoom(z => Math.min(2.5, +(z + 0.1).toFixed(2)))}
          title="Zoom in"
        >+</button>
        <span style={{
          color: '#8b949e', fontSize: 11, fontFamily: 'monospace',
          minWidth: 38, textAlign: 'center', userSelect: 'none',
        }}>
          {Math.round(zoom * 100)}%
        </span>
        <button
          style={btnStyle}
          onClick={() => setZoom(z => Math.max(0.2, +(z - 0.1).toFixed(2)))}
          title="Zoom out"
        >−</button>
        <div style={{ width: 1, height: 14, background: '#30363d', margin: '0 3px' }} />
        <button
          style={btnStyle}
          onClick={() => { setZoom(1); setPan({ x: 40, y: 32 }); }}
          title="Reset view"
        >⊙</button>
      </div>

      {/* Canvas */}
      <div
        style={{
          flex: 1,
          overflow: 'hidden',
          cursor: isDragging.current ? 'grabbing' : 'grab',
          /* Dot grid that moves with pan */
          backgroundImage: 'radial-gradient(circle, #21262d 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          backgroundPosition: `${((pan.x % 24) + 24) % 24}px ${((pan.y % 24) + 24) % 24}px`,
          position: 'relative',
        }}
        onMouseDown={handleMouseDown}
        onClick={e => {
          if (hasDragged.current) { e.stopPropagation(); hasDragged.current = false; }
        }}
        onWheel={e => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            setZoom(z => Math.min(2.5, Math.max(0.2, +(z + (e.deltaY > 0 ? -0.08 : 0.08)).toFixed(2))));
          }
        }}
      >
        {/* Transformed content */}
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'top left',
            display: 'inline-flex',
            flexDirection: 'column',
            gap: 28,
            padding: 8,
          }}
        >
          {hosts.map(([host, node]) => (
            <HostNode
              key={host}
              host={host}
              node={node}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
