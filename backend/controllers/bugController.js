const crypto = require('node:crypto')
const mongoose = require('mongoose')
const Bug = require('../models/Bug')
const TestCase = require('../models/TestCase')
const TestExecution = require('../models/TestExecution')
const User = require('../models/User')

const statuses = ['Open', 'Assigned', 'In Progress', 'Fixed', 'Ready for Retest', 'Reopened', 'Closed']
const severities = ['Critical', 'High', 'Medium', 'Low']
const priorities = ['Critical', 'High', 'Medium', 'Low']
const statusTransitions = {
  Open: ['Open', 'Assigned'],
  Assigned: ['Assigned', 'In Progress'],
  'In Progress': ['In Progress', 'Fixed'],
  Fixed: ['Fixed', 'Ready for Retest'],
  'Ready for Retest': ['Ready for Retest'],
  Reopened: ['Reopened', 'Assigned', 'In Progress'],
  Closed: ['Closed'],
}

function text(value) { return typeof value === 'string' ? value.trim() : value }

function createBugId() {
  return `BUG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

function bugPayload(body = {}) {
  return {
    summary: text(body.summary),
    reproductionSteps: text(body.reproductionSteps),
    severity: body.severity,
    priority: body.priority,
    environment: text(body.environment),
    evidenceReference: text(body.evidenceReference || ''),
    fixNotes: text(body.fixNotes || ''),
    pullRequestLink: text(body.pullRequestLink || ''),
  }
}

function validateBugPayload(payload, { creating = false } = {}) {
  if (creating && (!payload.summary || !payload.reproductionSteps)) return 'Summary and reproduction steps are required'
  if (payload.summary !== undefined && (typeof payload.summary !== 'string' || payload.summary.length < 2 || payload.summary.length > 200)) return 'Summary must be between 2 and 200 characters'
  if (payload.reproductionSteps !== undefined && (typeof payload.reproductionSteps !== 'string' || payload.reproductionSteps.length < 1 || payload.reproductionSteps.length > 5000)) return 'Reproduction steps must be between 1 and 5,000 characters'
  if (payload.severity !== undefined && !severities.includes(payload.severity)) return 'Severity is invalid'
  if (payload.priority !== undefined && !priorities.includes(payload.priority)) return 'Priority is invalid'
  if (payload.environment !== undefined && (typeof payload.environment !== 'string' || payload.environment.length > 120)) return 'Environment must be 120 characters or fewer'
  if (payload.evidenceReference && (!/^https?:\/\//i.test(payload.evidenceReference) || payload.evidenceReference.length > 1000)) return 'Evidence reference must be a valid http(s) URL of 1,000 characters or fewer'
  if (payload.pullRequestLink && (!/^https?:\/\//i.test(payload.pullRequestLink) || payload.pullRequestLink.length > 500)) return 'Pull request link must be a valid http(s) URL of 500 characters or fewer'
  return null
}

function validateObjectId(value, label) {
  return mongoose.isValidObjectId(value) ? null : `${label} reference is invalid`
}

function populateBug(query) {
  return query
    .populate({ path: 'testCase', select: 'testCaseId title project requirement relatedTask assignedTester', populate: [{ path: 'project', select: 'projectId name status' }, { path: 'requirement', select: 'requirementId title status priority' }] })
    .populate('testExecution', 'executionId buildVersion environment executionDate actualResult evidenceReference status tester')
    .populate('relatedTask', 'title project status priority assignedTo')
    .populate('requirement', 'requirementId title status priority project')
    .populate('assignedDeveloper', 'name email role')
    .populate('createdBy', 'name email role')
    .populate('statusHistory.changedBy', 'name email role')
    .populate('assignmentHistory.from', 'name email role')
    .populate('assignmentHistory.to', 'name email role')
    .populate('assignmentHistory.changedBy', 'name email role')
    .populate('retestHistory.testExecution', 'executionId buildVersion environment executionDate actualResult evidenceReference status')
    .populate('retestHistory.tester', 'name email role')
}

async function managerTestCaseIds(user) {
  return TestCase.find({ createdBy: user._id }).distinct('_id')
}

async function permittedFilter(user) {
  if (user.role === 'manager') return { testCase: { $in: await managerTestCaseIds(user) } }
  if (user.role === 'developer') return { assignedDeveloper: user._id }
  const assignedTestCases = await TestCase.find({ assignedTester: user._id }).distinct('_id')
  return { $or: [{ createdBy: user._id }, { testCase: { $in: assignedTestCases } }] }
}

async function findPermittedBug(id, user) {
  if (!mongoose.isValidObjectId(id)) return null
  return Bug.findOne({ _id: id, ...(await permittedFilter(user)) })
}

function responseForInvalidBugId(req, res) {
  return res.status(mongoose.isValidObjectId(req.params.id) ? 404 : 400).json({ message: mongoose.isValidObjectId(req.params.id) ? 'Bug not found' : 'Invalid bug id' })
}

async function listBugs(req, res) {
  const filter = await permittedFilter(req.user)
  const bugs = await populateBug(Bug.find(filter).sort({ status: 1, createdAt: -1 }).lean())
  const statKeys = { Open: 'open', Assigned: 'assigned', 'In Progress': 'inProgress', Fixed: 'fixed', 'Ready for Retest': 'readyForRetest', Reopened: 'reopened', Closed: 'closed' }
  const stats = bugs.reduce((result, bug) => {
    result.total += 1
    const key = statKeys[bug.status]
    if (key) result[key] += 1
    return result
  }, { total: 0, open: 0, assigned: 0, inProgress: 0, fixed: 0, readyForRetest: 0, reopened: 0, closed: 0 })
  return res.json({ bugs, stats })
}

async function getBug(req, res) {
  const bug = await findPermittedBug(req.params.id, req.user)
  if (!bug) return responseForInvalidBugId(req, res)
  return res.json({ bug: await populateBug(Bug.findById(bug._id).lean()) })
}

async function createBug(req, res) {
  if (req.user.role !== 'qa_tester') return res.status(403).json({ message: 'Only QA Testers can create bugs' })
  const executionId = req.body?.testExecution
  const invalidId = validateObjectId(executionId, 'Test execution')
  if (invalidId) return res.status(400).json({ message: invalidId })
  const payload = bugPayload(req.body)
  const validationError = validateBugPayload(payload, { creating: true })
  if (validationError) return res.status(400).json({ message: validationError })

  const execution = await TestExecution.findOne({ _id: executionId, status: 'Fail', tester: req.user._id }).lean()
  if (!execution) return res.status(403).json({ message: 'A bug can only be created from your failed test execution' })
  const testCase = await TestCase.findOne({ _id: execution.testCase, assignedTester: req.user._id }).populate('requirement', 'project expectedResult').populate('relatedTask', 'project').lean()
  if (!testCase) return res.status(403).json({ message: 'The failed test case is not assigned to you' })

  const bug = await Bug.create({
    bugId: createBugId(),
    testCase: testCase._id,
    testExecution: execution._id,
    relatedTask: testCase.relatedTask?._id,
    requirement: testCase.requirement._id,
    summary: payload.summary,
    reproductionSteps: payload.reproductionSteps,
    expectedResult: testCase.expectedResult,
    actualResult: execution.actualResult || 'The test execution failed without an actual result.',
    severity: payload.severity,
    priority: payload.priority,
    environment: payload.environment || execution.environment,
    evidenceReference: payload.evidenceReference,
    createdBy: req.user._id,
    status: 'Open',
    statusHistory: [{ to: 'Open', changedBy: req.user._id, note: 'Bug reported from a failed test execution' }],
  })
  return res.status(201).json({ bug: await populateBug(Bug.findById(bug._id).lean()) })
}

async function assignDeveloper(req, res) {
  if (req.user.role !== 'manager') return res.status(403).json({ message: 'Only Managers can assign developers to bugs' })
  const bug = await findPermittedBug(req.params.id, req.user)
  if (!bug) return responseForInvalidBugId(req, res)
  const assignedDeveloper = req.body?.assignedDeveloper || null
  if (assignedDeveloper && !mongoose.isValidObjectId(assignedDeveloper)) return res.status(400).json({ message: 'Developer reference is invalid' })
  if (assignedDeveloper) {
    const developer = await User.findOne({ _id: assignedDeveloper, role: 'developer' }).select('_id')
    if (!developer) return res.status(400).json({ message: 'Assigned user is not a Developer' })
  }
  const previous = bug.assignedDeveloper?.toString() || null
  if (previous === (assignedDeveloper || null)) return res.json({ bug: await populateBug(Bug.findById(bug._id).lean()) })
  bug.assignedDeveloper = assignedDeveloper || undefined
  bug.assignmentHistory.push({ from: previous || undefined, to: assignedDeveloper || undefined, changedBy: req.user._id, note: assignedDeveloper ? 'Developer assigned by Manager' : 'Developer assignment removed' })
  if (assignedDeveloper && ['Open', 'Reopened'].includes(bug.status)) {
    bug.statusHistory.push({ from: bug.status, to: 'Assigned', changedBy: req.user._id, note: 'Bug assigned to a Developer' })
    bug.status = 'Assigned'
  }
  await bug.save()
  return res.json({ bug: await populateBug(Bug.findById(bug._id).lean()) })
}

async function updateStatus(req, res) {
  const bug = await findPermittedBug(req.params.id, req.user)
  if (!bug) return responseForInvalidBugId(req, res)
  const { status, note } = req.body || {}
  if (!statuses.includes(status)) return res.status(400).json({ message: 'Bug status is invalid' })
  if (status === 'Closed') return res.status(403).json({ message: 'Only a QA Tester can close a bug after a successful retest' })
  if (req.user.role === 'developer' && (!bug.assignedDeveloper || bug.assignedDeveloper.toString() !== req.user._id.toString())) return res.status(403).json({ message: 'Only the assigned Developer can update this bug' })
  if (req.user.role === 'developer' && !['In Progress', 'Fixed', 'Ready for Retest'].includes(status)) return res.status(403).json({ message: 'Developers can only move bugs through development and retest states' })
  if (req.user.role === 'manager' && !['Open', 'Assigned', 'Reopened'].includes(status)) return res.status(403).json({ message: 'Managers can open, assign, or reopen bugs through permitted actions' })
  if (!statusTransitions[bug.status]?.includes(status)) return res.status(400).json({ message: `Bug cannot move from ${bug.status} to ${status}` })
  if (bug.status !== status) {
    bug.statusHistory.push({ from: bug.status, to: status, changedBy: req.user._id, note: text(note || '') })
    bug.status = status
    await bug.save()
  }
  return res.json({ bug: await populateBug(Bug.findById(bug._id).lean()) })
}

async function updateFix(req, res) {
  const bug = await findPermittedBug(req.params.id, req.user)
  if (!bug) return responseForInvalidBugId(req, res)
  if (req.user.role !== 'developer' || !bug.assignedDeveloper || bug.assignedDeveloper.toString() !== req.user._id.toString()) return res.status(403).json({ message: 'Only the assigned Developer can update fix details' })
  const fixNotes = text(req.body?.fixNotes)
  const pullRequestLink = text(req.body?.pullRequestLink || '')
  if (!fixNotes || fixNotes.length > 5000) return res.status(400).json({ message: 'Fix notes are required and must be 5,000 characters or fewer' })
  if (pullRequestLink && (!/^https?:\/\//i.test(pullRequestLink) || pullRequestLink.length > 500)) return res.status(400).json({ message: 'Pull request link must be a valid http(s) URL of 500 characters or fewer' })
  bug.fixNotes = fixNotes
  bug.pullRequestLink = pullRequestLink
  await bug.save()
  return res.json({ bug: await populateBug(Bug.findById(bug._id).lean()) })
}

async function retestBug(req, res) {
  if (req.user.role !== 'qa_tester') return res.status(403).json({ message: 'Only QA Testers can retest bugs' })
  const bug = await findPermittedBug(req.params.id, req.user)
  if (!bug) return responseForInvalidBugId(req, res)
  if (!['Fixed', 'Ready for Retest'].includes(bug.status)) return res.status(400).json({ message: 'Only fixed bugs can be retested' })
  const { status, buildVersion, environment, actualResult, evidenceReference } = req.body || {}
  if (!['Pass', 'Fail'].includes(status) || !text(buildVersion) || !text(environment)) return res.status(400).json({ message: 'Retest status, build/version, and environment are required' })
  const testCase = await TestCase.findOne({ _id: bug.testCase, assignedTester: req.user._id }).select('_id')
  if (!testCase) return res.status(403).json({ message: 'You can retest only test cases assigned to you' })
  const execution = await TestExecution.create({ executionId: `EXE-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`, testCase: bug.testCase, tester: req.user._id, buildVersion: text(buildVersion), environment: text(environment), executionDate: new Date(), actualResult: text(actualResult || ''), evidenceReference: text(evidenceReference || ''), status })
  const nextStatus = status === 'Pass' ? 'Closed' : 'Reopened'
  bug.retestHistory.push({ testExecution: execution._id, tester: req.user._id, result: status, actualResult: text(actualResult || ''), evidenceReference: text(evidenceReference || '') })
  bug.statusHistory.push({ from: bug.status, to: nextStatus, changedBy: req.user._id, note: status === 'Pass' ? 'Retest passed; bug closed by QA Tester' : 'Retest failed; bug reopened by QA Tester' })
  bug.status = nextStatus
  await bug.save()
  return res.json({ bug: await populateBug(Bug.findById(bug._id).lean()) })
}

module.exports = { listBugs, getBug, createBug, assignDeveloper, updateStatus, updateFix, retestBug }
