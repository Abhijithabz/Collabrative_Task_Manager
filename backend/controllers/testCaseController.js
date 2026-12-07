const crypto = require('node:crypto')
const mongoose = require('mongoose')
const Project = require('../models/Project')
const Requirement = require('../models/Requirement')
const Sprint = require('../models/Sprint')
const Task = require('../models/Task')
const TestCase = require('../models/TestCase')
const User = require('../models/User')

const priorities = ['Low', 'Medium', 'High', 'Critical']

function text(value) { return typeof value === 'string' ? value.trim() : value }

function testCasePayload(body = {}) {
  return {
    project: body.project,
    requirement: body.requirement,
    relatedTask: body.relatedTask || undefined,
    assignedTester: body.assignedTester || undefined,
    title: text(body.title),
    description: text(body.description),
    preconditions: text(body.preconditions || ''),
    testSteps: Array.isArray(body.testSteps) ? body.testSteps.map(text) : body.testSteps,
    testData: text(body.testData || ''),
    expectedResult: text(body.expectedResult),
    priority: body.priority,
  }
}

function validatePayload(payload, { creating = false } = {}) {
  if (creating && (!payload.project || !payload.requirement || !payload.title || !payload.description || !payload.expectedResult)) return 'Project, requirement, title, description, and expected result are required'
  if (payload.project !== undefined && !mongoose.isValidObjectId(payload.project)) return 'Project reference is invalid'
  if (payload.requirement !== undefined && !mongoose.isValidObjectId(payload.requirement)) return 'Requirement reference is invalid'
  if (payload.relatedTask !== undefined && payload.relatedTask !== null && !mongoose.isValidObjectId(payload.relatedTask)) return 'Related task reference is invalid'
  if (payload.assignedTester !== undefined && payload.assignedTester !== null && !mongoose.isValidObjectId(payload.assignedTester)) return 'Assigned tester reference is invalid'
  if (payload.title !== undefined && (typeof payload.title !== 'string' || payload.title.length < 2 || payload.title.length > 200)) return 'Title must be between 2 and 200 characters'
  if (payload.description !== undefined && (typeof payload.description !== 'string' || payload.description.length < 1 || payload.description.length > 5000)) return 'Description must be between 1 and 5,000 characters'
  if (payload.preconditions !== undefined && (typeof payload.preconditions !== 'string' || payload.preconditions.length > 5000)) return 'Preconditions must be 5,000 characters or fewer'
  if (payload.testSteps !== undefined && (!Array.isArray(payload.testSteps) || !payload.testSteps.length || payload.testSteps.some((step) => typeof step !== 'string' || !step.trim() || step.length > 1000))) return 'Add at least one valid test step'
  if (payload.testData !== undefined && (typeof payload.testData !== 'string' || payload.testData.length > 5000)) return 'Test data must be 5,000 characters or fewer'
  if (payload.expectedResult !== undefined && (typeof payload.expectedResult !== 'string' || payload.expectedResult.length < 1 || payload.expectedResult.length > 5000)) return 'Expected result must be between 1 and 5,000 characters'
  if (payload.priority !== undefined && !priorities.includes(payload.priority)) return 'Test case priority is invalid'
  return null
}

function createTestCaseId() {
  return `TC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

function populateTestCase(query) {
  return query.populate('project', 'projectId name status').populate('requirement', 'requirementId title status priority project').populate('relatedTask', 'title description project status priority dueDate assignedTo').populate('assignedTester', 'name email role').populate('createdBy', 'name email role')
}

async function accessibleProjectIds(user) {
  if (user.role === 'manager') return Project.find({ owner: user._id }).distinct('_id')
  if (user.role === 'qa_tester') return TestCase.find({ assignedTester: user._id }).distinct('project')
  const assignedProjectNames = await Task.find({ assignedTo: user._id }).distinct('project')
  return Project.find({ name: { $in: assignedProjectNames } }).distinct('_id')
}

async function findOwnedTestCase(id, user) {
  if (!mongoose.isValidObjectId(id)) return null
  if (user.role === 'manager') return TestCase.findOne({ _id: id, createdBy: user._id })
  if (user.role === 'qa_tester') return TestCase.findOne({ _id: id, assignedTester: user._id })
  const projectIds = await accessibleProjectIds(user)
  return TestCase.findOne({ _id: id, project: { $in: projectIds } })
}

async function validateReferences(payload, user) {
  if (user.role !== 'manager') return { error: 'Only Managers can manage test cases' }
  const project = await Project.findOne({ _id: payload.project, owner: user._id }).select('_id name')
  if (!project) return { error: 'Project was not found or is not owned by the manager' }
  const requirement = await Requirement.findOne({ _id: payload.requirement, project: project._id, createdBy: user._id }).select('_id project title')
  if (!requirement) return { error: 'Requirement was not found or does not belong to the selected project' }
  if (payload.relatedTask) {
    const task = await Task.findOne({ _id: payload.relatedTask, createdBy: user._id }).select('_id project')
    if (!task || task.project.trim().toLowerCase() !== project.name.trim().toLowerCase()) return { error: 'Related task was not found or does not belong to the selected project' }
  }
  if (payload.assignedTester) {
    const tester = await User.findOne({ _id: payload.assignedTester, role: 'qa_tester' }).select('_id')
    if (!tester) return { error: 'Assigned tester was not found or is not a QA Tester' }
  }
  return { project, requirement }
}

function badIdResponse(req, res) {
  return res.status(mongoose.isValidObjectId(req.params.id) ? 404 : 400).json({ message: mongoose.isValidObjectId(req.params.id) ? 'Test case not found' : 'Invalid test case id' })
}

async function sprintLabels(testCases, user) {
  const projectIds = [...new Set(testCases.map((testCase) => testCase.project?._id?.toString() || testCase.project?.toString()).filter(Boolean))]
  if (!projectIds.length) return new Map()
  const sprints = await Sprint.find({ project: { $in: projectIds }, ...(user.role === 'manager' ? { createdBy: user._id } : {}) }).select('sprintId goal project requirements tasks').lean()
  const labels = new Map()
  for (const testCase of testCases) {
    const projectId = testCase.project?._id?.toString() || testCase.project?.toString()
    const requirementId = testCase.requirement?._id?.toString() || testCase.requirement?.toString()
    const taskId = testCase.relatedTask?._id?.toString() || testCase.relatedTask?.toString()
    const sprint = sprints.find((item) => item.project.toString() === projectId && (item.requirements.some((id) => id.toString() === requirementId) || (taskId && item.tasks.some((id) => id.toString() === taskId))))
    labels.set(testCase._id.toString(), sprint ? { sprintId: sprint.sprintId, sprintGoal: sprint.goal } : null)
  }
  return labels
}

async function serializeTestCases(testCases, user) {
  const labels = await sprintLabels(testCases, user)
  return testCases.map((testCase) => ({ ...testCase, sprint: labels.get(testCase._id.toString()) || null }))
}

async function listTestCases(req, res) {
  const projectIds = await accessibleProjectIds(req.user)
  const filter = req.user.role === 'qa_tester' ? { assignedTester: req.user._id } : { project: { $in: projectIds } }
  if (req.query.project && !mongoose.isValidObjectId(req.query.project)) return res.status(400).json({ message: 'Invalid project id' })
  if (req.query.requirement && !mongoose.isValidObjectId(req.query.requirement)) return res.status(400).json({ message: 'Invalid requirement id' })
  if (req.query.project) filter.project = req.query.project
  if (req.query.requirement) filter.requirement = req.query.requirement
  const testCases = await populateTestCase(TestCase.find(filter).sort({ project: 1, requirement: 1, createdAt: -1 }).lean())
  const serialized = await serializeTestCases(testCases, req.user)
  const requirementFilter = req.user.role === 'qa_tester'
    ? { _id: { $in: testCases.map((testCase) => testCase.requirement?._id || testCase.requirement).filter(Boolean) } }
    : { project: { $in: projectIds } }
  if (req.query.project) requirementFilter.project = req.query.project
  if (req.query.requirement) requirementFilter._id = req.query.requirement
  const requirements = await Requirement.find(requirementFilter).populate('project', 'projectId name').select('requirementId title project').sort({ createdAt: -1 }).lean()
  const linkedRequirementIds = new Set(testCases.map((testCase) => testCase.requirement?._id?.toString() || testCase.requirement?.toString()))
  const requirementsWithoutTestCases = requirements.filter((requirement) => !linkedRequirementIds.has(requirement._id.toString()))
  return res.json({ testCases: serialized, requirementsWithoutTestCases })
}

async function getTestCase(req, res) {
  const testCase = await findOwnedTestCase(req.params.id, req.user)
  if (!testCase) return badIdResponse(req, res)
  const [serialized] = await serializeTestCases([await populateTestCase(TestCase.findById(testCase._id).lean())], req.user)
  return res.json({ testCase: serialized })
}

async function createTestCase(req, res) {
  const payload = testCasePayload(req.body)
  const validationError = validatePayload(payload, { creating: true })
  if (validationError) return res.status(400).json({ message: validationError })
  const references = await validateReferences(payload, req.user)
  if (references.error) return res.status(400).json({ message: references.error })
  const testCase = await TestCase.create({ ...payload, testCaseId: createTestCaseId(), createdBy: req.user._id })
  const [serialized] = await serializeTestCases([await populateTestCase(TestCase.findById(testCase._id).lean())], req.user)
  return res.status(201).json({ testCase: serialized })
}

async function updateTestCase(req, res) {
  const testCase = await findOwnedTestCase(req.params.id, req.user)
  if (!testCase) return badIdResponse(req, res)
  if (req.user.role !== 'manager') return res.status(403).json({ message: 'Only Managers can modify test cases' })
  const changes = testCasePayload(req.body)
  const validationError = validatePayload(changes)
  if (validationError) return res.status(400).json({ message: validationError })
  const references = await validateReferences({ ...changes, project: changes.project || testCase.project, requirement: changes.requirement || testCase.requirement }, req.user)
  if (references.error) return res.status(400).json({ message: references.error })
  if (changes.project && changes.project.toString() !== testCase.project.toString()) return res.status(400).json({ message: 'A test case project cannot be changed after creation' })
  Object.keys(changes).forEach((key) => { if (changes[key] !== undefined) testCase[key] = changes[key] })
  await testCase.save()
  const [serialized] = await serializeTestCases([await populateTestCase(TestCase.findById(testCase._id).lean())], req.user)
  return res.json({ testCase: serialized })
}

async function deleteTestCase(req, res) {
  const testCase = await findOwnedTestCase(req.params.id, req.user)
  if (!testCase) return badIdResponse(req, res)
  if (req.user.role !== 'manager') return res.status(403).json({ message: 'Only Managers can delete test cases' })
  await TestCase.deleteOne({ _id: testCase._id })
  return res.json({ message: 'Test case deleted' })
}

module.exports = { listTestCases, getTestCase, createTestCase, updateTestCase, deleteTestCase }
