const express = require('express')
const { getReports } = require('../controllers/reportController')
const { protect, requireRole } = require('../middleware/auth')

const router = express.Router()

router.get('/', protect, requireRole('manager'), getReports)

module.exports = router
