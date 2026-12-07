import { BriefcaseBusiness, ShieldCheck, UserRound } from 'lucide-react'

const roles = [
  { value: 'user', label: 'User', description: 'Focus on assigned tasks and team updates.', icon: UserRound },
  { value: 'manager', label: 'Manager', description: 'Create projects, manage delivery and coordinate your team.', icon: BriefcaseBusiness },
]

function RoleCard({ value, onChange }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-slate-700 dark:text-slate-200">Your role</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {roles.map(({ value: role, label, description, icon: Icon }) => {
          const selected = value === role
          return (
            <label key={role} className={`relative cursor-pointer rounded-2xl border p-4 transition-all duration-200 ${selected ? 'border-indigo-500 bg-indigo-50 shadow-sm ring-4 ring-indigo-500/10 dark:border-indigo-400 dark:bg-indigo-950/40' : 'border-slate-200 bg-white/60 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-sm dark:border-slate-700 dark:bg-slate-950/30 dark:hover:border-slate-500'}`}>
              <input type="radio" name="role" value={role} checked={selected} onChange={() => onChange(role)} className="sr-only" />
              <div className="flex items-start gap-3">
                <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${selected ? 'bg-indigo-600 text-white dark:bg-indigo-500' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300'}`}>
                  <Icon size={17} />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-slate-900 dark:text-white">{label}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-slate-500 dark:text-slate-400">{description}</span>
                </span>
              </div>
            </label>
          )
        })}
      </div>
      <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"><ShieldCheck size={13} /> Developer and QA Tester access is assigned by Managers after account creation.</p>
    </fieldset>
  )
}

export default RoleCard
