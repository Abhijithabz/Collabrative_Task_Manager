import api from './api'

export async function getDashboardData(filters = {}) {
  const params = {}
  if (filters.project) params.project = filters.project
  if (filters.sprint) params.sprint = filters.sprint
  const { data } = await api.get('/dashboard', { params })
  return data
}
