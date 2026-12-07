import api from './api'

export function normalizeTestCase(testCase) {
  return {
    ...testCase,
    id: testCase._id || testCase.id,
    projectId: testCase.project?._id || testCase.project || '',
    projectName: testCase.project?.name || '',
    requirementId: testCase.requirement?._id || testCase.requirement || '',
    requirementName: testCase.requirement?.title || '',
    relatedTaskId: testCase.relatedTask?._id || testCase.relatedTask || '',
    relatedTaskName: testCase.relatedTask?.title || '',
    assignedTesterId: testCase.assignedTester?._id || testCase.assignedTester || '',
    assignedTesterName: testCase.assignedTester?.name || '',
    sprintLabel: testCase.sprint?.sprintId || 'Backlog',
    testSteps: testCase.testSteps || [],
  }
}

function normalizeMissingRequirement(requirement) {
  return { ...requirement, id: requirement._id || requirement.id, projectId: requirement.project?._id || requirement.project || '', projectName: requirement.project?.name || '' }
}

export async function getTestCases(filters = {}) {
  const { data } = await api.get('/test-cases', { params: filters })
  return { testCases: data.testCases.map(normalizeTestCase), requirementsWithoutTestCases: data.requirementsWithoutTestCases.map(normalizeMissingRequirement) }
}

export async function getTestCase(testCaseId) {
  const { data } = await api.get(`/test-cases/${testCaseId}`)
  return normalizeTestCase(data.testCase)
}

export async function createTestCase(testCase) {
  const { data } = await api.post('/test-cases', testCase)
  return normalizeTestCase(data.testCase)
}

export async function updateTestCase(testCaseId, testCase) {
  const { data } = await api.put(`/test-cases/${testCaseId}`, testCase)
  return normalizeTestCase(data.testCase)
}

export async function deleteTestCase(testCaseId) {
  await api.delete(`/test-cases/${testCaseId}`)
}
