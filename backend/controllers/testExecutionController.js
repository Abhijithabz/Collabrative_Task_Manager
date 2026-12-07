const crypto = require('node:crypto')
const mongoose = require('mongoose')
const Sprint = require('../models/Sprint')
const TestCase = require('../models/TestCase')
const TestExecution = require('../models/TestExecution')

const statuses = ['Not Run', 'Pass', 'Fail', 'Blocked']

function executionPayload(body = {}) {
  return {
    testCase: body.testCase,
    buildVersion: typeof body.buildVersion === 'string' ? body.buildVersion.trim() : body.buildVersion,
    environment: typeof body.environment === 'string' ? body.environment.trim() : body.environment,
    executionDate: body.executionDate,
    actualResult: typeof body.actualResult === 'string' ? body.actualResult.trim() : body.actualResult,
    evidenceReference: typeof body.evidenceReference === 'string' ? body.evidenceReference.trim() : body.evidenceReference,
    status: body.status,
  }
}

function validatePayload(payload) {
  if (!payload.testCase || !payload.buildVersion || !payload.environment) return 'Test case, build/version, and environment are required'
  if (!mongoose.isValidObjectId(payload.testCase)) return 'Test case reference is invalid'
  if (typeof payload.buildVersion !== 'string' || payload.buildVersion.length > 120) return 'Build/version must be 120 characters or fewer'
  if (typeof payload.environment !== 'string' || payload.environment.length > 120) return 'Environment must be 120 characters or fewer'
  if (payload.executionDate !== undefined && (typeof payload.executionDate !== 'string' || Number.isNaN(Date.parse(payload.executionDate)))) return 'Execution date is invalid'
  if (payload.actualResult !== undefined && typeof payload.actualResult !== 'string') return 'Actual result is invalid'
  if (payload.evidenceReference !== undefined && (typeof payload.evidenceReference !== 'string' || payload.evidenceReference.length > 1000)) return 'Evidence reference must be 1,000 characters or fewer'
  if (!statuses.includes(payload.status)) return 'Execution status is invalid'
  return null
}

function createExecutionId() {
  return `EXE-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

function populateExecution(query) {
  return query.populate({ path: 'testCase', populate: [{ path: 'project', select: 'projectId name status' }, { path: 'requirement', select: 'requirementId title status priority' }, { path: 'relatedTask', select: 'title project status' }, { path: 'assignedTester', select: 'name email role' }] }).populate('tester', 'name email role')
}

async function permittedTestCases(user) {
  if (user.role === 'manager') return TestCase.find({ createdBy: user._id }).populate('project', 'projectId name status').populate('requirement', 'requirementId title status priority').populate('relatedTask', 'title project status').populate('assignedTester', 'name email role').sort({ project: 1, requirement: 1, createdAt: -1 }).lean()
  return TestCase.find({ assignedTester: user._id }).populate('project', 'projectId name status').populate('requirement', 'requirementId title status priority').populate('relatedTask', 'title project status').populate('assignedTester', 'name email role').sort({ project: 1, requirement: 1, createdAt: -1 }).lean()
}

async function sprintMeta(testCases) {
  const projectIds = [...new Set(testCases.map((testCase) => testCase.project?._id?.toString()).filter(Boolean))]
  const sprints = await Sprint.find({ project: { $in: projectIds } }).select('sprintId goal project requirements tasks').lean()
  return testCases.map((testCase) => {
    const sprint = sprints.find((item) => item.project.toString() === testCase.project._id.toString() && (item.requirements.some((id) => id.toString() === testCase.requirement?._id?.toString()) || (testCase.relatedTask && item.tasks.some((id) => id.toString() === testCase.relatedTask._id.toString()))))
    return { ...testCase, sprint: sprint ? { sprintId: sprint.sprintId, goal: sprint.goal } : null }
  })
}

function statusStats(rows) {
  return rows.reduce((stats, row) => { const status = row.latestExecution?.status || 'Not Run'; stats.total += 1; stats[status === 'Pass' ? 'passed' : status === 'Fail' ? 'failed' : status === 'Blocked' ? 'blocked' : 'notRun'] += 1; return stats }, { total: 0, passed: 0, failed: 0, blocked: 0, notRun: 0 })
}

async function listExecutions(req, res) {
  const testCases = await sprintMeta(await permittedTestCases(req.user))
  const ids = testCases.map((testCase) => testCase._id)
  const executions = await populateExecution(TestExecution.find({ testCase: { $in: ids } }).sort({ createdAt: -1, executionDate: -1 }).lean())
  const latestByTestCase = new Map()
  executions.forEach((execution) => { const id = execution.testCase?._id?.toString() || execution.testCase?.toString(); if (!latestByTestCase.has(id)) latestByTestCase.set(id, execution) })
  const rows = testCases.map((testCase) => ({ testCase, latestExecution: latestByTestCase.get(testCase._id.toString()) || null, executionHistory: executions.filter((execution) => (execution.testCase?._id?.toString() || execution.testCase?.toString()) === testCase._id.toString()) }))
  return res.json({ testCases: rows, stats: statusStats(rows), executions })
}

async function getExecution(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid execution id' })
  const testCases = await permittedTestCases(req.user)
  const testCaseIds = testCases.map((testCase) => testCase._id)
  const execution = await populateExecution(TestExecution.findOne({ _id: req.params.id, testCase: { $in: testCaseIds } }).lean())
  if (!execution) return res.status(404).json({ message: 'Test execution not found' })
  return res.json({ execution })
}

async function createExecution(req, res) {
  const payload = executionPayload(req.body)
  const validationError = validatePayload(payload)
  if (validationError) return res.status(400).json({ message: validationError })
  const testCase = await TestCase.findOne({ _id: payload.testCase, assignedTester: req.user._id }).select('_id')
  if (!testCase) return res.status(403).json({ message: 'You can execute only test cases assigned to you' })
  const execution = await TestExecution.create({ ...payload, executionId: createExecutionId(), tester: req.user._id, executionDate: payload.executionDate || new Date() })
  return res.status(201).json({ execution: await populateExecution(TestExecution.findById(execution._id).lean()) })
}

module.exports = { listExecutions, getExecution, createExecution }
