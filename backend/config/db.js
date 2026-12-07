const mongoose = require('mongoose')

const retryableErrors = new Set([
  'MongoNetworkError',
  'MongooseServerSelectionError',
  'MongoTopologyClosedError',
])

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

async function connectDB() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not configured')
  }

  const maxAttempts = 5
  const retryDelay = 5000

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await mongoose.connect(process.env.MONGODB_URI, {
        family: 4,
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
      })
      console.log('MongoDB connected successfully')
      return
    } catch (error) {
      const reason = error?.reason?.type ? `: ${error.reason.type}` : ''
      const errorLabel = error?.name ? ` (${error.name}${reason})` : ''
      const canRetry = retryableErrors.has(error?.name) && attempt < maxAttempts

      if (!canRetry) {
        console.error(`MongoDB connection failed${errorLabel}`)
        throw error
      }

      console.error(`MongoDB connection attempt ${attempt}/${maxAttempts} failed${errorLabel}. Retrying in ${retryDelay / 1000}s...`)
      await mongoose.disconnect().catch(() => {})
      await wait(retryDelay)
    }
  }
}

module.exports = connectDB
