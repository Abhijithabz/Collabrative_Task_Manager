const express = require('express')
const { changeStatus, createRequirement, deleteRequirement, getRequirement, linkTask, listHistory, listRequirements, unlinkTask, updateRequirement } = require('../controllers/requirementController')
const { protect, requireRole } = require('../middleware/auth')

const router = express.Router()
router.use(protect)
router.get('/', listRequirements)
router.get('/:id/history', listHistory)
router.get('/:id', getRequirement)
router.post('/', requireRole('manager'), createRequirement)
router.put('/:id', requireRole('manager'), updateRequirement)
router.delete('/:id', requireRole('manager'), deleteRequirement)
router.patch('/:id/status', requireRole('manager'), changeStatus)
router.post('/:id/link-task/:taskId', requireRole('manager'), linkTask)
router.delete('/:id/link-task/:taskId', requireRole('manager'), unlinkTask)

module.exports = router
