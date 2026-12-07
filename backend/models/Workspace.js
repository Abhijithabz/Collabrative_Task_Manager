const mongoose = require('mongoose')

const workspaceSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, trim: true, maxlength: 1000, default: '' },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
}, { timestamps: true })

module.exports = mongoose.model('Workspace', workspaceSchema)
