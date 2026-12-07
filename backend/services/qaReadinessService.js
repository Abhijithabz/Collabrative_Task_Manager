const Project = require('../models/Project')
const Sprint = require('../models/Sprint')
const Task = require('../models/Task')
const TestCase = require('../models/TestCase')
const TestExecution = require('../models/TestExecution')
const Bug = require('../models/Bug')

const completedTaskStatuses = ['Done', 'Completed']
const unresolvedBugStatuses = ['Open', 'Assigned', 'In Progress', 'Fixed', 'Ready for Retest', 'Reopened']

function idString(value) { return value?._id?.toString() || value?.toString() || '' }

async function latestExecutions(testCaseIds) {
  if (!testCaseIds.length) return new Map()
  const executions = await TestExecution.find({ testCase: { $in: testCaseIds } }).sort({ createdAt: -1, executionDate: -1 }).lean()
  const latest = new Map()
  executions.forEach((execution) => {
    const key = idString(execution.testCase)
    if (!latest.has(key)) latest.set(key, execution)
  })
  return latest
}

function testCaseResult(testCase, latest) {
  const execution = latest.get(idString(testCase))
  return { testCase, latestExecution: execution || null }
}

async function getTaskQaReadiness(task) {
  const testCases = await TestCase.find({ relatedTask: task._id, requiredForQa: { $ne: false } }).select('testCaseId title').lean()
  const latest = await latestExecutions(testCases.map((testCase) => testCase._id))
  const testResults = testCases.map((testCase) => testCaseResult(testCase, latest))
  const pendingTests = testResults.filter((result) => !result.latestExecution || result.latestExecution.status === 'Not Run')
  const failedBlockedTests = testResults.filter((result) => ['Fail', 'Blocked'].includes(result.latestExecution?.status))
  const bugs = await Bug.find({ relatedTask: task._id, status: { $in: unresolvedBugStatuses } }).select('bugId summary status severity priority').lean()
  return {
    ready: testCases.length > 0 && pendingTests.length === 0 && failedBlockedTests.length === 0 && bugs.length === 0,
    requiredTestCases: testResults,
    pendingTests,
    failedBlockedTests,
    blockingBugs: bugs,
  }
}

async function getReleaseReadiness({ projectId, sprintId }) {
  const project = await Project.findById(projectId).select('_id projectId name owner').lean()
  if (!project) return { error: 'Project not found', status: 404 }

  let sprint = null
  if (sprintId) {
    sprint = await Sprint.findOne({ _id: sprintId, project: project._id }).select('_id sprintId goal project requirements tasks status').lean()
    if (!sprint) return { error: 'Sprint not found or does not belong to the project', status: 404 }
  }

  const taskFilter = { project: project.name, createdBy: project.owner }
  if (sprint) taskFilter._id = { $in: sprint.tasks }
  const tasks = await Task.find(taskFilter).select('title status qaRequired assignedTo dueDate').populate('assignedTo', 'name email role').lean()
  const taskIds = tasks.map((task) => task._id)
  const requirementIds = sprint ? sprint.requirements : []
  const testCaseFilter = { project: project._id, requiredForQa: { $ne: false } }
  if (sprint) testCaseFilter.$or = [{ relatedTask: { $in: taskIds } }, { requirement: { $in: requirementIds } }]
  const testCases = await TestCase.find(testCaseFilter).select('testCaseId title relatedTask requirement').populate('relatedTask', 'title status').populate('requirement', 'requirementId title').lean()
  const latest = await latestExecutions(testCases.map((testCase) => testCase._id))
  const testResults = testCases.map((testCase) => testCaseResult(testCase, latest))
  const pendingTests = testResults.filter((result) => !result.latestExecution || result.latestExecution.status === 'Not Run')
  const failedBlockedTests = testResults.filter((result) => ['Fail', 'Blocked'].includes(result.latestExecution?.status))

  const bugFilter = { status: { $in: unresolvedBugStatuses }, $or: [{ testCase: { $in: testCases.map((testCase) => testCase._id) } }, { relatedTask: { $in: taskIds } }, { requirement: { $in: requirementIds } }] }
  const blockingBugs = await Bug.find(bugFilter).select('bugId summary status severity priority relatedTask testCase requirement').lean()
  const openReopenedBugs = blockingBugs.filter((bug) => ['Open', 'Reopened'].includes(bug.status))
  const qaTasks = tasks.filter((task) => task.qaRequired)
  const pendingQaTasks = qaTasks.filter((task) => !completedTaskStatuses.includes(task.status))
  const qaTaskIdsWithTests = new Set(testCases.map((testCase) => idString(testCase.relatedTask)).filter(Boolean))
  const qaTasksWithoutTests = qaTasks.filter((task) => !qaTaskIdsWithTests.has(idString(task)))
  const unfinishedSprintTasks = sprint ? tasks.filter((task) => !completedTaskStatuses.includes(task.status)) : []
  const qaChecksComplete = pendingQaTasks.length === 0 && qaTasksWithoutTests.length === 0 && pendingTests.length === 0 && failedBlockedTests.length === 0 && blockingBugs.length === 0
  return {
    project: { id: project._id, projectId: project.projectId, name: project.name },
    sprint: sprint ? { id: sprint._id, sprintId: sprint.sprintId, goal: sprint.goal, status: sprint.status } : null,
    ready: qaChecksComplete && unfinishedSprintTasks.length === 0,
    qaChecksComplete,
    counts: { tasks: tasks.length, qaRequiredTasks: qaTasks.length, pendingQaTasks: pendingQaTasks.length, requiredTests: testCases.length, pendingTests: pendingTests.length, failedBlockedTests: failedBlockedTests.length, openReopenedBugs: openReopenedBugs.length, blockingBugs: blockingBugs.length, unfinishedSprintTasks: unfinishedSprintTasks.length },
    pendingQaTasks,
    qaTasksWithoutTests,
    pendingTests,
    failedBlockedTests,
    openReopenedBugs,
    blockingBugs,
    unfinishedSprintTasks,
  }
}

module.exports = { getReleaseReadiness, getTaskQaReadiness }
