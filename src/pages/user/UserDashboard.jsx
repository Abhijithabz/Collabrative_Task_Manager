import { CheckCircle2, Clock3, ListTodo, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import DeveloperTaskTools from '../../components/common/DeveloperTaskTools'
import { useAuth } from '../../hooks/useAuth'
import { getTasks, updateTaskStatus } from '../../services/taskApi'

const statusStyles = {
  Backlog: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  'To Do': 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  'In Progress': 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300',
  'Code Review': 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300',
  'Ready for QA': 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300',
  Rework: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
  Done: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  Completed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
}
const userStatuses = ['To Do', 'In Progress', 'Completed']
const developerStatuses = ['Backlog', 'To Do', 'In Progress', 'Code Review', 'Ready for QA', 'Done', 'Rework', 'Completed']

function UserDashboard() {
  const { user } = useAuth()
  const isDeveloper = user?.role === 'developer'
  const statuses = isDeveloper ? developerStatuses : userStatuses
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    getTasks().then(setTasks).catch((loadError) => setError(loadError.response?.data?.message || 'Unable to load your tasks.')).finally(() => setLoading(false))
  }, [])

  const assignedTasks = useMemo(() => tasks, [tasks])
  const completedCount = assignedTasks.filter((task) => task.status === 'Completed' || task.status === 'Done').length
  const inProgressCount = assignedTasks.filter((task) => task.status === 'In Progress').length
  const handleStatusChange = (taskId, status) => updateTaskStatus(taskId, status).then((updatedTask) => setTasks((current) => current.map((task) => task.id === taskId ? updatedTask : task))).catch((statusError) => setError(statusError.response?.data?.message || 'Unable to update task status.'))

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:py-10">
      <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="mb-3 text-sm font-semibold text-indigo-600 dark:text-indigo-400">Personal workspace</p><h1 className="text-3xl font-semibold tracking-[-0.045em] text-slate-950 dark:text-white sm:text-4xl">Good morning, {user?.name || 'there'}.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">{isDeveloper ? 'Move assigned work through development and keep implementation details visible.' : 'Focus on the work assigned to you and keep your team up to date with clear progress.'}</p></div><span className="inline-flex w-fit items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300"><Sparkles size={14} /> {isDeveloper ? 'Developer view' : 'User view'}</span></div>
      <section className="grid gap-4 sm:grid-cols-3"><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300"><ListTodo size={19} /></div><p className="mt-6 text-sm text-slate-500 dark:text-slate-400">Assigned tasks</p><p className="mt-1 text-3xl font-semibold">{assignedTasks.length}</p></div><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300"><Clock3 size={19} /></div><p className="mt-6 text-sm text-slate-500 dark:text-slate-400">In progress</p><p className="mt-1 text-3xl font-semibold">{inProgressCount}</p></div><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300"><CheckCircle2 size={19} /></div><p className="mt-6 text-sm text-slate-500 dark:text-slate-400">Completed</p><p className="mt-1 text-3xl font-semibold">{completedCount}</p></div></section>
      {error && <p role="alert" className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="border-b border-slate-100 px-5 py-5 dark:border-slate-800 sm:px-6"><h2 className="text-base font-semibold">My assigned work</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{isDeveloper ? 'Update development status and record implementation context for your assigned tasks.' : 'You can update the status of tasks assigned to you.'}</p></div>
        {loading ? <div className="px-6 py-14 text-center text-sm text-slate-500">Loading your tasks...</div> : assignedTasks.length ? <div className="divide-y divide-slate-100 dark:divide-slate-800">{assignedTasks.map((task) => <div key={task.id} className="px-5 py-5 sm:px-6"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">{task.title}</h3><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{task.description} · {task.project} · Due {task.dueDate || 'not set'}</p></div><div className="flex items-center gap-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[task.status] || statusStyles['To Do']}`}>{task.status}</span><select aria-label={`Update status for ${task.title}`} value={task.status} onChange={(event) => handleStatusChange(task.id, event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">{statuses.map((status) => <option key={status}>{status}</option>)}</select></div></div>{isDeveloper && <DeveloperTaskTools task={task} onUpdated={(updatedTask) => setTasks((current) => current.map((item) => item.id === task.id ? updatedTask : item))} />}</div>)}</div> : <div className="px-6 py-14 text-center"><div className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500"><ListTodo size={22} /></div><h3 className="mt-4 text-base font-semibold">No tasks assigned yet</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500 dark:text-slate-400">When a manager assigns work to you, it will appear here.</p></div>}
      </section>
      <p className="mt-5 text-xs text-slate-400 dark:text-slate-500">Task visibility, role permissions and development workflow are enforced by the backend API.</p>
    </div>
  )
}

export default UserDashboard
