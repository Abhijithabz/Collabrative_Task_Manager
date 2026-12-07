const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const User = require('../models/User')

function serializeUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role }
}

function createToken(user) {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not configured')
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' })
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

async function signup(req, res) {
  const { name, email, password, role = 'user' } = req.body
  if (!['user', 'manager'].includes(role)) return res.status(400).json({ message: 'Role must be user or manager' })
  if (role === 'manager' && process.env.ALLOW_MANAGER_SIGNUP !== 'true') return res.status(403).json({ message: 'Manager signup is disabled. Enable ALLOW_MANAGER_SIGNUP=true for local manager setup.' })
  if (!name?.trim() || !email?.trim() || !password) return res.status(400).json({ message: 'Name, email, and password are required' })
  if (!isValidEmail(email.trim())) return res.status(400).json({ message: 'Please provide a valid email address' })
  if (name.trim().length > 120) return res.status(400).json({ message: 'Name must be 120 characters or fewer' })
  if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' })

  const normalizedEmail = email.trim().toLowerCase()
  const existingUser = await User.findOne({ email: normalizedEmail })
  if (existingUser) return res.status(409).json({ message: 'An account with this email already exists' })

  const hashedPassword = await bcrypt.hash(password, 12)
  const user = await User.create({ name: name.trim(), email: normalizedEmail, password: hashedPassword, role })
  return res.status(201).json({ token: createToken(user), user: serializeUser(user) })
}

async function login(req, res) {
  const { email, password } = req.body
  if (!email?.trim() || !password) return res.status(400).json({ message: 'Email and password are required' })
  if (!isValidEmail(email.trim())) return res.status(400).json({ message: 'Please provide a valid email address' })

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password')
  if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ message: 'Invalid email or password' })
  return res.json({ token: createToken(user), user: serializeUser(user) })
}

module.exports = { signup, login }
