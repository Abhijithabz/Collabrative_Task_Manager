const express = require('express')
const { createSignoff, decideSignoff, getReadiness, getSignoff, listSignoffs } = require('../controllers/qaSignoffController')
const { protect, requireRole } = require('../middleware/auth')

const router = express.Router()
router.use(protect, requireRole('manager', 'qa_tester'))
router.get('/readiness', getReadiness)
router.get('/', listSignoffs)
router.get('/:id', getSignoff)
router.post('/', requireRole('manager'), createSignoff)
router.patch('/:id/decision', requireRole('qa_tester'), decideSignoff)

module.exports = router
