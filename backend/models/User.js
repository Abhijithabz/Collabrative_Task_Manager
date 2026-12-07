const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['manager', 'user', 'developer', 'qa_tester'], default: 'user', index: true },
  jobTitle: { type: String, trim: true, maxlength: 120, default: '' },
  timezone: { type: String, trim: true, maxlength: 80, default: 'Asia/Kolkata' },
  bio: { type: String, trim: true, maxlength: 500, default: '' },
  preferences: {
    theme: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
    notifications: {
      taskAssignments: { type: Boolean, default: true },
      taskUpdates: { type: Boolean, default: true },
      sprintUpdates: { type: Boolean, default: true },
      qaAlerts: { type: Boolean, default: true },
    },
  },
  lastPasswordChangedAt: { type: Date, default: Date.now },
}, { timestamps: true })

module.exports = mongoose.model('User', userSchema)
