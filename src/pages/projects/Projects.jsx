import {
  CalendarDays,
  Check,
  ClipboardList,
  Edit3,
  Eye,
  FolderKanban,
  Inbox,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import Button from '../../components/common/Button'
import TextField from '../../components/common/TextField'
import { useAuth } from '../../hooks/useAuth'
import { getTasks } from '../../services/taskApi'
import { createProject, deleteProject, getProjectTaskStats, getProjects, updateProject } from '../../services/projectService'

const statuses = ['Planning', 'Active', 'Completed']
const emptyProject = { name: '', description: '', startDate: '', deadline: '', status: 'Planning' }

const statusStyles = {
  Planning: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  Active: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300',
  Completed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
}

function formatDate(date) {
  if (!date) return 'Not set'
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${date}T00:00:00`))
}

function StatusPill({ status }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[status]}`}>{status}</span>
}

function ProjectModal({ mode, project, onClose, onSave, onEdit, saving }) {
  const isView = mode === 'view'
  const [values, setValues] = useState(() => project ? { ...emptyProject, ...project } : emptyProject)
  const [errors, setErrors] = useState({})

  const updateValue = (event) => setValues((current) => ({ ...current, [event.target.name]: event.target.value }))

  const validate = () => {
    const nextErrors = {}
    if (!values.name.trim()) nextErrors.name = 'Project name is required.'
    else if (values.name.trim().length < 2) nextErrors.name = 'Use at least 2 characters.'
    if (!values.description.trim()) nextErrors.description = 'Description is required.'
    if (!values.startDate) nextErrors.startDate = 'Start date is required.'
    if (!values.deadline) nextErrors.deadline = 'Deadline is required.'
    else if (values.startDate && values.deadline < values.startDate) nextErrors.deadline = 'Deadline must be after the start date.'
    return nextErrors
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = validate()
    setErrors(nextErrors)
    if (!Object.keys(nextErrors).length) await onSave(values)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="project-modal-title" className="max-h-[94vh] w-full overflow-y-auto rounded-t-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:max-w-xl sm:rounded-3xl">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-100 bg-white/95 px-5 py-5 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:px-7"><div><p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-400">{isView ? 'Project details' : mode === 'edit' ? 'Update project' : 'New project'}</p><h2 id="project-modal-title" className="text-xl font-semibold tracking-tight">{isView ? project.name : mode === 'edit' ? 'Edit project' : 'Create a project'}</h2></div><button type="button" onClick={onClose} aria-label="Close project dialog" className="grid size-9 place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"><X size={19} /></button></div>
        <form onSubmit={handleSubmit} noValidate className="space-y-5 px-5 py-6 sm:px-7">
          <TextField id="project-name" name="name" label="Project name" placeholder="e.g. Website refresh" value={values.name} onChange={updateValue} error={errors.name} readOnly={isView} autoFocus={!isView} />
          <div className="space-y-2"><label htmlFor="project-description" className="block text-sm font-medium text-slate-700 dark:text-slate-200">Description</label><textarea id="project-description" name="description" rows="4" placeholder="Describe the project goal and expected outcome..." value={values.description} onChange={updateValue} readOnly={isView} aria-invalid={Boolean(errors.description)} className={`w-full resize-y rounded-xl border bg-white px-4 py-3 text-sm leading-6 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:bg-slate-950 dark:text-white ${errors.description ? 'border-rose-300 dark:border-rose-500/60' : 'border-slate-200 dark:border-slate-700'} ${isView ? 'cursor-default opacity-80' : ''}`} />{errors.description && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{errors.description}</p>}</div>
          <div className="grid gap-5 sm:grid-cols-2"><TextField id="project-start-date" name="startDate" label="Start date" type="date" value={values.startDate} onChange={updateValue} error={errors.startDate} readOnly={isView} /><TextField id="project-deadline" name="deadline" label="Deadline" type="date" value={values.deadline} onChange={updateValue} error={errors.deadline} readOnly={isView} /></div>
          <div className="space-y-2"><label htmlFor="project-status" className="block text-sm font-medium text-slate-700 dark:text-slate-200">Status</label><select id="project-status" name="status" value={values.status} onChange={updateValue} disabled={isView} className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:cursor-not-allowed disabled:opacity-70 dark:border-slate-700 dark:bg-slate-950 dark:text-white">{statuses.map((status) => <option key={status}>{status}</option>)}</select></div>
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 dark:border-slate-800 sm:flex-row sm:justify-end">{isView ? <><Button type="button" variant="secondary" onClick={onClose}>Close</Button><Button type="button" onClick={onEdit}><Edit3 size={16} /> Edit project</Button></> : <><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={saving}><Check size={16} /> {mode === 'edit' ? 'Save changes' : 'Create project'}</Button></>}</div>
        </form>
      </div>
    </div>
  )
}

function DeleteDialog({ project, onClose, onConfirm, deleting }) {
  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-5 backdrop-blur-sm" role="presentation"><div role="alertdialog" aria-modal="true" aria-labelledby="delete-project-title" className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"><div className="mb-5 grid size-11 place-items-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300"><Trash2 size={19} /></div><h2 id="delete-project-title" className="text-lg font-semibold">Delete this project?</h2><p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">“{project.name}” will be permanently removed. Its tasks will not be deleted.</p><div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="button" loading={deleting} className="bg-rose-600 shadow-rose-600/20 hover:bg-rose-700 focus-visible:ring-rose-500 dark:bg-rose-500 dark:hover:bg-rose-400" onClick={onConfirm}>Delete project</Button></div></div></div>
}

function ProjectCard({ project, stats, canManage, onView, onEdit, onDelete }) {
  return <article className="group flex min-h-[315px] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-900 sm:p-6"><div className="flex items-start justify-between gap-3"><div className="grid size-11 place-items-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300"><FolderKanban size={21} /></div><StatusPill status={project.status} /></div><h2 className="mt-5 line-clamp-1 text-lg font-semibold tracking-tight text-slate-900 dark:text-white">{project.name}</h2><p className="mt-2 line-clamp-2 min-h-12 text-sm leading-6 text-slate-500 dark:text-slate-400">{project.description}</p><div className="mt-5 flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500"><CalendarDays size={14} /><span>{formatDate(project.startDate)}</span><span>→</span><span>{formatDate(project.deadline)}</span></div><div className="mt-6"><div className="mb-2 flex items-center justify-between text-xs"><span className="font-semibold text-slate-600 dark:text-slate-300">Task progress</span><span className="font-bold text-indigo-600 dark:text-indigo-400">{stats.progress}%</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-indigo-600 transition-all dark:bg-indigo-500" style={{ width: `${stats.progress}%` }} /></div><p className="mt-2 text-xs text-slate-400 dark:text-slate-500">{stats.total ? `${stats.completed} of ${stats.total} linked tasks completed` : 'No linked tasks yet'}</p></div><div className="mt-auto flex items-center justify-end gap-1 border-t border-slate-100 pt-4 dark:border-slate-800"><button type="button" onClick={onView} title="View project" aria-label={`View ${project.name}`} className="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800 dark:hover:text-indigo-300"><Eye size={16} /></button>{canManage && <><button type="button" onClick={onEdit} title="Edit project" aria-label={`Edit ${project.name}`} className="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800 dark:hover:text-indigo-300"><Edit3 size={16} /></button><button type="button" onClick={onDelete} title="Delete project" aria-label={`Delete ${project.name}`} className="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30 dark:hover:text-rose-300"><Trash2 size={16} /></button></>}</div></article>
}

function Projects() {
  const { user } = useAuth()
  const canManage = user?.role === 'manager'
  const [projects, setProjects] = useState([])
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [modal, setModal] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  useEffect(() => {
    let active = true
    Promise.all([getProjects(), getTasks()]).then(([nextProjects, nextTasks]) => {
      if (!active) return
      setProjects(nextProjects)
      setTasks(nextTasks)
      setError('')
    }).catch((loadError) => {
      if (active) setError(loadError.response?.data?.message || 'Unable to load projects from the backend.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const projectCards = useMemo(() => projects.map((project) => ({ project, stats: getProjectTaskStats(project, tasks) })), [projects, tasks])
  const filteredProjects = useMemo(() => projectCards.filter(({ project }) => {
    const matchesSearch = project.name.toLowerCase().includes(search.toLowerCase().trim())
    const matchesStatus = statusFilter === 'All statuses' || project.status === statusFilter
    return matchesSearch && matchesStatus
  }), [projectCards, search, statusFilter])

  const handleSave = async (values) => {
    if (!canManage || saving) return
    const cleanedValues = { ...values, name: values.name.trim(), description: values.description.trim() }
    setSaving(true)
    setError('')
    try {
      const savedProject = modal.mode === 'edit' ? await updateProject(modal.project.id, cleanedValues) : await createProject(cleanedValues)
      setProjects((current) => modal.mode === 'edit' ? current.map((project) => project.id === savedProject.id ? savedProject : project) : [savedProject, ...current])
      setSuccess(modal.mode === 'edit' ? 'Project updated successfully.' : 'Project created successfully.')
      setModal(null)
    } catch (saveError) {
      setError(saveError.response?.data?.message || 'Unable to save the project.')
    } finally {
      setSaving(false)
    }
  }
  const handleDelete = async () => {
    if (!canManage || !deleteTarget || deleting) return
    setDeleting(true)
    setError('')
    try {
      await deleteProject(deleteTarget.id)
      setProjects((current) => current.filter((project) => project.id !== deleteTarget.id))
      setSuccess('Project deleted successfully.')
      setDeleteTarget(null)
    } catch (deleteError) {
      setError(deleteError.response?.data?.message || 'Unable to delete the project.')
    } finally {
      setDeleting(false)
    }
  }
  const hasFilters = search || statusFilter !== 'All statuses'
  const clearFilters = () => { setSearch(''); setStatusFilter('All statuses') }

  return <div className="mx-auto max-w-[1600px] px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
    <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="mb-3 text-sm font-semibold text-indigo-600 dark:text-indigo-400">Workspace / Projects</p><h1 className="text-3xl font-semibold tracking-[-0.045em] text-slate-950 dark:text-white sm:text-4xl">Build momentum across projects.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">Keep project goals, timelines, and task progress visible in one focused view.</p></div>{canManage && <Button onClick={() => setModal({ mode: 'create', project: null })}><Plus size={17} /> Create project</Button>}</div>
    {error && <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
    {success && <p role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">{success}</p>}
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="flex flex-col gap-4 border-b border-slate-100 p-4 dark:border-slate-800 sm:p-5 lg:flex-row lg:items-center lg:justify-between"><div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-950 lg:max-w-md"><Search size={17} className="shrink-0 text-slate-400" /><label htmlFor="project-search" className="sr-only">Search projects by name</label><input id="project-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by project name..." className="h-11 min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white" /></div><div className="flex items-center gap-3"><span className="hidden text-xs font-semibold text-slate-400 sm:inline">Filter by status</span><select aria-label="Filter projects by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-600 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 sm:w-auto"><option>All statuses</option>{statuses.map((status) => <option key={status}>{status}</option>)}</select></div></div>{loading ? <div className="px-6 py-20 text-center text-sm text-slate-500">Loading projects...</div> : filteredProjects.length ? <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">{filteredProjects.map(({ project, stats }) => <ProjectCard key={project.id} project={project} stats={stats} canManage={canManage} onView={() => setModal({ mode: 'view', project })} onEdit={() => setModal({ mode: 'edit', project })} onDelete={() => setDeleteTarget(project)} />)}</div> : <div className="px-6 py-16 text-center"><div className="mx-auto grid size-14 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500"><Inbox size={25} /></div><h2 className="mt-5 text-lg font-semibold">{hasFilters ? 'No projects match those filters' : 'No projects yet'}</h2><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500 dark:text-slate-400">{hasFilters ? 'Try a different search or clear the filter to see more projects.' : canManage ? 'Create your first project to start organizing delivery.' : 'Projects created by your manager will appear here.'}</p><div className="mt-5 flex justify-center gap-3">{hasFilters && <Button type="button" variant="secondary" onClick={clearFilters}>Clear filters</Button>}{canManage && <Button type="button" onClick={() => setModal({ mode: 'create', project: null })}><Plus size={16} /> Create project</Button>}</div></div>}<div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-4 text-xs text-slate-400 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-6"><span>Showing {filteredProjects.length} of {projects.length} projects</span><span className="inline-flex items-center gap-1.5"><ClipboardList size={13} /> Progress is derived from your permitted database tasks.</span></div></section>
    {modal && <ProjectModal key={`${modal.mode}-${modal.project?.id || 'new'}`} mode={modal.mode} project={modal.project} onClose={() => setModal(null)} onSave={handleSave} onEdit={() => setModal({ mode: 'edit', project: modal.project })} saving={saving} />}
    {deleteTarget && <DeleteDialog project={deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete} deleting={deleting} />}
  </div>
}

export default Projects
