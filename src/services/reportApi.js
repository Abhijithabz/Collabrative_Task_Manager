import api from './api'

export async function getReports(filters = {}) {
  const params = {}
  if (filters.project) params.project = filters.project
  if (filters.sprint) params.sprint = filters.sprint
  if (filters.from) params.from = filters.from
  if (filters.to) params.to = filters.to
  const { data } = await api.get('/reports', { params })
  return data
}
