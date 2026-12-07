require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') })

const assert = require('node:assert/strict')
const bcrypt = require('bcryptjs')
const mongoose = require('mongoose')
const { after, before, test } = require('node:test')
const connectDB = require('../config/db')
const app = require('../server')
const ActivityLog = require('../models/ActivityLog')
const Bug = require('../models/Bug')
const Project = require('../models/Project')
const QaSignoff = require('../models/QaSignoff')
const Requirement = require('../models/Requirement')
const RequirementActivityLog = require('../models/RequirementActivityLog')
const Sprint = require('../models/Sprint')
const Task = require('../models/Task')
const TestCase = require('../models/TestCase')
const TestExecution = require('../models/TestExecution')
const User = require('../models/User')

let server
let baseUrl
let manager
let user
let developer
let qaTester
let createdTask
let developerTask
let createdTestCase
let createdBug
let createdProject
let createdRequirement
const requirementProjectIds = []
const requirementTaskIds = []
let createdSprint
const sprintProjectIds = []
const sprintRequirementIds = []
const sprintTaskIds = []
const sprintTestCaseIds = []
const testCaseProjectIds = []
const testCaseRequirementIds = []
const testCaseTaskIds = []
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
const managerEmail = `audit-manager-${suffix}@example.test`
const userEmail = `audit-user-${suffix}@example.test`
const developerEmail = `audit-developer-${suffix}@example.test`
const qaTesterEmail = `audit-qa-${suffix}@example.test`
const password = 'AuditPassword123!'

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  })
  const body = await response.json()
  return { response, body }
}

before(async () => {
  if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) throw new Error('MONGODB_URI and JWT_SECRET are required for API smoke tests')
  await connectDB()
  server = await new Promise((resolve) => {
    const instance = app.listen(0, () => resolve(instance))
  })
  baseUrl = `http://127.0.0.1:${server.address().port}`

  const privilegedSignup = await request('/api/auth/signup', { method: 'POST', body: JSON.stringify({ name: 'Blocked Manager', email: managerEmail, password, role: 'manager' }) })
  assert.equal(privilegedSignup.response.status, 403)
  await User.create({ name: 'Audit Manager', email: managerEmail, password: await bcrypt.hash(password, 12), role: 'manager' })
  const managerResponse = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: managerEmail, password }) })
  const userResponse = await request('/api/auth/signup', { method: 'POST', body: JSON.stringify({ name: 'Audit User', email: userEmail, password, role: 'user' }) })
  const developerResponse = await request('/api/auth/signup', { method: 'POST', body: JSON.stringify({ name: 'Audit Developer', email: developerEmail, password, role: 'user' }) })
  const qaTesterResponse = await request('/api/auth/signup', { method: 'POST', body: JSON.stringify({ name: 'Audit QA Tester', email: qaTesterEmail, password, role: 'user' }) })
  assert.equal(managerResponse.response.status, 200)
  assert.equal(userResponse.response.status, 201)
  assert.equal(developerResponse.response.status, 201)
  assert.equal(qaTesterResponse.response.status, 201)
  manager = managerResponse.body
  user = userResponse.body
  developer = developerResponse.body
  qaTester = qaTesterResponse.body
})

after(async () => {
  if (createdSprint?.sprint?._id) await Sprint.deleteOne({ _id: createdSprint.sprint._id })
  if (sprintRequirementIds.length) {
    await Requirement.deleteMany({ _id: { $in: sprintRequirementIds } })
    await RequirementActivityLog.deleteMany({ requirement: { $in: sprintRequirementIds } })
  }
  if (sprintTaskIds.length) {
    await ActivityLog.deleteMany({ task: { $in: sprintTaskIds } })
    await Task.deleteMany({ _id: { $in: sprintTaskIds } })
  }
  if (sprintTestCaseIds.length) {
    await TestExecution.deleteMany({ testCase: { $in: sprintTestCaseIds } })
    await TestCase.deleteMany({ _id: { $in: sprintTestCaseIds } })
  }
  if (sprintProjectIds.length) await Project.deleteMany({ _id: { $in: sprintProjectIds } })
  if (createdRequirement?.requirement?._id) {
    await RequirementActivityLog.deleteMany({ requirement: createdRequirement.requirement._id })
    await Requirement.deleteOne({ _id: createdRequirement.requirement._id })
  }
  if (requirementTaskIds.length) {
    await ActivityLog.deleteMany({ task: { $in: requirementTaskIds } })
    await Task.deleteMany({ _id: { $in: requirementTaskIds } })
  }
  if (requirementProjectIds.length) await Project.deleteMany({ _id: { $in: requirementProjectIds } })
  if (createdProject?.project?._id) await Project.deleteOne({ _id: createdProject.project._id })
  if (createdTask?.body?.task?._id) {
    await ActivityLog.deleteMany({ task: createdTask.body.task._id })
    await Task.deleteOne({ _id: createdTask.body.task._id })
  }
  if (developerTask?.body?.task?._id) {
    await ActivityLog.deleteMany({ task: developerTask.body.task._id })
    await Task.deleteOne({ _id: developerTask.body.task._id })
  }
  if (createdTestCase?.body?.testCase?._id) {
    await Bug.deleteMany({ testCase: createdTestCase.body.testCase._id })
    await TestExecution.deleteMany({ testCase: createdTestCase.body.testCase._id })
    await TestCase.deleteOne({ _id: createdTestCase.body.testCase._id })
  }
  if (testCaseTaskIds.length) {
    await ActivityLog.deleteMany({ task: { $in: testCaseTaskIds } })
    await Task.deleteMany({ _id: { $in: testCaseTaskIds } })
  }
  if (testCaseRequirementIds.length) await Requirement.deleteMany({ _id: { $in: testCaseRequirementIds } })
  if (testCaseProjectIds.length) await QaSignoff.deleteMany({ project: { $in: testCaseProjectIds } })
  if (testCaseProjectIds.length) await Project.deleteMany({ _id: { $in: testCaseProjectIds } })
  await User.deleteMany({ email: { $in: [managerEmail, userEmail, developerEmail, qaTesterEmail] } })
  if (server) await new Promise((resolve) => server.close(resolve))
  await mongoose.disconnect()
})

test('auth and task permissions are enforced at the API boundary', async () => {
  const unauthorized = await request('/api/tasks')
  assert.equal(unauthorized.response.status, 401)

  const createResponse = await request('/api/tasks', {
    method: 'POST',
    headers: { Authorization: `Bearer ${manager.token}` },
    body: JSON.stringify({
      title: 'Permission audit task',
      description: 'Temporary task used by the automated API smoke test.',
      project: 'Audit project',
      assignedTo: user.user.id,
      priority: 'High',
      dueDate: '2099-12-31',
      status: 'To Do',
    }),
  })
  assert.equal(createResponse.response.status, 201)
  createdTask = createResponse.body

  const managerTasks = await request('/api/tasks', { headers: { Authorization: `Bearer ${manager.token}` } })
  const userTasks = await request('/api/tasks', { headers: { Authorization: `Bearer ${user.token}` } })
  assert.equal(managerTasks.response.status, 200)
  assert.equal(userTasks.response.status, 200)
  assert.equal(managerTasks.body.tasks.some((task) => task._id === createdTask.task._id), true)
  assert.equal(userTasks.body.tasks.some((task) => task._id === createdTask.task._id), true)

  const forbiddenEdit = await request(`/api/tasks/${createdTask.task._id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${user.token}` },
    body: JSON.stringify({ title: 'Should be rejected' }),
  })
  assert.equal(forbiddenEdit.response.status, 403)

  const statusUpdate = await request(`/api/tasks/${createdTask.task._id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${user.token}` },
    body: JSON.stringify({ status: 'In Progress' }),
  })
  assert.equal(statusUpdate.response.status, 200)
  assert.equal(statusUpdate.body.task.status, 'In Progress')

  const invalidUpdate = await request(`/api/tasks/${createdTask.task._id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${manager.token}` },
    body: JSON.stringify({ status: 'Not a valid status' }),
  })
  assert.equal(invalidUpdate.response.status, 400)
})

test('Managers can grant Developer access and Developers can use the development workflow', async () => {
  const roleResponse = await request(`/api/users/${developer.user.id}/role`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${manager.token}` },
    body: JSON.stringify({ role: 'developer' }),
  })
  assert.equal(roleResponse.response.status, 200)
  assert.equal(roleResponse.body.user.role, 'developer')

  const loginResponse = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: developerEmail, password }) })
  assert.equal(loginResponse.response.status, 200)
  developer = loginResponse.body

  const createResponse = await request('/api/tasks', {
    method: 'POST',
    headers: { Authorization: `Bearer ${manager.token}` },
    body: JSON.stringify({ title: 'Developer workflow task', description: 'Exercise the development workflow.', project: 'Developer project', assignedTo: developer.user.id, priority: 'Medium', dueDate: '2099-12-31', status: 'To Do', estimatedEffortHours: 8 }),
  })
  assert.equal(createResponse.response.status, 201)
  developerTask = createResponse.body

  const visibleTasks = await request('/api/tasks', { headers: { Authorization: `Bearer ${developer.token}` } })
  assert.equal(visibleTasks.response.status, 200)
  assert.equal(visibleTasks.body.tasks.some((task) => task._id === developerTask.task._id), true)

  const invalidTransition = await request(`/api/tasks/${developerTask.task._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${developer.token}` }, body: JSON.stringify({ status: 'Done' }) })
  assert.equal(invalidTransition.response.status, 403)
  const statusResponse = await request(`/api/tasks/${developerTask.task._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${developer.token}` }, body: JSON.stringify({ status: 'In Progress' }) })
  assert.equal(statusResponse.response.status, 200)

  const commentResponse = await request(`/api/tasks/${developerTask.task._id}/comments`, { method: 'POST', headers: { Authorization: `Bearer ${developer.token}` }, body: JSON.stringify({ body: 'Implementation started.' }) })
  assert.equal(commentResponse.response.status, 201)
  const blockerResponse = await request(`/api/tasks/${developerTask.task._id}/blockers`, { method: 'POST', headers: { Authorization: `Bearer ${developer.token}` }, body: JSON.stringify({ description: 'Waiting for a dependency.' }) })
  assert.equal(blockerResponse.response.status, 201)
  const workLogResponse = await request(`/api/tasks/${developerTask.task._id}/work-logs`, { method: 'POST', headers: { Authorization: `Bearer ${developer.token}` }, body: JSON.stringify({ hours: 2, note: 'Set up the branch.' }) })
  assert.equal(workLogResponse.response.status, 201)
  const linksResponse = await request(`/api/tasks/${developerTask.task._id}/links`, { method: 'PATCH', headers: { Authorization: `Bearer ${developer.token}` }, body: JSON.stringify({ branchLink: 'https://github.com/example/repo/tree/feature-task' }) })
  assert.equal(linksResponse.response.status, 200)

  const forbiddenEdit = await request(`/api/tasks/${developerTask.task._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${developer.token}` }, body: JSON.stringify({ title: 'Not allowed' }) })
  assert.equal(forbiddenEdit.response.status, 403)
})

test('project CRUD is persisted and scoped to manager permissions', async () => {
  const unauthorized = await request('/api/projects')
  assert.equal(unauthorized.response.status, 401)

  const createResponse = await request('/api/projects', {
    method: 'POST',
    headers: { Authorization: `Bearer ${manager.token}` },
    body: JSON.stringify({ name: 'Mongo project', description: 'Project created by the API smoke test.', startDate: '2099-01-01', endDate: '2099-01-31', status: 'Planning' }),
  })
  assert.equal(createResponse.response.status, 201)
  assert.match(createResponse.body.project.projectId, /^PRJ-/)
  assert.equal(createResponse.body.project.owner._id, manager.user.id)
  createdProject = createResponse.body

  const storedProject = await Project.findOne({ projectId: createResponse.body.project.projectId }).lean()
  assert.equal(storedProject.owner.toString(), manager.user.id)

  const userRead = await request('/api/projects', { headers: { Authorization: `Bearer ${user.token}` } })
  assert.equal(userRead.response.status, 200)
  assert.equal(userRead.body.projects.some((project) => project._id === createdProject.project._id), true)

  const userCreate = await request('/api/projects', {
    method: 'POST',
    headers: { Authorization: `Bearer ${user.token}` },
    body: JSON.stringify({ name: 'Blocked project', description: 'Should not be created.', startDate: '2099-01-01', endDate: '2099-01-02' }),
  })
  assert.equal(userCreate.response.status, 403)

  const userUpdate = await request(`/api/projects/${createdProject.project._id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${user.token}` },
    body: JSON.stringify({ name: 'Unauthorized edit' }),
  })
  assert.equal(userUpdate.response.status, 403)

  const managerUpdate = await request(`/api/projects/${createdProject.project._id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${manager.token}` },
    body: JSON.stringify({ name: 'Updated Mongo project', status: 'Active' }),
  })
  assert.equal(managerUpdate.response.status, 200)
  assert.equal(managerUpdate.body.project.name, 'Updated Mongo project')
  assert.equal(managerUpdate.body.project.status, 'Active')

  const relogin = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: manager.user.email, password }) })
  assert.equal(relogin.response.status, 200)
  const refreshedProjects = await request('/api/projects', { headers: { Authorization: `Bearer ${relogin.body.token}` } })
  assert.equal(refreshedProjects.response.status, 200)
  assert.equal(refreshedProjects.body.projects.some((project) => project._id === createdProject.project._id && project.name === 'Updated Mongo project'), true)

  const userDelete = await request(`/api/projects/${createdProject.project._id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${user.token}` } })
  assert.equal(userDelete.response.status, 403)

  const managerDelete = await request(`/api/projects/${createdProject.project._id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(managerDelete.response.status, 200)
  createdProject = null

  const deletedRead = await request(`/api/projects/${managerUpdate.body.project._id}`, { headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(deletedRead.response.status, 404)
})

test('requirements enforce project traceability and workflow transitions', async () => {
  const createProjectForRequirement = async (name) => {
    const result = await request('/api/projects', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ name, description: `${name} description`, startDate: '2099-02-01', endDate: '2099-02-28', status: 'Active' }) })
    assert.equal(result.response.status, 201)
    requirementProjectIds.push(result.body.project._id)
    return result.body.project
  }
  const projectA = await createProjectForRequirement('Requirements project')
  const projectB = await createProjectForRequirement('Other project')

  const createTaskForProject = async (project) => {
    const result = await request('/api/tasks', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ title: `Task for ${project.name}`, description: 'Task used for requirement traceability.', project: project.name, assignedTo: user.user.id, priority: 'Medium', dueDate: '2099-02-20', status: 'To Do' }) })
    assert.equal(result.response.status, 201)
    requirementTaskIds.push(result.body.task._id)
    return result.body.task
  }
  const taskA = await createTaskForProject(projectA)
  const taskB = await createTaskForProject(projectB)

  const invalidProject = await request('/api/requirements', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ project: new mongoose.Types.ObjectId().toString(), title: 'Invalid project requirement', description: 'Should be rejected.', acceptanceCriteria: 'Never accepted.', priority: 'High', owner: user.user.id }) })
  assert.equal(invalidProject.response.status, 400)

  const createResponse = await request('/api/requirements', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ project: projectA._id, title: 'Account recovery', description: 'Users can recover access securely.', acceptanceCriteria: 'A valid recovery flow is available and audited.', priority: 'High', owner: user.user.id }) })
  assert.equal(createResponse.response.status, 201)
  createdRequirement = createResponse.body
  assert.match(createdRequirement.requirement.requirementId, /^REQ-/)
  assert.equal(createdRequirement.requirement.project._id, projectA._id)
  const storedRequirement = await Requirement.findOne({ requirementId: createdRequirement.requirement.requirementId }).lean()
  assert.equal(storedRequirement.project.toString(), projectA._id)
  const userRequirements = await request('/api/requirements', { headers: { Authorization: `Bearer ${user.token}` } })
  assert.equal(userRequirements.response.status, 200)
  assert.equal(userRequirements.body.requirements.some((item) => item._id === createdRequirement.requirement._id), true)

  const userCreate = await request('/api/requirements', { method: 'POST', headers: { Authorization: `Bearer ${user.token}` }, body: JSON.stringify({ project: projectA._id, title: 'Blocked requirement', description: 'No.', acceptanceCriteria: 'No.', owner: user.user.id }) })
  assert.equal(userCreate.response.status, 403)
  const userUpdate = await request(`/api/requirements/${createdRequirement.requirement._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${user.token}` }, body: JSON.stringify({ title: 'Unauthorized edit' }) })
  assert.equal(userUpdate.response.status, 403)
  const userDelete = await request(`/api/requirements/${createdRequirement.requirement._id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${user.token}` } })
  assert.equal(userDelete.response.status, 403)

  const invalidTask = await request(`/api/requirements/${createdRequirement.requirement._id}/link-task/${new mongoose.Types.ObjectId()}`, { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(invalidTask.response.status, 400)
  const crossProjectTask = await request(`/api/requirements/${createdRequirement.requirement._id}/link-task/${taskB._id}`, { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(crossProjectTask.response.status, 400)
  const linkResponse = await request(`/api/requirements/${createdRequirement.requirement._id}/link-task/${taskA._id}`, { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(linkResponse.response.status, 200)
  assert.equal(linkResponse.body.requirement.linkedTasks.some((task) => task._id === taskA._id), true)

  const approved = await request(`/api/requirements/${createdRequirement.requirement._id}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ status: 'Approved' }) })
  assert.equal(approved.response.status, 200)
  const invalidTransition = await request(`/api/requirements/${createdRequirement.requirement._id}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ status: 'Completed' }) })
  assert.equal(invalidTransition.response.status, 400)
  const inDevelopment = await request(`/api/requirements/${createdRequirement.requirement._id}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ status: 'In Development' }) })
  assert.equal(inDevelopment.response.status, 200)

  const history = await request(`/api/requirements/${createdRequirement.requirement._id}/history`, { headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(history.response.status, 200)
  assert.equal(history.body.history.length, 2)

  const managerUpdate = await request(`/api/requirements/${createdRequirement.requirement._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ title: 'Updated account recovery' }) })
  assert.equal(managerUpdate.response.status, 200)
  assert.equal(managerUpdate.body.requirement.title, 'Updated account recovery')
  const relogin = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: manager.user.email, password }) })
  const refreshed = await request('/api/requirements', { headers: { Authorization: `Bearer ${relogin.body.token}` } })
  assert.equal(refreshed.response.status, 200)
  assert.equal(refreshed.body.requirements.some((item) => item._id === createdRequirement.requirement._id), true)

  const deleteResponse = await request(`/api/requirements/${createdRequirement.requirement._id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(deleteResponse.response.status, 200)
  createdRequirement = null
})

test('test case CRUD, grouping, coverage gaps, and permissions are enforced', async () => {
  const projectResponse = await request('/api/projects', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ name: 'QA coverage project', description: 'Project used for test case coverage.', startDate: '2099-04-01', endDate: '2099-04-30', status: 'Active' }) })
  assert.equal(projectResponse.response.status, 201)
  const project = projectResponse.body.project
  testCaseProjectIds.push(project._id)

  const taskResponse = await request('/api/tasks', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ title: 'QA related task', description: 'Task related to a test case.', project: project.name, assignedTo: user.user.id, priority: 'Medium', dueDate: '2099-04-20', status: 'To Do' }) })
  assert.equal(taskResponse.response.status, 201)
  const task = taskResponse.body.task
  testCaseTaskIds.push(task._id)
  const qaRequiredTask = await request(`/api/tasks/${task._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ qaRequired: true }) })
  assert.equal(qaRequiredTask.response.status, 200)
  assert.equal(qaRequiredTask.body.task.qaRequired, true)

  const requirementResponse = await request('/api/requirements', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ project: project._id, title: 'QA requirement', description: 'Requirement with test coverage.', acceptanceCriteria: 'The requirement has a test case.', priority: 'High', owner: user.user.id }) })
  assert.equal(requirementResponse.response.status, 201)
  const requirement = requirementResponse.body.requirement
  testCaseRequirementIds.push(requirement._id)
  const uncoveredRequirementResponse = await request('/api/requirements', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ project: project._id, title: 'Uncovered requirement', description: 'Requirement without test coverage.', acceptanceCriteria: 'The gap is visible.', priority: 'Low', owner: user.user.id }) })
  assert.equal(uncoveredRequirementResponse.response.status, 201)
  testCaseRequirementIds.push(uncoveredRequirementResponse.body.requirement._id)

  const qaRole = await request(`/api/users/${qaTester.user.id}/role`, { method: 'PATCH', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ role: 'qa_tester' }) })
  assert.equal(qaRole.response.status, 200)
  const qaLogin = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: qaTesterEmail, password }) })
  assert.equal(qaLogin.response.status, 200)
  qaTester = qaLogin.body

  const createResponse = await request('/api/test-cases', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ project: project._id, requirement: requirement._id, relatedTask: task._id, assignedTester: qaTester.user.id, title: 'Valid login flow', description: 'Verify that an authorized user can log in.', preconditions: 'A registered user exists.', testSteps: ['Open the login page', 'Enter valid credentials', 'Submit the form'], testData: 'qa-user@example.test', expectedResult: 'The user is redirected to the dashboard.', priority: 'High' }) })
  assert.equal(createResponse.response.status, 201)
  createdTestCase = createResponse
  assert.match(createResponse.body.testCase.testCaseId, /^TC-/)
  assert.equal(createResponse.body.testCase.requirement._id, requirement._id)

  const stored = await TestCase.findOne({ testCaseId: createResponse.body.testCase.testCaseId }).lean()
  assert.equal(stored.project.toString(), project._id)
  assert.equal(stored.createdBy.toString(), manager.user.id)

  const managerList = await request('/api/test-cases', { headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(managerList.response.status, 200)
  assert.equal(managerList.body.testCases.some((item) => item._id === createResponse.body.testCase._id), true)
  assert.equal(managerList.body.requirementsWithoutTestCases.some((item) => item._id === uncoveredRequirementResponse.body.requirement._id), true)

  const detail = await request(`/api/test-cases/${createResponse.body.testCase._id}`, { headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(detail.response.status, 200)
  const update = await request(`/api/test-cases/${createResponse.body.testCase._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ title: 'Updated valid login flow', testSteps: ['Open the login page', 'Enter valid credentials', 'Submit the form', 'Confirm the dashboard is visible'] }) })
  assert.equal(update.response.status, 200)
  assert.equal(update.body.testCase.title, 'Updated valid login flow')

  const qaList = await request('/api/test-executions', { headers: { Authorization: `Bearer ${qaTester.token}` } })
  assert.equal(qaList.response.status, 200)
  assert.equal(qaList.body.stats.notRun, 1)
  const firstExecution = await request('/api/test-executions', { method: 'POST', headers: { Authorization: `Bearer ${qaTester.token}` }, body: JSON.stringify({ testCase: createResponse.body.testCase._id, buildVersion: '1.0.0', environment: 'Staging', executionDate: '2099-04-10', actualResult: 'The dashboard opened.', evidenceReference: 'https://example.test/evidence/1', status: 'Pass' }) })
  assert.equal(firstExecution.response.status, 201)
  const secondExecution = await request('/api/test-executions', { method: 'POST', headers: { Authorization: `Bearer ${qaTester.token}` }, body: JSON.stringify({ testCase: createResponse.body.testCase._id, buildVersion: '1.0.1', environment: 'Staging', executionDate: '2099-04-11', actualResult: 'The dashboard did not open.', status: 'Fail' }) })
  assert.equal(secondExecution.response.status, 201)
  const blockedDone = await request(`/api/tasks/${task._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ status: 'Done' }) })
  assert.equal(blockedDone.response.status, 409)

  const createBugResponse = await request('/api/bugs', { method: 'POST', headers: { Authorization: `Bearer ${qaTester.token}` }, body: JSON.stringify({ testExecution: secondExecution.body.execution._id, summary: 'Dashboard does not open after valid login', reproductionSteps: 'Open login, enter valid credentials, and submit the form.', severity: 'High', priority: 'High', environment: 'Staging', evidenceReference: 'https://example.test/evidence/login-failure' }) })
  assert.equal(createBugResponse.response.status, 201)
  createdBug = createBugResponse.body
  assert.match(createdBug.bug.bugId, /^BUG-/)
  assert.equal(createdBug.bug.status, 'Open')
  assert.equal(createdBug.bug.actualResult, 'The dashboard did not open.')

  const passCannotCreateBug = await request('/api/bugs', { method: 'POST', headers: { Authorization: `Bearer ${qaTester.token}` }, body: JSON.stringify({ testExecution: firstExecution.body.execution._id, summary: 'Should be rejected', reproductionSteps: 'This execution passed.' }) })
  assert.equal(passCannotCreateBug.response.status, 403)
  const userBugList = await request('/api/bugs', { headers: { Authorization: `Bearer ${user.token}` } })
  assert.equal(userBugList.response.status, 403)

  const assignment = await request(`/api/bugs/${createdBug.bug._id}/assignment`, { method: 'PATCH', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ assignedDeveloper: developer.user.id }) })
  assert.equal(assignment.response.status, 200)
  assert.equal(assignment.body.bug.status, 'Assigned')
  const developerBugList = await request('/api/bugs', { headers: { Authorization: `Bearer ${developer.token}` } })
  assert.equal(developerBugList.response.status, 200)
  assert.equal(developerBugList.body.bugs.some((bug) => bug._id === createdBug.bug._id), true)
  const inProgress = await request(`/api/bugs/${createdBug.bug._id}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${developer.token}` }, body: JSON.stringify({ status: 'In Progress' }) })
  assert.equal(inProgress.response.status, 200)
  const fix = await request(`/api/bugs/${createdBug.bug._id}/fix`, { method: 'PATCH', headers: { Authorization: `Bearer ${developer.token}` }, body: JSON.stringify({ fixNotes: 'Guarded the login redirect after authentication.', pullRequestLink: 'https://github.com/example/repo/pull/42' }) })
  assert.equal(fix.response.status, 200)
  const fixed = await request(`/api/bugs/${createdBug.bug._id}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${developer.token}` }, body: JSON.stringify({ status: 'Fixed' }) })
  assert.equal(fixed.response.status, 200)
  const ready = await request(`/api/bugs/${createdBug.bug._id}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${developer.token}` }, body: JSON.stringify({ status: 'Ready for Retest' }) })
  assert.equal(ready.response.status, 200)
  const retestPass = await request(`/api/bugs/${createdBug.bug._id}/retest`, { method: 'POST', headers: { Authorization: `Bearer ${qaTester.token}` }, body: JSON.stringify({ buildVersion: '1.0.2', environment: 'Staging', status: 'Pass', actualResult: 'The dashboard opened.' }) })
  assert.equal(retestPass.response.status, 200)
  assert.equal(retestPass.body.bug.status, 'Closed')
  assert.equal(retestPass.body.bug.retestHistory.length, 1)
  assert.equal(retestPass.body.bug.statusHistory.length >= 6, true)
  const completedQaTask = await request(`/api/tasks/${task._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ status: 'Done' }) })
  assert.equal(completedQaTask.response.status, 200)

  const signoffCreate = await request('/api/qa-signoffs', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ project: project._id, releaseVersion: 'v1.0.0', environment: 'Staging' }) })
  assert.equal(signoffCreate.response.status, 201)
  const signoffId = signoffCreate.body.signoff._id
  const signoffList = await request('/api/qa-signoffs', { headers: { Authorization: `Bearer ${qaTester.token}` } })
  assert.equal(signoffList.response.status, 200)
  const readiness = signoffList.body.signoffs.find((item) => item._id === signoffId).readiness
  assert.equal(readiness.ready, true)
  const approval = await request(`/api/qa-signoffs/${signoffId}/decision`, { method: 'PATCH', headers: { Authorization: `Bearer ${qaTester.token}` }, body: JSON.stringify({ approvalStatus: 'Approved', decisionNote: 'All release checks passed.' }) })
  assert.equal(approval.response.status, 200)
  assert.equal(approval.body.signoff.approvalStatus, 'Approved')

  const secondBugResponse = await request('/api/bugs', { method: 'POST', headers: { Authorization: `Bearer ${qaTester.token}` }, body: JSON.stringify({ testExecution: secondExecution.body.execution._id, summary: 'Login redirect still unstable', reproductionSteps: 'Repeat the login flow under a slow network.', severity: 'Medium', priority: 'Medium', environment: 'Staging' }) })
  assert.equal(secondBugResponse.response.status, 201)
  const secondBugId = secondBugResponse.body.bug._id
  const secondAssignment = await request(`/api/bugs/${secondBugId}/assignment`, { method: 'PATCH', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ assignedDeveloper: developer.user.id }) })
  assert.equal(secondAssignment.response.status, 200)
  assert.equal((await request(`/api/bugs/${secondBugId}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${developer.token}` }, body: JSON.stringify({ status: 'In Progress' }) })).response.status, 200)
  assert.equal((await request(`/api/bugs/${secondBugId}/fix`, { method: 'PATCH', headers: { Authorization: `Bearer ${developer.token}` }, body: JSON.stringify({ fixNotes: 'Added a retry around redirect state.' }) })).response.status, 200)
  assert.equal((await request(`/api/bugs/${secondBugId}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${developer.token}` }, body: JSON.stringify({ status: 'Fixed' }) })).response.status, 200)
  assert.equal((await request(`/api/bugs/${secondBugId}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${developer.token}` }, body: JSON.stringify({ status: 'Ready for Retest' }) })).response.status, 200)
  const retestFail = await request(`/api/bugs/${secondBugId}/retest`, { method: 'POST', headers: { Authorization: `Bearer ${qaTester.token}` }, body: JSON.stringify({ buildVersion: '1.0.3', environment: 'Staging', status: 'Fail', actualResult: 'The dashboard still fails to open.' }) })
  assert.equal(retestFail.response.status, 200)
  assert.equal(retestFail.body.bug.status, 'Reopened')

  const executionList = await request('/api/test-executions', { headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(executionList.response.status, 200)
  assert.equal(executionList.body.stats.failed, 1)
  assert.equal(executionList.body.testCases.find((item) => item.testCase._id === createResponse.body.testCase._id).executionHistory.length, 4)
  const userExecution = await request('/api/test-executions', { headers: { Authorization: `Bearer ${user.token}` } })
  assert.equal(userExecution.response.status, 403)

  const userList = await request('/api/test-cases', { headers: { Authorization: `Bearer ${user.token}` } })
  assert.equal(userList.response.status, 200)
  assert.equal(userList.body.testCases.some((item) => item._id === createResponse.body.testCase._id), true)
  const userCreate = await request('/api/test-cases', { method: 'POST', headers: { Authorization: `Bearer ${user.token}` }, body: JSON.stringify({ project: project._id, requirement: requirement._id, title: 'Blocked case', description: 'Should be rejected.', testSteps: ['Do not run'], expectedResult: 'Rejected' }) })
  assert.equal(userCreate.response.status, 403)
  const userUpdate = await request(`/api/test-cases/${createResponse.body.testCase._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${user.token}` }, body: JSON.stringify({ title: 'Unauthorized edit' }) })
  assert.equal(userUpdate.response.status, 403)

  await TestExecution.deleteMany({ testCase: createResponse.body.testCase._id })
  const deleteResponse = await request(`/api/test-cases/${createResponse.body.testCase._id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(deleteResponse.response.status, 200)
  createdTestCase = null
})

test('role-specific dashboards return authenticated scoped data', async () => {
  const managerDashboard = await request('/api/dashboard', { headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(managerDashboard.response.status, 200)
  assert.equal(managerDashboard.body.role, 'manager')
  assert.ok(Array.isArray(managerDashboard.body.charts.taskStatus))
  assert.ok(Array.isArray(managerDashboard.body.workload))

  const userDashboard = await request('/api/dashboard', { headers: { Authorization: `Bearer ${user.token}` } })
  assert.equal(userDashboard.response.status, 200)
  assert.equal(userDashboard.body.role, 'user')
  assert.ok(Array.isArray(userDashboard.body.recentTasks))

  const developerDashboard = await request('/api/dashboard', { headers: { Authorization: `Bearer ${developer.token}` } })
  assert.equal(developerDashboard.response.status, 200)
  assert.equal(developerDashboard.body.role, 'developer')
  assert.ok(Array.isArray(developerDashboard.body.charts.qaResults))

  const qaDashboard = await request('/api/dashboard', { headers: { Authorization: `Bearer ${qaTester.token}` } })
  assert.equal(qaDashboard.response.status, 200)
  assert.equal(qaDashboard.body.role, 'qa_tester')
  assert.ok(Array.isArray(qaDashboard.body.failedTests))

  const invalidFilter = await request('/api/dashboard?project=not-an-id', { headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(invalidFilter.response.status, 400)
})

test('sprint CRUD, references, ownership, and status transitions are enforced', async () => {
  const projectResponse = await request('/api/projects', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ name: 'Sprint project', description: 'Project used for sprint tests.', startDate: '2099-03-01', endDate: '2099-03-31', status: 'Active' }) })
  assert.equal(projectResponse.response.status, 201)
  const project = projectResponse.body.project
  sprintProjectIds.push(project._id)

  const taskResponse = await request('/api/tasks', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ title: 'Sprint task', description: 'Task allocated to the sprint.', project: project.name, assignedTo: user.user.id, priority: 'High', dueDate: '2099-03-20', status: 'To Do' }) })
  assert.equal(taskResponse.response.status, 201)
  const task = taskResponse.body.task
  sprintTaskIds.push(task._id)

  const requirementResponse = await request('/api/requirements', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ project: project._id, title: 'Sprint requirement', description: 'Requirement planned in the sprint.', acceptanceCriteria: 'The sprint includes this requirement.', priority: 'Medium', owner: user.user.id }) })
  assert.equal(requirementResponse.response.status, 201)
  const requirement = requirementResponse.body.requirement
  sprintRequirementIds.push(requirement._id)

  const unauthorized = await request('/api/sprints')
  assert.equal(unauthorized.response.status, 401)
  const userRead = await request('/api/sprints', { headers: { Authorization: `Bearer ${user.token}` } })
  assert.equal(userRead.response.status, 403)

  const invalidProject = await request('/api/sprints', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ project: new mongoose.Types.ObjectId(), goal: 'Invalid project sprint', startDate: '2099-03-01', endDate: '2099-03-07' }) })
  assert.equal(invalidProject.response.status, 400)
  const invalidRequirement = await request('/api/sprints', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ project: project._id, goal: 'Invalid reference sprint', startDate: '2099-03-01', endDate: '2099-03-07', requirements: [new mongoose.Types.ObjectId()] }) })
  assert.equal(invalidRequirement.response.status, 400)

  const createResponse = await request('/api/sprints', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ project: project._id, goal: 'Deliver the first increment', startDate: '2099-03-01', endDate: '2099-03-14', requirements: [requirement._id], tasks: [task._id] }) })
  assert.equal(createResponse.response.status, 201)
  createdSprint = createResponse.body
  assert.match(createdSprint.sprint.sprintId, /^SPR-/)
  assert.equal(createdSprint.sprint.project._id, project._id)
  assert.equal(createdSprint.sprint.requirements.some((item) => item._id === requirement._id), true)
  assert.equal(createdSprint.sprint.tasks.some((item) => item._id === task._id), true)
  assert.equal(createdSprint.sprint.taskCount, 1)
  assert.equal(createdSprint.sprint.requirementCount, 1)
  const storedSprint = await Sprint.findOne({ sprintId: createdSprint.sprint.sprintId }).lean()
  assert.equal(storedSprint.createdBy.toString(), manager.user.id)

  const managerList = await request('/api/sprints', { headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(managerList.response.status, 200)
  assert.equal(managerList.body.sprints.some((item) => item._id === createdSprint.sprint._id), true)

  const managerUpdate = await request(`/api/sprints/${createdSprint.sprint._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ goal: 'Deliver the updated increment' }) })
  assert.equal(managerUpdate.response.status, 200)
  assert.equal(managerUpdate.body.sprint.goal, 'Deliver the updated increment')

  const qaTaskFlag = await request(`/api/tasks/${task._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ qaRequired: true }) })
  assert.equal(qaTaskFlag.response.status, 200)
  const sprintTestCaseResponse = await request('/api/test-cases', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ project: project._id, requirement: requirement._id, relatedTask: task._id, assignedTester: qaTester.user.id, title: 'Sprint release test', description: 'Required before sprint closure.', testSteps: ['Run the sprint release check'], expectedResult: 'The release check passes.', priority: 'High' }) })
  assert.equal(sprintTestCaseResponse.response.status, 201)
  sprintTestCaseIds.push(sprintTestCaseResponse.body.testCase._id)
  const sprintFail = await request('/api/test-executions', { method: 'POST', headers: { Authorization: `Bearer ${qaTester.token}` }, body: JSON.stringify({ testCase: sprintTestCaseResponse.body.testCase._id, buildVersion: 'sprint-1', environment: 'Staging', status: 'Fail', actualResult: 'The release check failed.' }) })
  assert.equal(sprintFail.response.status, 201)

  const invalidTransition = await request(`/api/sprints/${createdSprint.sprint._id}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ status: 'Closed' }) })
  assert.equal(invalidTransition.response.status, 400)
  const active = await request(`/api/sprints/${createdSprint.sprint._id}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ status: 'Active' }) })
  assert.equal(active.response.status, 200)
  const blockedClose = await request(`/api/sprints/${createdSprint.sprint._id}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ status: 'Closed' }) })
  assert.equal(blockedClose.response.status, 409)
  const sprintPass = await request('/api/test-executions', { method: 'POST', headers: { Authorization: `Bearer ${qaTester.token}` }, body: JSON.stringify({ testCase: sprintTestCaseResponse.body.testCase._id, buildVersion: 'sprint-2', environment: 'Staging', status: 'Pass', actualResult: 'The release check passed.' }) })
  assert.equal(sprintPass.response.status, 201)
  const doneSprintTask = await request(`/api/tasks/${task._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ status: 'Done' }) })
  assert.equal(doneSprintTask.response.status, 200)
  const closed = await request(`/api/sprints/${createdSprint.sprint._id}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ status: 'Closed' }) })
  assert.equal(closed.response.status, 200)

  const userCreate = await request('/api/sprints', { method: 'POST', headers: { Authorization: `Bearer ${user.token}` }, body: JSON.stringify({ project: project._id, goal: 'Blocked user sprint', startDate: '2099-03-01', endDate: '2099-03-07' }) })
  assert.equal(userCreate.response.status, 403)
  const userUpdate = await request(`/api/sprints/${createdSprint.sprint._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${user.token}` }, body: JSON.stringify({ goal: 'Unauthorized edit' }) })
  assert.equal(userUpdate.response.status, 403)
  const userStatus = await request(`/api/sprints/${createdSprint.sprint._id}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${user.token}` }, body: JSON.stringify({ status: 'Closed' }) })
  assert.equal(userStatus.response.status, 403)
  const userDelete = await request(`/api/sprints/${createdSprint.sprint._id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${user.token}` } })
  assert.equal(userDelete.response.status, 403)

  const relogin = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: manager.user.email, password }) })
  assert.equal(relogin.response.status, 200)
  const refreshed = await request('/api/sprints', { headers: { Authorization: `Bearer ${relogin.body.token}` } })
  assert.equal(refreshed.body.sprints.some((item) => item._id === createdSprint.sprint._id && item.status === 'Closed'), true)

  const backlogTaskResponse = await request('/api/tasks', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ title: 'Backlog task', description: 'Task waiting for sprint assignment.', project: project.name, assignedTo: user.user.id, priority: 'Low', dueDate: '2099-03-25', estimatedEffortHours: 12, subtasks: [{ title: 'Backlog subtask', assignedTo: user.user.id, estimatedEffortHours: 2 }] }) })
  assert.equal(backlogTaskResponse.response.status, 201)
  const backlogTask = backlogTaskResponse.body.task
  sprintTaskIds.push(backlogTask._id)
  assert.equal(backlogTask.estimatedEffortHours, 12)
  assert.equal(backlogTask.subtasks[0].title, 'Backlog subtask')
  const backlogRequirementResponse = await request('/api/requirements', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ project: project._id, title: 'Backlog requirement', description: 'Requirement waiting for sprint assignment.', acceptanceCriteria: 'It is assigned to a sprint.', priority: 'Low', owner: user.user.id }) })
  assert.equal(backlogRequirementResponse.response.status, 201)
  const backlogRequirement = backlogRequirementResponse.body.requirement
  sprintRequirementIds.push(backlogRequirement._id)
  const secondSprintResponse = await request('/api/sprints', { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` }, body: JSON.stringify({ project: project._id, goal: 'Backlog assignment increment', startDate: '2099-03-15', endDate: '2099-03-28' }) })
  assert.equal(secondSprintResponse.response.status, 201)
  const secondSprint = secondSprintResponse.body.sprint

  const backlog = await request(`/api/sprints/backlog?project=${project._id}`, { headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(backlog.response.status, 200)
  assert.equal(backlog.body.tasks.some((item) => item._id === backlogTask._id), true)
  assert.equal(backlog.body.requirements.some((item) => item._id === backlogRequirement._id), true)
  const addTask = await request(`/api/sprints/${secondSprint._id}/tasks/${backlogTask._id}`, { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(addTask.response.status, 200)
  assert.equal(addTask.body.sprint.taskCount, 1)
  const duplicateTask = await request(`/api/sprints/${secondSprint._id}/tasks/${backlogTask._id}`, { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(duplicateTask.response.status, 409)
  const addRequirement = await request(`/api/sprints/${secondSprint._id}/requirements/${backlogRequirement._id}`, { method: 'POST', headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(addRequirement.response.status, 200)
  assert.equal(addRequirement.body.sprint.requirementCount, 1)
  const assignedBacklog = await request(`/api/sprints/backlog?project=${project._id}`, { headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(assignedBacklog.body.tasks.some((item) => item._id === backlogTask._id), false)
  assert.equal(assignedBacklog.body.requirements.some((item) => item._id === backlogRequirement._id), false)
  const removeTask = await request(`/api/sprints/${secondSprint._id}/tasks/${backlogTask._id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${manager.token}` } })
  const removeRequirement = await request(`/api/sprints/${secondSprint._id}/requirements/${backlogRequirement._id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(removeTask.response.status, 200)
  assert.equal(removeRequirement.response.status, 200)
  assert.equal((await Sprint.findById(secondSprint._id).lean()).tasks.length, 0)
  assert.equal(Boolean(await Task.findById(backlogTask._id)), true)
  assert.equal(Boolean(await Requirement.findById(backlogRequirement._id)), true)
  const secondDelete = await request(`/api/sprints/${secondSprint._id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(secondDelete.response.status, 200)

  const managerDelete = await request(`/api/sprints/${createdSprint.sprint._id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${manager.token}` } })
  assert.equal(managerDelete.response.status, 200)
  createdSprint = null
})
