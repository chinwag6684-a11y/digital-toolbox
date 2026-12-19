import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import catalogRoutes from './routes/catalog.js'
import authRoutes from './routes/auth.js'
import adminRoutes from './routes/admin.js'
import inquiryRoutes from './routes/inquiries.js'
import orderRoutes from './routes/orders.js'
import { validateServerConfig } from './config.js'
import { query } from './db.js'

dotenv.config()
validateServerConfig()

const app = express()
const PORT = process.env.PORT || 3001

app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5174',
  credentials: true,
}))
app.use(express.json())

// Health check
app.get('/api/v1/health', (req, res) => {
  res.json({ status: 'ok', service: 'digitalbox-api' })
})

// Readiness confirms that Express can complete a real MySQL round trip.
app.get('/api/v1/ready', async (_req, res) => {
  try {
    await query('SELECT 1 AS mysql_ready')
    res.json({ status: 'ready', service: 'digitalbox-api', dependencies: { mysql: 'ok' } })
  } catch (err) {
    console.error('MySQL readiness check failed:', err)
    res.status(503).json({ status: 'not_ready', service: 'digitalbox-api', dependencies: { mysql: 'unavailable' } })
  }
})

// API routes
app.use('/api/v1', catalogRoutes)
app.use('/api/v1/auth', authRoutes)
app.use('/api/v1/admin', adminRoutes)
app.use('/api/v1/admin', inquiryRoutes)
app.use('/api/v1', orderRoutes)

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint tidak ditemukan' })
})

// Error handler
app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ error: 'Kesalahan server internal' })
})

app.listen(PORT, () => {
  console.log(`DigitalBox API running on http://localhost:${PORT}`)
})
