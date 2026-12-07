const crypto = require('node:crypto')
const mongoose = require('mongoose')
const Project = require('../models/Project')
const Requirement = require('../models/Requirement')
const Sprint = require('../models/Sprint')
const Task = require('../models/Task')
const { getReleaseReadiness } = require('../services/qaReadinessService')

const statuses = ['Planned', 'Active', 'Closed']
const nextStatus = new Map([['Planned', 'Active'], ['Active', 'Closed']])

function sprintPayload(body = {}) {
  const text = (value) => typeof value === 'string' ? value.trim() : value
  return {
    project: body.project,
    goal: text(body.goal),
    startDate: body.startDate,
    endDate: body.endDate,
    status: body.status,
    requirements: body.requirements,
    tasks: body.tasks,
  }
}

function validateBase(values, { creating = false } = {}) {
  if (creating && (!values.project || !values.goal || !values.startDate || !values.endDate)) return 'Project, goal, start date, and end date are required'
  if (values.project !== undefined && !mongoose.isValidObjectId(values.project)) return 'Project reference is invalid'
  if (values.goal !== undefined && (typeof values.goal !== 'string' || values.goal.length < 2 || values.goal.length > 2000)) return 'Goal must be between 2 and 2,000 characters'
  if (values.startDate !== undefined && (typeof values.startDate !== 'string' || Number.isNaN(Date.parse(values.startDate)))) return 'Start date is invalid'
  if (values.endDate !== undefined && (typeof values.endDate !== 'string' || Number.isNaN(Date.parse(values.endDate)))) return 'End date is invalid'
  if (values.startDate && values.endDate && new Date(values.endDate) < new Date(values.startDate)) return 'End date must be on or after the start date'
  if (values.status !== undefined && !statuses.includes(values.status)) return 'Sprint status is invalid'
  return null
}

function validateReferenceArray(value, label) {
  if (value === undefined) return null
  if (!Array.isArray(value) || value.some((id) => !mongoose.isValidObjectId(id))) return `${label} must contain valid identifiers`
  if (new Set(value.map((id) => id.toString())).size !== value.length) return `${label} cannot contain duplicates`
  return null
}

function createSprintId() {
  return `SPR-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

function populateSprint(query) {
  return query.populate('project', 'projectId name status').populate('createdBy', 'name email role').populate('requirements', 'requirementId title status priority').populate({ path: 'tasks', select: 'title description project status priority dueDate assignedTo estimatedEffortHours subtasks', populate: { path: 'assignedTo', select: 'name email role' } })
}

async function getPopulatedSprint(id) {
  const sprint = await populateSprint(Sprint.findById(id).lean())
  if (!sprint) return null
  return { ...sprint, taskCount: sprint.tasks?.length || 0, requirementCount: sprint.requirements?.length || 0 }
}

async function findOwnedSprint(id, user) {
  if (!mongoose.isValidObjectId(id)) return null
  return Sprint.findOne({ _id: id, createdBy: user._id })
}

async function validateReferences({ projectId, requirementIds = [], taskIds = [] }, user) {
  const project = await Project.findOne({ _id: projectId, owner: user._id }).select('_id name')
  if (!project) return { error: 'Project was not found or is not owned by the manager' }

  if (requirementIds.length) {
    const requirements = await Requirement.find({ _id: { $in: requirementIds }, project: project._id }).select('_id')
    if (requirements.length !== requirementIds.length) return { error: 'All requirements must exist and belong to the selected project' }
  }
  if (taskIds.length) {
    const tasks = await Task.find({ _id: { $in: taskIds }, createdBy: user._id }).select('_id project')
    if (tasks.length !== taskIds.length || tasks.some((task) => task.project.trim().toLowerCase() !== project.name.trim().toLowerCase())) return { error: 'All tasks must be permitted and belong to the selected project' }
  }
  return { project }
}

function badIdResponse(req, res) {
  return res.status(mongoose.isValidObjectId(req.params.id) ? 404 : 400).json({ message: mongoose.isValidObjectId(req.params.id) ? 'Sprint not found' : 'Invalid sprint id' })
}

async function listSprints(req, res) {
  const sprints = await populateSprint(Sprint.find({ createdBy: req.user._id }).sort({ createdAt: -1 }).lean())
  const serialized = sprints.map((sprint) => ({ ...sprint, taskCount: sprint.tasks?.length || 0, requirementCount: sprint.requirements?.length || 0 }))
  return res.json({ sprints: serialized })
}

async function getSprint(req, res) {
  const sprint = await findOwnedSprint(req.params.id, req.user)
  if (!sprint) return badIdResponse(req, res)
  return res.json({ sprint: await getPopulatedSprint(sprint._id) })
}

async function createSprint(req, res) {
  const payload = sprintPayload(req.body)
  const baseError = validateBase(payload, { creating: true })
  const requirementError = validateReferenceArray(payload.requirements, 'Requirements')
  const taskError = validateReferenceArray(payload.tasks, 'Tasks')
  if (baseError || requirementError || taskError) return res.status(400).json({ message: baseError || requirementError || taskError })
  const references = await validateReferences({ projectId: payload.project, requirementIds: payload.requirements || [], taskIds: payload.tasks || [] }, req.user)
  if (references.error) return res.status(400).json({ message: references.error })
  const sprint = await Sprint.create({ ...payload, sprintId: createSprintId(), requirements: payload.requirements || [], tasks: payload.tasks || [], createdBy: req.user._id })
  return res.status(201).json({ sprint: await getPopulatedSprint(sprint._id) })
}

async function updateSprint(req, res) {
  const sprint = await findOwnedSprint(req.params.id, req.user)
  if (!sprint) return badIdResponse(req, res)
  const changes = sprintPayload(req.body)
  const baseError = validateBase(changes)
  const requirementError = validateReferenceArray(changes.requirements, 'Requirements')
  const taskError = validateReferenceArray(changes.tasks, 'Tasks')
  if (baseError || requirementError || taskError) return res.status(400).json({ message: baseError || requirementError || taskError })
  if (changes.project !== undefined && changes.project.toString() !== sprint.project.toString()) return res.status(400).json({ message: 'A sprint project cannot be changed after creation' })
  const referenceResult = await validateReferences({ projectId: sprint.project, requirementIds: changes.requirements ?? sprint.requirements, taskIds: changes.tasks ?? sprint.tasks }, req.user)
  if (referenceResult.error) return res.status(400).json({ message: referenceResult.error })
  Object.keys(changes).forEach((key) => { if (changes[key] !== undefined) sprint[key] = changes[key] })
  await sprint.save()
  return res.json({ sprint: await getPopulatedSprint(sprint._id) })
}

async function deleteSprint(req, res) {
  const sprint = await findOwnedSprint(req.params.id, req.user)
  if (!sprint) return badIdResponse(req, res)
  await Sprint.deleteOne({ _id: sprint._id })
  return res.json({ message: 'Sprint deleted' })
}

async function changeStatus(req, res) {
  const sprint = await findOwnedSprint(req.params.id, req.user)
  if (!sprint) return badIdResponse(req, res)
  if (!statuses.includes(req.body?.status)) return res.status(400).json({ message: 'Sprint status is invalid' })
  if (req.body.status === sprint.status) return res.json({ sprint: await getPopulatedSprint(sprint._id) })
  if (nextStatus.get(sprint.status) !== req.body.status) return res.status(400).json({ message: `Invalid status transition from ${sprint.status} to ${req.body.status}` })
  if (req.body.status === 'Closed') {
    const readiness = await getReleaseReadiness({ projectId: sprint.project, sprintId: sprint._id })
    if (readiness.error) return res.status(readiness.status || 400).json({ message: readiness.error })
    if (!readiness.qaChecksComplete) return res.status(409).json({ message: 'Sprint cannot be closed while mandatory QA checks are incomplete', readiness })
  }
  sprint.status = req.body.status
  await sprint.save()
  return res.json({ sprint: await getPopulatedSprint(sprint._id) })
}

async function getBacklog(req, res) {
  if (!mongoose.isValidObjectId(req.query.project)) return res.status(400).json({ message: 'A valid project id is required' })
  const project = await Project.findOne({ _id: req.query.project, owner: req.user._id }).select('_id projectId name')
  if (!project) return res.status(404).json({ message: 'Project not found' })
  const projectSprints = await Sprint.find({ project: project._id, createdBy: req.user._id }).select('tasks requirements').lean()
  const assignedTaskIds = projectSprints.flatMap((sprint) => sprint.tasks)
  const assignedRequirementIds = projectSprints.flatMap((sprint) => sprint.requirements)
  const [tasks, requirements] = await Promise.all([
    Task.find({ createdBy: req.user._id, project: project.name, _id: { $nin: assignedTaskIds } }).populate('assignedTo', 'name email role').sort({ createdAt: -1 }).lean(),
    Requirement.find({ project: project._id, _id: { $nin: assignedRequirementIds } }).populate('owner', 'name email role').sort({ createdAt: -1 }).lean(),
  ])
  return res.json({ project, tasks, requirements })
}

async function addTaskToSprint(req, res) {
  const sprint = await findOwnedSprint(req.params.id, req.user)
  if (!sprint) return badIdResponse(req, res)
  if (!mongoose.isValidObjectId(req.params.taskId)) return res.status(400).json({ message: 'Invalid task id' })
  if (sprint.tasks.some((taskId) => taskId.toString() === req.params.taskId)) return res.status(409).json({ message: 'Task is already assigned to this sprint' })
  const task = await Task.findOne({ _id: req.params.taskId, createdBy: req.user._id }).select('project')
  if (!task) return res.status(404).json({ message: 'Task not found or not permitted' })
  const project = await Project.findById(sprint.project).select('name')
  if (!project || task.project.trim().toLowerCase() !== project.name.trim().toLowerCase()) return res.status(400).json({ message: 'Task and sprint must belong to the same project' })
  const assignedElsewhere = await Sprint.exists({ _id: { $ne: sprint._id }, createdBy: req.user._id, tasks: task._id })
  if (assignedElsewhere) return res.status(409).json({ message: 'Task is already assigned to another sprint' })
  await Sprint.updateOne({ _id: sprint._id }, { $addToSet: { tasks: task._id } })
  return res.json({ sprint: await getPopulatedSprint(sprint._id) })
}

async function removeTaskFromSprint(req, res) {
  const sprint = await findOwnedSprint(req.params.id, req.user)
  if (!sprint) return badIdResponse(req, res)
  if (!mongoose.isValidObjectId(req.params.taskId)) return res.status(400).json({ message: 'Invalid task id' })
  await Sprint.updateOne({ _id: sprint._id }, { $pull: { tasks: req.params.taskId } })
  return res.json({ sprint: await getPopulatedSprint(sprint._id) })
}

async function addRequirementToSprint(req, res) {
  const sprint = await findOwnedSprint(req.params.id, req.user)
  if (!sprint) return badIdResponse(req, res)
  if (!mongoose.isValidObjectId(req.params.requirementId)) return res.status(400).json({ message: 'Invalid requirement id' })
  if (sprint.requirements.some((requirementId) => requirementId.toString() === req.params.requirementId)) return res.status(409).json({ message: 'Requirement is already assigned to this sprint' })
  const requirement = await Requirement.findOne({ _id: req.params.requirementId, project: sprint.project }).select('_id')
  if (!requirement) return res.status(404).json({ message: 'Requirement not found or does not belong to the sprint project' })
  const assignedElsewhere = await Sprint.exists({ _id: { $ne: sprint._id }, createdBy: req.user._id, requirements: requirement._id })
  if (assignedElsewhere) return res.status(409).json({ message: 'Requirement is already assigned to another sprint' })
  await Sprint.updateOne({ _id: sprint._id }, { $addToSet: { requirements: requirement._id } })
  return res.json({ sprint: await getPopulatedSprint(sprint._id) })
}

async function removeRequirementFromSprint(req, res) {
  const sprint = await findOwnedSprint(req.params.id, req.user)
  if (!sprint) return badIdResponse(req, res)
  if (!mongoose.isValidObjectId(req.params.requirementId)) return res.status(400).json({ message: 'Invalid requirement id' })
  await Sprint.updateOne({ _id: sprint._id }, { $pull: { requirements: req.params.requirementId } })
  return res.json({ sprint: await getPopulatedSprint(sprint._id) })
}

module.exports = { listSprints, getSprint, createSprint, updateSprint, deleteSprint, changeStatus, getBacklog, addTaskToSprint, removeTaskFromSprint, addRequirementToSprint, removeRequirementFromSprint }
