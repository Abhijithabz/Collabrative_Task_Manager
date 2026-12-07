const mongoose = require('mongoose')
const Bug = require('../models/Bug')
const Project = require('../models/Project')
const Requirement = require('../models/Requirement')
const Sprint = require('../models/Sprint')
const Task = require('../models/Task')
const TestCase = require('../models/TestCase')
const TestExecution = require('../models/TestExecution')

const completedStatuses = ['Done', 'Completed']
const testStatusNames = ['Not Run', 'Pass', 'Fail', 'Blocked']
const bugStatusNames = ['Open', 'Assigned', 'In Progress', 'Fixed', 'Ready for Retest', 'Reopened', 'Closed']

function idString(value) {
  return value?._id?.toString() || value?.toString() || ''
}

function isCompleted(task) {
  return completedStatuses.includes(task.status)
}

function isOverdue(task) {
  return Boolean(task.dueDate && !isCompleted(task) && new Date(task.dueDate) < new Date())
}

function parseDate(value, endOfDay = false) {
  if (!value) return null
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { error: 'Dates must use YYYY-MM-DD format' }
  const date = new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`)
  return Number.isNaN(date.getTime()) ? { error: 'Date range contains an invalid date' } : date
}

function countByName(items, names, getName) {
  return names.map((name) => ({ name, value: items.filter((item) => getName(item) === name).length }))
}

async function latestExecutions(testCaseIds) {
  if (!testCaseIds.length) return new Map()
  const executions = await TestExecution.find({ testCase: { $in: testCaseIds } }).sort({ executionDate: -1, createdAt: -1 }).lean()
  const latest = new Map()
  executions.forEach((execution) => {
    const key = idString(execution.testCase)
    if (!latest.has(key)) latest.set(key, execution)
  })
  return latest
}

function taskCategory(task) {
  if (isCompleted(task)) return 'Completed'
  if (task.status === 'In Progress') return 'In Progress'
  return 'Pending'
}

function projectTaskStats(project, tasks) {
  const projectName = project.name.trim().toLowerCase()
  const linkedTasks = tasks.filter((task) => task.project?.trim().toLowerCase() === projectName)
  const completed = linkedTasks.filter(isCompleted).length
  const inProgress = linkedTasks.filter((task) => task.status === 'In Progress').length
  const overdue = linkedTasks.filter(isOverdue).length
  return {
    id: project._id,
    projectId: project.projectId,
    name: project.name,
    status: project.status,
    total: linkedTasks.length,
    completed,
    inProgress,
    pending: linkedTasks.length - completed - inProgress,
    overdue,
    progress: linkedTasks.length ? Math.round((completed / linkedTasks.length) * 100) : 0,
  }
}

async function getReports(req, res) {
  const { project: projectId, sprint: sprintId, from, to } = req.query
  if (projectId && !mongoose.isValidObjectId(projectId)) return res.status(400).json({ message: 'Project filter is invalid' })
  if (sprintId && !mongoose.isValidObjectId(sprintId)) return res.status(400).json({ message: 'Sprint filter is invalid' })

  const fromDate = parseDate(from)
  const toDate = parseDate(to, true)
  if (fromDate?.error || toDate?.error) return res.status(400).json({ message: fromDate?.error || toDate?.error })
  if (fromDate && toDate && fromDate > toDate) return res.status(400).json({ message: 'The start date must be on or before the end date' })

  const managerId = req.user._id
  const ownedProjects = await Project.find({ owner: managerId }).sort({ createdAt: -1 }).lean()
  if (projectId && !ownedProjects.some((project) => idString(project._id) === projectId)) return res.status(403).json({ message: 'You do not have access to the selected project' })

  let selectedSprint = null
  if (sprintId) {
    selectedSprint = await Sprint.findOne({ _id: sprintId, createdBy: managerId }).lean()
    if (!selectedSprint) return res.status(403).json({ message: 'You do not have access to the selected sprint' })
    if (projectId && idString(selectedSprint.project) !== projectId) return res.status(400).json({ message: 'The selected sprint does not belong to the selected project' })
  }

  const scopedProjectIds = projectId
    ? [projectId]
    : selectedSprint
      ? [idString(selectedSprint.project)]
      : ownedProjects.map((project) => project._id)
  const projects = ownedProjects.filter((project) => scopedProjectIds.some((id) => idString(id) === idString(project._id)))
  const projectNames = projects.map((project) => project.name)

  const dateFilter = {}
  if (fromDate || toDate) dateFilter.createdAt = { ...(fromDate ? { $gte: fromDate } : {}), ...(toDate ? { $lte: toDate } : {}) }
  const taskQuery = { createdBy: managerId, project: { $in: projectNames }, ...dateFilter }
  let tasks = await Task.find(taskQuery).populate('assignedTo', 'name email role').sort({ createdAt: -1 }).lean()
  if (selectedSprint) {
    const sprintTaskIds = new Set(selectedSprint.tasks.map((taskId) => idString(taskId)))
    tasks = tasks.filter((task) => sprintTaskIds.has(idString(task._id)))
  }

  const projectIdValues = projects.map((project) => project._id)
  const requirementQuery = { project: { $in: projectIdValues }, createdBy: managerId }
  const testCaseQuery = { project: { $in: projectIdValues }, createdBy: managerId, ...dateFilter }
  const [requirements, testCases, sprints] = await Promise.all([
    Requirement.find(requirementQuery).select('_id project').lean(),
    TestCase.find(testCaseQuery).select('_id testCaseId title project').lean(),
    Sprint.find({ createdBy: managerId, project: { $in: projectIdValues } }).sort({ startDate: -1 }).lean(),
  ])

  const taskIds = tasks.map((task) => task._id)
  const requirementIds = requirements.map((requirement) => requirement._id)
  const testCaseIds = testCases.map((testCase) => testCase._id)
  const bugReferences = []
  if (taskIds.length) bugReferences.push({ relatedTask: { $in: taskIds } })
  if (requirementIds.length) bugReferences.push({ requirement: { $in: requirementIds } })
  if (testCaseIds.length) bugReferences.push({ testCase: { $in: testCaseIds } })
  const bugs = bugReferences.length ? await Bug.find({ $or: bugReferences, ...dateFilter }).lean() : []
  const latest = await latestExecutions(testCaseIds)

  const completed = tasks.filter(isCompleted).length
  const inProgress = tasks.filter((task) => task.status === 'In Progress').length
  const overdue = tasks.filter(isOverdue).length
  const pending = tasks.length - completed - inProgress
  const totalEffortHours = tasks.reduce((total, task) => total + (Number(task.estimatedEffortHours) || 0), 0)
  const projectProgress = projects.map((project) => projectTaskStats(project, tasks))
  const taskStatus = [
    { name: 'Completed', value: completed },
    { name: 'In Progress', value: inProgress },
    { name: 'Pending', value: pending },
    { name: 'Overdue', value: overdue },
  ]

  const workload = [...tasks.reduce((result, task) => {
    const assignee = task.assignedTo
    const key = idString(assignee) || 'unassigned'
    const current = result.get(key) || { id: key, name: assignee?.name || 'Unassigned', email: assignee?.email || '', total: 0, completed: 0, pending: 0, inProgress: 0, overdue: 0, effortHours: 0 }
    current.total += 1
    current.completed += isCompleted(task) ? 1 : 0
    current.inProgress += task.status === 'In Progress' ? 1 : 0
    current.pending += taskCategory(task) === 'Pending' ? 1 : 0
    current.overdue += isOverdue(task) ? 1 : 0
    current.effortHours += Number(task.estimatedEffortHours) || 0
    result.set(key, current)
    return result
  }, new Map()).values()]

  const sprintReports = sprints
    .filter((sprint) => !selectedSprint || idString(sprint._id) === idString(selectedSprint._id))
    .map((sprint) => {
      const sprintTaskIds = new Set(sprint.tasks.map((taskId) => idString(taskId)))
      const sprintTasks = tasks.filter((task) => sprintTaskIds.has(idString(task._id)))
      const sprintCompleted = sprintTasks.filter(isCompleted).length
      return {
        id: sprint._id,
        sprintId: sprint.sprintId,
        goal: sprint.goal,
        status: sprint.status,
        startDate: sprint.startDate,
        endDate: sprint.endDate,
        total: sprintTasks.length,
        completed: sprintCompleted,
        pending: sprintTasks.length - sprintCompleted,
        progress: sprintTasks.length ? Math.round((sprintCompleted / sprintTasks.length) * 100) : 0,
        effortHours: sprintTasks.reduce((total, task) => total + (Number(task.estimatedEffortHours) || 0), 0),
      }
    })

  const qaResults = testCases.map((testCase) => latest.get(idString(testCase._id))?.status || 'Not Run')
  const qaStatus = countByName(qaResults, testStatusNames, (status) => status)
  const bugStatus = countByName(bugs, bugStatusNames, (bug) => bug.status)

  return res.json({
    filters: {
      projects: projects.map((project) => ({ id: project._id, projectId: project.projectId, name: project.name })),
      sprints: sprints.map((sprint) => ({ id: sprint._id, sprintId: sprint.sprintId, project: sprint.project })),
      dateRange: { from: from || '', to: to || '' },
    },
    stats: {
      projects: projectProgress.length,
      sprints: sprintReports.length,
      totalTasks: tasks.length,
      completedTasks: completed,
      pendingTasks: pending,
      inProgressTasks: inProgress,
      overdueTasks: overdue,
      totalEffortHours,
      developers: workload.length,
    },
    projects: projectProgress,
    taskStatus,
    workload,
    sprints: sprintReports,
    qa: {
      available: testCases.length > 0,
      total: testCases.length,
      status: qaStatus,
    },
    bugs: {
      available: true,
      total: bugs.length,
      status: bugStatus,
    },
  })
}

module.exports = { getReports }
