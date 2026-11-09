const express = require('express')
const mongoose = require('mongoose')
const Category = require('../models/Category')
const Product = require('../models/Product')
const auth = require('../middleware/auth')
const router = express.Router()

function productsForCategory(category) {
  const clauses = [{ category: category.name }]
  if (category.slug) clauses.push({ categoryId: category.slug })
  return { $or: clauses }
}

router.get('/', async (req, res) => {
  try {
    const categories = await Category.find().sort({ name: 1 })
    res.json(categories)
  } catch (error) {
    console.error('Category listing failed:', error.message)
    res.status(500).json({ error: 'Could not load categories' })
  }
})

router.post('/', auth, auth.admin, async (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
  const slug = typeof req.body.slug === 'string' && req.body.slug.trim()
    ? req.body.slug.trim().toLowerCase()
    : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  if (!name || name.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return res.status(400).json({ error: 'Enter a category name and a valid URL slug' })
  }
  for (const field of ['description', 'icon']) {
    if (req.body[field] !== undefined && typeof req.body[field] !== 'string') {
      return res.status(400).json({ error: `Invalid ${field}` })
    }
  }
  try {
    const category = await Category.create({
      name,
      slug,
      description: typeof req.body.description === 'string' ? req.body.description.trim() : '',
      icon: typeof req.body.icon === 'string' ? req.body.icon.trim() : '',
    })
    res.status(201).json(category)
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'That category slug is already in use' })
    console.error('Category creation failed:', error.message)
    res.status(500).json({ error: 'Could not create category' })
  }
})

router.put('/:id', auth, auth.admin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid category ID' })
  const updates = {}
  if (req.body.name !== undefined) {
    if (typeof req.body.name !== 'string' || !req.body.name.trim() || req.body.name.trim().length > 100) {
      return res.status(400).json({ error: 'Enter a valid category name' })
    }
    updates.name = req.body.name.trim()
  }
  if (req.body.slug !== undefined) {
    if (typeof req.body.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(req.body.slug.trim().toLowerCase())) {
      return res.status(400).json({ error: 'Enter a valid category slug' })
    }
    updates.slug = req.body.slug.trim().toLowerCase()
  }
  for (const field of ['description', 'icon']) {
    if (req.body[field] !== undefined) {
      if (typeof req.body[field] !== 'string') return res.status(400).json({ error: `Invalid ${field}` })
      updates[field] = req.body[field].trim()
    }
  }
  try {
    const category = await Category.findById(req.params.id)
    if (!category) return res.status(404).json({ error: 'Category not found' })
    const nameChanged = updates.name !== undefined && updates.name !== category.name
    const slugChanged = updates.slug !== undefined && updates.slug !== category.slug
    if (nameChanged || slugChanged) {
      const linkedProducts = await Product.countDocuments({
        ...productsForCategory(category),
      })
      if (linkedProducts) {
        return res.status(409).json({ error: 'Reassign linked products before changing this category name or slug' })
      }
    }
    category.set(updates)
    await category.save()
    res.json(category)
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'That category slug is already in use' })
    console.error('Category update failed:', error.message)
    res.status(500).json({ error: 'Could not update category' })
  }
})

router.delete('/:id', auth, auth.admin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid category ID' })
  try {
    const category = await Category.findById(req.params.id)
    if (!category) return res.status(404).json({ error: 'Category not found' })
    const linkedProducts = await Product.countDocuments(productsForCategory(category))
    if (linkedProducts) return res.status(409).json({ error: 'Move products to another category before deleting this one' })
    await category.deleteOne()
    res.json({ ok: true })
  } catch (error) {
    console.error('Category deletion failed:', error.message)
    res.status(500).json({ error: 'Could not delete category' })
  }
})

module.exports = router