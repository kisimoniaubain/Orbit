import React, { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { loadProducts } from '../lib/products'
import { addToCart } from '../lib/cart'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { Monitor, Tablet, Smartphone, ExternalLink, ShoppingCart } from 'lucide-react'

export default function Preview() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [t, setT] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    loadProducts().then(list => {
      if (active) setT(list.find(x => (x.id || x._id) === id) || null)
    }).catch(loadError => {
      if (active) setError(loadError.message || 'Could not load this preview.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [id])
  const [viewport, setViewport] = useState('desktop')
  const width = viewport === 'mobile' ? 375 : viewport === 'tablet' ? 768 : '100%'
  if (loading) return <><Navbar /><main className="container-orbit" style={{ padding: 64 }}><p className="orbit-body">Loading...</p></main><Footer /></>
  if (!t) return <><Navbar /><main className="container-orbit" style={{ padding: 64 }}><p role="alert" className="orbit-body">{error || 'Product not found.'}</p><Link to="/templates" className="btn-orbit btn-orbit-secondary">Browse templates</Link></main><Footer /></>
  return (
    <>
      <Navbar />
      <main className="container-orbit" style={{ padding: '24px 24px 64px' }}>
        <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
          <div>
            <Link to={`/templates/${id}`} className="orbit-small">← Back to Details</Link>
            <h1 className="orbit-h3 mb-0 mt-1">{t.name} — Live Preview</h1>
          </div>
          <div className="d-flex gap-2">
            <button className={`btn-orbit ${viewport==='desktop'?'btn-orbit-primary':'btn-orbit-secondary'}`} onClick={()=>setViewport('desktop')}><Monitor size={16}/></button>
            <button className={`btn-orbit ${viewport==='tablet'?'btn-orbit-primary':'btn-orbit-secondary'}`} onClick={()=>setViewport('tablet')}><Tablet size={16}/></button>
            <button className={`btn-orbit ${viewport==='mobile'?'btn-orbit-primary':'btn-orbit-secondary'}`} onClick={()=>setViewport('mobile')}><Smartphone size={16}/></button>
            {t.demoUrl ? <a className="btn-orbit btn-orbit-secondary" href={t.demoUrl} target="_blank" rel="noreferrer"><ExternalLink size={16}/> Open in New Tab</a> : <button className="btn-orbit btn-orbit-secondary" disabled><ExternalLink size={16}/> Preview unavailable</button>}
            <button type="button" className="btn-orbit btn-orbit-primary" onClick={() => { addToCart(t); navigate('/cart') }}>
              <ShoppingCart size={16}/> {t.priceType === 'free' ? 'Get Template' : 'Add to Cart'}
            </button>
          </div>
        </div>
        <div className="orbit-card" style={{ padding: 16, background: '#0F172A' }}>
          <div style={{ margin: '0 auto', width, maxWidth: '100%', transition: 'width .2s' }}>
            <div style={{ background: '#fff', borderRadius: 8, overflow: 'hidden', minHeight: 480 }}>
              {t.demoUrl ? <iframe title={`${t.name} preview`} src={t.demoUrl} style={{ width: '100%', height: 600, border: 'none' }} /> : (
                <div style={{ padding: 40, textAlign: 'center', color: 'var(--orbit-text-muted)' }}>
                  A live demo has not been added for this product yet.
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}
