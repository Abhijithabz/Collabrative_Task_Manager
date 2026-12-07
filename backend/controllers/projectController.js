const crypto = require('node:crypto')
const mongoose = require('mongoose')
const Project = require('../models/Project')

const statuses = ['Planning', 'Active', 'Completed']

function projectPayload(body = {}) {
  const text = (value) => typeof value === 'string' ? value.trim() : value
  return { name: text(body.name), description: text(body.description), startDate: body.startDate, endDate: body.endDate, status: body.status }
}

function validateProject(values, { creating = false } = {}) {
  if (creating && (!values.name || !values.description || !values.startDate || !values.endDate)) return 'Name, description, start date, and end date are required'
  if (values.name !== undefined && (typeof values.name !== 'string' || values.name.length < 2 || values.name.length > 160)) return 'Project name must be between 2 and 160 characters'
  if (values.description !== undefined && (typeof values.description !== 'string' || values.description.length < 1 || values.description.length > 5000)) return 'Description must be between 1 and 5,000 characters'
  if (values.status !== undefined && !statuses.includes(values.status)) return 'Project status is invalid'
  if (values.startDate !== undefined && (typeof values.startDate !== 'string' || Number.isNaN(Date.parse(values.startDate)))) return 'Start date is invalid'
  if (values.endDate !== undefined && (typeof values.endDate !== 'string' || Number.isNaN(Date.parse(values.endDate)))) return 'End date is invalid'
  if (values.startDate && values.endDate && new Date(values.endDate) < new Date(values.startDate)) return 'End date must be on or after the start date'
  return null
}

function managerScope(user) {
  return user.role === 'manager' ? { owner: user._id } : {}
}

function createProjectId() {
  return `PRJ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

async function listProjects(req, res) {
  const projects = await Project.find(managerScope(req.user)).populate('owner', 'name email role').sort({ createdAt: -1 }).lean()
  return res.json({ projects })
}

async function getProject(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid project id' })
  const project = await Project.findOne({ _id: req.params.id, ...managerScope(req.user) }).populate('owner', 'name email role').lean()
  if (!project) return res.status(404).json({ message: 'Project not found' })
  return res.json({ project })
}

async function createProject(req, res) {
  const payload = projectPayload(req.body)
  const validationError = validateProject(payload, { creating: true })
  if (validationError) return res.status(400).json({ message: validationError })
  const project = await Project.create({ ...payload, projectId: createProjectId(), owner: req.user._id })
  const populatedProject = await Project.findById(project._id).populate('owner', 'name email role').lean()
  return res.status(201).json({ project: populatedProject })
}

async function updateProject(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid project id' })
  const project = await Project.findOne({ _id: req.params.id, owner: req.user._id })
  if (!project) return res.status(404).json({ message: 'Project not found' })
  const changes = projectPayload(req.body)
  const nextValues = { name: project.name, description: project.description, startDate: project.startDate.toISOString(), endDate: project.endDate.toISOString(), status: project.status, ...changes }
  const validationError = validateProject(nextValues)
  if (validationError) return res.status(400).json({ message: validationError })
  Object.keys(changes).forEach((key) => { if (changes[key] !== undefined) project[key] = changes[key] })
  await project.save()
  const populatedProject = await Project.findById(project._id).populate('owner', 'name email role').lean()
  return res.json({ project: populatedProject })
}

async function deleteProject(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid project id' })
  const project = await Project.findOneAndDelete({ _id: req.params.id, owner: req.user._id })
  if (!project) return res.status(404).json({ message: 'Project not found' })
  return res.json({ message: 'Project deleted' })
}

module.exports = { listProjects, getProject, createProject, updateProject, deleteProject }
