const express = require('express')
const fs = require('fs')
const path = require('path')
const mongoose = require('mongoose')
const { pipeline } = require('stream/promises')
const Purchase = require('../models/Purchase')
const Product = require('../models/Product')
const auth = require('../middleware/auth')
const { getObject, getPackageKey, isObjectStorageConfigured, objectExists } = require('../storage/objectStorage')
const router = express.Router()
const stripe = process.env.STRIPE_SECRET_KEY ? require('stripe')(process.env.STRIPE_SECRET_KEY) : null
const uploadsDir = path.resolve(__dirname, '..', '..', 'uploads')
const MAX_CHECKOUT_PRODUCTS = 15

function publicAppUrl() {
  const value = process.env.ORBIT_APP_URL
  if (!value) throw new Error('ORBIT_APP_URL must be set to the public HTTPS address of the website')
  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error('ORBIT_APP_URL must be a valid public HTTPS address')
  }
  if (url.protocol !== 'https:' || !url.hostname || ['localhost', '127.0.0.1', '::1'].includes(url.hostname)) {
    throw new Error('Live checkout requires ORBIT_APP_URL to be a public HTTPS address')
  }
  return url.origin
}

async function findPublishedProduct(id) {
  const lookup = mongoose.isValidObjectId(id) ? [{ _id: id }, { slug: id }] : [{ slug: id }]
  return Product.findOne({ published: { $ne: false }, $or: lookup })
}

async function hasUploadedPackage(product) {
  const downloadUrl = product.downloadUrl || ''
  const packageKey = getPackageKey(downloadUrl)
  if (packageKey) return isObjectStorageConfigured() && objectExists(packageKey)
  if (!/^\/uploads\/[a-zA-Z0-9-]+\.zip$/i.test(downloadUrl)) return false
  const filePath = path.resolve(uploadsDir, path.basename(downloadUrl))
  return filePath.startsWith(`${uploadsDir}${path.sep}`) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()
}

async function fulfillCheckoutSession(session) {
  if (session.payment_status !== 'paid' || session.mode !== 'payment') {
    return { status: 'pending', purchaseIds: [] }
  }
  const userId = session.metadata?.userId
  const purchaseIds = (session.metadata?.purchaseIds || '').split(',').filter(Boolean)
  if (!mongoose.isValidObjectId(userId) || !purchaseIds.length || purchaseIds.length > MAX_CHECKOUT_PRODUCTS
    || purchaseIds.some(id => !mongoose.isValidObjectId(id))) {
    throw new Error('Checkout session has invalid purchase metadata')
  }

  const purchases = await Purchase.find({
    _id: { $in: purchaseIds },
    user: userId,
    status: { $in: ['pending', 'completed'] },
  })
  if (purchases.length !== purchaseIds.length) throw new Error('Checkout purchase records could not be verified')
  const expectedTotal = purchases.reduce((sum, purchase) => sum + Math.round(Number(purchase.amount) * 100), 0)
  if (session.currency !== 'usd' || session.amount_total !== expectedTotal) {
    throw new Error('Paid checkout total did not match the recorded product prices')
  }

  const paymentIntentId = typeof session.payment_intent === 'string'
    ? session.payment_intent
    : session.payment_intent?.id
  await Purchase.updateMany(
    { _id: { $in: purchaseIds }, user: userId, status: 'pending' },
    { $set: { status: 'completed', paymentMethod: 'stripe', currency: 'usd', checkoutSessionId: session.id, paymentIntentId } }
  )

  return { status: 'completed', purchaseIds }
}

router.get('/', auth, auth.admin, async (req, res) => {
  try {
    const list = await Purchase.find().populate('user', 'name email').populate('product', 'name price').sort({ createdAt: -1 }).limit(200)
    res.json(list)
  } catch (error) {
    console.error('Admin purchase listing failed:', error.message)
    res.status(500).json({ error: 'Could not load purchases' })
  }
})

router.get('/mine', auth, async (req, res) => {
  try {
    const list = await Purchase.find({ user: req.user.id })
      .populate('product', 'name image slug')
      .sort({ createdAt: -1 })
    res.json(list)
  } catch (error) {
    console.error('User purchase listing failed:', error.message)
    res.status(500).json({ error: 'Could not load your purchases' })
  }
})

router.post('/checkout', auth, async (req, res) => {
  const requestedIds = req.body.productIds
  if (!Array.isArray(requestedIds) || !requestedIds.length || requestedIds.length > MAX_CHECKOUT_PRODUCTS
    || requestedIds.some(id => typeof id !== 'string' || !id.trim() || id.length > 100)) {
    return res.status(400).json({ error: `Choose between 1 and ${MAX_CHECKOUT_PRODUCTS} valid products` })
  }

  try {
    const uniqueIds = [...new Set(requestedIds.map(id => id.trim()))]
    const products = []
    for (const id of uniqueIds) {
      const product = await findPublishedProduct(id)
      if (!product) return res.status(404).json({ error: 'A product in your cart is no longer available' })
      products.push(product)
    }

    const existing = await Purchase.find({
      user: req.user.id,
      status: 'completed',
      product: { $in: products.map(product => product._id) },
    }).select('product')
    const ownedIds = new Set(existing.map(purchase => String(purchase.product)))
    const availableProducts = products.filter(product => !ownedIds.has(String(product._id)))
    if (!availableProducts.length) {
      return res.status(409).json({ error: 'You already own every product in this cart', alreadyOwned: true })
    }
    const packageAvailability = await Promise.all(availableProducts.map(async product => ({
      product,
      exists: await hasUploadedPackage(product),
    })))
    const missingPackage = packageAvailability.find(item => !item.exists)?.product
    if (missingPackage) {
      return res.status(409).json({ error: `${missingPackage.name} is not available for download yet` })
    }

    const freeProducts = availableProducts.filter(product => product.priceType === 'free')
    const paidProducts = availableProducts.filter(product => product.priceType === 'premium')
    for (const product of paidProducts) {
      if (!Number.isFinite(product.price) || product.price < 0.5) {
        return res.status(400).json({ error: `${product.name} has an invalid price and cannot be purchased` })
      }
    }

    let session = null
    let pendingPurchases = []
    if (paidProducts.length) {
      if (!stripe || !process.env.STRIPE_SECRET_KEY.startsWith('sk_live_')) {
        return res.status(503).json({ error: 'Live payments are not configured. Contact the marketplace administrator.' })
      }
      if (!process.env.STRIPE_WEBHOOK_SECRET) {
        return res.status(503).json({ error: 'Payments are unavailable until the Stripe webhook is configured.' })
      }

      let appUrl
      try {
        appUrl = publicAppUrl()
      } catch (error) {
        return res.status(503).json({ error: error.message })
      }

      pendingPurchases = await Purchase.create(paidProducts.map(product => ({
        user: req.user.id,
        product: product._id,
        productName: product.name,
        amount: Number(product.price),
        currency: 'usd',
        status: 'pending',
        paymentMethod: 'stripe',
      })))

      try {
        session = await stripe.checkout.sessions.create({
          mode: 'payment',
          client_reference_id: String(req.user.id),
          line_items: paidProducts.map(product => ({
            quantity: 1,
            price_data: {
              currency: 'usd',
              unit_amount: Math.round(Number(product.price) * 100),
              product_data: { name: product.name },
            },
          })),
          metadata: {
            userId: String(req.user.id),
            purchaseIds: pendingPurchases.map(purchase => String(purchase._id)).join(','),
          },
          success_url: `${appUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${appUrl}/cart?checkout=cancelled`,
        })
        await Purchase.updateMany(
          { _id: { $in: pendingPurchases.map(purchase => purchase._id) } },
          { $set: { checkoutSessionId: session.id } }
        )
      } catch (error) {
        await Purchase.deleteMany({ _id: { $in: pendingPurchases.map(purchase => purchase._id) }, status: 'pending' })
        console.error('Stripe checkout session creation failed:', error.message)
        return res.status(502).json({ error: 'Could not start secure checkout. Please try again.' })
      }
    }

    const freePurchases = freeProducts.length
      ? await Purchase.create(freeProducts.map(product => ({
        user: req.user.id,
        product: product._id,
        productName: product.name,
        amount: 0,
        currency: 'usd',
        status: 'completed',
        paymentMethod: 'free',
      })))
      : []
    res.status(201).json({
      checkoutUrl: session?.url || null,
      freePurchaseIds: freePurchases.map(purchase => String(purchase._id)),
      alreadyOwned: products.filter(product => ownedIds.has(String(product._id))).map(product => product.name),
    })
  } catch (error) {
    console.error('Checkout request failed:', error.message)
    res.status(500).json({ error: 'Could not process checkout' })
  }
})

router.get('/session/:sessionId', auth, async (req, res) => {
  if (!stripe) return res.status(503).json({ error: 'Payments are not configured' })
  try {
    const session = await stripe.checkout.sessions.retrieve(req.params.sessionId)
    if (session.metadata?.userId !== String(req.user.id)) {
      return res.status(403).json({ error: 'This checkout belongs to another account' })
    }
    const fulfillment = await fulfillCheckoutSession(session)
    res.json(fulfillment)
  } catch (error) {
    console.error('Checkout verification failed:', error.message)
    res.status(502).json({ error: 'Could not verify the payment yet. Please retry shortly.' })
  }
})

router.get('/:id/download', auth, async (req, res) => {
  try {
    const purchase = await Purchase.findOne({ _id: req.params.id, user: req.user.id, status: 'completed' }).populate('product')
    if (!purchase?.product?.downloadUrl) return res.status(404).json({ error: 'Download not available for this purchase' })

    const downloadUrl = purchase.product.downloadUrl
    const packageKey = getPackageKey(downloadUrl)
    if (packageKey) {
      if (!isObjectStorageConfigured() || !(await objectExists(packageKey))) {
        return res.status(404).json({ error: 'Download file not found' })
      }
      const object = await getObject(packageKey)
      if (!object.Body) throw new Error('Stored package has no response body')
      await Product.updateOne({ _id: purchase.product._id }, { $inc: { downloads: 1 } })
      res.set('Content-Type', 'application/zip')
      res.attachment(path.basename(packageKey))
      await pipeline(object.Body, res)
      return
    }

    if (/^https:\/\//i.test(downloadUrl)) {
      await Product.updateOne({ _id: purchase.product._id }, { $inc: { downloads: 1 } })
      return res.redirect(downloadUrl)
    }

    const prefix = '/uploads/'
    const filename = downloadUrl.startsWith(prefix) ? downloadUrl.slice(prefix.length) : ''
    if (!filename || path.basename(filename) !== filename) return res.status(404).json({ error: 'Download not available' })
    const filePath = path.resolve(uploadsDir, filename)
    if (!filePath.startsWith(`${uploadsDir}${path.sep}`) || !fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Download file not found' })
    }
    await Product.updateOne({ _id: purchase.product._id }, { $inc: { downloads: 1 } })
    return res.download(filePath, filename)
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Purchase not found' })
    console.error('Authorized download failed:', error.message)
    if (res.headersSent) return res.destroy(error)
    res.status(500).json({ error: 'Could not download this product' })
  }
})

router.get('/:id', auth, auth.admin, async (req, res) => {
  try {
    const purchase = await Purchase.findById(req.params.id).populate('user', 'name email').populate('product', 'name price')
    if (!purchase) return res.status(404).json({ error: 'Not found' })
    res.json(purchase)
  } catch (error) {
    console.error('Purchase lookup failed:', error.message)
    res.status(500).json({ error: 'Could not load purchase' })
  }
})

router.handleStripeWebhook = async (req, res) => {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
    return res.status(503).json({ error: 'Stripe webhook is not configured' })
  }

  let event
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET)
  } catch (error) {
    return res.status(400).json({ error: `Webhook signature verification failed: ${error.message}` })
  }

  try {
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const result = await fulfillCheckoutSession(event.data.object)
      return res.json({ received: true, status: result.status })
    }
    if (event.type === 'checkout.session.expired' || event.type === 'checkout.session.async_payment_failed') {
      const purchaseIds = (event.data.object.metadata?.purchaseIds || '').split(',').filter(mongoose.isValidObjectId)
      await Purchase.updateMany({ _id: { $in: purchaseIds }, status: 'pending' }, { $set: { status: 'expired' } })
    }
    res.json({ received: true })
  } catch (error) {
    console.error('Stripe webhook processing failed:', error.message)
    res.status(500).json({ error: 'Could not process Stripe event' })
  }
}

module.exports = router
