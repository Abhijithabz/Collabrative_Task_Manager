import { CheckSquare } from 'lucide-react'

function BrandMark({ compact = false, iconOnly = false }) {
  return (
    <div className={`flex items-center ${iconOnly ? '' : 'gap-3'} ${compact ? 'gap-2' : ''}`}>
      <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-600/25 dark:from-indigo-400 dark:to-violet-500">
        <CheckSquare size={compact ? 19 : 21} strokeWidth={2.4} />
      </div>
      {!iconOnly && <div>
        <p className={`font-semibold tracking-tight text-slate-950 dark:text-white ${compact ? 'text-sm' : 'text-base'}`}>
          Taskflow
        </p>
        {!compact && <p className="text-xs text-slate-500 dark:text-slate-400">Collaborative workspace</p>}
      </div>}
    </div>
  )
}

export default BrandMark
