const mongoose = require('mongoose')

const requirementActivitySchema = new mongoose.Schema({
  requirement: { type: mongoose.Schema.Types.ObjectId, ref: 'Requirement', required: true, index: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['status_changed'], required: true },
  fromStatus: { type: String, required: true },
  toStatus: { type: String, required: true },
  details: { type: String, required: true, trim: true, maxlength: 500 },
}, { timestamps: true })

module.exports = mongoose.model('RequirementActivityLog', requirementActivitySchema)
