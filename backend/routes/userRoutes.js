const express = require('express')
const { listAssignableUsers, updateUserRole } = require('../controllers/userController')
const { protect, requireRole } = require('../middleware/auth')

const router = express.Router()
router.get('/', protect, requireRole('manager'), listAssignableUsers)
router.patch('/:id/role', protect, requireRole('manager'), updateUserRole)

module.exports = router
