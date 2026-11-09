import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { getCart, removeFromCart, clearCart } from '../lib/cart'
import { api, getToken } from '../lib/api'

export default function Cart() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [cart, setCart] = useState(getCart())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const total = cart.reduce((a, c) => a + (Number(c.price) || 0), 0)
  const checkout = async () => {
    if (!cart.length) return
    if (!getToken()) {
      navigate('/signin')
      return
    }
    setLoading(true)
    setError('')
    try {
      const result = await api('/api/purchases/checkout', {
        method: 'POST',
        body: JSON.stringify({ productIds: cart.map(item => item.id) }),
      })
      if (result.checkoutUrl) {
        window.location.assign(result.checkoutUrl)
        return
      }
      clearCart()
      setCart([])
      navigate('/downloads')
    } catch (e) {
      setError(e.message || 'Checkout failed. Please try again.')
      setLoading(false)
    }
  }
  return (
    <>
      <Navbar />
      <main className="container-orbit" style={{ padding: '40px 24px 64px' }}>
        <h1 className="orbit-h2 mb-3">Cart</h1>
        {searchParams.get('checkout') === 'cancelled' && <p role="status" className="orbit-small mb-3">Checkout was cancelled; your cart is unchanged.</p>}
        {cart.length === 0 ? (
          <div className="orbit-card" style={{ padding: 24 }}><p className="orbit-body">Your cart is empty. Browse templates to add items.</p><Link to="/templates" className="btn-orbit btn-orbit-primary">Browse Templates</Link></div>
        ) : (
          <>
            <div className="admin-card mb-3">
              {cart.map(c => (
                <div key={c.id} className="d-flex align-items-center gap-3 mb-2 pb-2" style={{ borderBottom: '1px solid var(--orbit-border)' }}>
                  <img src={c.image} alt={c.name} style={{ width: 60, height: 40, objectFit: 'cover', borderRadius: 6 }} />
                  <div style={{ flex: 1 }}><div style={{ fontWeight: 600 }}>{c.name}</div><div className="orbit-small">{c.priceType === 'free' ? 'Free' : '$' + c.price}</div></div>
                  <button className="btn-orbit btn-orbit-ghost" style={{ color: 'var(--orbit-danger)', padding: '4px 8px', fontSize: 12 }} onClick={() => { removeFromCart(c.id); setCart(getCart()) }}>Remove</button>
                </div>
              ))}
            </div>
            <div className="d-flex justify-content-between align-items-center">
              <div style={{ fontSize: 20, fontWeight: 800 }}>Total: ${total}</div>
              <button className="btn-orbit btn-orbit-primary" disabled={loading} onClick={checkout}>{loading ? 'Processing...' : 'Checkout'}</button>
            </div>
            {error && <div role="alert" className="orbit-small mt-3" style={{ color: 'var(--orbit-danger)' }}>{error}</div>}
          </>
        )}
      </main>
      <Footer />
    </>
  )
}
