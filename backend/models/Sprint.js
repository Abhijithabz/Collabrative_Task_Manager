const mongoose = require('mongoose')

const sprintSchema = new mongoose.Schema({
  sprintId: { type: String, required: true, unique: true, trim: true, index: true },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  goal: { type: String, required: true, trim: true, maxlength: 2000 },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  status: { type: String, enum: ['Planned', 'Active', 'Closed'], default: 'Planned' },
  requirements: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Requirement' }],
  tasks: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Task' }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
}, { timestamps: true })

sprintSchema.index({ project: 1, status: 1 })
sprintSchema.index({ createdBy: 1, createdAt: -1 })

module.exports = mongoose.model('Sprint', sprintSchema)
