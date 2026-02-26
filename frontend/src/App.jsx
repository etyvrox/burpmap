import React, { useState, useEffect, useCallback } from 'react';
import Header from './components/Header.jsx';
import FilterPanel from './components/FilterPanel.jsx';
import CoverageTree from './components/CoverageTree.jsx';
import MindMapView from './components/MindMapView.jsx';
import DetailPanel from './components/DetailPanel.jsx';
import UploadModal from './components/UploadModal.jsx';
import { projectsApi, endpointsApi } from './services/api';

const ALL_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'];
const ALL_STATUSES = ['2xx', '3xx', '4xx', '5xx'];

const DEFAULT_FILTERS = {
  methods: [...ALL_METHODS],
  statuses: [...ALL_STATUSES],
  search: '',
  interestingOnly: false,
  unreviewedOnly: false,
};

const s = {
  app: { display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' },
  main: { display: 'flex', flex: 1, overflow: 'hidden' },
  treeArea: { display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' },
  treeToolbar: {
    display: 'flex', alignItems: 'center', gap: 10,
    padding: '6px 12px', borderBottom: '1px solid #30363d',
    background: '#161b22', flexShrink: 0, fontSize: 12, color: '#8b949e',
  },
};

export default function App() {
  const [projects, setProjects] = useState([]);
  const [currentProjectId, setCurrentProjectId] = useState(null);
  const [stats, setStats] = useState(null);
  const [endpoints, setEndpoints] = useState([]);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedEndpoint, setSelectedEndpoint] = useState(null);
  const [showUpload, setShowUpload] = useState(false);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'map'

  // Load projects on mount
  const loadProjects = useCallback(async (selectId = null) => {
    try {
      const res = await projectsApi.list();
      setProjects(res.data);
      if (selectId) {
        setCurrentProjectId(selectId);
      } else if (!currentProjectId && res.data.length > 0) {
        setCurrentProjectId(res.data[0].id);
      } else if (res.data.length === 0) {
        setCurrentProjectId(null);
      }
    } catch (e) {
      console.error('Failed to load projects', e);
    }
  }, [currentProjectId]);

  useEffect(() => { loadProjects(); }, []);

  // Load endpoints & stats when project or filters change
  useEffect(() => {
    if (!currentProjectId) {
      setEndpoints([]);
      setStats(null);
      setSelectedEndpoint(null);
      return;
    }

    const loadData = async () => {
      setLoading(true);
      try {
        const [epRes, statsRes] = await Promise.all([
          endpointsApi.list(currentProjectId, filters),
          projectsApi.stats(currentProjectId),
        ]);
        setEndpoints(epRes.data);
        setStats(statsRes.data);
      } catch (e) {
        console.error('Failed to load data', e);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [currentProjectId, filters]);

  const handleProjectsChanged = useCallback((newId) => {
    loadProjects(newId);
    if (!newId) {
      setCurrentProjectId(null);
      setEndpoints([]);
      setStats(null);
      setSelectedEndpoint(null);
    }
  }, [loadProjects]);

  const handleEndpointUpdated = useCallback((updated) => {
    setEndpoints(prev => prev.map(e => e.id === updated.id ? { ...e, ...updated } : e));
    if (selectedEndpoint?.id === updated.id) {
      setSelectedEndpoint(prev => ({ ...prev, ...updated }));
    }
    // Refresh stats
    if (currentProjectId) {
      projectsApi.stats(currentProjectId).then(r => setStats(r.data)).catch(() => {});
    }
  }, [selectedEndpoint, currentProjectId]);

  const currentProject = currentProjectId
    ? { ...(projects.find(p => p.id === currentProjectId) || {}), _stats: stats }
    : null;

  return (
    <div style={s.app}>
      <Header
        projects={projects}
        currentProject={currentProject}
        onSelectProject={setCurrentProjectId}
        onProjectsChanged={handleProjectsChanged}
        onUpload={() => setShowUpload(true)}
      />

      <div style={s.main}>
        <FilterPanel filters={filters} onChange={setFilters} />

        <div style={s.treeArea}>
          <div style={s.treeToolbar}>
            {loading
              ? <span>Loading…</span>
              : <span>{endpoints.length} endpoint{endpoints.length !== 1 ? 's' : ''}</span>
            }
            {selectedEndpoint && (
              <span style={{ color: '#58a6ff' }}>
                {selectedEndpoint.method} {selectedEndpoint.path}
              </span>
            )}
            <span style={{ marginLeft: 'auto', display: 'flex', gap: 0, borderRadius: 5, overflow: 'hidden', border: '1px solid #30363d' }}>
              {['list', 'map'].map(mode => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  style={{
                    background: viewMode === mode ? '#21262d' : 'transparent',
                    border: 'none',
                    color: viewMode === mode ? '#e6edf3' : '#8b949e',
                    cursor: 'pointer',
                    fontSize: 11,
                    fontWeight: viewMode === mode ? 600 : 400,
                    padding: '3px 10px',
                    transition: 'all 0.1s',
                    letterSpacing: '0.3px',
                  }}
                  title={mode === 'list' ? 'Tree list view' : 'Mind map view'}
                >
                  {mode === 'list' ? '≡ List' : '⬡ Map'}
                </button>
              ))}
            </span>
          </div>

          {viewMode === 'list' ? (
            <CoverageTree
              endpoints={endpoints}
              selectedId={selectedEndpoint?.id}
              onSelect={setSelectedEndpoint}
            />
          ) : (
            <MindMapView
              endpoints={endpoints}
              selectedId={selectedEndpoint?.id}
              onSelect={setSelectedEndpoint}
            />
          )}
        </div>

        <DetailPanel
          endpoint={selectedEndpoint}
          projectId={currentProjectId}
          onUpdated={handleEndpointUpdated}
        />
      </div>

      {showUpload && currentProject && (
        <UploadModal
          project={currentProject}
          onClose={() => setShowUpload(false)}
          onUploaded={() => {
            setShowUpload(false);
            // Re-trigger endpoint load by nudging filters
            setFilters(f => ({ ...f }));
            loadProjects(currentProjectId);
          }}
        />
      )}
    </div>
  );
}
