import { Code2, ShieldCheck, TestTube2, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getTeamMembers, updateUserRole } from '../../services/userApi'

const roleLabels = { user: 'User', developer: 'Developer', qa_tester: 'QA Tester' }

function Team() {
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState('')

  useEffect(() => { getTeamMembers().then(setMembers).catch((requestError) => setError(requestError.response?.data?.message || 'Unable to load team members.')).finally(() => setLoading(false)) }, [])
  const changeRole = async (member, role) => {
    setSavingId(member._id); setError('')
    try { const updated = await updateUserRole(member._id, role); setMembers((current) => current.map((item) => item._id === updated.id ? { ...item, role: updated.role } : item)) } catch (requestError) { setError(requestError.response?.data?.message || 'Unable to update the team member role.') } finally { setSavingId('') }
  }
  const roleIcon = (role) => role === 'developer' ? <Code2 size={14} /> : role === 'qa_tester' ? <TestTube2 size={14} /> : <ShieldCheck size={14} />

  return <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:py-10"><div className="mb-8"><p className="mb-3 text-sm font-semibold text-indigo-600 dark:text-indigo-400">Workspace / Team</p><h1 className="text-3xl font-semibold tracking-[-0.045em] text-slate-950 dark:text-white sm:text-4xl">Build the right delivery team.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">Managers can grant Developer or QA Tester access for existing User accounts. Public signup never creates privileged roles.</p></div>{error && <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}<section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5 dark:border-slate-800"><div className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300"><Users size={19} /></div><div><h2 className="text-base font-semibold">Assignable team members</h2><p className="text-xs text-slate-500 dark:text-slate-400">Developer and QA Tester accounts receive role-specific work from the backend.</p></div></div>{loading ? <div className="px-6 py-16 text-center text-sm text-slate-500">Loading team members...</div> : members.length ? <div className="divide-y divide-slate-100 dark:divide-slate-800">{members.map((member) => <div key={member._id} className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"><div className="flex items-center gap-3"><div className="grid size-10 place-items-center rounded-xl bg-indigo-100 font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">{member.name.slice(0, 1).toUpperCase()}</div><div><p className="text-sm font-semibold">{member.name}</p><p className="text-xs text-slate-500 dark:text-slate-400">{member.email}</p></div></div><div className="flex items-center gap-3"><span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">{roleIcon(member.role)}{roleLabels[member.role] || member.role}</span><select aria-label={`Change role for ${member.name}`} value={member.role} disabled={savingId === member._id} onChange={(event) => changeRole(member, event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"><option value="user">User</option><option value="developer">Developer</option><option value="qa_tester">QA Tester</option></select></div></div>)}</div> : <div className="px-6 py-16 text-center text-sm text-slate-500">No assignable team members found.</div>}</section></div>
}

export default Team
