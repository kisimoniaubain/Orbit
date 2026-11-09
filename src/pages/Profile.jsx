import React, { useState, useEffect } from 'react'
import { getUser, logout, refreshUser } from '../lib/auth'
import { api } from '../lib/api'
import { gravatarUrl } from '../lib/gravatar'
import { getFavorites, setFavorites } from '../lib/favorites'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import TemplateCard from '../components/TemplateCard'
import { Link } from 'react-router-dom'
import { Settings, Key, Bell, HelpCircle, LogOut, Edit, Save } from 'lucide-react'

export default function Profile() {
  const [user, setUser] = useState(getUser())
  const [purchases, setPurchases] = useState([])
  const [reviews, setReviews] = useState([])
  const [saved, setSaved] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [profile, setProfile] = useState({ name: user?.name || '', avatarUrl: user?.avatarUrl || '' })

  useEffect(() => {
    let active = true
    const loadAccountData = async () => {
      const results = await Promise.allSettled([
        api('/api/purchases/mine'),
        api('/api/reviews/mine'),
        api('/api/favorites'),
      ])
      if (!active) return
      const failures = []
      if (results[0].status === 'fulfilled') setPurchases(results[0].value)
      else failures.push(results[0].reason.message || 'Could not load purchases')
      if (results[1].status === 'fulfilled') setReviews(results[1].value)
      else failures.push(results[1].reason.message || 'Could not load reviews')
      if (results[2].status === 'fulfilled') {
        const favorites = results[2].value.map(product => ({ ...product, id: product.slug || product.id || product._id }))
        setFavorites(favorites.map(product => product.id))
        setSaved(favorites)
      } else failures.push(results[2].reason.message || 'Could not load saved products')
      if (failures.length) setError(failures.join('. '))
      setLoading(false)
    }
    loadAccountData()
    return () => { active = false }
  }, [])

  const saveProfile = async event => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const result = await api('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name: profile.name, avatarUrl: profile.avatarUrl }),
      })
      localStorage.setItem('orbit_user', JSON.stringify(result.user))
      setUser(result.user)
      window.dispatchEvent(new Event('orbit-user-updated'))
      setEditing(false)
    } catch (saveError) {
      setError(saveError.message || 'Could not save your profile.')
    } finally {
      setSaving(false)
    }
  }

  const completedPurchases = purchases.filter(purchase => purchase.status === 'completed')
  const stats = [
    { label: 'Purchased', value: completedPurchases.length },
    { label: 'Saved', value: getFavorites().length },
    { label: 'Free downloads', value: completedPurchases.filter(purchase => purchase.paymentMethod === 'free').length },
    { label: 'Reviews', value: reviews.length },
  ]

  return (
    <>
      <Navbar />
      <main className="container-orbit" style={{ padding: '40px 24px 64px' }}>
        <div className="orbit-card" style={{ padding: 24, display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
          {user?.avatarUrl ? (
            <img src={user.avatarUrl} alt="avatar" referrerPolicy="no-referrer" style={{ width: 96, height: 96, borderRadius: '50%', display: 'block', border: '2px solid var(--orbit-primary)' }} />
          ) : (
            <img src={gravatarUrl(user?.email)} alt="avatar" style={{ width: 96, height: 96, borderRadius: '50%', border: '2px solid var(--orbit-primary)' }} />
          )}
          <div style={{ flex: 1 }}>
            <h1 className="orbit-h3" style={{ margin: 0 }}>{user?.name || 'Guest'}</h1>
            <p className="orbit-small" style={{ margin: 0 }}>{user?.email || ''}</p>
            {editing && (
              <form className="form-orbit mt-3" onSubmit={saveProfile}>
                <label className="form-label" htmlFor="profile-name">Name</label>
                <input id="profile-name" className="form-control mb-2" value={profile.name} onChange={event => setProfile(current => ({ ...current, name: event.target.value }))} maxLength={100} required />
                <label className="form-label" htmlFor="profile-avatar">Avatar URL</label>
                <input id="profile-avatar" type="url" className="form-control mb-2" value={profile.avatarUrl} onChange={event => setProfile(current => ({ ...current, avatarUrl: event.target.value }))} />
                <button type="submit" className="btn-orbit btn-orbit-primary" disabled={saving}>{saving ? 'Saving...' : <><Save size={14} /> Save profile</>}</button>
              </form>
            )}
          </div>
          {!editing && <button className="btn-orbit btn-orbit-secondary" style={{ height: 'auto', padding: '8px 16px' }} onClick={() => setEditing(true)}><Edit size={14} /> Edit Profile</button>}
        </div>

        {error && <p role="alert" className="mt-3" style={{ color: 'var(--orbit-danger)' }}>{error}</p>}

        <div className="row g-3 mt-3">
          {stats.map(stat => (
            <div className="col-6 col-md-3" key={stat.label}>
              <div className="orbit-card" style={{ padding: 16, textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 800 }}>{stat.value}</div>
                <div className="orbit-small">{stat.label}</div>
              </div>
            </div>
          ))}
        </div>

        <section className="mt-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="orbit-h3 mb-0">My purchases</h2>
            <Link to="/purchases" className="orbit-small">View all</Link>
          </div>
          <div className="orbit-card" style={{ padding: 24 }}>
            {loading ? <p className="orbit-body">Loading purchases...</p> : completedPurchases.length === 0 ? (
              <p className="orbit-body mb-0">No completed purchases yet.</p>
            ) : completedPurchases.slice(0, 5).map(purchase => (
              <div key={purchase._id} className="d-flex justify-content-between align-items-center gap-3 py-2" style={{ borderBottom: '1px solid var(--orbit-border)' }}>
                <div>
                  <strong>{purchase.product?.name || purchase.productName || 'Product'}</strong>
                  <div className="orbit-small">{new Date(purchase.createdAt).toLocaleDateString()}</div>
                </div>
                {purchase.product?.slug && <Link to={`/templates/${purchase.product.slug}`} className="orbit-small">Details</Link>}
              </div>
            ))}
          </div>
        </section>

        <section className="mt-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="orbit-h3 mb-0">Saved resources</h2>
            <Link to="/favorites" className="orbit-small">View all</Link>
          </div>
          {loading ? <p className="orbit-body">Loading saved products...</p> : saved.length === 0 ? (
            <div className="orbit-card" style={{ padding: 24 }}><p className="orbit-body mb-0">No saved templates yet.</p></div>
          ) : (
            <div className="row g-4">{saved.slice(0, 3).map(product => <div className="col-md-4" key={product.id}><TemplateCard t={product} /></div>)}</div>
          )}
        </section>

        <section className="mt-4">
          <h2 className="orbit-h3 mb-3">Reviews and ratings</h2>
          <div className="orbit-card" style={{ padding: 24 }}>
            {loading ? <p className="orbit-body">Loading reviews...</p> : reviews.length === 0 ? <p className="orbit-body mb-0">You have not submitted any reviews yet.</p> : reviews.map(review => (
              <div key={review._id} className="py-2" style={{ borderBottom: '1px solid var(--orbit-border)' }}>
                <strong>{review.product?.name || 'Product'}</strong>
                <span className="orbit-small ms-2">{review.rating} stars · {review.status}</span>
                <p className="orbit-body mb-0 mt-1">{review.comment}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-4">
          <h2 className="orbit-h3 mb-3">Quick actions</h2>
          <div className="d-flex flex-wrap gap-2">
            <LinkBtn to="/settings" icon={<Settings size={16} />} label="Settings" />
            <LinkBtn to="/settings" icon={<Key size={16} />} label="Password & security" />
            <LinkBtn to="/settings" icon={<Bell size={16} />} label="Notifications" />
            <LinkBtn to="/help" icon={<HelpCircle size={16} />} label="Help" />
            <button className="btn-orbit btn-orbit-ghost" style={{ color: 'var(--orbit-danger)' }} onClick={() => { logout(); window.location.href = '/' }}><LogOut size={16} /> Log out</button>
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}

function LinkBtn({ to, icon, label }) {
  return <Link to={to} className="btn-orbit btn-orbit-secondary" style={{ height: 'auto', padding: '8px 14px' }}>{icon} {label}</Link>
}
