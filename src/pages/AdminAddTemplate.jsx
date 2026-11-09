import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import AdminSidebar from '../components/AdminSidebar'
import { Upload, Save, Rocket } from 'lucide-react'
import { addProduct } from '../lib/products'
import { api, uploadFile } from '../lib/api'

const defaultCategories = ['SaaS', 'Portfolio', 'Business', 'E-commerce', 'Dashboard', 'UI Kits', 'Graphics']
  .map(name => ({ name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') }))

const initialForm = {
  name: '',
  slug: '',
  description: '',
  category: 'SaaS',
  categoryId: 'saas',
  tech: 'React, Bootstrap',
  priceType: 'free',
  price: '',
  version: '1.0.0',
  license: 'MIT',
  featured: false,
  previewUrl: '',
  downloadUrl: '',
  image: '',
}

export default function AdminAddTemplate() {
  const navigate = useNavigate()
  const [form, setForm] = useState(initialForm)
  const [uploading, setUploading] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }))
  const [categories, setCategories] = useState(defaultCategories)
  useEffect(() => {
    api('/api/categories').then(result => {
      if (Array.isArray(result) && result.length) {
        const options = result.map(category => ({ name: category.name, slug: category.slug || category._id }))
        const mergedOptions = [...defaultCategories.filter(category => !options.some(option => option.slug === category.slug)), ...options]
        setCategories(mergedOptions)
        setForm(current => options.some(option => option.slug === current.categoryId)
          ? current
          : { ...current, category: options[0].name, categoryId: options[0].slug })
      }
    }).catch(loadError => setError(loadError.message || 'Could not load product categories.'))
  }, [])

  const uploadAsset = async (key, file) => {
    if (!file) return
    setUploading(key)
    setError('')
    try {
      const result = await uploadFile(file)
      set(key, result.url)
    } catch (uploadError) {
      setError(uploadError.message || 'Upload failed.')
    } finally {
      setUploading('')
    }
  }

  const saveProduct = async (event, published) => {
    event.preventDefault()
    setError('')
    if (published && !form.downloadUrl) {
      setError('Upload a ZIP package before publishing this product.')
      return
    }
    if (form.priceType === 'premium' && (!Number.isFinite(Number(form.price)) || Number(form.price) < 0.5)) {
      setError('Premium products must be priced at $0.50 or more.')
      return
    }

    setSaving(true)
    try {
      await addProduct({
        slug: form.slug,
        name: form.name,
        tagline: form.description.slice(0, 100),
        description: form.description,
        category: form.category,
        categoryId: form.categoryId,
        technologies: form.tech.split(',').map(value => value.trim()).filter(Boolean),
        priceType: form.priceType,
        price: form.priceType === 'premium' ? Number(form.price) : 0,
        version: form.version,
        license: form.license,
        featured: form.featured,
        published,
        tags: [],
        demoUrl: form.previewUrl,
        downloadUrl: form.downloadUrl,
        image: form.image,
      })
      navigate('/admin/templates')
    } catch (saveError) {
      setError(saveError.message || 'Could not save product.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="admin-layout">
      <AdminSidebar />
      <div className="admin-content">
        <h1 className="orbit-h2 mb-4">Add Product</h1>
        <div className="admin-card">
          <form className="form-orbit" onSubmit={event => saveProduct(event, true)}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label" htmlFor="product-name">Product name</label>
                <input id="product-name" className="form-control" value={form.name} onChange={event => set('name', event.target.value)} required maxLength={120} />
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor="product-slug">URL slug (optional)</label>
                <input id="product-slug" className="form-control" value={form.slug} onChange={event => set('slug', event.target.value)} maxLength={120} />
              </div>
              <div className="col-12">
                <label className="form-label" htmlFor="product-description">Description</label>
                <textarea id="product-description" className="form-control" rows={4} value={form.description} onChange={event => set('description', event.target.value)} required maxLength={10000} />
              </div>
              <div className="col-md-4">
                <label className="form-label" htmlFor="product-category">Category</label>
                <select id="product-category" className="form-select" value={form.categoryId} onChange={event => {
                  const selected = categories.find(category => category.slug === event.target.value)
                  if (selected) setForm(current => ({ ...current, category: selected.name, categoryId: selected.slug }))
                }}>
                  {categories.map(category => <option key={category.slug} value={category.slug}>{category.name}</option>)}
                </select>
              </div>
              <div className="col-md-4">
                <label className="form-label" htmlFor="product-technologies">Technologies (comma separated)</label>
                <input id="product-technologies" className="form-control" value={form.tech} onChange={event => set('tech', event.target.value)} />
              </div>
              <div className="col-md-4">
                <label className="form-label" htmlFor="product-price-type">Price type</label>
                <select id="product-price-type" className="form-select" value={form.priceType} onChange={event => set('priceType', event.target.value)}>
                  <option value="free">Free</option><option value="premium">Premium</option>
                </select>
              </div>
              {form.priceType === 'premium' && (
                <div className="col-md-4">
                  <label className="form-label" htmlFor="product-price">Price (USD)</label>
                  <input id="product-price" type="number" min="0.50" step="0.01" className="form-control" value={form.price} onChange={event => set('price', event.target.value)} required />
                </div>
              )}
              <div className="col-md-4">
                <label className="form-label" htmlFor="product-version">Version</label>
                <input id="product-version" className="form-control" value={form.version} onChange={event => set('version', event.target.value)} />
              </div>
              <div className="col-md-4">
                <label className="form-label" htmlFor="product-license">License</label>
                <input id="product-license" className="form-control" value={form.license} onChange={event => set('license', event.target.value)} />
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor="product-preview">Live preview URL (optional)</label>
                <input id="product-preview" type="url" className="form-control" value={form.previewUrl} onChange={event => set('previewUrl', event.target.value)} />
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor="product-image">Product image (PNG, JPG, WEBP, AVIF)</label>
                <input id="product-image" type="file" accept=".png,.jpg,.jpeg,.webp,.avif" className="form-control" disabled={!!uploading} onChange={event => uploadAsset('image', event.target.files?.[0])} />
                {uploading === 'image' && <div className="orbit-small mt-1">Uploading image...</div>}
                {form.image && <img src={form.image} alt="Product preview" style={{ maxWidth: 180, maxHeight: 120, objectFit: 'cover', marginTop: 8, borderRadius: 8 }} />}
              </div>
              <div className="col-12">
                <label className="form-label" htmlFor="product-package">Download package (ZIP, up to 100 MB)</label>
                <input id="product-package" type="file" accept=".zip,application/zip" className="form-control" disabled={!!uploading} onChange={event => uploadAsset('downloadUrl', event.target.files?.[0])} />
                {uploading === 'downloadUrl' && <div className="orbit-small mt-1">Uploading package...</div>}
                {form.downloadUrl && <div className="orbit-small mt-1">Package uploaded and ready.</div>}
              </div>
              <div className="col-12">
                <label className="filter-option">
                  <input type="checkbox" checked={form.featured} onChange={event => set('featured', event.target.checked)} /> Featured product
                </label>
              </div>
            </div>
            {error && <div role="alert" className="orbit-small mt-3" style={{ color: 'var(--orbit-danger)' }}>{error}</div>}
            <div className="d-flex gap-2 mt-4">
              <button type="button" className="btn-orbit btn-orbit-secondary" disabled={saving || !!uploading} onClick={event => saveProduct(event, false)}><Save size={16} /> Save draft</button>
              <button type="submit" className="btn-orbit btn-orbit-primary" disabled={saving || !!uploading}>{saving ? 'Saving...' : <><Rocket size={16} /> Publish</>}</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
