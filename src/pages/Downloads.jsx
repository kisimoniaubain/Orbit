import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { api, downloadFile, getToken } from '../lib/api'
import { Download } from 'lucide-react'

export default function Downloads() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [downloading, setDownloading] = useState('')

  useEffect(() => {
    if (!getToken()) {
      setLoading(false)
      return
    }
    api('/api/purchases/mine')
      .then(purchases => setItems(purchases.filter(purchase => purchase.status === 'completed')))
      .catch(e => setError(e.message || 'Could not load your downloads.'))
      .finally(() => setLoading(false))
  }, [])

  const download = async purchase => {
    setDownloading(purchase._id)
    setError('')
    try {
      await downloadFile(`/api/purchases/${purchase._id}/download`)
    } catch (e) {
      setError(e.message || 'Could not download this product.')
    } finally {
      setDownloading('')
    }
  }

  return (
    <>
      <Navbar />
      <main className="container-orbit" style={{ padding: '40px 24px 64px' }}>
        <h1 className="orbit-h2 mb-3">My Downloads</h1>
        {loading && <p className="orbit-body">Loading downloads...</p>}
        {!loading && !getToken() && (
          <div className="orbit-card" style={{ padding: 24 }}>
            <p className="orbit-body">Sign in to access your downloads.</p>
            <Link to="/signin" className="btn-orbit btn-orbit-primary">Sign In</Link>
          </div>
        )}
        {error && <div role="alert" className="orbit-small mb-3" style={{ color: 'var(--orbit-danger)' }}>{error}</div>}
        {!loading && getToken() && !error && items.length === 0 && (
          <div className="orbit-card" style={{ padding: 24 }}>
            <p className="orbit-body">Your completed purchases and free downloads will appear here.</p>
            <Link to="/templates" className="btn-orbit btn-orbit-primary">Browse Templates</Link>
          </div>
        )}
        <div className="row g-4">
          {items.map(purchase => (
            <div className="col-md-4" key={purchase._id}>
              <div className="orbit-card" style={{ padding: 16 }}>
                {purchase.product?.image && <img src={purchase.product.image} alt="" style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 8, marginBottom: 8 }} />}
                <h2 className="orbit-h3">{purchase.productName || purchase.product?.name || 'Template'}</h2>
                <p className="orbit-small mb-3">Purchased {new Date(purchase.createdAt).toLocaleDateString()}</p>
                <button type="button" className="btn-orbit btn-orbit-primary w-100" disabled={downloading === purchase._id} onClick={() => download(purchase)}>
                  <Download size={14} /> {downloading === purchase._id ? 'Preparing...' : 'Download'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </>
  )
}
