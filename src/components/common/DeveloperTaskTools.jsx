import { useState } from 'react'
import { GitBranch, Link2, MessageSquare, Plus, ShieldAlert, Timer } from 'lucide-react'
import Button from './Button'
import TextField from './TextField'
import { addTaskBlocker, addTaskComment, addTaskWorkLog, updateTaskBlocker, updateTaskLinks } from '../../services/taskApi'

function DeveloperTaskTools({ task, onUpdated }) {
  const [comment, setComment] = useState('')
  const [blocker, setBlocker] = useState('')
  const [hours, setHours] = useState('')
  const [note, setNote] = useState('')
  const [links, setLinks] = useState({ branchLink: task.branchLink || '', pullRequestLink: task.pullRequestLink || '', commitLink: task.commitLink || '' })
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  const run = async (operation, success) => {
    setSaving(true); setError(''); setMessage('')
    try { const updated = await operation(); onUpdated(updated); setMessage(success) } catch (requestError) { setError(requestError.response?.data?.message || 'Unable to update this task.') } finally { setSaving(false) }
  }

  return <div className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/20">
    <div className="flex items-center gap-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300"><GitBranch size={16} /> Developer tools</div>
    {(error || message) && <p className={`mt-3 rounded-lg px-3 py-2 text-xs ${error ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300'}`}>{error || message}</p>}
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <form onSubmit={(event) => { event.preventDefault(); if (comment.trim()) run(() => addTaskComment(task.id, comment), 'Comment added.').then(() => setComment('')) }} className="space-y-2">
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300"><MessageSquare size={14} /> Add comment</label>
        <textarea value={comment} onChange={(event) => setComment(event.target.value)} rows="2" placeholder="Share an implementation update..." className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        <Button type="submit" loading={saving} disabled={!comment.trim()}><Plus size={14} /> Comment</Button>
      </form>
      <form onSubmit={(event) => { event.preventDefault(); if (blocker.trim()) run(() => addTaskBlocker(task.id, blocker), 'Blocker added.').then(() => setBlocker('')) }} className="space-y-2">
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300"><ShieldAlert size={14} /> Add blocker</label>
        <textarea value={blocker} onChange={(event) => setBlocker(event.target.value)} rows="2" placeholder="What is blocking this work?" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        <Button type="submit" variant="secondary" loading={saving} disabled={!blocker.trim()}><Plus size={14} /> Blocker</Button>
      </form>
      <form onSubmit={(event) => { event.preventDefault(); run(() => addTaskWorkLog(task.id, { hours: Number(hours), note }), 'Work logged.').then(() => { setHours(''); setNote('') }) }} className="space-y-2">
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300"><Timer size={14} /> Log work</label>
        <div className="grid gap-2 sm:grid-cols-2"><TextField id={`hours-${task.id}`} type="number" min="0.1" max="24" step="0.1" label="Hours" value={hours} onChange={(event) => setHours(event.target.value)} /><TextField id={`note-${task.id}`} label="Note" value={note} onChange={(event) => setNote(event.target.value)} /></div>
        <Button type="submit" variant="secondary" loading={saving} disabled={!hours}><Timer size={14} /> Log hours</Button>
      </form>
      <form onSubmit={(event) => { event.preventDefault(); run(() => updateTaskLinks(task.id, links), 'Development links saved.') }} className="space-y-2">
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300"><Link2 size={14} /> Development links</label>
        {['branchLink', 'pullRequestLink', 'commitLink'].map((name) => <input key={name} value={links[name]} onChange={(event) => setLinks((current) => ({ ...current, [name]: event.target.value }))} placeholder={`${name.replace('Link', '')} URL (https://...)`} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white" />)}
        <Button type="submit" variant="secondary" loading={saving}><Link2 size={14} /> Save links</Button>
      </form>
    </div>
    {(task.comments?.length || task.blockers?.length || task.workLogs?.length) ? <div className="mt-4 space-y-2 border-t border-indigo-100 pt-3 text-xs dark:border-indigo-900/50"><p className="font-semibold text-slate-600 dark:text-slate-300">Recent task notes</p>{task.comments?.slice(-3).map((item) => <p key={item._id} className="text-slate-500 dark:text-slate-400">Comment: {item.body}</p>)}{task.blockers?.filter((item) => item.status === 'Open').map((item) => <p key={item._id} className="flex items-center justify-between gap-3 text-amber-700 dark:text-amber-300">Blocker: {item.description}<button type="button" className="font-semibold underline" onClick={() => run(() => updateTaskBlocker(task.id, item._id, 'Resolved'), 'Blocker resolved.')}>Resolve</button></p>)}{task.workLogs?.slice(-3).map((item) => <p key={item._id} className="text-slate-500 dark:text-slate-400">Work log: {item.hours}h {item.note && `— ${item.note}`}</p>)}</div> : null}
  </div>
}

export default DeveloperTaskTools
