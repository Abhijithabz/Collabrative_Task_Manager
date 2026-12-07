export function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function validateLogin(values) {
  const errors = {}
  if (!values.email.trim()) errors.email = 'Email is required.'
  else if (!validateEmail(values.email)) errors.email = 'Enter a valid email address.'
  if (!values.password) errors.password = 'Password is required.'
  else if (values.password.length < 8) errors.password = 'Use at least 8 characters.'
  return errors
}

export function validateSignup(values) {
  const errors = validateLogin(values)
  if (!values.name.trim()) errors.name = 'Full name is required.'
  else if (values.name.trim().length < 2) errors.name = 'Enter at least 2 characters.'
  if (!values.confirmPassword) errors.confirmPassword = 'Please confirm your password.'
  else if (values.password !== values.confirmPassword) errors.confirmPassword = 'Passwords do not match.'
  if (!values.role) errors.role = 'Choose a role to continue.'
  return errors
}
