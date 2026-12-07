const mongoose = require('mongoose')

const qaSignoffSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  sprint: { type: mongoose.Schema.Types.ObjectId, ref: 'Sprint', index: true },
  releaseVersion: { type: String, required: true, trim: true, maxlength: 120 },
  environment: { type: String, required: true, trim: true, maxlength: 120 },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvalDate: { type: Date },
  approvalStatus: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending', index: true },
  decisionNote: { type: String, trim: true, maxlength: 2000 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true })

qaSignoffSchema.index({ project: 1, sprint: 1, createdAt: -1 })

module.exports = mongoose.model('QaSignoff', qaSignoffSchema)
