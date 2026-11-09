const express = require('express')
const mongoose = require('mongoose')
const Review = require('../models/Review')
const Purchase = require('../models/Purchase')
const Product = require('../models/Product')
const auth = require('../middleware/auth')
const router = express.Router()

async function findPublishedProduct(id) {
  const lookup = mongoose.isValidObjectId(id) ? [{ _id: id }, { slug: id }] : [{ slug: id }]
  return Product.findOne({ published: { $ne: false }, $or: lookup }).select('_id')
}

async function updateProductRating(productId) {
  const [stats] = await Review.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(productId), status: 'approved' } },
    { $group: { _id: null, count: { $sum: 1 }, average: { $avg: '$rating' } } },
  ])
  await Product.updateOne(
    { _id: productId },
    { $set: { reviews: stats?.count || 0, rating: stats?.average || 0 } }
  )
}

router.get('/product/:productId', async (req, res) => {
  try {
    const product = await findPublishedProduct(req.params.productId)
    if (!product) return res.status(404).json({ error: 'Product not found' })
    const reviews = await Review.find({ product: product._id, status: 'approved' })
      .populate('user', 'name')
      .sort({ createdAt: -1 })
    res.json(reviews)
  } catch (error) {
    console.error('Product review listing failed:', error.message)
    res.status(500).json({ error: 'Could not load reviews' })
  }
})

router.post('/product/:productId', auth, async (req, res) => {
  const rating = Number(req.body.rating)
  const comment = typeof req.body.comment === 'string' ? req.body.comment.trim() : ''
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length < 3 || comment.length > 2000) {
    return res.status(400).json({ error: 'Provide a rating from 1 to 5 and a review between 3 and 2000 characters' })
  }
  try {
    const product = await findPublishedProduct(req.params.productId)
    if (!product) return res.status(404).json({ error: 'Product not found' })
    const purchase = await Purchase.findOne({ user: req.user.id, product: product._id, status: 'completed' }).select('_id')
    if (!purchase) return res.status(403).json({ error: 'Only customers who own this product can review it' })

    let review = await Review.findOne({ user: req.user.id, product: product._id })
    if (review) {
      review.rating = rating
      review.comment = comment
      review.status = 'pending'
      await review.save()
    } else {
      review = await Review.create({ user: req.user.id, product: product._id, rating, comment, status: 'pending' })
    }
    await updateProductRating(product._id)
    res.status(201).json({ message: 'Your review was submitted for moderation', review })
  } catch (error) {
    console.error('Review submission failed:', error.message)
    res.status(500).json({ error: 'Could not submit your review' })
  }
})

router.get('/mine', auth, async (req, res) => {
  try {
    const reviews = await Review.find({ user: req.user.id })
      .populate('product', 'name slug')
      .sort({ updatedAt: -1 })
    res.json(reviews)
  } catch (error) {
    console.error('User review listing failed:', error.message)
    res.status(500).json({ error: 'Could not load your reviews' })
  }
})

router.get('/', auth, auth.admin, async (req, res) => {
  try {
    const reviews = await Review.find()
      .populate('user', 'name email')
      .populate('product', 'name')
      .sort({ createdAt: -1 })
    res.json(reviews)
  } catch (error) {
    console.error('Admin review listing failed:', error.message)
    res.status(500).json({ error: 'Could not load reviews' })
  }
})

router.put('/:id', auth, auth.admin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid review ID' })
  const { status } = req.body
  if (!['pending', 'approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Review status must be pending, approved, or rejected' })
  }
  try {
    const review = await Review.findByIdAndUpdate(req.params.id, { status }, { new: true, runValidators: true })
    if (!review) return res.status(404).json({ error: 'Review not found' })
    await updateProductRating(review.product)
    res.json(review)
  } catch (error) {
    console.error('Review moderation failed:', error.message)
    res.status(500).json({ error: 'Could not update review' })
  }
})

router.delete('/:id', auth, auth.admin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid review ID' })
  try {
    const review = await Review.findByIdAndDelete(req.params.id)
    if (!review) return res.status(404).json({ error: 'Review not found' })
    await updateProductRating(review.product)
    res.json({ ok: true })
  } catch (error) {
    console.error('Review deletion failed:', error.message)
    res.status(500).json({ error: 'Could not delete review' })
  }
})

module.exports = router
