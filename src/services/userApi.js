import api from './api'

export async function getTeamMembers() {
  const { data } = await api.get('/users')
  return data.users
}

export async function updateUserRole(userId, role) {
  const { data } = await api.patch(`/users/${userId}/role`, { role })
  return data.user
}

export async function getQaTesters() {
  const members = await getTeamMembers()
  return members.filter((member) => member.role === 'qa_tester')
}
