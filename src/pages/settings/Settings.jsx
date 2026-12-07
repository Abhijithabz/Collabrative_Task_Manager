import {
  Bell,
  Check,
  KeyRound,
  LogOut,
  Monitor,
  Moon,
  Save,
  ShieldCheck,
  Sun,
  UserRound,
  UsersRound,
  WalletCards,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../components/common/Button'
import TextField from '../../components/common/TextField'
import { useAuth } from '../../hooks/useAuth'
import { useTheme } from '../../hooks/useTheme'
import { changePassword, getSettings, updatePreferences, updateProfile, updateWorkspace } from '../../services/settingsApi'

const tabs = [
  { id: 'profile', label: 'Profile', description: 'Personal details', icon: UserRound },
  { id: 'account', label: 'Account & security', description: 'Password and access', icon: KeyRound },
  { id: 'workspace', label: 'Workspace', description: 'Name and description', icon: UsersRound },
  { id: 'appearance', label: 'Appearance', description: 'Theme preferences', icon: WalletCards },
  { id: 'notifications', label: 'Notifications', description: 'Choose what you hear about', icon: Bell },
]

const defaultNotifications = { taskAssignments: true, taskUpdates: true, sprintUpdates: true, qaAlerts: true }

function formatDate(value) {
  if (!value) return 'Not available'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))
}

function Notice({ notice }) {
  if (!notice.message) return null
  const success = notice.type === 'success'
  return <p role={success ? 'status' : 'alert'} className={`mb-6 rounded-xl border px-4 py-3 text-sm ${success ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300' : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300'}`}>{notice.message}</p>
}

function Section({ title, description, children, onSubmit, submitLabel = 'Save changes', loading = false }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7"><div className="mb-6"><h2 className="text-lg font-semibold text-slate-950 dark:text-white">{title}</h2><p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">{description}</p></div>{onSubmit ? <form onSubmit={onSubmit} className="space-y-5">{children}<div className="flex justify-end border-t border-slate-100 pt-5 dark:border-slate-800"><Button type="submit" loading={loading}><Save size={16} />{submitLabel}</Button></div></form> : children}</section>
}

function Toggle({ checked, onChange, label, description }) {
  return <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-indigo-200 dark:border-slate-700 dark:bg-slate-950/40 dark:hover:border-indigo-800"><span><span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">{label}</span><span className="mt-1 block text-xs leading-5 text-slate-500 dark:text-slate-400">{description}</span></span><span className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}><input type="checkbox" className="sr-only" checked={checked} onChange={(event) => onChange(event.target.checked)} /><span className={`absolute top-1 size-4 rounded-full bg-white shadow transition ${checked ? 'left-6' : 'left-1'}`} /></span></label>
}

function Settings() {
  const navigate = useNavigate()
  const { user, updateUser, logout } = useAuth()
  const { theme, setTheme } = useTheme()
  const [activeTab, setActiveTab] = useState('profile')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState({ type: '', message: '' })
  const [profile, setProfile] = useState({ name: '', jobTitle: '', timezone: '', bio: '' })
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [workspace, setWorkspace] = useState({ name: '', description: '' })
  const [notifications, setNotifications] = useState(defaultNotifications)
  const [security, setSecurity] = useState({})

  useEffect(() => {
    let active = true
    getSettings().then((data) => {
      if (!active) return
      const nextUser = data.user || {}
      setProfile({ name: nextUser?.name || '', jobTitle: nextUser?.jobTitle || '', timezone: nextUser?.timezone || 'Asia/Kolkata', bio: nextUser?.bio || '' })
      setNotifications({ ...defaultNotifications, ...(nextUser?.preferences?.notifications || {}) })
      if (nextUser?.preferences?.theme) setTheme(nextUser.preferences.theme)
      setWorkspace({ name: data.workspace?.name || '', description: data.workspace?.description || '' })
      setSecurity(data.security || {})
      updateUser(nextUser)
    }).catch((error) => {
      if (active) setNotice({ type: 'error', message: error.response?.data?.message || 'Unable to load settings.' })
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [setTheme, updateUser])

  const showResult = (type, message) => setNotice({ type, message })

  const saveProfile = async (event) => {
    event.preventDefault()
    if (!profile.name.trim() || profile.name.trim().length < 2) return showResult('error', 'Name must be at least 2 characters.')
    setSaving(true)
    try { const data = await updateProfile(profile); updateUser(data.user); showResult('success', data.message) } catch (error) { showResult('error', error.response?.data?.message || 'Unable to update profile.') } finally { setSaving(false) }
  }

  const savePassword = async (event) => {
    event.preventDefault()
    if (passwords.newPassword.length < 8) return showResult('error', 'New password must be at least 8 characters.')
    if (passwords.newPassword !== passwords.confirmPassword) return showResult('error', 'New passwords do not match.')
    setSaving(true)
    try { const data = await changePassword(passwords); setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' }); setSecurity((current) => ({ ...current, lastPasswordChangedAt: new Date().toISOString() })); showResult('success', data.message) } catch (error) { showResult('error', error.response?.data?.message || 'Unable to change password.') } finally { setSaving(false) }
  }

  const saveWorkspace = async (event) => {
    event.preventDefault()
    if (!workspace.name.trim() || workspace.name.trim().length < 2) return showResult('error', 'Workspace name must be at least 2 characters.')
    setSaving(true)
    try { const data = await updateWorkspace(workspace); setWorkspace({ name: data.workspace.name, description: data.workspace.description || '' }); showResult('success', data.message) } catch (error) { showResult('error', error.response?.data?.message || 'Unable to update workspace.') } finally { setSaving(false) }
  }

  const savePreferences = async (event) => {
    event.preventDefault()
    setSaving(true)
    try { const data = await updatePreferences({ theme, notifications }); updateUser(data.user); showResult('success', data.message) } catch (error) { showResult('error', error.response?.data?.message || 'Unable to save preferences.') } finally { setSaving(false) }
  }

  const handleLogout = () => { logout(); navigate('/login', { replace: true }) }
  const isManager = user?.role === 'manager'

  if (loading) return <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8"><div className="rounded-2xl border border-slate-200 bg-white px-6 py-20 text-center text-sm text-slate-500 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">Loading your settings...</div></div>

  return <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:py-10"><div className="mb-8"><p className="mb-3 text-sm font-semibold text-indigo-600 dark:text-indigo-400">Manage / Settings</p><h1 className="text-3xl font-semibold tracking-[-0.045em] text-slate-950 dark:text-white sm:text-4xl">Make Taskflow yours.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">Manage your profile, account security, workspace preferences and notifications.</p></div><Notice notice={notice} /><div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]"><aside className="h-fit rounded-2xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900"><nav aria-label="Settings sections" className="space-y-1">{tabs.map(({ id, label, description, icon: Icon }) => <button key={id} type="button" onClick={() => { setActiveTab(id); setNotice({ type: '', message: '' }) }} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition ${activeTab === id ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300' : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/70'}`}><span className={`grid size-9 shrink-0 place-items-center rounded-lg ${activeTab === id ? 'bg-indigo-600 text-white dark:bg-indigo-500' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300'}`}><Icon size={17} /></span><span><span className="block text-sm font-semibold">{label}</span><span className="mt-0.5 block text-xs text-slate-400 dark:text-slate-500">{description}</span></span></button>)}</nav><div className="mt-3 border-t border-slate-100 p-2 pt-3 dark:border-slate-800"><button type="button" onClick={handleLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"><LogOut size={17} /> Log out</button></div></aside><div className="min-w-0">{activeTab === 'profile' && <Section title="Profile information" description="Keep your personal details up to date for your team." onSubmit={saveProfile} loading={saving}><div className="grid gap-5 sm:grid-cols-2"><TextField id="settings-name" label="Full name" value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} autoComplete="name" /><TextField id="settings-email" label="Email address" value={user?.email || ''} disabled /><TextField id="settings-job-title" label="Job title" placeholder="Product manager" value={profile.jobTitle} onChange={(event) => setProfile({ ...profile, jobTitle: event.target.value })} /><TextField id="settings-timezone" label="Timezone" placeholder="Asia/Kolkata" value={profile.timezone} onChange={(event) => setProfile({ ...profile, timezone: event.target.value })} /></div><div><label htmlFor="settings-bio" className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200">Short bio</label><textarea id="settings-bio" rows="4" maxLength="500" value={profile.bio} onChange={(event) => setProfile({ ...profile, bio: event.target.value })} placeholder="A short introduction for your workspace profile..." className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950/70 dark:text-white dark:focus:bg-slate-950" /></div></Section>}{activeTab === 'account' && <div className="space-y-6"><Section title="Change password" description="Use a strong password you do not reuse on other services." onSubmit={savePassword} submitLabel="Update password" loading={saving}><div className="grid gap-5 sm:grid-cols-2"><TextField id="current-password" label="Current password" type="password" value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })} autoComplete="current-password" /><div /><TextField id="new-password" label="New password" type="password" value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })} autoComplete="new-password" /><TextField id="confirm-new-password" label="Confirm new password" type="password" value={passwords.confirmPassword} onChange={(event) => setPasswords({ ...passwords, confirmPassword: event.target.value })} autoComplete="new-password" /></div></Section><section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7"><div className="mb-5 flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300"><ShieldCheck size={19} /></span><div><h2 className="text-lg font-semibold">Security overview</h2><p className="text-sm text-slate-500 dark:text-slate-400">Non-sensitive account security information.</p></div></div><dl className="grid gap-4 sm:grid-cols-2"><div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Account role</dt><dd className="mt-1 text-sm font-semibold capitalize">{user?.role?.replace('_', ' ')}</dd></div><div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Account created</dt><dd className="mt-1 text-sm font-semibold">{formatDate(security.accountCreatedAt)}</dd></div><div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Last password change</dt><dd className="mt-1 text-sm font-semibold">{formatDate(security.lastPasswordChangedAt)}</dd></div><div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Password storage</dt><dd className="mt-1 text-sm font-semibold">Encrypted hash</dd></div></dl></section></div>}{activeTab === 'workspace' && <Section title="Workspace settings" description={isManager ? 'Update the workspace identity shown to your team.' : 'Workspace settings can only be changed by a Manager.'} onSubmit={isManager ? saveWorkspace : undefined} loading={saving}><div className="grid gap-5"><TextField id="workspace-name" label="Workspace name" value={workspace.name} onChange={(event) => setWorkspace({ ...workspace, name: event.target.value })} disabled={!isManager} /><div><label htmlFor="workspace-description" className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200">Description</label><textarea id="workspace-description" rows="5" maxLength="1000" value={workspace.description} onChange={(event) => setWorkspace({ ...workspace, description: event.target.value })} disabled={!isManager} placeholder={isManager ? 'Describe what this workspace is for...' : 'No workspace is assigned to this account yet.'} className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950/70 dark:text-white dark:focus:bg-slate-950" /></div></div></Section>}{activeTab === 'appearance' && <Section title="Appearance" description="Choose how Taskflow looks. Your selection applies immediately and can be saved to your account." onSubmit={savePreferences} submitLabel="Save appearance" loading={saving}><div className="grid gap-3 sm:grid-cols-3">{[{ value: 'light', label: 'Light', description: 'Bright surfaces', icon: Sun }, { value: 'dark', label: 'Dark', description: 'Low-light workspace', icon: Moon }, { value: 'system', label: 'System', description: 'Follow device setting', icon: Monitor }].map(({ value, label, description, icon: Icon }) => <label key={value} className={`cursor-pointer rounded-2xl border p-4 transition ${theme === value ? 'border-indigo-500 bg-indigo-50 ring-4 ring-indigo-500/10 dark:border-indigo-400 dark:bg-indigo-950/40' : 'border-slate-200 hover:border-indigo-200 dark:border-slate-700 dark:hover:border-indigo-800'}`}><input type="radio" name="theme" value={value} checked={theme === value} onChange={() => setTheme(value)} className="sr-only" /><span className="flex items-center justify-between"><span className="grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-200"><Icon size={19} /></span>{theme === value && <Check size={18} className="text-indigo-600 dark:text-indigo-300" />}</span><span className="mt-4 block text-sm font-semibold">{label}</span><span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{description}</span></label>)}</div></Section>}{activeTab === 'notifications' && <Section title="Notification preferences" description="Choose which workspace events should be reflected in your account notifications." onSubmit={savePreferences} submitLabel="Save notifications" loading={saving}><div className="space-y-3"><Toggle checked={notifications.taskAssignments} onChange={(checked) => setNotifications({ ...notifications, taskAssignments: checked })} label="Task assignments" description="When a task is assigned or reassigned to you." /><Toggle checked={notifications.taskUpdates} onChange={(checked) => setNotifications({ ...notifications, taskUpdates: checked })} label="Task updates" description="Status changes, comments and work log updates." /><Toggle checked={notifications.sprintUpdates} onChange={(checked) => setNotifications({ ...notifications, sprintUpdates: checked })} label="Sprint updates" description="Changes to sprint scope, status or deadlines." /><Toggle checked={notifications.qaAlerts} onChange={(checked) => setNotifications({ ...notifications, qaAlerts: checked })} label="QA alerts" description="Test failures, blocked checks and release readiness changes." /></div></Section>}</div></div></div>
}

export default Settings
