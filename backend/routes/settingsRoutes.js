const express = require('express')
const { changePassword, getSettings, updatePreferences, updateProfile, updateWorkspace } = require('../controllers/settingsController')
const { protect, requireRole } = require('../middleware/auth')

const router = express.Router()
router.use(protect)
router.get('/', getSettings)
router.patch('/profile', updateProfile)
router.patch('/password', changePassword)
router.patch('/preferences', updatePreferences)
router.patch('/workspace', requireRole('manager'), updateWorkspace)

module.exports = router
