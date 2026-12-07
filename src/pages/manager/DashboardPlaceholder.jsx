import { ArrowUpRight, CheckCircle2, Clock3, FolderKanban, Sparkles } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'

const sectionCopy = {
  '/dashboard': { eyebrow: 'Your workspace', title: null, description: 'Your dashboard foundation is ready. The project views will land here next.' },
  '/dashboard/tasks': { eyebrow: 'My Tasks', title: 'Your work, at a glance.', description: 'Task lists and personal priorities will be connected here in the next stage.' },
  '/dashboard/projects': { eyebrow: 'Projects', title: 'Keep every project moving.', description: 'Project boards and delivery timelines will be connected here in the next stage.' },
  '/dashboard/requirements': { eyebrow: 'Requirements', title: 'Turn ideas into clear scope.', description: 'Requirements and acceptance criteria will be organized here in the next stage.' },
  '/dashboard/sprints': { eyebrow: 'Sprints', title: 'Plan the next increment.', description: 'Sprint planning and progress tracking will be connected here in the next stage.' },
  '/dashboard/team': { eyebrow: 'Team', title: 'Work better together.', description: 'Team collaboration and ownership views will be connected here in the next stage.' },
  '/dashboard/qa': { eyebrow: 'QA Management', title: 'Ship with confidence.', description: 'Quality workflows and test coverage will be connected here in the next stage.' },
  '/dashboard/bugs': { eyebrow: 'Bug Tracking', title: 'Make issues visible.', description: 'Bug triage and resolution workflows will be connected here in the next stage.' },
  '/dashboard/reports': { eyebrow: 'Reports', title: 'See the signal in your work.', description: 'Project reporting and delivery insights will be connected here in the next stage.' },
  '/dashboard/settings': { eyebrow: 'Settings', title: 'Make Taskflow yours.', description: 'Workspace preferences and account settings will be connected here in the next stage.' },
}

function DashboardPlaceholder() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const copy = sectionCopy[pathname] || sectionCopy['/dashboard']
  const isDashboard = pathname === '/dashboard'

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:py-14">
      <div className="mb-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div><p className="mb-3 text-sm font-semibold text-indigo-600 dark:text-indigo-400">{copy.eyebrow}</p><h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">{isDashboard ? `Good to see you, ${user?.name}.` : copy.title}</h1><p className="mt-3 max-w-xl text-slate-500 dark:text-slate-400">{copy.description}</p></div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm dark:border-indigo-900/60 dark:from-indigo-950/50 dark:to-violet-950/30 dark:text-indigo-300"><Sparkles size={14} /> Foundation stage</span>
      </div>
      {isDashboard && <section className="grid gap-4 sm:grid-cols-3">
        {[{ label: 'Active projects', value: '-', icon: FolderKanban }, { label: 'Tasks in progress', value: '-', icon: Clock3 }, { label: 'Completed this week', value: '-', icon: CheckCircle2 }].map(({ label, value, icon: Icon }) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="mb-8 flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"><Icon size={19} /></div><p className="text-sm text-slate-500 dark:text-slate-400">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></div>)}</section>}
      <section className="relative mt-6 overflow-hidden rounded-2xl border border-dashed border-indigo-200 bg-gradient-to-br from-indigo-50/90 via-white to-violet-50/70 p-8 shadow-sm dark:border-indigo-900/60 dark:from-indigo-950/30 dark:via-slate-900 dark:to-violet-950/20 sm:p-12"><div className="absolute -right-16 -top-16 size-48 rounded-full bg-indigo-400/10 blur-3xl" /><div className="relative mx-auto max-w-lg text-center"><div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/20 dark:from-indigo-500 dark:to-violet-500"><ArrowUpRight size={25} /></div><h2 className="text-xl font-semibold">{isDashboard ? 'Your task command center is next' : `${copy.eyebrow} is coming next`}</h2><p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">Authentication, navigation, and theme support are in place. The working {copy.eyebrow.toLowerCase()} experience will be connected in the next stage.</p></div></section>
    </div>
  )
}

export default DashboardPlaceholder
