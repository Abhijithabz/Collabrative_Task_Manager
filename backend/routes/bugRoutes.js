const express = require('express')
const { assignDeveloper, createBug, getBug, listBugs, retestBug, updateFix, updateStatus } = require('../controllers/bugController')
const { protect, requireRole } = require('../middleware/auth')

const router = express.Router()
router.use(protect, requireRole('manager', 'developer', 'qa_tester'))
router.get('/', listBugs)
router.get('/:id', getBug)
router.post('/', requireRole('qa_tester'), createBug)
router.patch('/:id/assignment', requireRole('manager'), assignDeveloper)
router.patch('/:id/status', requireRole('manager', 'developer'), updateStatus)
router.patch('/:id/fix', requireRole('developer'), updateFix)
router.post('/:id/retest', requireRole('qa_tester'), retestBug)

module.exports = router
