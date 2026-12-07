import api from './api'

export function normalizeTask(task) {
  return {
    ...task,
    id: task._id || task.id,
    assignedTo: task.assignedTo?._id || task.assignedTo || '',
    assignedUser: task.assignedTo?.name || task.assignedUser || '',
    createdBy: task.createdBy?._id || task.createdBy || '',
    createdByName: task.createdBy?.name || '',
    dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '',
  }
}

export async function getTasks() {
  const { data } = await api.get('/tasks')
  return data.tasks.map(normalizeTask)
}

export async function getTask(taskId) {
  const { data } = await api.get(`/tasks/${taskId}`)
  return normalizeTask(data.task)
}

export async function getAssignableUsers() {
  const { data } = await api.get('/users')
  return data.users.filter((user) => user.role === 'user' || user.role === 'developer')
}

export async function createTask(task) {
  const { data } = await api.post('/tasks', task)
  return normalizeTask(data.task)
}

export async function updateTask(taskId, task) {
  const { data } = await api.put(`/tasks/${taskId}`, task)
  return normalizeTask(data.task)
}

export async function updateTaskStatus(taskId, status) {
  return updateTask(taskId, { status })
}

export async function deleteTask(taskId) {
  await api.delete(`/tasks/${taskId}`)
}

export async function getTaskActivity() {
  const { data } = await api.get('/tasks/activity')
  return data.activities
}

async function updateTaskDetails(taskId, path, payload) {
  const { data } = await api.request({ method: 'post', url: `/tasks/${taskId}/${path}`, data: payload })
  return normalizeTask(data.task)
}

export function addTaskComment(taskId, body) { return updateTaskDetails(taskId, 'comments', { body }) }
export function addTaskBlocker(taskId, description) { return updateTaskDetails(taskId, 'blockers', { description }) }
export function addTaskWorkLog(taskId, payload) { return updateTaskDetails(taskId, 'work-logs', payload) }

export async function updateTaskBlocker(taskId, blockerId, status) {
  const { data } = await api.patch(`/tasks/${taskId}/blockers/${blockerId}`, { status })
  return normalizeTask(data.task)
}

export async function updateTaskLinks(taskId, payload) {
  const { data } = await api.patch(`/tasks/${taskId}/links`, payload)
  return normalizeTask(data.task)
}
