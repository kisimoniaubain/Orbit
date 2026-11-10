const express = require('express')
const mongoose = require('mongoose')
const Product = require('../models/Product')
const auth = require('../middleware/auth')
const router = express.Router()

function findProduct(id, includeUnpublished = false) {
  const filter = includeUnpublished ? {} : { published: { $ne: false } }
  const lookup = mongoose.isValidObjectId(id) ? [{ _id: id }, { slug: id }] : [{ slug: id }]
  return Product.findOne({ ...filter, $or: lookup })
}

function allowUnpublishedToAdmins(req, res, next) {
  if (req.query.includeUnpublished !== '1') return next()
  return auth(req, res, () => auth.admin(req, res, next))
}

function normalizeProductInput(body, existing = {}) {
  const input = {
    name: body.name,
    slug: body.slug || body.id || existing.slug,
    tagline: body.tagline,
    description: body.description,
    category: body.category,
    categoryId: body.categoryId,
    technologies: body.technologies,
    priceType: body.priceType,
    price: body.price,
    version: body.version,
    license: body.license,
    featured: body.featured,
    published: body.published,
    tags: body.tags,
    demoUrl: body.demoUrl,
    downloadUrl: body.downloadUrl,
    image: body.image,
    responsive: body.responsive,
  }
  const result = { ...existing }

  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) result[key] = value
  }

  if (typeof result.name !== 'string' || !result.name.trim()) {
    throw new Error('Product name is required')
  }
  result.name = result.name.trim()
  if (typeof result.priceType !== 'string' || !['free', 'premium'].includes(result.priceType)) {
    throw new Error('Price type must be free or premium')
  }
  result.price = result.priceType === 'free' ? 0 : Number(result.price)
  if (!Number.isFinite(result.price) || result.price < 0 || (result.priceType === 'premium' && result.price < 0.5)) {
    throw new Error('Premium products must have a valid price of at least $0.50')
  }
  if (result.slug !== undefined) {
    result.slug = String(result.slug).trim().toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
    if (!result.slug) result.slug = result.name.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
  }
  for (const key of ['category', 'categoryId', 'tagline', 'description', 'version', 'license', 'demoUrl', 'downloadUrl', 'image']) {
    if (result[key] !== undefined && typeof result[key] !== 'string') throw new Error(`${key} must be text`)
  }
  const isLocalPackage = /^\/uploads\/[a-zA-Z0-9-]+\.zip$/i.test(result.downloadUrl || '')
  const isStoredPackage = /^s3:\/\/packages\/[a-zA-Z0-9._-]+\.zip$/.test(result.downloadUrl || '')
  if (result.published === true && !isLocalPackage && !isStoredPackage) {
    throw new Error('Published products require an uploaded ZIP package')
  }
  if (result.technologies !== undefined && (!Array.isArray(result.technologies) || result.technologies.some(item => typeof item !== 'string'))) {
    throw new Error('Technologies must be a list of text values')
  }
  if (result.tags !== undefined && (!Array.isArray(result.tags) || result.tags.some(item => typeof item !== 'string'))) {
    throw new Error('Tags must be a list of text values')
  }
  return result
}

router.get('/', allowUnpublishedToAdmins, async (req, res) => {
  try {
    const { q, category, price, sort } = req.query
    const filter = {}
    if (req.query.includeUnpublished !== '1') filter.published = { $ne: false }
    if (typeof q === 'string' && q.trim()) {
      if (q.length > 100) return res.status(400).json({ error: 'Search query is too long' })
      const escapedQuery = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.$or = [
        { name: new RegExp(escapedQuery, 'i') },
        { description: new RegExp(escapedQuery, 'i') },
        { tags: new RegExp(escapedQuery, 'i') },
      ]
    }
    if (typeof category === 'string' && category !== 'all') filter.categoryId = category
    if (typeof price === 'string' && price !== 'all') filter.priceType = price

    let query = Product.find(filter)
    if (req.query.includeUnpublished !== '1') query = query.select('-downloadUrl')
    if (sort === 'Newest') query = query.sort({ createdAt: -1 })
    if (sort === 'Price Low to High') query = query.sort({ price: 1 })
    if (sort === 'Price High to Low') query = query.sort({ price: -1 })
    if (sort === 'Top Rated') query = query.sort({ rating: -1, reviews: -1 })
    if (sort === 'Popular') query = query.sort({ downloads: -1 })
    res.json(await query.limit(200))
  } catch (error) {
    console.error('Product listing failed:', error.message)
    res.status(500).json({ error: 'Could not load products' })
  }
})

router.get('/:id', allowUnpublishedToAdmins, async (req, res) => {
  try {
    let productQuery = findProduct(req.params.id, req.query.includeUnpublished === '1')
    if (req.query.includeUnpublished !== '1') productQuery = productQuery.select('-downloadUrl')
    const product = await productQuery
    if (!product) return res.status(404).json({ error: 'Product not found' })
    res.json(product)
  } catch (error) {
    console.error('Product lookup failed:', error.message)
    res.status(500).json({ error: 'Could not load product' })
  }
})

router.post('/', auth, auth.admin, async (req, res) => {
  try {
    const product = await Product.create(normalizeProductInput(req.body, {
      rating: 0,
      reviews: 0,
      downloads: 0,
    }))
    res.status(201).json(product)
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'A product with this slug already exists' })
    if (error.name === 'ValidationError' || error.message.startsWith('Product name') || error.message.startsWith('Price') || error.message.startsWith('Published products') || error.message.includes('must be')) {
      return res.status(400).json({ error: error.message })
    }
    console.error('Product creation failed:', error.message)
    res.status(500).json({ error: 'Could not create product' })
  }
})

router.put('/:id', auth, auth.admin, async (req, res) => {
  try {
    const product = await findProduct(req.params.id, true)
    if (!product) return res.status(404).json({ error: 'Product not found' })
    product.set(normalizeProductInput(req.body, product.toObject()))
    await product.save()
    res.json(product)
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'A product with this slug already exists' })
    if (error.name === 'ValidationError' || error.message.startsWith('Product name') || error.message.startsWith('Price') || error.message.startsWith('Published products') || error.message.includes('must be')) {
      return res.status(400).json({ error: error.message })
    }
    console.error('Product update failed:', error.message)
    res.status(500).json({ error: 'Could not update product' })
  }
})

router.delete('/:id', auth, auth.admin, async (req, res) => {
  try {
    const product = await findProduct(req.params.id, true)
    if (!product) return res.status(404).json({ error: 'Product not found' })
    product.published = false
    await product.save()
    res.json({ ok: true })
  } catch (error) {
    console.error('Product archive failed:', error.message)
    res.status(500).json({ error: 'Could not archive product' })
  }
})

module.exports = router
