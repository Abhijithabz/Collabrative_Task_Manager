import api from './api'

function normalizeReadiness(readiness) {
  return readiness ? { ...readiness, counts: readiness.counts || {}, pendingQaTasks: readiness.pendingQaTasks || [], qaTasksWithoutTests: readiness.qaTasksWithoutTests || [], pendingTests: readiness.pendingTests || [], failedBlockedTests: readiness.failedBlockedTests || [], openReopenedBugs: readiness.openReopenedBugs || [], blockingBugs: readiness.blockingBugs || [], unfinishedSprintTasks: readiness.unfinishedSprintTasks || [] } : null
}

function normalizeSignoff(signoff) {
  return { ...signoff, id: signoff._id || signoff.id, projectId: signoff.project?._id || signoff.project || '', projectName: signoff.project?.name || '', sprintId: signoff.sprint?._id || signoff.sprint || '', sprintName: signoff.sprint?.sprintId || 'Project release', approvedByName: signoff.approvedBy?.name || '', readiness: normalizeReadiness(signoff.readiness) }
}

export async function getQaSignoffs() {
  const { data } = await api.get('/qa-signoffs')
  return data.signoffs.map(normalizeSignoff)
}

export async function createQaSignoff(payload) {
  const { data } = await api.post('/qa-signoffs', payload)
  return normalizeSignoff(data.signoff)
}

export async function decideQaSignoff(signoffId, approvalStatus, decisionNote = '') {
  const { data } = await api.patch(`/qa-signoffs/${signoffId}/decision`, { approvalStatus, decisionNote })
  return normalizeSignoff(data.signoff)
}

export async function getReleaseReadiness(projectId, sprintId = '') {
  const { data } = await api.get('/qa-signoffs/readiness', { params: { project: projectId, ...(sprintId ? { sprint: sprintId } : {}) } })
  return normalizeReadiness(data.readiness)
}
