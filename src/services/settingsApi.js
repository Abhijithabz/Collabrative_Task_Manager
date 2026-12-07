import api from './api'

export async function getSettings() {
  const { data } = await api.get('/settings')
  return data
}

export async function updateProfile(payload) {
  const { data } = await api.patch('/settings/profile', payload)
  return data
}

export async function changePassword(payload) {
  const { data } = await api.patch('/settings/password', payload)
  return data
}

export async function updatePreferences(payload) {
  const { data } = await api.patch('/settings/preferences', payload)
  return data
}

export async function updateWorkspace(payload) {
  const { data } = await api.patch('/settings/workspace', payload)
  return data
}
