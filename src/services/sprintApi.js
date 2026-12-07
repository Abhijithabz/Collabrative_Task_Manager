import api from './api'

function normalizeTask(task) {
  return {
    ...task,
    id: task._id || task.id,
    assignedTo: task.assignedTo?._id || task.assignedTo || '',
    assignedUser: task.assignedTo?.name || task.assignedUser || '',
    dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '',
    subtasks: task.subtasks || [],
    estimatedEffortHours: task.estimatedEffortHours || 0,
  }
}

function normalizeSprint(sprint) {
  return {
    ...sprint,
    id: sprint._id || sprint.id,
    projectId: sprint.project?._id || sprint.project || '',
    projectName: sprint.project?.name || '',
    startDate: sprint.startDate ? sprint.startDate.slice(0, 10) : '',
    endDate: sprint.endDate ? sprint.endDate.slice(0, 10) : '',
    tasks: (sprint.tasks || []).map(normalizeTask),
    requirements: sprint.requirements || [],
    taskCount: sprint.taskCount ?? sprint.tasks?.length ?? 0,
    requirementCount: sprint.requirementCount ?? sprint.requirements?.length ?? 0,
  }
}

export async function getSprints() {
  const { data } = await api.get('/sprints')
  return data.sprints.map(normalizeSprint)
}

export async function getSprint(sprintId) {
  const { data } = await api.get(`/sprints/${sprintId}`)
  return normalizeSprint(data.sprint)
}

export async function createSprint(sprint) {
  const { data } = await api.post('/sprints', sprint)
  return normalizeSprint(data.sprint)
}

export async function updateSprint(sprintId, sprint) {
  const { data } = await api.put(`/sprints/${sprintId}`, sprint)
  return normalizeSprint(data.sprint)
}

export async function deleteSprint(sprintId) {
  await api.delete(`/sprints/${sprintId}`)
}

export async function updateSprintStatus(sprintId, status) {
  const { data } = await api.patch(`/sprints/${sprintId}/status`, { status })
  return normalizeSprint(data.sprint)
}

export async function getSprintBacklog(projectId) {
  const { data } = await api.get('/sprints/backlog', { params: { project: projectId } })
  return { project: data.project, tasks: data.tasks.map(normalizeTask), requirements: data.requirements || [] }
}

export async function addTaskToSprint(sprintId, taskId) {
  const { data } = await api.post(`/sprints/${sprintId}/tasks/${taskId}`)
  return normalizeSprint(data.sprint)
}

export async function removeTaskFromSprint(sprintId, taskId) {
  const { data } = await api.delete(`/sprints/${sprintId}/tasks/${taskId}`)
  return normalizeSprint(data.sprint)
}

export async function addRequirementToSprint(sprintId, requirementId) {
  const { data } = await api.post(`/sprints/${sprintId}/requirements/${requirementId}`)
  return normalizeSprint(data.sprint)
}

export async function removeRequirementFromSprint(sprintId, requirementId) {
  const { data } = await api.delete(`/sprints/${sprintId}/requirements/${requirementId}`)
  return normalizeSprint(data.sprint)
}
