import api from './api'
import { normalizeTestCase } from './testCaseApi'

function normalizeExecution(execution) {
  return { ...execution, id: execution._id || execution.id, testCaseId: execution.testCase?._id || execution.testCase || '', testerName: execution.tester?.name || '', executionDate: execution.executionDate ? execution.executionDate.slice(0, 10) : '' }
}

export async function getTestExecutions() {
  const { data } = await api.get('/test-executions')
  return { ...data, executions: data.executions.map(normalizeExecution), testCases: data.testCases.map((row) => ({ ...row, testCase: normalizeTestCase(row.testCase), latestExecution: row.latestExecution ? normalizeExecution(row.latestExecution) : null, executionHistory: row.executionHistory.map(normalizeExecution) })) }
}

export async function createTestExecution(execution) {
  const { data } = await api.post('/test-executions', execution)
  return normalizeExecution(data.execution)
}
