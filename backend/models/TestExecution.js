const mongoose = require('mongoose')

const testExecutionSchema = new mongoose.Schema({
  executionId: { type: String, required: true, unique: true, trim: true, index: true },
  testCase: { type: mongoose.Schema.Types.ObjectId, ref: 'TestCase', required: true, index: true },
  tester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  buildVersion: { type: String, required: true, trim: true, maxlength: 120 },
  environment: { type: String, required: true, trim: true, maxlength: 120 },
  executionDate: { type: Date, required: true },
  actualResult: { type: String, trim: true, maxlength: 5000 },
  evidenceReference: { type: String, trim: true, maxlength: 1000 },
  status: { type: String, enum: ['Not Run', 'Pass', 'Fail', 'Blocked'], required: true, default: 'Not Run' },
}, { timestamps: true })

testExecutionSchema.index({ testCase: 1, executionDate: -1, createdAt: -1 })

module.exports = mongoose.model('TestExecution', testExecutionSchema)
