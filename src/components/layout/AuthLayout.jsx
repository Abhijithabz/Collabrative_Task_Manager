import { ArrowUpRight, Check, Layers3, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import BrandMark from '../common/BrandMark'
import ThemeToggle from '../common/ThemeToggle'

function AuthLayout({ children, eyebrow, title, description }) {
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_right,_rgb(224_231_255/0.6),_transparent_35%),_#f8fafc] text-slate-950 transition-colors dark:bg-[radial-gradient(circle_at_top_right,_rgb(49_46_129/0.18),_transparent_35%),_#020617] dark:text-white">
      <div className="mx-auto grid min-h-screen max-w-[1600px] lg:grid-cols-[minmax(420px,0.9fr)_minmax(560px,1.1fr)]">
        <section className="relative hidden overflow-hidden bg-[#101a3d] px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
          <div className="absolute -right-24 -top-24 size-80 rounded-full bg-indigo-500/25 blur-3xl" />
          <div className="absolute -bottom-20 -left-20 size-72 rounded-full bg-cyan-400/10 blur-3xl" />
          <Link to="/login" className="relative w-fit"><BrandMark /></Link>
          <div className="relative max-w-lg pb-8">
            <p className="mb-5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-indigo-200"><Sparkles size={15} /> Move work forward</p>
            <h1 className="max-w-md text-4xl font-semibold leading-tight tracking-[-0.04em] xl:text-5xl">A calmer way to coordinate great work.</h1>
            <p className="mt-6 max-w-md text-base leading-7 text-indigo-100/75">Bring your team, priorities, and progress into one focused workspace built for momentum.</p>
            <div className="mt-10 space-y-4 text-sm text-indigo-50/90">
              {['One clear view of every project', 'Simple handoffs across your team', 'Designed for focused execution'].map((item) => <p key={item} className="flex items-center gap-3"><span className="grid size-5 place-items-center rounded-full bg-white/10 text-indigo-200"><Check size={13} strokeWidth={3} /></span>{item}</p>)}
            </div>
            <div className="mt-14 flex items-center gap-3 text-xs text-indigo-200/80"><Layers3 size={16} /> Built for modern, collaborative teams <ArrowUpRight size={14} /></div>
          </div>
          <p className="relative text-xs text-indigo-200/60">© 2026 Taskflow workspace</p>
        </section>
        <section className="flex min-h-screen flex-col bg-white/35 px-5 py-6 sm:px-10 lg:px-16 lg:py-10 xl:px-24 dark:bg-slate-950/20">
          <div className="flex items-center justify-between lg:justify-end">
            <Link to="/login" className="lg:hidden"><BrandMark compact /></Link>
            <ThemeToggle />
          </div>
          <div className="flex flex-1 items-center justify-center py-12 lg:py-8">
            <div className="w-full max-w-md">
              <div className="mb-8">
                <p className="mb-3 inline-flex rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-indigo-600 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-400">{eyebrow}</p>
                <h2 className="text-3xl font-semibold tracking-[-0.04em] text-slate-950 dark:text-white sm:text-4xl">{title}</h2>
                <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">{description}</p>
              </div>
              <div className="rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-[0_24px_70px_rgb(49_46_129/0.1)] backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-black/30 sm:p-8">
                {children}
              </div>
            </div>
          </div>
          <p className="text-center text-xs text-slate-400 dark:text-slate-600">Your workspace, thoughtfully organized.</p>
        </section>
      </div>
    </main>
  )
}

export default AuthLayout
