const crypto = require('node:crypto')
const mongoose = require('mongoose')
const Project = require('../models/Project')
const Requirement = require('../models/Requirement')
const RequirementActivityLog = require('../models/RequirementActivityLog')
const Task = require('../models/Task')
const User = require('../models/User')

const priorities = ['Low', 'Medium', 'High', 'Critical']
const statuses = ['Draft', 'Approved', 'In Development', 'In QA', 'Completed']
const nextStatus = new Map([['Draft', 'Approved'], ['Approved', 'In Development'], ['In Development', 'In QA'], ['In QA', 'Completed']])

function requirementPayload(body = {}) {
  const text = (value) => typeof value === 'string' ? value.trim() : value
  return { project: body.project, title: text(body.title), description: text(body.description), acceptanceCriteria: text(body.acceptanceCriteria), priority: body.priority, owner: body.owner }
}

function validatePayload(values, { creating = false } = {}) {
  if (creating && (!values.project || !values.title || !values.description || !values.acceptanceCriteria || !values.owner)) return 'Project, title, description, acceptance criteria, and owner are required'
  if (values.title !== undefined && (typeof values.title !== 'string' || values.title.length < 2 || values.title.length > 200)) return 'Title must be between 2 and 200 characters'
  if (values.description !== undefined && (typeof values.description !== 'string' || values.description.length < 1 || values.description.length > 5000)) return 'Description must be between 1 and 5,000 characters'
  if (values.acceptanceCriteria !== undefined && (typeof values.acceptanceCriteria !== 'string' || values.acceptanceCriteria.length < 1 || values.acceptanceCriteria.length > 5000)) return 'Acceptance criteria must be between 1 and 5,000 characters'
  if (values.priority !== undefined && !priorities.includes(values.priority)) return 'Requirement priority is invalid'
  if (values.project !== undefined && !mongoose.isValidObjectId(values.project)) return 'Project reference is invalid'
  if (values.owner !== undefined && !mongoose.isValidObjectId(values.owner)) return 'Owner reference is invalid'
  return null
}

function createRequirementId() {
  return `REQ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

async function accessibleProjectIds(user) {
  if (user.role === 'manager') return Project.find({ owner: user._id }).distinct('_id')
  const assignedProjectNames = await Task.find({ assignedTo: user._id }).distinct('project')
  return Project.find({ name: { $in: assignedProjectNames } }).distinct('_id')
}

async function requirementScope(user) {
  return { project: { $in: await accessibleProjectIds(user) } }
}

function populateRequirement(query) {
  return query.populate('project', 'projectId name status').populate('owner', 'name email role').populate('createdBy', 'name email role').populate('linkedTasks', 'title description project assignedTo priority dueDate status')
}

async function findOwnedRequirement(id, user) {
  if (!mongoose.isValidObjectId(id)) return null
  const scope = user.role === 'manager' ? { createdBy: user._id } : await requirementScope(user)
  return Requirement.findOne({ _id: id, ...scope })
}

async function listRequirements(req, res) {
  const requirements = await populateRequirement(Requirement.find(await requirementScope(req.user)).sort({ createdAt: -1 }).lean())
  return res.json({ requirements })
}

async function getRequirement(req, res) {
  const requirement = await findOwnedRequirement(req.params.id, req.user)
  if (!requirement) return res.status(mongoose.isValidObjectId(req.params.id) ? 404 : 400).json({ message: mongoose.isValidObjectId(req.params.id) ? 'Requirement not found' : 'Invalid requirement id' })
  return res.json({ requirement: await populateRequirement(Requirement.findById(requirement._id).lean()) })
}

async function createRequirement(req, res) {
  const payload = requirementPayload(req.body)
  const validationError = validatePayload(payload, { creating: true })
  if (validationError) return res.status(400).json({ message: validationError })
  const project = await Project.findOne({ _id: payload.project, owner: req.user._id }).select('_id')
  if (!project) return res.status(400).json({ message: 'Project was not found or is not owned by the manager' })
  const owner = await User.findById(payload.owner).select('_id')
  if (!owner) return res.status(400).json({ message: 'Requirement owner was not found' })
  const requirement = await Requirement.create({ ...payload, requirementId: createRequirementId(), createdBy: req.user._id })
  return res.status(201).json({ requirement: await populateRequirement(Requirement.findById(requirement._id).lean()) })
}

async function updateRequirement(req, res) {
  const requirement = await findOwnedRequirement(req.params.id, req.user)
  if (!requirement) return res.status(mongoose.isValidObjectId(req.params.id) ? 404 : 400).json({ message: mongoose.isValidObjectId(req.params.id) ? 'Requirement not found' : 'Invalid requirement id' })
  const changes = requirementPayload(req.body)
  const validationError = validatePayload(changes)
  if (validationError) return res.status(400).json({ message: validationError })
  if (changes.project !== undefined && changes.project !== requirement.project.toString()) return res.status(400).json({ message: 'A requirement project cannot be changed after creation' })
  if (changes.owner !== undefined) {
    const owner = await User.findById(changes.owner).select('_id')
    if (!owner) return res.status(400).json({ message: 'Requirement owner was not found' })
  }
  Object.keys(changes).forEach((key) => { if (changes[key] !== undefined) requirement[key] = changes[key] })
  await requirement.save()
  return res.json({ requirement: await populateRequirement(Requirement.findById(requirement._id).lean()) })
}

async function deleteRequirement(req, res) {
  const requirement = await findOwnedRequirement(req.params.id, req.user)
  if (!requirement) return res.status(mongoose.isValidObjectId(req.params.id) ? 404 : 400).json({ message: mongoose.isValidObjectId(req.params.id) ? 'Requirement not found' : 'Invalid requirement id' })
  await Requirement.deleteOne({ _id: requirement._id })
  await RequirementActivityLog.deleteMany({ requirement: requirement._id })
  return res.json({ message: 'Requirement deleted' })
}

async function changeStatus(req, res) {
  const requirement = await findOwnedRequirement(req.params.id, req.user)
  if (!requirement) return res.status(mongoose.isValidObjectId(req.params.id) ? 404 : 400).json({ message: mongoose.isValidObjectId(req.params.id) ? 'Requirement not found' : 'Invalid requirement id' })
  if (!statuses.includes(req.body?.status)) return res.status(400).json({ message: 'Requirement status is invalid' })
  if (req.body.status === requirement.status) return res.json({ requirement: await populateRequirement(Requirement.findById(requirement._id).lean()) })
  if (nextStatus.get(requirement.status) !== req.body.status) return res.status(400).json({ message: `Invalid status transition from ${requirement.status} to ${req.body.status}` })
  const previousStatus = requirement.status
  requirement.status = req.body.status
  await requirement.save()
  await RequirementActivityLog.create({ requirement: requirement._id, actor: req.user._id, type: 'status_changed', fromStatus: previousStatus, toStatus: requirement.status, details: `Changed status from ${previousStatus} to ${requirement.status}` })
  return res.json({ requirement: await populateRequirement(Requirement.findById(requirement._id).lean()) })
}

async function linkTask(req, res) {
  const requirement = await findOwnedRequirement(req.params.id, req.user)
  if (!requirement) return res.status(mongoose.isValidObjectId(req.params.id) ? 404 : 400).json({ message: mongoose.isValidObjectId(req.params.id) ? 'Requirement not found' : 'Invalid requirement id' })
  if (!mongoose.isValidObjectId(req.params.taskId)) return res.status(400).json({ message: 'Invalid task id' })
  const task = await Task.findOne({ _id: req.params.taskId, createdBy: req.user._id }).select('project')
  if (!task) return res.status(400).json({ message: 'Task was not found or is not permitted for this manager' })
  const project = await Project.findById(requirement.project).select('name')
  if (!project || task.project.trim().toLowerCase() !== project.name.trim().toLowerCase()) return res.status(400).json({ message: 'Task and requirement must belong to the same project' })
  if (requirement.linkedTasks.some((id) => id.toString() === req.params.taskId)) return res.status(409).json({ message: 'Task is already linked to this requirement' })
  requirement.linkedTasks.push(task._id)
  await requirement.save()
  return res.json({ requirement: await populateRequirement(Requirement.findById(requirement._id).lean()) })
}

async function unlinkTask(req, res) {
  const requirement = await findOwnedRequirement(req.params.id, req.user)
  if (!requirement) return res.status(mongoose.isValidObjectId(req.params.id) ? 404 : 400).json({ message: mongoose.isValidObjectId(req.params.id) ? 'Requirement not found' : 'Invalid requirement id' })
  requirement.linkedTasks = requirement.linkedTasks.filter((id) => id.toString() !== req.params.taskId)
  await requirement.save()
  return res.json({ requirement: await populateRequirement(Requirement.findById(requirement._id).lean()) })
}

async function listHistory(req, res) {
  const requirement = await findOwnedRequirement(req.params.id, req.user)
  if (!requirement) return res.status(mongoose.isValidObjectId(req.params.id) ? 404 : 400).json({ message: mongoose.isValidObjectId(req.params.id) ? 'Requirement not found' : 'Invalid requirement id' })
  const history = await RequirementActivityLog.find({ requirement: requirement._id }).populate('actor', 'name email role').sort({ createdAt: -1 }).lean()
  return res.json({ history })
}

module.exports = { listRequirements, getRequirement, createRequirement, updateRequirement, deleteRequirement, changeStatus, linkTask, unlinkTask, listHistory }
