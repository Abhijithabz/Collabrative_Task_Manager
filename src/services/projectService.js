import api from './api'

function normalizeProject(project) {
  return {
    ...project,
    id: project._id || project.id,
    projectId: project.projectId || '',
    startDate: project.startDate ? project.startDate.slice(0, 10) : '',
    deadline: project.endDate ? project.endDate.slice(0, 10) : project.deadline || '',
    ownerName: project.owner?.name || '',
  }
}

export async function getProjects() {
  const { data } = await api.get('/projects')
  return data.projects.map(normalizeProject)
}

export async function createProject(project) {
  const { data } = await api.post('/projects', { ...project, endDate: project.deadline })
  return normalizeProject(data.project)
}

export async function updateProject(projectId, project) {
  const { data } = await api.put(`/projects/${projectId}`, { ...project, endDate: project.deadline })
  return normalizeProject(data.project)
}

export async function deleteProject(projectId) {
  await api.delete(`/projects/${projectId}`)
}

export function getProjectTaskStats(project, tasks) {
  const projectName = project.name.trim().toLowerCase()
  const linkedTasks = tasks.filter((task) => task.project?.trim().toLowerCase() === projectName)
  const completedTasks = linkedTasks.filter((task) => task.status === 'Completed').length
  return {
    total: linkedTasks.length,
    completed: completedTasks,
    progress: linkedTasks.length ? Math.round((completedTasks / linkedTasks.length) * 100) : 0,
  }
}
