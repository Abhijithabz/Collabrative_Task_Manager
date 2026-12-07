const mongoose = require('mongoose')
const Project = require('../models/Project')
const QaSignoff = require('../models/QaSignoff')
const Sprint = require('../models/Sprint')
const TestCase = require('../models/TestCase')
const { getReleaseReadiness } = require('../services/qaReadinessService')

function text(value) { return typeof value === 'string' ? value.trim() : value }

function populateSignoff(query) {
  return query.populate('project', 'projectId name status').populate('sprint', 'sprintId goal status startDate endDate').populate('approvedBy', 'name email role').populate('createdBy', 'name email role')
}

async function accessibleProject(projectId, user) {
  if (!mongoose.isValidObjectId(projectId)) return null
  if (user.role === 'manager') return Project.findOne({ _id: projectId, owner: user._id }).select('_id projectId name owner')
  if (user.role === 'qa_tester') {
    const assigned = await TestCase.exists({ project: projectId, assignedTester: user._id })
    if (assigned) return Project.findById(projectId).select('_id projectId name owner')
  }
  return null
}

async function accessibleSignoff(id, user) {
  if (!mongoose.isValidObjectId(id)) return null
  const signoff = await QaSignoff.findById(id).select('project sprint releaseVersion environment approvedBy approvalDate approvalStatus decisionNote createdBy')
  if (!signoff) return null
  if (!(await accessibleProject(signoff.project, user))) return null
  return signoff
}

function invalidId(req, res) {
  return res.status(mongoose.isValidObjectId(req.params.id) ? 404 : 400).json({ message: mongoose.isValidObjectId(req.params.id) ? 'QA sign-off not found' : 'Invalid QA sign-off id' })
}

async function readinessFor(signoff) {
  return getReleaseReadiness({ projectId: signoff.project, sprintId: signoff.sprint })
}

async function listSignoffs(req, res) {
  let filter = {}
  if (req.user.role === 'manager') {
    const projects = await Project.find({ owner: req.user._id }).distinct('_id')
    filter.project = { $in: projects }
  } else {
    const projects = await TestCase.find({ assignedTester: req.user._id }).distinct('project')
    filter.project = { $in: projects }
  }
  const signoffs = await populateSignoff(QaSignoff.find(filter).sort({ createdAt: -1 }).lean())
  const records = await Promise.all(signoffs.map(async (signoff) => ({ ...signoff, readiness: await readinessFor(signoff) })))
  return res.json({ signoffs: records })
}

async function getReadiness(req, res) {
  const projectId = req.query.project || req.query.projectId
  const sprintId = req.query.sprint || req.query.sprintId
  if (!mongoose.isValidObjectId(projectId)) return res.status(400).json({ message: 'A valid project id is required' })
  if (sprintId && !mongoose.isValidObjectId(sprintId)) return res.status(400).json({ message: 'Sprint reference is invalid' })
  if (!(await accessibleProject(projectId, req.user))) return res.status(403).json({ message: 'You do not have access to this project readiness data' })
  const readiness = await getReleaseReadiness({ projectId, sprintId })
  if (readiness.error) return res.status(readiness.status || 400).json({ message: readiness.error })
  return res.json({ readiness })
}

async function getSignoff(req, res) {
  const signoff = await accessibleSignoff(req.params.id, req.user)
  if (!signoff) return invalidId(req, res)
  return res.json({ signoff: { ...(await populateSignoff(QaSignoff.findById(signoff._id).lean())), readiness: await readinessFor(signoff) } })
}

async function createSignoff(req, res) {
  if (req.user.role !== 'manager') return res.status(403).json({ message: 'Only Managers can request QA sign-off' })
  const { project, sprint, releaseVersion, environment } = req.body || {}
  if (!mongoose.isValidObjectId(project)) return res.status(400).json({ message: 'Project reference is invalid' })
  if (sprint && !mongoose.isValidObjectId(sprint)) return res.status(400).json({ message: 'Sprint reference is invalid' })
  if (!text(releaseVersion) || !text(environment)) return res.status(400).json({ message: 'Release version and environment are required' })
  if (releaseVersion.trim().length > 120 || environment.trim().length > 120) return res.status(400).json({ message: 'Release version and environment must be 120 characters or fewer' })
  const projectRecord = await Project.findOne({ _id: project, owner: req.user._id }).select('_id')
  if (!projectRecord) return res.status(404).json({ message: 'Project not found or not owned by the Manager' })
  if (sprint) {
    const sprintRecord = await Sprint.findOne({ _id: sprint, project: projectRecord._id, createdBy: req.user._id }).select('_id')
    if (!sprintRecord) return res.status(400).json({ message: 'Sprint not found or does not belong to the selected project' })
  }
  const signoff = await QaSignoff.create({ project: projectRecord._id, sprint: sprint || undefined, releaseVersion: releaseVersion.trim(), environment: environment.trim(), createdBy: req.user._id })
  return res.status(201).json({ signoff: await populateSignoff(QaSignoff.findById(signoff._id).lean()) })
}

async function decideSignoff(req, res) {
  if (req.user.role !== 'qa_tester') return res.status(403).json({ message: 'Only QA Testers can approve or reject sign-off' })
  const signoff = await accessibleSignoff(req.params.id, req.user)
  if (!signoff) return invalidId(req, res)
  const { approvalStatus, decisionNote } = req.body || {}
  if (!['Approved', 'Rejected'].includes(approvalStatus)) return res.status(400).json({ message: 'Approval status must be Approved or Rejected' })
  if (signoff.approvalStatus !== 'Pending') return res.status(409).json({ message: 'This QA sign-off has already been decided' })
  const readiness = await readinessFor(signoff)
  if (readiness.error) return res.status(readiness.status || 400).json({ message: readiness.error })
  if (approvalStatus === 'Approved' && !readiness.ready) return res.status(409).json({ message: 'Release is not ready for QA approval', readiness })
  signoff.approvalStatus = approvalStatus
  signoff.approvedBy = req.user._id
  signoff.approvalDate = new Date()
  signoff.decisionNote = text(decisionNote || '')
  await signoff.save()
  return res.json({ signoff: { ...(await populateSignoff(QaSignoff.findById(signoff._id).lean())), readiness } })
}

module.exports = { listSignoffs, getReadiness, getSignoff, createSignoff, decideSignoff }
