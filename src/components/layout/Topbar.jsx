import { ChevronDown, LogOut, Menu, Settings } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import BrandMark from '../common/BrandMark'
import ThemeToggle from '../common/ThemeToggle'
import { getDashboardNavigation } from '../common/dashboardNavigation'
import { useAuth } from '../../hooks/useAuth'

function Topbar({ onOpenMobile }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef(null)

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) setProfileOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [])

  const activeItem = getDashboardNavigation(user?.role).flatMap((group) => group.items).find((item) => item.to === location.pathname)
  const pageTitle = activeItem?.label || 'Dashboard'
  const initials = user?.name?.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'TF'

  const handleLogout = () => {
    setProfileOpen(false)
    logout()
    navigate('/login')
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 shadow-[0_1px_0_rgb(15_23_42/0.02)] backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/85 dark:shadow-none">
      <div className="flex h-[76px] items-center justify-between px-4 sm:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={onOpenMobile} aria-label="Open navigation" className="grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-indigo-200 hover:text-indigo-600 lg:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"><Menu size={19} /></button>
          <div className="lg:hidden"><BrandMark compact /></div>
          <div className="hidden min-w-0 lg:block"><p className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">{pageTitle}</p><p className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500"><span className="size-1 rounded-full bg-indigo-500" />Workspace <span className="text-slate-300 dark:text-slate-700">/</span> {pageTitle}</p></div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />
          <div className="hidden h-8 w-px bg-slate-200 sm:block dark:bg-slate-800" />
          <div className="relative" ref={profileRef}>
            <button type="button" onClick={() => setProfileOpen((open) => !open)} aria-expanded={profileOpen} aria-haspopup="menu" className="flex items-center gap-2 rounded-xl border border-transparent p-1.5 pr-2 transition hover:border-slate-200 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/10 dark:hover:border-slate-800 dark:hover:bg-slate-900">
              <span className="grid size-9 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold text-white shadow-md shadow-indigo-600/20 dark:from-indigo-400 dark:to-violet-500">{initials}</span>
              <span className="hidden text-left sm:block"><span className="block max-w-32 truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{user?.name || 'Workspace user'}</span><span className="block text-[11px] capitalize text-slate-400">{user?.role || 'member'}</span></span>
              <ChevronDown size={16} className={`hidden text-slate-400 transition sm:block ${profileOpen ? 'rotate-180' : ''}`} />
            </button>
            {profileOpen && <div role="menu" className="absolute right-0 top-14 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/30">
              <div className="border-b border-slate-100 px-3 pb-3 pt-2 dark:border-slate-800"><p className="truncate text-sm font-semibold">{user?.name}</p><p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{user?.email}</p></div>
              <div className="pt-2">
                <button type="button" role="menuitem" onClick={() => { setProfileOpen(false); navigate('/dashboard/settings') }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"><Settings size={17} /> Account settings</button>
                <button type="button" role="menuitem" onClick={handleLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"><LogOut size={17} /> Log out</button>
              </div>
            </div>}
          </div>
        </div>
      </div>
    </header>
  )
}

export default Topbar
