const express = require('express')
const { createTestCase, deleteTestCase, getTestCase, listTestCases, updateTestCase } = require('../controllers/testCaseController')
const { protect, requireRole } = require('../middleware/auth')

const router = express.Router()
router.use(protect)
router.get('/', listTestCases)
router.get('/:id', getTestCase)
router.post('/', requireRole('manager'), createTestCase)
router.put('/:id', requireRole('manager'), updateTestCase)
router.delete('/:id', requireRole('manager'), deleteTestCase)

module.exports = router
