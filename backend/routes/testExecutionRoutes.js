const express = require('express')
const { createExecution, getExecution, listExecutions } = require('../controllers/testExecutionController')
const { protect, requireRole } = require('../middleware/auth')

const router = express.Router()
router.use(protect, requireRole('manager', 'qa_tester'))
router.get('/', listExecutions)
router.get('/:id', getExecution)
router.post('/', requireRole('qa_tester'), createExecution)

module.exports = router
