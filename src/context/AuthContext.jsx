import { useCallback, useState } from 'react'
import AuthContext from './auth-context'
import api, { AUTH_TOKEN_KEY } from '../services/api'

const SESSION_KEY = 'taskflow-session-user'
const REMEMBERED_KEY = 'taskflow-remembered-user'

function readStoredUser() {
  try {
    const token = sessionStorage.getItem(AUTH_TOKEN_KEY) || localStorage.getItem(AUTH_TOKEN_KEY)
    return token ? JSON.parse(sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(REMEMBERED_KEY) || 'null') : null
  } catch {
    return null
  }
}

function persistSession(user, token, remember) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(user))
  sessionStorage.setItem(AUTH_TOKEN_KEY, token)
  if (remember) {
    localStorage.setItem(REMEMBERED_KEY, JSON.stringify(user))
    localStorage.setItem(AUTH_TOKEN_KEY, token)
  } else {
    localStorage.removeItem(REMEMBERED_KEY)
    localStorage.removeItem(AUTH_TOKEN_KEY)
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser)

  const login = async ({ email, password, remember }) => {
    const { data } = await api.post('/auth/login', { email, password })
    persistSession(data.user, data.token, remember)
    setUser(data.user)
    return data.user
  }

  const signup = async ({ name, email, password, role }) => {
    const { data } = await api.post('/auth/signup', { name, email, password, role })
    persistSession(data.user, data.token, false)
    setUser(data.user)
    return data.user
  }

  const logout = () => {
    setUser(null)
    sessionStorage.removeItem(SESSION_KEY)
    sessionStorage.removeItem(AUTH_TOKEN_KEY)
    localStorage.removeItem(REMEMBERED_KEY)
    localStorage.removeItem(AUTH_TOKEN_KEY)
  }

  const updateUser = useCallback((nextUser) => setUser((current) => {
    const mergedUser = current ? { ...current, ...nextUser } : nextUser
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(mergedUser))
    if (localStorage.getItem(AUTH_TOKEN_KEY)) localStorage.setItem(REMEMBERED_KEY, JSON.stringify(mergedUser))
    return mergedUser
  }), [])

  const value = { user, isAuthenticated: Boolean(user), login, signup, logout, updateUser }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
