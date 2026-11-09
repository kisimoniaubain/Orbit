import React, { useState, useEffect } from 'react'
import { loadProducts } from '../lib/products'
import { getFavorites, setFavorites } from '../lib/favorites'
import { api, getToken } from '../lib/api'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import TemplateCard from '../components/TemplateCard'

export default function Favorites() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const loadFavorites = async () => {
      try {
        if (getToken()) {
          const favorites = await api('/api/favorites')
          if (!active) return
          const normalized = favorites.map(product => ({ ...product, id: product.slug || product.id || product._id }))
          setFavorites(normalized.map(product => product.id))
          setItems(normalized)
        } else {
          const products = await loadProducts()
          if (active) {
            const favoriteIds = getFavorites()
            setItems(products.filter(product => favoriteIds.includes(product.id || product._id)))
          }
        }
      } catch (loadError) {
        if (active) setError(loadError.message || 'Could not load saved templates.')
      } finally {
        if (active) setLoading(false)
      }
    }
    loadFavorites()
    return () => { active = false }
  }, [])
  return (
    <>
      <Navbar />
      <main className="container-orbit" style={{ padding: '40px 24px 64px' }}>
        <h1 className="orbit-h2 mb-3">Saved Templates</h1>
        {loading ? <p role="status">Loading saved templates...</p> : error ? <p role="alert" style={{ color: 'var(--orbit-danger)' }}>{error}</p> : items.length === 0 ? (
          <div className="empty-state"><h3>No saved templates</h3><p>Tap the heart on a product to save it.</p></div>
        ) : (
          <div className="row g-4">
            {items.map(t => <div className="col-md-4" key={t.id || t._id}><TemplateCard t={t} /></div>)}
          </div>
        )}
      </main>
      <Footer />
    </>
  )
}
