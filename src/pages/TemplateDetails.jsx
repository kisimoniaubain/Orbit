import React, { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { loadProducts } from '../lib/products'
import { addToCart } from '../lib/cart'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import Breadcrumbs from '../components/Breadcrumbs'
import TemplateCard, { PricingBadge, TechBadge } from '../components/TemplateCard'
import { Eye, ShoppingCart } from 'lucide-react'
import { api, getToken } from '../lib/api'

export default function TemplateDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [t, setT] = useState(null)
  const [related, setRelated] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reviews, setReviews] = useState([])
  const [reviewError, setReviewError] = useState('')
  const [reviewNotice, setReviewNotice] = useState('')
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  useEffect(() => {
    loadProducts().then(list => {
      const found = list.find(x => x.id === id || x._id === id)
      setT(found || null)
      if (found) setRelated(list.filter(x => x.id !== found.id && x.categoryId === found.categoryId).slice(0, 3))
      setLoading(false)
    }).catch(error => {
      setLoadError(error.message || 'Could not load this product.')
      setLoading(false)
    })
  }, [id])
  useEffect(() => {
    if (!t) return
    api(`/api/reviews/product/${encodeURIComponent(t.id || t._id)}`)
      .then(setReviews)
      .catch(error => setReviewError(error.message || 'Could not load reviews.'))
  }, [t])

  const submitReview = async event => {
    event.preventDefault()
    setSubmittingReview(true)
    setReviewError('')
    setReviewNotice('')
    try {
      const result = await api(`/api/reviews/product/${encodeURIComponent(t.id || t._id)}`, {
        method: 'POST',
        body: JSON.stringify({ rating: Number(rating), comment }),
      })
      setComment('')
      setReviewNotice(result.message || 'Your review was submitted for moderation.')
    } catch (error) {
      setReviewError(error.message || 'Could not submit your review.')
    } finally {
      setSubmittingReview(false)
    }
  }
  if (loading) return <><Navbar /><main className="container-orbit" style={{ padding: 64 }}><p className="orbit-body">Loading...</p></main><Footer /></>
  if (!t) return <><Navbar /><main className="container-orbit" style={{ padding: '96px 24px', textAlign: 'center' }}><h1 className="orbit-h1 mb-2">{loadError ? 'Products unavailable' : 'Product not found'}</h1>{loadError && <p role="alert" className="orbit-body">{loadError}</p>}<Link to="/templates" className="btn-orbit btn-orbit-primary">Back</Link></main><Footer /></>
  return (
    <>
      <Navbar />
      <main className="container-orbit" style={{ padding: '32px 24px 64px' }}>
        <Breadcrumbs items={[{label:'Home',to:'/'},{label:'Templates',to:'/templates'},{label:t.category,to:'/templates'},{label:t.name}]} />
        <div className="row g-4">
          <div className="col-lg-8">
            <div className="orbit-card" style={{ overflow: 'hidden', marginBottom: 24 }}>
              <img src={t.image} alt={t.name} style={{ width: '100%', height: 420, objectFit: 'cover' }} />
            </div>
            <h1 className="orbit-h2 mb-1">{t.name}</h1>
            <p className="orbit-body mb-3">{t.description}</p>
            <div className="d-flex flex-wrap gap-2 mb-4">
              <PricingBadge type={t.priceType} />
              {(t.technologies || []).map(x => <TechBadge key={x} tech={x} />)}
            </div>
            <section className="mb-4">
              <h3 className="orbit-h3 mb-2">Overview</h3>
              <p className="orbit-body">{t.description}</p>
            </section>
            <section className="mb-4">
              <h3 className="orbit-h3 mb-2">Installation</h3>
              <pre style={{ background: '#1F1F1F', padding: 12, borderRadius: 8, fontSize: 13, color: '#F7F7F7' }}>npm install{'\n'}npm run dev</pre>
            </section>
            <section className="mb-4">
              <h3 className="orbit-h3 mb-2">License</h3>
              <p className="orbit-small">{t.license} license.</p>
            </section>
            <section className="mb-4">
              <h3 className="orbit-h3 mb-2">Customer reviews</h3>
              {reviewError && <p role="alert" style={{ color: 'var(--orbit-danger)' }}>{reviewError}</p>}
              {reviews.length ? reviews.map(review => (
                <article key={review._id} className="orbit-card mb-2" style={{ padding: 16 }}>
                  <strong>{review.user?.name || 'Customer'}</strong>
                  <span className="orbit-small ms-2">{'★'.repeat(review.rating)}</span>
                  <p className="orbit-body mb-0 mt-2">{review.comment}</p>
                </article>
              )) : !reviewError && <p className="orbit-small">No approved reviews yet.</p>}
              {getToken() ? (
                <form className="form-orbit mt-3" onSubmit={submitReview}>
                  <label className="form-label" htmlFor="review-rating">Your rating</label>
                  <select id="review-rating" className="form-select mb-2" value={rating} onChange={event => setRating(event.target.value)}>
                    {[5, 4, 3, 2, 1].map(value => <option key={value} value={value}>{value} star{value === 1 ? '' : 's'}</option>)}
                  </select>
                  <label className="form-label" htmlFor="review-comment">Your review</label>
                  <textarea id="review-comment" className="form-control" rows={3} minLength={3} maxLength={2000} value={comment} onChange={event => setComment(event.target.value)} required />
                  <button type="submit" className="btn-orbit btn-orbit-primary mt-2" disabled={submittingReview || !comment.trim()}>
                    {submittingReview ? 'Submitting...' : 'Submit review'}
                  </button>
                  {reviewNotice && <p role="status" className="orbit-small mt-2">{reviewNotice}</p>}
                </form>
              ) : <p className="orbit-small mt-3"><Link to="/signin">Sign in</Link> to leave a review. Reviews are limited to customers who own this product.</p>}
            </section>
          </div>
          <div className="col-lg-4">
            <div className="orbit-card" style={{ padding: 20, position: 'sticky', top: 80 }}>
              <div className="d-flex align-items-center justify-content-between mb-3">
                <PricingBadge type={t.priceType} />
                {t.priceType === 'premium' && <span style={{ fontSize: 24, fontWeight: 800 }}>${t.price}</span>}
              </div>
              <div className="orbit-small mb-3">Version {t.version} · Updated {t.updated}</div>
              <div className="d-grid gap-2">
                <Link to={`/preview/${t.id || t._id}`} className="btn-orbit btn-orbit-secondary"><Eye size={16} /> Live Preview</Link>
                <button className="btn-orbit btn-orbit-primary" onClick={() => { addToCart(t); navigate('/cart') }}>
                  <ShoppingCart size={16} /> {t.priceType === 'free' ? 'Get Template' : 'Buy Template'}
                </button>
              </div>
            </div>
          </div>
        </div>
        {related.length > 0 && (
          <section className="mt-5">
            <h2 className="orbit-h2 mb-3">Related Templates</h2>
            <div className="row g-4">
              {related.map(t => (
                <div className="col-md-4" key={t.id || t._id}>
                  <TemplateCard t={t} />
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  )
}