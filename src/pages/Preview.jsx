import React, { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { loadProducts } from '../lib/products'
import { addToCart } from '../lib/cart'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import TemplatePreview from '../components/TemplatePreview'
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
  const [viewport, setViewport] = useState(() => window.matchMedia('(max-width: 575.98px)').matches ? 'mobile' : 'desktop')
  const width = viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%'
  if (loading) return <><Navbar /><main className="container-orbit" style={{ padding: 64 }}><p className="orbit-body">Loading...</p></main><Footer /></>
  if (!t) return <><Navbar /><main className="container-orbit" style={{ padding: 64 }}><p role="alert" className="orbit-body">{error || 'Product not found.'}</p><Link to="/templates" className="btn-orbit btn-orbit-secondary">Browse templates</Link></main><Footer /></>
  return (
    <>
      <Navbar />
      <main className="container-orbit" style={{ padding: '24px 24px 64px' }}>
        <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
          <div>
            <Link to={`/templates/${id}`} className="orbit-small">← Back to Details</Link>
            <h1 className="orbit-h3 mb-0 mt-1">{t.name} — Responsive Preview</h1>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <button type="button" className={`btn-orbit ${viewport === 'desktop' ? 'btn-orbit-primary' : 'btn-orbit-secondary'}`} style={{ whiteSpace: 'nowrap' }} aria-label="Desktop preview" aria-pressed={viewport === 'desktop'} onClick={() => setViewport('desktop')}><Monitor size={16}/><span className="d-none d-sm-inline">Desktop</span></button>
            <button type="button" className={`btn-orbit ${viewport === 'tablet' ? 'btn-orbit-primary' : 'btn-orbit-secondary'}`} style={{ whiteSpace: 'nowrap' }} aria-label="Tablet preview" aria-pressed={viewport === 'tablet'} onClick={() => setViewport('tablet')}><Tablet size={16}/><span className="d-none d-sm-inline">Tablet</span></button>
            <button type="button" className={`btn-orbit ${viewport === 'mobile' ? 'btn-orbit-primary' : 'btn-orbit-secondary'}`} style={{ whiteSpace: 'nowrap' }} aria-label="Mobile preview" aria-pressed={viewport === 'mobile'} onClick={() => setViewport('mobile')}><Smartphone size={16}/><span className="d-none d-sm-inline">Mobile</span></button>
            {t.demoUrl && <a className="btn-orbit btn-orbit-secondary" href={t.demoUrl} target="_blank" rel="noreferrer"><ExternalLink size={16}/> Open live demo</a>}
            <button type="button" className="btn-orbit btn-orbit-primary" onClick={() => { addToCart(t); navigate('/cart') }}>
              <ShoppingCart size={16}/> {t.priceType === 'free' ? 'Get Template' : 'Add to Cart'}
            </button>
          </div>
        </div>
        {!t.demoUrl && <p className="orbit-small mb-2">Responsive visual concept preview. The final downloadable package may differ.</p>}
        <div className="orbit-card" style={{ padding: 10, background: '#0F172A' }}>
          {t.demoUrl ? (
            <div className="template-preview-stage">
              <iframe
                className="template-preview-frame"
                title={`${t.name} live demo`}
                src={t.demoUrl}
                style={{ width }}
                loading="lazy"
                allowFullScreen
              />
            </div>
          ) : <TemplatePreview product={t} viewport={viewport} />}
        </div>
      </main>
      <Footer />
    </>
  )
}
