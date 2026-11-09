const mongoose = require('mongoose')
const PurchaseSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  productName: String,
  amount: Number,
  currency: { type: String, default: 'usd' },
  status: { type: String, enum: ['pending', 'completed', 'expired', 'failed'], default: 'pending' },
  paymentMethod: String,
  checkoutSessionId: String,
  paymentIntentId: String,
}, { timestamps: true })
module.exports = mongoose.model('Purchase', PurchaseSchema)