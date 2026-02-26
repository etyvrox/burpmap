import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

export const projectsApi = {
  list: () => api.get('/projects'),
  create: (name) => api.post('/projects', { name }),
  delete: (id) => api.delete(`/projects/${id}`),
  upload: (id, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return api.post(`/projects/${id}/upload`, fd);
  },
  stats: (id) => api.get(`/projects/${id}/stats`),
};

export const endpointsApi = {
  list: (projectId, filters = {}) => {
    const params = {};
    if (filters.methods?.length) params.methods = filters.methods.join(',');
    if (filters.statuses?.length) params.statuses = filters.statuses.join(',');
    if (filters.search) params.search = filters.search;
    if (filters.interestingOnly) params.interesting_only = true;
    if (filters.unreviewedOnly) params.unreviewed_only = true;
    return api.get(`/projects/${projectId}/endpoints`, { params });
  },
  get: (projectId, endpointId) =>
    api.get(`/projects/${projectId}/endpoints/${endpointId}`),
  update: (projectId, endpointId, data) =>
    api.put(`/projects/${projectId}/endpoints/${endpointId}`, data),
};

export default api;
