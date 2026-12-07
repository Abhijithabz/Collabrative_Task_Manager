const mongoose = require('mongoose')

const requirementSchema = new mongoose.Schema({
  requirementId: { type: String, required: true, unique: true, trim: true, index: true },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  acceptanceCriteria: { type: String, required: true, trim: true, maxlength: 5000 },
  priority: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'], default: 'Medium' },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  status: { type: String, enum: ['Draft', 'Approved', 'In Development', 'In QA', 'Completed'], default: 'Draft' },
  linkedTasks: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Task' }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
}, { timestamps: true })

requirementSchema.index({ project: 1, status: 1 })
requirementSchema.index({ createdBy: 1, createdAt: -1 })

module.exports = mongoose.model('Requirement', requirementSchema)
