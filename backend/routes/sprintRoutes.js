const express = require('express')
const { addRequirementToSprint, addTaskToSprint, changeStatus, createSprint, deleteSprint, getBacklog, getSprint, listSprints, removeRequirementFromSprint, removeTaskFromSprint, updateSprint } = require('../controllers/sprintController')
const { protect, requireRole } = require('../middleware/auth')

const router = express.Router()
router.use(protect, requireRole('manager'))
router.get('/', listSprints)
router.get('/backlog', getBacklog)
router.get('/:id', getSprint)
router.post('/', createSprint)
router.put('/:id', updateSprint)
router.delete('/:id', deleteSprint)
router.patch('/:id/status', changeStatus)
router.post('/:id/tasks/:taskId', addTaskToSprint)
router.delete('/:id/tasks/:taskId', removeTaskFromSprint)
router.post('/:id/requirements/:requirementId', addRequirementToSprint)
router.delete('/:id/requirements/:requirementId', removeRequirementFromSprint)

module.exports = router
