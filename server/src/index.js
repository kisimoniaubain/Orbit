require('dotenv').config()
const express = require('express')
const cors = require('cors')
const mongoose = require('mongoose')
const multer = require('multer')
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')
const { uploadsDir } = require('./storage/uploadsDirectory')
const app = express()
app.use(cors())
app.use('/api/stripe-webhook', express.raw({ type: 'application/json' }))
app.use(express.json())
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true })
app.get('/uploads/:filename', (req, res, next) => {
  const { filename } = req.params
  const extension = path.extname(filename).toLowerCase()
  const publicExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif'])
  const filePath = path.resolve(uploadsDir, filename)
  if (path.basename(filename) !== filename || !publicExtensions.has(extension)
    || !filePath.startsWith(`${uploadsDir}${path.sep}`)) {
    return res.status(404).json({ error: 'File not found' })
  }
  res.set('X-Content-Type-Options', 'nosniff')
  res.sendFile(filePath, error => {
    if (error && !res.headersSent) next(error)
  })
})
app.get('/api/assets/:filename', (req, res, next) => {
  const { filename } = req.params
  const extension = path.extname(filename).toLowerCase()
  const publicExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif'])
  const filePath = path.resolve(uploadsDir, filename)
  if (path.basename(filename) !== filename || !publicExtensions.has(extension)
    || !filePath.startsWith(`${uploadsDir}${path.sep}`)) {
    return res.status(404).json({ error: 'Asset not found' })
  }
  res.set('X-Content-Type-Options', 'nosniff')
  res.sendFile(filePath, error => {
    if (error && !res.headersSent) next(error)
  })
})
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
})
const allowedUploadTypes = new Map([
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.avif', 'image/avif'],
  ['.zip', 'application/zip'],
])
const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase()
    const expectedMime = allowedUploadTypes.get(extension)
    if (!expectedMime || (file.mimetype !== expectedMime && !(extension === '.zip' && file.mimetype === 'application/x-zip-compressed'))) {
      return cb(new Error('Upload a PNG, JPG, WEBP, AVIF image or a ZIP package'))
    }
    cb(null, true)
  },
})
const auth = require('./middleware/auth')
app.post('/api/upload', auth, auth.admin, (req, res) => {
  upload.single('file')(req, res, async error => {
    if (error) return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: error.message })
    if (!req.file) return res.status(400).json({ error: 'Choose a file to upload' })
    res.status(201).json({ url: '/uploads/' + req.file.filename, originalName: req.file.originalname, size: req.file.size })
  })
})
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/orbit'
mongoose.connect(mongoUri).then(() => console.log('Mongo connected')).catch(e => console.error(e))
app.use('/api/auth', require('./routes/auth'))
app.use('/api/products', require('./routes/products'))
app.use('/api/favorites', require('./routes/favorites'))
app.use('/api/users', require('./routes/users'))
app.use('/api/categories', require('./routes/categories'))
const purchaseRoutes = require('./routes/purchases')
app.use('/api/purchases', purchaseRoutes)
app.use('/api/reviews', require('./routes/reviews'))
app.use('/api/admin', require('./routes/admin'))
app.post('/api/stripe-webhook', purchaseRoutes.handleStripeWebhook)

app.get('/api/health', (req, res) => res.json({ ok: true }))
const frontendDistDir = path.resolve(__dirname, '..', '..', 'dist')
const frontendIndex = path.join(frontendDistDir, 'index.html')
if (fs.existsSync(frontendIndex)) {
  app.use(express.static(frontendDistDir))
  app.get('*', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')
      || req.path === '/uploads' || req.path.startsWith('/uploads/')) {
      return next()
    }
    res.sendFile(frontendIndex, error => {
      if (error && !res.headersSent) next(error)
    })
  })
}
const port = process.env.PORT || 5000
app.listen(port, () => console.log('Server on', port))
