import { AlertTriangle, BarChart3, Bug, CalendarRange, CheckCircle2, Clock3, Download, FolderKanban, Inbox, ListTodo, RefreshCw, ShieldCheck, Target, Users } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Button from '../../components/common/Button'
import { getReports } from '../../services/reportApi'

const chartColors = ['#635bff', '#38bdf8', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6', '#06b6d4']

function formatHours(value) {
  return `${Number(value || 0).toLocaleString()}h`
}

function ReportCard({ title, description, icon: Icon, children, className = '' }) {
  return <section className={`rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 ${className}`}><div className="flex items-start gap-3 border-b border-slate-100 px-5 py-5 dark:border-slate-800 sm:px-6"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300"><Icon size={17} /></span><div><h2 className="text-sm font-bold tracking-tight">{title}</h2>{description && <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{description}</p>}</div></div>{children}</section>
}

function MetricCard({ label, value, detail, icon: Icon, tone }) {
  const tones = {
    indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300',
    blue: 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300',
    green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300',
  }
  return <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className={`grid size-10 place-items-center rounded-xl ${tones[tone]}`}><Icon size={18} /></div><p className="mt-5 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">{label}</p><p className="mt-1 text-3xl font-bold tracking-tight text-slate-950 dark:text-white">{value}</p><p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{detail}</p></article>
}

function EmptyReport({ message }) {
  return <div className="px-6 py-12 text-center"><Inbox className="mx-auto text-slate-400" size={27} /><p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">{message}</p></div>
}

function csvValue(value) {
  return `"${String(value ?? '').replaceAll('"', '""')}"`
}

function Reports() {
  const [data, setData] = useState(null)
  const [filters, setFilters] = useState({ project: '', sprint: '', from: '', to: '' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async (nextFilters = filters) => {
    setLoading(true)
    try {
      setData(await getReports(nextFilters))
      setError('')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load reports from MongoDB.')
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    Promise.resolve().then(() => load(filters))
  }, [load, filters])

  const filteredSprints = data?.filters.sprints.filter((sprint) => !filters.project || sprint.project === filters.project) || []
  const clearFilters = () => setFilters({ project: '', sprint: '', from: '', to: '' })

  const exportCsv = () => {
    if (!data) return
    const rows = [['Section', 'Name', 'Status', 'Total', 'Completed', 'In Progress', 'Pending', 'Overdue', 'Progress %', 'Effort Hours']]
    data.projects.forEach((item) => rows.push(['Project progress', item.name, item.status, item.total, item.completed, item.inProgress, item.pending, item.overdue, item.progress, '']))
    data.taskStatus.forEach((item) => rows.push(['Task status', item.name, '', item.value, '', '', '', '', '', '']))
    data.workload.forEach((item) => rows.push(['Developer workload', item.name, '', item.total, item.completed, item.inProgress, item.pending, item.overdue, '', item.effortHours]))
    data.sprints.forEach((item) => rows.push(['Sprint progress', item.sprintId, item.status, item.total, item.completed, '', item.pending, '', item.progress, item.effortHours]))
    data.qa.status.forEach((item) => rows.push(['QA results', item.name, '', item.value, '', '', '', '', '', '']))
    data.bugs.status.forEach((item) => rows.push(['Bug status', item.name, '', item.value, '', '', '', '', '', '']))
    const csv = rows.map((row) => row.map(csvValue).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `taskflow-report-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const stats = data?.stats || {}
  return <div className="mx-auto max-w-[1600px] px-5 py-8 sm:px-8 lg:px-10 lg:py-10"><div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="mb-3 text-sm font-semibold text-indigo-600 dark:text-indigo-400">Management / Reports</p><h1 className="text-3xl font-semibold tracking-[-0.045em] text-slate-950 dark:text-white sm:text-4xl">Turn delivery data into direction.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">Live project, task, sprint, QA and bug reporting for the projects owned by your manager account.</p></div><div className="flex flex-wrap gap-2"><Button type="button" variant="secondary" onClick={exportCsv} disabled={!data}><Download size={16} /> Export CSV</Button><Button type="button" variant="secondary" onClick={() => load(filters)} loading={loading}><RefreshCw size={16} /> Refresh</Button></div></div>{error && <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}<section className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5"><div className="mb-4 flex items-center gap-2"><CalendarRange size={17} className="text-indigo-500" /><div><h2 className="text-sm font-bold">Report filters</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Project and sprint access is enforced by the authenticated Manager API scope.</p></div></div><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_0.8fr_0.8fr_auto]"><select aria-label="Filter reports by project" value={filters.project} onChange={(event) => setFilters({ ...filters, project: event.target.value, sprint: '' })} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"><option value="">All projects</option>{(data?.filters.projects || []).map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select><select aria-label="Filter reports by sprint" value={filters.sprint} onChange={(event) => setFilters({ ...filters, sprint: event.target.value })} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"><option value="">All sprints</option>{filteredSprints.map((sprint) => <option key={sprint.id} value={sprint.id}>{sprint.sprintId}</option>)}</select><input aria-label="Report start date" type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" /><input aria-label="Report end date" type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" /><Button type="button" variant="secondary" onClick={clearFilters} disabled={!filters.project && !filters.sprint && !filters.from && !filters.to}>Clear</Button></div><p className="mt-3 text-[11px] text-slate-400">Date filters apply to task, QA test case and bug records created within the selected range.</p></section>{loading && !data ? <div className="rounded-2xl border border-slate-200 bg-white px-6 py-24 text-center text-sm text-slate-500 shadow-sm dark:border-slate-800 dark:bg-slate-900">Loading live reports from MongoDB...</div> : data && <><section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"><MetricCard label="Projects" value={stats.projects} detail="In the selected scope" icon={FolderKanban} tone="indigo" /><MetricCard label="Total tasks" value={stats.totalTasks} detail={`${formatHours(stats.totalEffortHours)} estimated effort`} icon={ListTodo} tone="blue" /><MetricCard label="Completed" value={stats.completedTasks} detail={`${stats.totalTasks ? Math.round((stats.completedTasks / stats.totalTasks) * 100) : 0}% of scoped tasks`} icon={CheckCircle2} tone="green" /><MetricCard label="In progress" value={stats.inProgressTasks} detail={`${stats.pendingTasks} pending`} icon={Clock3} tone="amber" /><MetricCard label="Overdue" value={stats.overdueTasks} detail="Incomplete past due" icon={AlertTriangle} tone="rose" /></section><section className="mt-6 grid gap-6 xl:grid-cols-2"><ReportCard title="Project progress" description="Completion based on real manager-owned tasks." icon={FolderKanban}>{data.projects.length ? <div className="h-72 p-4"><ResponsiveContainer><BarChart data={data.projects} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}><CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="4 4" /><XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} /><YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(value) => `${value}%`} /><Tooltip formatter={(value) => [`${value}%`, 'Complete']} /><Bar dataKey="progress" fill="#635bff" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div> : <EmptyReport message="No project data is available for this scope." />}</ReportCard><ReportCard title="Task status" description="Completed, in progress, pending and overdue work." icon={BarChart3}>{data.taskStatus.some((item) => item.value > 0) ? <div className="h-72 p-4"><ResponsiveContainer><BarChart data={data.taskStatus} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}><CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="4 4" /><XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} /><YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} /><Tooltip /><Bar dataKey="value" name="Tasks" radius={[6, 6, 0, 0]}>{data.taskStatus.map((item, index) => <Cell key={item.name} fill={chartColors[index]} />)}</Bar></BarChart></ResponsiveContainer></div> : <EmptyReport message="No task records are available for this scope." />}</ReportCard></section><section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)]"><ReportCard title="Developer workload" description="Allocation, progress and estimated effort by assignee." icon={Users}>{data.workload.length ? <><div className="h-72 p-4"><ResponsiveContainer><BarChart data={data.workload} layout="vertical" margin={{ top: 8, right: 12, left: 20, bottom: 8 }}><CartesianGrid horizontal={false} stroke="#e2e8f0" strokeDasharray="4 4" /><XAxis type="number" allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} /><YAxis type="category" dataKey="name" width={90} tick={{ fill: '#94a3b8', fontSize: 11 }} /><Tooltip /><Legend wrapperStyle={{ fontSize: 11 }} /><Bar dataKey="completed" name="Completed" stackId="tasks" fill="#10b981" /><Bar dataKey="inProgress" name="In progress" stackId="tasks" fill="#635bff" /><Bar dataKey="pending" name="Pending" stackId="tasks" fill="#f59e0b" /></BarChart></ResponsiveContainer></div><div className="border-t border-slate-100 dark:border-slate-800"><div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 px-5 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400"><span>Developer</span><span>Tasks</span><span>Effort</span></div>{data.workload.map((item) => <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 border-t border-slate-100 px-5 py-3 text-sm dark:border-slate-800"><span className="truncate font-semibold">{item.name}</span><span className="text-slate-500 dark:text-slate-400">{item.total}</span><span className="text-slate-500 dark:text-slate-400">{formatHours(item.effortHours)}</span></div>)}</div></> : <EmptyReport message="No assigned workload is available." />}</ReportCard><ReportCard title="Sprint completion" description="Progress from tasks assigned to each owned sprint." icon={Target}>{data.sprints.length ? <div className="divide-y divide-slate-100 dark:divide-slate-800">{data.sprints.map((sprint) => <div key={sprint.id} className="px-5 py-4"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{sprint.sprintId}</p><p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{sprint.goal}</p></div><span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">{sprint.progress}%</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" style={{ width: `${sprint.progress}%` }} /></div><p className="mt-2 text-xs text-slate-400">{sprint.completed} of {sprint.total} tasks complete · {formatHours(sprint.effortHours)}</p></div>)}</div> : <EmptyReport message="No sprint data is available for this scope." />}</ReportCard></section><section className="mt-6 grid gap-6 xl:grid-cols-2"><ReportCard title="QA results" description="Latest execution result for manager-owned test cases." icon={ShieldCheck}>{data.qa.available ? <div className="h-80 p-4"><ResponsiveContainer><PieChart><Pie data={data.qa.status.filter((item) => item.value > 0)} dataKey="value" nameKey="name" innerRadius={62} outerRadius={94} paddingAngle={3}>{data.qa.status.filter((item) => item.value > 0).map((item, index) => <Cell key={item.name} fill={chartColors[index + 1]} />)}</Pie><Tooltip /><Legend wrapperStyle={{ fontSize: 11 }} /></PieChart></ResponsiveContainer></div> : <EmptyReport message="No QA test cases are available for the selected projects." />}</ReportCard><ReportCard title="Bug statistics" description="Live bug status from the selected manager-owned delivery scope." icon={Bug}>{data.bugs.total ? <div className="h-80 p-4"><ResponsiveContainer><BarChart data={data.bugs.status} margin={{ top: 8, right: 12, left: 0, bottom: 28 }}><CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="4 4" /><XAxis dataKey="name" angle={-25} textAnchor="end" interval={0} height={55} tick={{ fill: '#94a3b8', fontSize: 10 }} /><YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} /><Tooltip /><Bar dataKey="value" name="Bugs" fill="#f43f5e" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div> : <EmptyReport message="No bugs are recorded for the selected projects." />}</ReportCard></section></>}</div>
}

export default Reports
