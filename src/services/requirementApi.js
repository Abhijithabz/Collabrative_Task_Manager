import api from './api'

function normalizeRequirement(requirement) {
  return {
    ...requirement,
    id: requirement._id || requirement.id,
    projectId: requirement.project?._id || requirement.project || '',
    projectName: requirement.project?.name || '',
    ownerId: requirement.owner?._id || requirement.owner || '',
    ownerName: requirement.owner?.name || '',
    linkedTasks: requirement.linkedTasks || [],
  }
}

export async function getRequirements() {
  const { data } = await api.get('/requirements')
  return data.requirements.map(normalizeRequirement)
}

export async function createRequirement(requirement) {
  const { data } = await api.post('/requirements', requirement)
  return normalizeRequirement(data.requirement)
}

export async function updateRequirement(requirementId, requirement) {
  const { data } = await api.put(`/requirements/${requirementId}`, requirement)
  return normalizeRequirement(data.requirement)
}

export async function deleteRequirement(requirementId) {
  await api.delete(`/requirements/${requirementId}`)
}

export async function updateRequirementStatus(requirementId, status) {
  const { data } = await api.patch(`/requirements/${requirementId}/status`, { status })
  return normalizeRequirement(data.requirement)
}

export async function linkRequirementTask(requirementId, taskId) {
  const { data } = await api.post(`/requirements/${requirementId}/link-task/${taskId}`)
  return normalizeRequirement(data.requirement)
}

export async function unlinkRequirementTask(requirementId, taskId) {
  const { data } = await api.delete(`/requirements/${requirementId}/link-task/${taskId}`)
  return normalizeRequirement(data.requirement)
}

export async function getRequirementHistory(requirementId) {
  const { data } = await api.get(`/requirements/${requirementId}/history`)
  return data.history
}
