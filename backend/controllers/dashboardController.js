const mongoose = require('mongoose')
const Bug = require('../models/Bug')
const Project = require('../models/Project')
const Sprint = require('../models/Sprint')
const Task = require('../models/Task')
const TestCase = require('../models/TestCase')
const TestExecution = require('../models/TestExecution')

const completedStatuses = ['Done', 'Completed']
const taskStatuses = ['Backlog', 'To Do', 'In Progress', 'Code Review', 'Ready for QA', 'Done', 'Rework', 'Completed']

function idString(value) { return value?._id?.toString() || value?.toString() || '' }
function isCompleted(task) { return completedStatuses.includes(task.status) }
function isOverdue(task) { return task.dueDate && !isCompleted(task) && new Date(task.dueDate) < new Date() }

function statusCounts(items, key = 'status', statuses = taskStatuses) {
  return statuses.map((status) => ({ name: status, value: items.filter((item) => item[key] === status).length }))
}

async function latestExecutions(testCaseIds) {
  if (!testCaseIds.length) return new Map()
  const executions = await TestExecution.find({ testCase: { $in: testCaseIds } }).sort({ createdAt: -1, executionDate: -1 }).lean()
  const latest = new Map()
  executions.forEach((execution) => { if (!latest.has(idString(execution.testCase))) latest.set(idString(execution.testCase), execution) })
  return latest
}

function scopedTestCaseFilter(user, taskIds) {
  if (user.role === 'manager') return { createdBy: user._id }
  if (user.role === 'qa_tester') return { assignedTester: user._id }
  return { relatedTask: { $in: taskIds } }
}

async function getDashboard(req, res) {
  const { project: projectId, sprint: sprintId } = req.query
  if (projectId && !mongoose.isValidObjectId(projectId)) return res.status(400).json({ message: 'Project filter is invalid' })
  if (sprintId && !mongoose.isValidObjectId(sprintId)) return res.status(400).json({ message: 'Sprint filter is invalid' })

  const user = req.user
  const taskFilter = user.role === 'manager' ? { createdBy: user._id } : { assignedTo: user._id }
  let tasks = user.role === 'qa_tester' ? [] : await Task.find(taskFilter).populate('assignedTo', 'name email role').sort({ createdAt: -1 }).lean()
  let testCases = await TestCase.find(scopedTestCaseFilter(user, tasks.map((task) => task._id))).populate('project', 'projectId name status').populate('requirement', 'requirementId title').populate('relatedTask', 'title status project').sort({ createdAt: -1 }).lean()

  if (user.role === 'qa_tester') {
    const relatedTaskIds = testCases.map((testCase) => testCase.relatedTask?._id).filter(Boolean)
    tasks = relatedTaskIds.length ? await Task.find({ _id: { $in: relatedTaskIds } }).populate('assignedTo', 'name email role').sort({ createdAt: -1 }).lean() : []
  }

  const taskIds = tasks.map((task) => task._id)
  const requirementIds = testCases.map((testCase) => testCase.requirement?._id).filter(Boolean)
  const projectIds = [...new Set(testCases.map((testCase) => idString(testCase.project)).concat(tasks.map((task) => idString(task.project)).filter(Boolean)))]
  const taskProjectNames = [...new Set(tasks.map((task) => task.project).filter(Boolean))]
  const projectQuery = user.role === 'manager'
    ? { owner: user._id }
    : { $or: [{ _id: { $in: projectIds.filter((id) => mongoose.isValidObjectId(id)) } }, { name: { $in: taskProjectNames } }] }
  const projectRecords = await Project.find(projectQuery).select('projectId name status owner').lean()

  let accessibleSprints = user.role === 'manager'
    ? await Sprint.find({ createdBy: user._id }).select('sprintId goal project status startDate endDate tasks requirements').lean()
    : await Sprint.find({ $or: [{ tasks: { $in: taskIds } }, { requirements: { $in: requirementIds } }] }).select('sprintId goal project status startDate endDate tasks requirements').lean()
  if (projectId) accessibleSprints = accessibleSprints.filter((sprint) => idString(sprint.project) === projectId)
  if (sprintId) {
    const selected = accessibleSprints.find((sprint) => idString(sprint._id) === sprintId)
    if (!selected) return res.status(403).json({ message: 'You do not have access to the selected sprint' })
    tasks = tasks.filter((task) => selected.tasks.some((taskId) => idString(taskId) === idString(task._id)))
    testCases = testCases.filter((testCase) => selected.tasks.some((taskId) => idString(taskId) === idString(testCase.relatedTask)) || selected.requirements.some((requirement) => idString(requirement) === idString(testCase.requirement)))
  }
  if (projectId) {
    const project = projectRecords.find((item) => idString(item._id) === projectId)
    if (!project) return res.status(403).json({ message: 'You do not have access to the selected project' })
    tasks = tasks.filter((task) => task.project?.trim().toLowerCase() === project.name.trim().toLowerCase())
    testCases = testCases.filter((testCase) => idString(testCase.project) === projectId)
  }

  const filteredTaskIds = tasks.map((task) => task._id)
  const filteredTestCaseIds = testCases.map((testCase) => testCase._id)
  const filteredRequirementIds = testCases.map((testCase) => testCase.requirement?._id).filter(Boolean)
  const bugFilter = user.role === 'developer'
    ? { assignedDeveloper: user._id }
    : { $or: [{ testCase: { $in: filteredTestCaseIds } }, { relatedTask: { $in: filteredTaskIds } }, { requirement: { $in: filteredRequirementIds } }] }
  const bugs = (filteredTestCaseIds.length || filteredTaskIds.length || filteredRequirementIds.length || user.role === 'developer') ? await Bug.find(bugFilter).populate('relatedTask', 'title').sort({ createdAt: -1 }).lean() : []
  const latest = await latestExecutions(filteredTestCaseIds)
  const qaResults = filteredTestCaseIds.map((testCaseId) => latest.get(idString(testCaseId))?.status || 'Not Run')
  const qaCounts = ['Not Run', 'Pass', 'Fail', 'Blocked'].map((status) => ({ name: status, value: qaResults.filter((result) => result === status).length }))
  const failedTests = testCases.filter((testCase) => ['Fail', 'Blocked'].includes(latest.get(idString(testCase._id))?.status)).map((testCase) => ({ id: testCase._id, title: testCase.title, testCaseId: testCase.testCaseId, status: latest.get(idString(testCase._id)).status, projectName: testCase.project?.name || '' }))
  const pendingRetests = bugs.filter((bug) => ['Fixed', 'Ready for Retest'].includes(bug.status))
  const openBugs = bugs.filter((bug) => ['Open', 'Reopened'].includes(bug.status))
  const blockers = tasks.flatMap((task) => (task.blockers || []).filter((blocker) => blocker.status === 'Open').map((blocker) => ({ id: blocker._id, taskId: task._id, taskTitle: task.title, description: blocker.description, createdAt: blocker.createdAt })))
  const overdueTasks = tasks.filter(isOverdue)
  const workloads = [...tasks.reduce((result, task) => {
    const assignee = task.assignedTo
    const key = idString(assignee) || 'unassigned'
    const current = result.get(key) || { id: key, name: assignee?.name || 'Unassigned', total: 0, completed: 0, pending: 0, effort: 0 }
    current.total += 1
    current.completed += isCompleted(task) ? 1 : 0
    current.pending += isCompleted(task) ? 0 : 1
    current.effort += Number(task.estimatedEffortHours) || 0
    result.set(key, current)
    return result
  }, new Map()).values()]
  const projectProgress = projectRecords.filter((project) => !projectId || idString(project._id) === projectId).map((project) => {
    const linkedTasks = tasks.filter((task) => task.project?.trim().toLowerCase() === project.name.trim().toLowerCase())
    const completed = linkedTasks.filter(isCompleted).length
    return { id: project._id, name: project.name, total: linkedTasks.length, completed, progress: linkedTasks.length ? Math.round((completed / linkedTasks.length) * 100) : 0 }
  })
  const sprintProgress = accessibleSprints.filter((sprint) => !sprintId || idString(sprint._id) === sprintId).map((sprint) => {
    const sprintTasks = tasks.filter((task) => sprint.tasks.some((taskId) => idString(taskId) === idString(task._id)))
    const completed = sprintTasks.filter(isCompleted).length
    return { id: sprint._id, sprintId: sprint.sprintId, goal: sprint.goal, status: sprint.status, total: sprintTasks.length, completed, progress: sprintTasks.length ? Math.round((completed / sprintTasks.length) * 100) : 0 }
  })

  const completedTasks = tasks.filter(isCompleted).length
  const response = {
    role: user.role,
    filters: { projects: projectRecords.map((project) => ({ id: project._id, projectId: project.projectId, name: project.name })), sprints: accessibleSprints.map((sprint) => ({ id: sprint._id, sprintId: sprint.sprintId, goal: sprint.goal, project: sprint.project })) },
    stats: { totalTasks: tasks.length, completedTasks, pendingTasks: tasks.length - completedTasks, overdueTasks: overdueTasks.length, blockers: blockers.length, projects: projectProgress.length, sprints: sprintProgress.length, totalTests: filteredTestCaseIds.length, passedTests: qaCounts.find((item) => item.name === 'Pass').value, failedTests: failedTests.length, blockedTests: qaCounts.find((item) => item.name === 'Blocked').value, openBugs: openBugs.length, pendingRetests: pendingRetests.length },
    charts: { taskStatus: statusCounts(tasks), sprintProgress, qaResults: qaCounts },
    recentTasks: tasks.slice(0, 8),
    overdueTasks: overdueTasks.slice(0, 8),
    blockers: blockers.slice(0, 8),
    workload: workloads,
    failedTests: failedTests.slice(0, 8),
    openBugs: openBugs.slice(0, 8),
    pendingRetests: pendingRetests.slice(0, 8),
    projects: projectProgress,
    sprints: sprintProgress,
  }
  return res.json(response)
}

module.exports = { getDashboard }
