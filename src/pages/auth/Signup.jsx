import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import AuthLayout from '../../components/layout/AuthLayout'
import Button from '../../components/common/Button'
import RoleCard from '../../components/common/RoleCard'
import TextField from '../../components/common/TextField'
import { useAuth } from '../../hooks/useAuth'
import { validateSignup } from '../../utils/validation'

function Signup() {
  const navigate = useNavigate()
  const { signup, isAuthenticated } = useAuth()
  const [values, setValues] = useState({ name: '', email: '', password: '', confirmPassword: '', role: 'user' })
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [loading, setLoading] = useState(false)

  if (isAuthenticated) navigate('/dashboard', { replace: true })

  const update = (event) => setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  const updateRole = (role) => setValues((current) => ({ ...current, role }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = validateSignup(values)
    setErrors(nextErrors)
    setSubmitError('')
    if (Object.keys(nextErrors).length) return
    setLoading(true)
    try {
      await signup(values)
      navigate('/dashboard', { replace: true })
    } catch (error) {
      setSubmitError(error.response?.data?.message || 'Unable to create your account. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout eyebrow="Get started" title="Create your workspace" description="Set up your profile and bring your next project into focus.">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField id="name" name="name" label="Full name" placeholder="Alex Morgan" value={values.name} onChange={update} error={errors.name} autoComplete="name" />
        <TextField id="signup-email" name="email" label="Work email" type="email" placeholder="you@company.com" value={values.email} onChange={update} error={errors.email} autoComplete="email" />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id="signup-password" name="password" label="Password" type="password" placeholder="8+ characters" value={values.password} onChange={update} error={errors.password} autoComplete="new-password" />
          <TextField id="confirmPassword" name="confirmPassword" label="Confirm password" type="password" placeholder="Repeat password" value={values.confirmPassword} onChange={update} error={errors.confirmPassword} autoComplete="new-password" />
        </div>
        <RoleCard value={values.role} onChange={updateRole} />
        {errors.role && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{errors.role}</p>}
        {submitError && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{submitError}</p>}
        <Button type="submit" loading={loading} className="mt-2 w-full">Create workspace <ArrowRight size={17} /></Button>
      </form>
      <p className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-slate-400"><CheckCircle2 size={15} className="text-emerald-500" /> Your account is secured by the backend API.</p>
      <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">Already have an account? <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400">Sign in</Link></p>
    </AuthLayout>
  )
}

export default Signup
