import React, { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { api } from '../lib/api'
import { clearCart } from '../lib/cart'

export default function CheckoutSuccess() {
  const [searchParams] = useSearchParams()
  const sessionId = searchParams.get('session_id') || ''
  const [status, setStatus] = useState('checking')
  const [message, setMessage] = useState('Confirming your payment...')

  useEffect(() => {
    let active = true
    let timer
    let attempts = 0

    const verifyPayment = async () => {
      try {
        const result = await api(`/api/purchases/session/${encodeURIComponent(sessionId)}`)
        if (!active) return
        if (result.status === 'completed') {
          clearCart()
          setStatus('success')
          setMessage('Your payment is confirmed. Your purchases are ready to download.')
          return
        }
        attempts += 1
        if (attempts >= 8) {
          setStatus('pending')
          setMessage('Payment is still processing. Your purchases will appear as soon as Stripe confirms it.')
          return
        }
        timer = window.setTimeout(verifyPayment, 1500)
      } catch (error) {
        if (!active) return
        setStatus('error')
        setMessage(error.message || 'We could not verify this payment yet.')
      }
    }

    if (!sessionId) {
      setStatus('error')
      setMessage('The checkout session is missing.')
    } else {
      verifyPayment()
    }

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [sessionId])

  return (
    <>
      <Navbar />
      <main className="container-orbit" style={{ minHeight: '60vh', padding: '72px 24px', textAlign: 'center' }}>
        <div className="orbit-card" style={{ maxWidth: 560, margin: '0 auto', padding: 32 }}>
          <h1 className="orbit-h2">{status === 'success' ? 'Payment confirmed' : status === 'checking' ? 'Confirming payment' : 'Checkout update'}</h1>
          <p className="orbit-body" role="status">{message}</p>
          {status !== 'checking' && (
            <Link to={status === 'error' ? '/cart' : '/purchases'} className="btn-orbit btn-orbit-primary mt-3">
              {status === 'error' ? 'Return to cart' : 'View purchases'}
            </Link>
          )}
        </div>
      </main>
      <Footer />
    </>
  )
}
