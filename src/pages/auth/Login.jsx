import { ArrowRight, LockKeyhole, Mail, ShieldCheck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import AuthLayout from '../../components/layout/AuthLayout'
import Button from '../../components/common/Button'
import TextField from '../../components/common/TextField'
import { useAuth } from '../../hooks/useAuth'
import { validateLogin } from '../../utils/validation'

function Login() {
  const navigate = useNavigate()
  const { login, isAuthenticated } = useAuth()
  const [values, setValues] = useState({ email: '', password: '', remember: false })
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [loading, setLoading] = useState(false)

  if (isAuthenticated) navigate('/dashboard', { replace: true })

  const update = (event) => setValues((current) => ({ ...current, [event.target.name]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = validateLogin(values)
    setErrors(nextErrors)
    setSubmitError('')
    if (Object.keys(nextErrors).length) return
    setLoading(true)
    try {
      await login(values)
      navigate('/dashboard', { replace: true })
    } catch (error) {
      setSubmitError(error.response?.data?.message || 'Unable to start your session. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout eyebrow="Welcome back" title="Sign in to your workspace" description="Pick up where your team left off and keep every priority moving.">
      <div className="mb-6 flex items-start gap-3 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3.5 text-xs leading-5 text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
        <ShieldCheck size={17} className="mt-0.5 shrink-0" /><p><span className="font-semibold">Protected workspace access.</span> Your credentials are verified by the backend API.</p>
      </div>
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <TextField id="email" name="email" label="Email address" type="email" placeholder="you@company.com" value={values.email} onChange={update} error={errors.email} autoComplete="email" />
        <TextField id="password" name="password" label="Password" type="password" placeholder="Enter your password" value={values.password} onChange={update} error={errors.password} autoComplete="current-password" />
        <div className="flex items-center justify-between gap-3 text-sm">
          <label className="flex cursor-pointer items-center gap-2 text-slate-600 dark:text-slate-400"><input type="checkbox" name="remember" checked={values.remember} onChange={update} className="size-4 rounded border-slate-300 accent-indigo-600" />Remember me</label>
          <button type="button" onClick={() => setSubmitError('Password recovery will be connected with the backend.')} className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300">Forgot password?</button>
        </div>
        {submitError && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{submitError}</p>}
        <Button type="submit" loading={loading} className="w-full">Sign in <ArrowRight size={17} /></Button>
      </form>
      <div className="my-7 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />Secure workspace access<span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" /></div>
      <p className="text-center text-sm text-slate-500 dark:text-slate-400">New to Taskflow? <Link to="/signup" className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400">Create an account</Link></p>
      <div className="sr-only"><Mail /><LockKeyhole /></div>
    </AuthLayout>
  )
}

export default Login
