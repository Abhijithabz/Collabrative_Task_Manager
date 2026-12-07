const mongoose = require('mongoose')

const historyUser = { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }

const bugSchema = new mongoose.Schema({
  bugId: { type: String, required: true, unique: true, trim: true, index: true },
  testCase: { type: mongoose.Schema.Types.ObjectId, ref: 'TestCase', required: true, index: true },
  testExecution: { type: mongoose.Schema.Types.ObjectId, ref: 'TestExecution', required: true, index: true },
  relatedTask: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', index: true },
  requirement: { type: mongoose.Schema.Types.ObjectId, ref: 'Requirement', required: true, index: true },
  summary: { type: String, required: true, trim: true, maxlength: 200 },
  reproductionSteps: { type: String, required: true, trim: true, maxlength: 5000 },
  expectedResult: { type: String, required: true, trim: true, maxlength: 5000 },
  actualResult: { type: String, required: true, trim: true, maxlength: 5000 },
  severity: { type: String, enum: ['Critical', 'High', 'Medium', 'Low'], default: 'Medium' },
  priority: { type: String, enum: ['Critical', 'High', 'Medium', 'Low'], default: 'Medium' },
  environment: { type: String, required: true, trim: true, maxlength: 120 },
  assignedDeveloper: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  evidenceReference: { type: String, trim: true, maxlength: 1000 },
  fixNotes: { type: String, trim: true, maxlength: 5000 },
  pullRequestLink: { type: String, trim: true, maxlength: 500 },
  status: { type: String, enum: ['Open', 'Assigned', 'In Progress', 'Fixed', 'Ready for Retest', 'Reopened', 'Closed'], default: 'Open', index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  statusHistory: [{
    from: { type: String },
    to: { type: String, required: true },
    changedBy: historyUser,
    note: { type: String, trim: true, maxlength: 1000 },
    changedAt: { type: Date, default: Date.now },
  }],
  assignmentHistory: [{
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    changedBy: historyUser,
    note: { type: String, trim: true, maxlength: 1000 },
    changedAt: { type: Date, default: Date.now },
  }],
  retestHistory: [{
    testExecution: { type: mongoose.Schema.Types.ObjectId, ref: 'TestExecution', required: true },
    tester: historyUser,
    result: { type: String, enum: ['Pass', 'Fail'], required: true },
    actualResult: { type: String, trim: true, maxlength: 5000 },
    evidenceReference: { type: String, trim: true, maxlength: 1000 },
    executedAt: { type: Date, default: Date.now },
  }],
}, { timestamps: true })

bugSchema.index({ testCase: 1, status: 1, createdAt: -1 })
bugSchema.index({ assignedDeveloper: 1, status: 1 })

module.exports = mongoose.model('Bug', bugSchema)
