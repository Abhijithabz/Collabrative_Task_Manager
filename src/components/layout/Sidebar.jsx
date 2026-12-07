import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import BrandMark from '../common/BrandMark'
import { getDashboardNavigation } from '../common/dashboardNavigation'
import { useAuth } from '../../hooks/useAuth'

function Sidebar({ collapsed, mobileOpen, onToggleCollapse, onCloseMobile }) {
  const { user } = useAuth()
  const navigation = getDashboardNavigation(user?.role)

  return (
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white shadow-[12px_0_40px_rgb(49_46_129/0.05)] transition-[transform,width] duration-300 dark:border-slate-800 dark:bg-[#080b1b] dark:shadow-black/20 lg:sticky lg:top-0 lg:bottom-auto lg:left-auto lg:h-screen lg:translate-x-0 lg:shrink-0 ${collapsed ? 'lg:w-20' : 'lg:w-72'} ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="flex h-20 items-center justify-between border-b border-slate-100/80 bg-gradient-to-r from-white to-indigo-50/30 px-5 dark:border-slate-800/80 dark:from-[#080b1b] dark:to-indigo-950/20 lg:px-4">
        <NavLink to="/dashboard" aria-label="Go to dashboard" onClick={onCloseMobile}>
          <BrandMark compact iconOnly={collapsed} />
        </NavLink>
        <div className="flex items-center gap-1">
          <button type="button" onClick={onToggleCollapse} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="hidden size-9 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 lg:grid dark:hover:bg-slate-900 dark:hover:text-slate-200">
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <button type="button" onClick={onCloseMobile} aria-label="Close navigation" className="grid size-9 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden dark:hover:bg-slate-900 dark:hover:text-slate-200"><X size={19} /></button>
        </div>
      </div>

      <nav className="flex-1 space-y-8 overflow-y-auto px-3 py-6 scrollbar-thin" aria-label="Main navigation">
        {navigation.map((group) => (
          <div key={group.label}>
            <p className={`mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-600 ${collapsed ? 'lg:px-0 lg:text-center lg:text-[0px]' : ''}`}>{group.label}<span className={collapsed ? 'lg:text-[10px]' : 'hidden'}>•</span></p>
            <div className="space-y-1">
              {group.items.map(({ label, to, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={onCloseMobile}
                  title={collapsed ? label : undefined}
                  className={({ isActive }) => `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${isActive ? 'bg-indigo-50 text-indigo-700 shadow-sm shadow-indigo-100/70 dark:bg-indigo-950/50 dark:text-indigo-300 dark:shadow-none' : 'text-slate-500 hover:translate-x-0.5 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white'} ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
                >
                  {({ isActive }) => <><span className={`grid size-8 shrink-0 place-items-center rounded-lg transition ${isActive ? 'bg-white text-indigo-600 shadow-sm shadow-indigo-200/60 dark:bg-indigo-900/50 dark:text-indigo-300 dark:shadow-none' : 'text-slate-400 group-hover:bg-white group-hover:text-indigo-500 dark:text-slate-500 dark:group-hover:bg-slate-900 dark:group-hover:text-indigo-300'}`}><Icon size={17} strokeWidth={isActive ? 2.4 : 2} /></span><span className={collapsed ? 'lg:hidden' : ''}>{label}</span>{isActive && <span className={`ml-auto size-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400 ${collapsed ? 'lg:hidden' : ''}`} />}</>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

    </aside>
  )
}

export default Sidebar
