const bcrypt = require('bcryptjs')
const User = require('../models/User')
const Workspace = require('../models/Workspace')

const notificationKeys = ['taskAssignments', 'taskUpdates', 'sprintUpdates', 'qaAlerts']
const themes = ['light', 'dark', 'system']

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    jobTitle: user.jobTitle || '',
    timezone: user.timezone || 'Asia/Kolkata',
    bio: user.bio || '',
    preferences: {
      theme: user.preferences?.theme || 'system',
      notifications: Object.fromEntries(notificationKeys.map((key) => [key, user.preferences?.notifications?.[key] !== false])),
    },
  }
}

function text(value) {
  return typeof value === 'string' ? value.trim() : value
}

async function getSettings(req, res) {
  let workspace = null

  if (req.user.role === 'manager') {
    workspace = await Workspace.findOneAndUpdate(
      { owner: req.user._id },
      { $setOnInsert: { name: `${req.user.name}'s Workspace`, description: '', owner: req.user._id } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ).lean()
  }

  return res.json({
    user: publicUser(req.user),
    workspace,
    security: {
      accountCreatedAt: req.user.createdAt,
      lastPasswordChangedAt: req.user.lastPasswordChangedAt || req.user.updatedAt,
    },
  })
}

async function updateProfile(req, res) {
  const name = text(req.body?.name)
  const jobTitle = text(req.body?.jobTitle)
  const timezone = text(req.body?.timezone)
  const bio = text(req.body?.bio)

  if (typeof name !== 'string' || name.length < 2 || name.length > 120) return res.status(400).json({ message: 'Name must be between 2 and 120 characters' })
  if (jobTitle !== undefined && (typeof jobTitle !== 'string' || jobTitle.length > 120)) return res.status(400).json({ message: 'Job title must be 120 characters or fewer' })
  if (timezone !== undefined && (typeof timezone !== 'string' || timezone.length > 80)) return res.status(400).json({ message: 'Timezone must be 80 characters or fewer' })
  if (bio !== undefined && (typeof bio !== 'string' || bio.length > 500)) return res.status(400).json({ message: 'Bio must be 500 characters or fewer' })

  const user = await User.findById(req.user._id)
  user.name = name
  if (jobTitle !== undefined) user.jobTitle = jobTitle
  if (timezone !== undefined) user.timezone = timezone || 'Asia/Kolkata'
  if (bio !== undefined) user.bio = bio
  await user.save()

  return res.json({ user: publicUser(user), message: 'Profile updated successfully' })
}

async function changePassword(req, res) {
  const currentPassword = req.body?.currentPassword
  const newPassword = req.body?.newPassword

  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || !currentPassword || !newPassword) return res.status(400).json({ message: 'Current password and new password are required' })
  if (typeof newPassword !== 'string' || newPassword.length < 8) return res.status(400).json({ message: 'New password must be at least 8 characters' })
  if (currentPassword === newPassword) return res.status(400).json({ message: 'New password must be different from the current password' })

  const user = await User.findById(req.user._id).select('+password')
  const matches = await bcrypt.compare(currentPassword, user.password)
  if (!matches) return res.status(400).json({ message: 'Current password is incorrect' })

  user.password = await bcrypt.hash(newPassword, 12)
  user.lastPasswordChangedAt = new Date()
  await user.save()

  return res.json({ message: 'Password changed successfully' })
}

async function updatePreferences(req, res) {
  const { theme, notifications } = req.body || {}
  if (theme !== undefined && !themes.includes(theme)) return res.status(400).json({ message: 'Theme must be light, dark, or system' })
  if (notifications !== undefined && (typeof notifications !== 'object' || Array.isArray(notifications))) return res.status(400).json({ message: 'Notification preferences are invalid' })
  if (notifications) {
    for (const key of Object.keys(notifications)) {
      if (!notificationKeys.includes(key) || typeof notifications[key] !== 'boolean') return res.status(400).json({ message: 'Notification preferences are invalid' })
    }
  }

  const user = await User.findById(req.user._id)
  if (!user.preferences) user.preferences = {}
  if (!user.preferences.notifications) user.preferences.notifications = {}
  if (theme !== undefined) user.preferences.theme = theme
  if (notifications) notificationKeys.forEach((key) => { if (notifications[key] !== undefined) user.preferences.notifications[key] = notifications[key] })
  await user.save()

  return res.json({ user: publicUser(user), message: 'Preferences saved successfully' })
}

async function updateWorkspace(req, res) {
  if (req.user.role !== 'manager') return res.status(403).json({ message: 'Only Managers can update workspace settings' })

  const name = text(req.body?.name)
  const description = text(req.body?.description) || ''
  if (typeof name !== 'string' || name.length < 2 || name.length > 160) return res.status(400).json({ message: 'Workspace name must be between 2 and 160 characters' })
  if (typeof description !== 'string' || description.length > 1000) return res.status(400).json({ message: 'Workspace description must be 1,000 characters or fewer' })

  const workspace = await Workspace.findOneAndUpdate(
    { owner: req.user._id },
    { name, description, owner: req.user._id },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  ).lean()

  return res.json({ workspace, message: 'Workspace settings updated successfully' })
}

module.exports = { getSettings, updateProfile, changePassword, updatePreferences, updateWorkspace }
