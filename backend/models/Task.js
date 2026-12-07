const mongoose = require('mongoose')

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  project: { type: String, required: true, trim: true, maxlength: 160 },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  priority: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
  qaRequired: { type: Boolean, default: false, index: true },
  dueDate: { type: Date, required: true },
  estimatedEffortHours: { type: Number, min: 0, max: 10000, default: 0 },
  subtasks: [{
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 1000 },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    status: { type: String, enum: ['To Do', 'In Progress', 'Completed'], default: 'To Do' },
    estimatedEffortHours: { type: Number, min: 0, max: 10000, default: 0 },
  }],
  status: { type: String, enum: ['Backlog', 'To Do', 'In Progress', 'Code Review', 'Ready for QA', 'Done', 'Rework', 'Completed'], default: 'To Do' },
  comments: [{
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now },
  }],
  blockers: [{
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['Open', 'Resolved'], default: 'Open' },
    createdAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date },
  }],
  workLogs: [{
    hours: { type: Number, required: true, min: 0.1, max: 24 },
    note: { type: String, trim: true, maxlength: 1000 },
    loggedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    loggedAt: { type: Date, default: Date.now },
  }],
  branchLink: { type: String, trim: true, maxlength: 500 },
  pullRequestLink: { type: String, trim: true, maxlength: 500 },
  commitLink: { type: String, trim: true, maxlength: 500 },
}, { timestamps: true })

taskSchema.index({ createdBy: 1, createdAt: -1 })
taskSchema.index({ assignedTo: 1, status: 1 })

module.exports = mongoose.model('Task', taskSchema)
