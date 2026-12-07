import api from './api'

function normalizeBug(bug) {
  return {
    ...bug,
    id: bug._id || bug.id,
    testCaseId: bug.testCase?._id || bug.testCase || '',
    testCaseTitle: bug.testCase?.title || '',
    testExecutionId: bug.testExecution?._id || bug.testExecution || '',
    requirementId: bug.requirement?._id || bug.requirement || '',
    requirementName: bug.requirement?.title || bug.testCase?.requirement?.title || '',
    projectName: bug.testCase?.project?.name || bug.requirement?.project?.name || '',
    relatedTaskId: bug.relatedTask?._id || bug.relatedTask || '',
    assignedDeveloperId: bug.assignedDeveloper?._id || bug.assignedDeveloper || '',
    assignedDeveloperName: bug.assignedDeveloper?.name || '',
    createdByName: bug.createdBy?.name || '',
    statusHistory: (bug.statusHistory || []).map((entry) => ({ ...entry, id: entry._id || `${entry.changedAt}-${entry.to}` })),
    assignmentHistory: (bug.assignmentHistory || []).map((entry) => ({ ...entry, id: entry._id || `${entry.changedAt}-${entry.to || 'unassigned'}` })),
    retestHistory: (bug.retestHistory || []).map((entry) => ({ ...entry, id: entry._id || `${entry.executedAt}-${entry.result}` })),
  }
}

export async function getBugs() {
  const { data } = await api.get('/bugs')
  return { bugs: data.bugs.map(normalizeBug), stats: data.stats }
}

export async function getBug(bugId) {
  const { data } = await api.get(`/bugs/${bugId}`)
  return normalizeBug(data.bug)
}

export async function createBug(payload) {
  const { data } = await api.post('/bugs', payload)
  return normalizeBug(data.bug)
}

export async function assignBugDeveloper(bugId, assignedDeveloper) {
  const { data } = await api.patch(`/bugs/${bugId}/assignment`, { assignedDeveloper: assignedDeveloper || null })
  return normalizeBug(data.bug)
}

export async function updateBugStatus(bugId, status, note = '') {
  const { data } = await api.patch(`/bugs/${bugId}/status`, { status, note })
  return normalizeBug(data.bug)
}

export async function updateBugFix(bugId, fixNotes, pullRequestLink = '') {
  const { data } = await api.patch(`/bugs/${bugId}/fix`, { fixNotes, pullRequestLink })
  return normalizeBug(data.bug)
}

export async function retestBug(bugId, payload) {
  const { data } = await api.post(`/bugs/${bugId}/retest`, payload)
  return normalizeBug(data.bug)
}
