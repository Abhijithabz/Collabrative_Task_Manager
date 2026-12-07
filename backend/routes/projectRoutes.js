const express = require('express')
const { createProject, deleteProject, getProject, listProjects, updateProject } = require('../controllers/projectController')
const { protect, requireRole } = require('../middleware/auth')

const router = express.Router()
router.use(protect)
router.get('/', listProjects)
router.get('/:id', getProject)
router.post('/', requireRole('manager'), createProject)
router.put('/:id', requireRole('manager'), updateProject)
router.delete('/:id', requireRole('manager'), deleteProject)

module.exports = router
