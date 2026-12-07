const TASKS_STORAGE_KEY = 'taskflow-tasks-v1'

function createId() {
  return globalThis.crypto?.randomUUID?.() || `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function getTasks() {
  try {
    const storedTasks = localStorage.getItem(TASKS_STORAGE_KEY)
    if (storedTasks !== null) {
      const parsedTasks = JSON.parse(storedTasks)
      return Array.isArray(parsedTasks) ? parsedTasks : []
    }
    return []
  } catch {
    return []
  }
}

export function saveTasks(tasks) {
  localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks))
}

export function createTaskRecord(task) {
  return { ...task, id: createId(), createdAt: new Date().toISOString() }
}

export function updateTaskRecord(tasks, taskId, changes) {
  return tasks.map((task) => task.id === taskId ? { ...task, ...changes } : task)
}

export function deleteTaskRecord(tasks, taskId) {
  return tasks.filter((task) => task.id !== taskId)
}

export function isTaskAssignedToUser(task, user) {
  const assignee = task.assignedUser?.trim().toLowerCase()
  if (!assignee || !user) return false
  const identities = [user.name, user.email, user.email?.split('@')[0]]
    .filter(Boolean)
    .map((identity) => identity.trim().toLowerCase())
  return identities.includes(assignee)
}
