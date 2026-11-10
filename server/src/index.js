require('dotenv').config()
const express = require('express')
const cors = require('cors')
const mongoose = require('mongoose')
const multer = require('multer')
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')
const {
  assertStorageConfiguration,
  getSignedAssetUrl,
  isObjectStorageConfigured,
  objectExists,
  putObject,
} = require('./storage/objectStorage')
assertStorageConfiguration()
const app = express()
app.use(cors())
app.use('/api/stripe-webhook', express.raw({ type: 'application/json' }))
app.use(express.json())
const uploadDir = path.join(__dirname, '..', 'uploads')
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true })
app.get('/uploads/:filename', (req, res, next) => {
  const { filename } = req.params
  const extension = path.extname(filename).toLowerCase()
  const publicExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif'])
  if (path.basename(filename) !== filename || !publicExtensions.has(extension)) {
    return res.status(404).json({ error: 'File not found' })
  }
  res.set('X-Content-Type-Options', 'nosniff')
  res.sendFile(path.join(uploadDir, filename), error => {
    if (error && !res.headersSent) next(error)
  })
})
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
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
  storage: isObjectStorageConfigured() ? multer.memoryStorage() : storage,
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
app.get('/api/assets/:filename', async (req, res) => {
  const { filename } = req.params
  if (!isObjectStorageConfigured() || path.basename(filename) !== filename || !/^[a-f0-9-]+\.(png|jpe?g|webp|avif)$/i.test(filename)) {
    return res.status(404).json({ error: 'Asset not found' })
  }
  try {
    const key = `media/${filename}`
    if (!(await objectExists(key))) return res.status(404).json({ error: 'Asset not found' })
    const url = await getSignedAssetUrl(key)
    res.set('Cache-Control', 'private, max-age=300')
    res.redirect(302, url)
  } catch (error) {
    console.error('Stored asset lookup failed:', error.message)
    res.status(502).json({ error: 'Could not load the stored asset' })
  }
})
app.post('/api/upload', auth, auth.admin, (req, res) => {
  upload.single('file')(req, res, async error => {
    if (error) return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: error.message })
    if (!req.file) return res.status(400).json({ error: 'Choose a file to upload' })
    if (!isObjectStorageConfigured()) {
      return res.status(201).json({ url: '/uploads/' + req.file.filename, originalName: req.file.originalname, size: req.file.size })
    }

    const filename = `${crypto.randomUUID()}${path.extname(req.file.originalname).toLowerCase()}`
    const isPackage = path.extname(filename).toLowerCase() === '.zip'
    const key = `${isPackage ? 'packages' : 'media'}/${filename}`
    try {
      await putObject(key, req.file.buffer, req.file.mimetype)
      res.status(201).json({
        url: isPackage ? `s3://${key}` : `/api/assets/${filename}`,
        originalName: req.file.originalname,
        size: req.file.size,
      })
    } catch (storageError) {
      console.error('Object upload failed:', storageError.message)
      res.status(502).json({ error: 'Could not store the uploaded file. Check object storage configuration.' })
    }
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
const port = process.env.PORT || 5000
app.listen(port, () => console.log('Server on', port))
