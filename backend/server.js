require('dotenv').config()

const cors = require('cors')
const express = require('express')
const connectDB = require('./config/db')
const authRoutes = require('./routes/authRoutes')
const bugRoutes = require('./routes/bugRoutes')
const dashboardRoutes = require('./routes/dashboardRoutes')
const projectRoutes = require('./routes/projectRoutes')
const qaSignoffRoutes = require('./routes/qaSignoffRoutes')
const reportRoutes = require('./routes/reportRoutes')
const requirementRoutes = require('./routes/requirementRoutes')
const settingsRoutes = require('./routes/settingsRoutes')
const sprintRoutes = require('./routes/sprintRoutes')
const taskRoutes = require('./routes/taskRoutes')
const testCaseRoutes = require('./routes/testCaseRoutes')
const testExecutionRoutes = require('./routes/testExecutionRoutes')
const userRoutes = require('./routes/userRoutes')

const app = express()
const PORT = process.env.PORT || 5000

app.use(cors({ origin: 'http://localhost:5173' }))
app.use(express.json({ limit: '1mb' }))

app.use('/api/auth', authRoutes)
app.use('/api/bugs', bugRoutes)
app.use('/api/dashboard', dashboardRoutes)
// Backward-compatible alias for clients that were built before the /api prefix was added.
// The same JWT-protected dashboard handler is used; no separate data path is introduced.
app.use('/dashboard', dashboardRoutes)
app.use('/api/projects', projectRoutes)
app.use('/api/qa-signoffs', qaSignoffRoutes)
// Backward-compatible alias for older frontend builds that omit the /api prefix.
// It reuses the same protected router and does not create a separate data path.
app.use('/qa-signoffs', qaSignoffRoutes)
app.use('/api/reports', reportRoutes)
app.use('/api/requirements', requirementRoutes)
app.use('/api/settings', settingsRoutes)
app.use('/api/sprints', sprintRoutes)
app.use('/api/tasks', taskRoutes)
app.use('/api/test-cases', testCaseRoutes)
app.use('/api/test-executions', testExecutionRoutes)
app.use('/api/users', userRoutes)

app.get('/', (req, res) => {
  res.json({ message: 'Collaborative Task Manager API is running' })
})

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' })
})

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  if (error?.name === 'ValidationError') return res.status(400).json({ message: 'Request validation failed', errors: Object.values(error.errors).map((item) => item.message) })
  if (error?.name === 'CastError') return res.status(400).json({ message: 'Invalid resource identifier' })
  if (error?.code === 11000) return res.status(409).json({ message: 'A record with that value already exists' })
  console.error('Unhandled API error', error?.name || 'Error')
  return res.status(500).json({ message: 'An unexpected server error occurred' })
})

async function startServer() {
  try {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not configured')
    await connectDB()

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`)
    })
  } catch (error) {
    console.error(`Server startup aborted: ${error?.message || 'required service unavailable'}`)
    process.exit(1)
  }
}

if (require.main === module) startServer()

app.startServer = startServer
module.exports = app
