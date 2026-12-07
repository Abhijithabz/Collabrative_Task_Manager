const mongoose = require('mongoose')
const ActivityLog = require('../models/ActivityLog')
const Task = require('../models/Task')
const User = require('../models/User')
const { getTaskQaReadiness } = require('../services/qaReadinessService')

function scopedFilter(user) {
  return user.role === 'manager' ? { createdBy: user._id } : { assignedTo: user._id }
}

function taskQuery(taskId, user) {
  if (!mongoose.isValidObjectId(taskId)) return null
  return { _id: taskId, ...scopedFilter(user) }
}

function taskPayload(body) {
  const text = (value) => typeof value === 'string' ? value.trim() : value
  return {
    title: text(body.title),
    description: text(body.description),
    project: text(body.project),
    assignedTo: body.assignedTo,
    priority: body.priority,
    qaRequired: body.qaRequired,
    dueDate: body.dueDate,
    estimatedEffortHours: body.estimatedEffortHours,
    subtasks: body.subtasks,
    status: body.status,
    branchLink: text(body.branchLink),
    pullRequestLink: text(body.pullRequestLink),
    commitLink: text(body.commitLink),
  }
}

const priorities = ['Low', 'Medium', 'High']
const statuses = ['Backlog', 'To Do', 'In Progress', 'Code Review', 'Ready for QA', 'Done', 'Rework', 'Completed']
const userStatuses = ['To Do', 'In Progress', 'Completed']
const developerTransitions = {
  Backlog: ['Backlog', 'To Do'],
  'To Do': ['To Do', 'In Progress'],
  'In Progress': ['In Progress', 'Code Review', 'Rework'],
  'Code Review': ['Code Review', 'Ready for QA', 'Rework'],
  'Ready for QA': ['Ready for QA', 'Done', 'Rework'],
  Done: ['Done'],
  Rework: ['Rework', 'In Progress'],
  Completed: ['Completed', 'Done'],
}
const assignableRoles = ['user', 'developer']

function validateTaskPayload(payload, { creating = false } = {}) {
  if (creating && (!payload.title || !payload.description || !payload.project || !payload.assignedTo || !payload.dueDate)) return 'Title, description, project, assigned user, and due date are required'
  if (payload.title !== undefined && (typeof payload.title !== 'string' || payload.title.length < 1 || payload.title.length > 200)) return 'Title must be between 1 and 200 characters'
  if (payload.description !== undefined && (typeof payload.description !== 'string' || payload.description.length < 1 || payload.description.length > 5000)) return 'Description must be between 1 and 5,000 characters'
  if (payload.project !== undefined && (typeof payload.project !== 'string' || payload.project.length < 1 || payload.project.length > 160)) return 'Project must be between 1 and 160 characters'
  if (payload.priority !== undefined && !priorities.includes(payload.priority)) return 'Priority is invalid'
  if (payload.qaRequired !== undefined && typeof payload.qaRequired !== 'boolean') return 'QA required must be a boolean'
  if (payload.status !== undefined && !statuses.includes(payload.status)) return 'Status is invalid'
  if (payload.dueDate !== undefined && (Number.isNaN(Date.parse(payload.dueDate)) || typeof payload.dueDate !== 'string')) return 'Due date is invalid'
  if (payload.estimatedEffortHours !== undefined && (typeof payload.estimatedEffortHours !== 'number' || !Number.isFinite(payload.estimatedEffortHours) || payload.estimatedEffortHours < 0 || payload.estimatedEffortHours > 10000)) return 'Estimated effort must be a number between 0 and 10,000 hours'
  for (const link of ['branchLink', 'pullRequestLink', 'commitLink']) if (payload[link] !== undefined && payload[link] && (typeof payload[link] !== 'string' || payload[link].length > 500 || !/^https?:\/\//i.test(payload[link]))) return `${link} must be a valid http(s) URL`
  if (payload.subtasks !== undefined && (!Array.isArray(payload.subtasks) || payload.subtasks.some((subtask) => !subtask || typeof subtask.title !== 'string' || !subtask.title.trim() || subtask.title.trim().length > 200 || (subtask.description !== undefined && typeof subtask.description !== 'string') || (subtask.estimatedEffortHours !== undefined && (typeof subtask.estimatedEffortHours !== 'number' || !Number.isFinite(subtask.estimatedEffortHours) || subtask.estimatedEffortHours < 0 || subtask.estimatedEffortHours > 10000)) || (subtask.status !== undefined && !userStatuses.includes(subtask.status)) || (subtask.assignedTo !== undefined && !mongoose.isValidObjectId(subtask.assignedTo))))) return 'Subtasks contain invalid data'
  return null
}

async function validateSubtaskAssignees(subtasks) {
  const assigneeIds = (subtasks || []).map((subtask) => subtask.assignedTo).filter(Boolean)
  if (!assigneeIds.length) return null
  const validUsers = await User.find({ _id: { $in: assigneeIds }, role: { $in: assignableRoles } }).select('_id').lean()
  return validUsers.length === new Set(assigneeIds.map((id) => id.toString())).size ? null : 'One or more subtask assignees were not found'
}

async function writeActivity(task, actor, type, details) {
  await ActivityLog.create({ task: task._id, actor: actor._id, type, details })
}

function taskPopulate(query) {
  return query.populate('assignedTo', 'name email role').populate('createdBy', 'name email role').populate('comments.author', 'name email role').populate('blockers.createdBy', 'name email role').populate('workLogs.loggedBy', 'name email role')
}

async function listTasks(req, res) {
  const tasks = await taskPopulate(Task.find(scopedFilter(req.user)).sort({ createdAt: -1 })).lean()
  return res.json({ tasks })
}

async function getTask(req, res) {
  const filter = taskQuery(req.params.id, req.user)
  if (!filter) return res.status(400).json({ message: 'Invalid task id' })
  const task = await taskPopulate(Task.findOne(filter)).lean()
  if (!task) return res.status(404).json({ message: 'Task not found' })
  return res.json({ task })
}

async function createTask(req, res) {
  const payload = taskPayload(req.body || {})
  const validationError = validateTaskPayload(payload, { creating: true })
  if (validationError) return res.status(400).json({ message: validationError })
  if (payload.qaRequired && ['Done', 'Completed'].includes(payload.status)) return res.status(409).json({ message: 'QA-required tasks cannot start as Done before QA checks pass' })
  if (!mongoose.isValidObjectId(payload.assignedTo)) return res.status(400).json({ message: 'Assigned user is invalid' })
  const assignee = await User.findOne({ _id: payload.assignedTo, role: { $in: assignableRoles } }).select('_id')
  if (!assignee) return res.status(400).json({ message: 'Assigned user was not found' })
  const subtaskAssigneeError = await validateSubtaskAssignees(payload.subtasks)
  if (subtaskAssigneeError) return res.status(400).json({ message: subtaskAssigneeError })

  const task = await Task.create({ ...payload, createdBy: req.user._id })
  await writeActivity(task, req.user, 'created', `Created task and assigned it to ${payload.assignedTo}`)
  const populatedTask = await taskPopulate(Task.findById(task._id)).lean()
  return res.status(201).json({ task: populatedTask })
}

async function updateTask(req, res) {
  const filter = taskQuery(req.params.id, req.user)
  if (!filter) return res.status(400).json({ message: 'Invalid task id' })
  const task = await Task.findOne(filter)
  if (!task) return res.status(404).json({ message: 'Task not found' })

  const body = req.body || {}
  if (req.user.role === 'user') {
    if (Object.keys(body).some((key) => key !== 'status') || !userStatuses.includes(body.status)) return res.status(403).json({ message: 'Users can only update the status of their assigned tasks' })
    const previousStatus = task.status
    task.status = body.status
    await task.save()
    if (previousStatus !== task.status) await writeActivity(task, req.user, 'status_changed', `Changed status from ${previousStatus} to ${task.status}`)
  } else if (req.user.role === 'developer') {
    if (Object.keys(body).some((key) => key !== 'status') || !statuses.includes(body.status) || !developerTransitions[task.status]?.includes(body.status)) return res.status(403).json({ message: 'Developers can only update the development status of their assigned tasks through the permitted workflow' })
    if (task.qaRequired && ['Done', 'Completed'].includes(body.status)) {
      const qaReadiness = await getTaskQaReadiness(task)
      if (!qaReadiness.ready) return res.status(409).json({ message: 'QA-required task cannot be marked Done until required tests pass and blocking bugs are resolved', qaReadiness })
    }
    const previousStatus = task.status
    task.status = body.status
    await task.save()
    if (previousStatus !== task.status) await writeActivity(task, req.user, 'status_changed', `Changed status from ${previousStatus} to ${task.status}`)
  } else {
    const previousAssignee = task.assignedTo.toString()
    const previousStatus = task.status
    const changes = taskPayload(body)
    const validationError = validateTaskPayload(changes)
    if (validationError) return res.status(400).json({ message: validationError })
    Object.keys(changes).forEach((key) => { if (changes[key] !== undefined) task[key] = changes[key] })
    if (task.assignedTo && !mongoose.isValidObjectId(task.assignedTo)) return res.status(400).json({ message: 'Assigned user is invalid' })
    if (task.assignedTo) {
      const assignee = await User.findOne({ _id: task.assignedTo, role: { $in: assignableRoles } }).select('_id')
      if (!assignee) return res.status(400).json({ message: 'Assigned user was not found' })
    }
    const subtaskAssigneeError = await validateSubtaskAssignees(task.subtasks)
    if (subtaskAssigneeError) return res.status(400).json({ message: subtaskAssigneeError })
    if (task.qaRequired && ['Done', 'Completed'].includes(task.status)) {
      const qaReadiness = await getTaskQaReadiness(task)
      if (!qaReadiness.ready) return res.status(409).json({ message: 'QA-required task cannot be marked Done until required tests pass and blocking bugs are resolved', qaReadiness })
    }
    await task.save()
    if (previousAssignee !== task.assignedTo.toString()) await writeActivity(task, req.user, 'reassigned', 'Changed the task assignment')
    if (previousStatus !== task.status) await writeActivity(task, req.user, 'status_changed', `Changed status from ${previousStatus} to ${task.status}`)
    if (previousAssignee === task.assignedTo.toString() && previousStatus === task.status) await writeActivity(task, req.user, 'updated', 'Updated task details')
  }

  const populatedTask = await taskPopulate(Task.findById(task._id)).lean()
  return res.json({ task: populatedTask })
}

async function deleteTask(req, res) {
  const filter = taskQuery(req.params.id, req.user)
  if (!filter) return res.status(400).json({ message: 'Invalid task id' })
  const task = await Task.findOneAndDelete(filter)
  if (!task) return res.status(404).json({ message: 'Task not found' })
  await writeActivity(task, req.user, 'deleted', 'Deleted the task')
  return res.json({ message: 'Task deleted' })
}

async function listActivity(req, res) {
  const tasks = await Task.find(scopedFilter(req.user)).select('_id').lean()
  const taskIds = tasks.map((task) => task._id)
  const activities = await ActivityLog.find({ task: { $in: taskIds } }).populate('actor', 'name email role').populate('task', 'title').sort({ createdAt: -1 }).limit(100).lean()
  return res.json({ activities })
}

async function taskActivity(req, res) {
  const filter = taskQuery(req.params.id, req.user)
  if (!filter) return res.status(400).json({ message: 'Invalid task id' })
  const task = await Task.findOne(filter).select('_id')
  if (!task) return res.status(404).json({ message: 'Task not found' })
  const activities = await ActivityLog.find({ task: task._id }).populate('actor', 'name email role').sort({ createdAt: -1 }).lean()
  return res.json({ activities })
}

async function findPermittedTask(taskId, user) {
  const filter = taskQuery(taskId, user)
  if (!filter) return null
  return Task.findOne(filter)
}

async function addComment(req, res) {
  const task = await findPermittedTask(req.params.id, req.user)
  if (!task) return res.status(404).json({ message: 'Task not found' })
  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : ''
  if (!body || body.length > 2000) return res.status(400).json({ message: 'Comment must be between 1 and 2,000 characters' })
  task.comments.push({ body, author: req.user._id })
  await task.save()
  await writeActivity(task, req.user, 'comment_added', 'Added a task comment')
  return res.status(201).json({ task: await taskPopulate(Task.findById(task._id)).lean() })
}

async function addBlocker(req, res) {
  if (!['manager', 'developer'].includes(req.user.role)) return res.status(403).json({ message: 'Only Managers and Developers can add blockers' })
  const task = await findPermittedTask(req.params.id, req.user)
  if (!task) return res.status(404).json({ message: 'Task not found' })
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : ''
  if (!description || description.length > 1000) return res.status(400).json({ message: 'Blocker description must be between 1 and 1,000 characters' })
  task.blockers.push({ description, createdBy: req.user._id })
  await task.save()
  await writeActivity(task, req.user, 'blocker_added', 'Added a task blocker')
  return res.status(201).json({ task: await taskPopulate(Task.findById(task._id)).lean() })
}

async function updateBlocker(req, res) {
  if (!['manager', 'developer'].includes(req.user.role)) return res.status(403).json({ message: 'Only Managers and Developers can update blockers' })
  const task = await findPermittedTask(req.params.id, req.user)
  if (!task) return res.status(404).json({ message: 'Task not found' })
  const blocker = task.blockers.id(req.params.blockerId)
  if (!blocker) return res.status(404).json({ message: 'Blocker not found' })
  if (!['Open', 'Resolved'].includes(req.body?.status)) return res.status(400).json({ message: 'Blocker status must be Open or Resolved' })
  blocker.status = req.body.status
  blocker.resolvedAt = req.body.status === 'Resolved' ? new Date() : undefined
  await task.save()
  await writeActivity(task, req.user, 'updated', `${req.body.status === 'Resolved' ? 'Resolved' : 'Reopened'} a task blocker`)
  return res.json({ task: await taskPopulate(Task.findById(task._id)).lean() })
}

async function addWorkLog(req, res) {
  const task = await findPermittedTask(req.params.id, req.user)
  if (!task || !['manager', 'developer'].includes(req.user.role)) return res.status(404).json({ message: 'Task not found' })
  if (req.user.role === 'developer' && task.assignedTo.toString() !== req.user._id.toString()) return res.status(403).json({ message: 'Developers can log work only on their assigned tasks' })
  const hours = Number(req.body?.hours)
  const note = typeof req.body?.note === 'string' ? req.body.note.trim() : ''
  if (!Number.isFinite(hours) || hours <= 0 || hours > 24 || note.length > 1000) return res.status(400).json({ message: 'Work log hours must be between 0 and 24 and note must be 1,000 characters or fewer' })
  task.workLogs.push({ hours, note, loggedBy: req.user._id })
  await task.save()
  await writeActivity(task, req.user, 'work_logged', `Logged ${hours} hours of work`)
  return res.status(201).json({ task: await taskPopulate(Task.findById(task._id)).lean() })
}

async function updateLinks(req, res) {
  const task = await findPermittedTask(req.params.id, req.user)
  if (!task) return res.status(404).json({ message: 'Task not found' })
  if (req.user.role === 'user') return res.status(403).json({ message: 'Users cannot update development links' })
  if (req.user.role === 'developer' && task.assignedTo.toString() !== req.user._id.toString()) return res.status(403).json({ message: 'Developers can update links only on their assigned tasks' })
  const links = ['branchLink', 'pullRequestLink', 'commitLink']
  for (const link of links) {
    if (req.body?.[link] !== undefined && req.body[link] !== '' && (typeof req.body[link] !== 'string' || !/^https?:\/\//i.test(req.body[link]) || req.body[link].length > 500)) return res.status(400).json({ message: `${link} must be a valid http(s) URL` })
    if (req.body?.[link] !== undefined) task[link] = req.body[link].trim()
  }
  await task.save()
  await writeActivity(task, req.user, 'links_updated', 'Updated development links')
  return res.json({ task: await taskPopulate(Task.findById(task._id)).lean() })
}

module.exports = { listTasks, getTask, createTask, updateTask, deleteTask, listActivity, taskActivity, addComment, addBlocker, updateBlocker, addWorkLog, updateLinks }
