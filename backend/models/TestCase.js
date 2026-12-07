const mongoose = require('mongoose')

const testCaseSchema = new mongoose.Schema({
  testCaseId: { type: String, required: true, unique: true, trim: true, index: true },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  requirement: { type: mongoose.Schema.Types.ObjectId, ref: 'Requirement', required: true, index: true },
  relatedTask: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', index: true },
  assignedTester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  preconditions: { type: String, trim: true, maxlength: 5000 },
  testSteps: [{ type: String, required: true, trim: true, maxlength: 1000 }],
  testData: { type: String, trim: true, maxlength: 5000 },
  expectedResult: { type: String, required: true, trim: true, maxlength: 5000 },
  priority: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'], default: 'Medium' },
  requiredForQa: { type: Boolean, default: true, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
}, { timestamps: true })

testCaseSchema.index({ project: 1, requirement: 1, createdAt: -1 })

module.exports = mongoose.model('TestCase', testCaseSchema)
