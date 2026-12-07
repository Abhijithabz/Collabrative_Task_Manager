const User = require('../models/User')
const mongoose = require('mongoose')

async function listAssignableUsers(req, res) {
  const users = await User.find({ role: { $in: ['user', 'developer', 'qa_tester'] } }).select('_id name email role').sort({ name: 1 }).lean()
  return res.json({ users })
}

async function updateUserRole(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid user id' })
  const { role } = req.body || {}
  if (!['user', 'developer', 'qa_tester'].includes(role)) return res.status(400).json({ message: 'Role must be user, developer, or qa_tester' })
  const user = await User.findById(req.params.id)
  if (!user) return res.status(404).json({ message: 'User not found' })
  if (user.role === 'manager') return res.status(403).json({ message: 'Manager accounts cannot be changed through this endpoint' })
  user.role = role
  await user.save()
  return res.json({ user: { id: user._id, name: user.name, email: user.email, role: user.role } })
}

module.exports = { listAssignableUsers, updateUserRole }
