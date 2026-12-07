const mongoose = require('mongoose')

const activityLogSchema = new mongoose.Schema({
  task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['created', 'assigned', 'reassigned', 'status_changed', 'updated', 'deleted', 'comment_added', 'blocker_added', 'work_logged', 'links_updated'], required: true },
  details: { type: String, required: true, trim: true, maxlength: 500 },
}, { timestamps: true })

module.exports = mongoose.model('ActivityLog', activityLogSchema)
