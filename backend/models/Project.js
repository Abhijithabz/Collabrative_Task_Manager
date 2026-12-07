const mongoose = require('mongoose')

const projectSchema = new mongoose.Schema({
  projectId: { type: String, required: true, unique: true, trim: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  status: { type: String, enum: ['Planning', 'Active', 'Completed'], default: 'Planning' },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
}, { timestamps: true })

projectSchema.index({ owner: 1, createdAt: -1 })

module.exports = mongoose.model('Project', projectSchema)
