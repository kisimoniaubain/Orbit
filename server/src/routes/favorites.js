const express = require('express')
const mongoose = require('mongoose')
const Favorite = require('../models/Favorite')
const Product = require('../models/Product')
const auth = require('../middleware/auth')
const router = express.Router()

router.get('/', auth, async (req, res) => {
  try {
    const favorites = await Favorite.find({ user: req.user.id }).populate({
      path: 'product',
      match: { published: { $ne: false } },
      select: '-downloadUrl',
    })
    res.json(favorites.map(favorite => favorite.product).filter(Boolean))
  } catch (error) {
    console.error('Favorite listing failed:', error.message)
    res.status(500).json({ error: 'Could not load favorites' })
  }
})

router.post('/:productId', auth, async (req, res) => {
  try {
    const productId = req.params.productId
    const lookup = mongoose.isValidObjectId(productId)
      ? [{ _id: productId }, { slug: productId }]
      : [{ slug: productId }]
    const product = await Product.findOne({ published: { $ne: false }, $or: lookup }).select('_id')
    if (!product) return res.status(404).json({ error: 'Product not found' })
    await Favorite.updateOne(
      { user: req.user.id, product: product._id },
      { $setOnInsert: { user: req.user.id, product: product._id } },
      { upsert: true }
    )
    res.json({ ok: true })
  } catch (error) {
    if (error.code === 11000) return res.json({ ok: true })
    console.error('Favorite creation failed:', error.message)
    res.status(500).json({ error: 'Could not save favorite' })
  }
})

router.delete('/:productId', auth, async (req, res) => {
  try {
    const productId = req.params.productId
    const lookup = mongoose.isValidObjectId(productId)
      ? [{ _id: productId }, { slug: productId }]
      : [{ slug: productId }]
    const product = await Product.findOne({ $or: lookup }).select('_id')
    if (product) await Favorite.deleteOne({ user: req.user.id, product: product._id })
    res.json({ ok: true })
  } catch (error) {
    console.error('Favorite removal failed:', error.message)
    res.status(500).json({ error: 'Could not remove favorite' })
  }
})

module.exports = router
