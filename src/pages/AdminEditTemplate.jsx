import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import AdminSidebar from '../components/AdminSidebar'
import { api, uploadFile } from '../lib/api'
import { updateProduct } from '../lib/products'

export default function AdminEditTemplate() {
  const { id } = useParams()
  const nav = useNavigate()
  const [form, setForm] = useState(null)
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState('')
  const [uploading, setUploading] = useState(false)
  useEffect(() => {
    api('/api/products/' + id + '?includeUnpublished=1').then(p => {
      setForm({
        name: p.name || '', slug: p.slug || p.id || p._id, description: p.description || '', category: p.category || 'SaaS',
        tech: (p.technologies || []).join(', '), priceType: p.priceType || 'free', price: p.price || '',
        version: p.version || '1.0.0', license: p.license || 'MIT', featured: !!p.featured,
        status: p.published !== false ? 'published' : 'draft', previewUrl: p.demoUrl || '',
        downloadUrl: p.downloadUrl || '',
        image: p.image || '',
      })
    }).catch(e => setToast('Could not load product: ' + e.message)).finally(() => setLoading(false))
  }, [id])
  if (loading) return <div className="admin-layout"><AdminSidebar /><div className="admin-content"><p>Loading...</p></div></div>
  if (!form) return <div className="admin-layout"><AdminSidebar /><div className="admin-content"><p role="alert" className="orbit-small" style={{ color: 'var(--orbit-danger)' }}>{toast || 'Product not found.'}</p><button className="btn-orbit btn-orbit-secondary" onClick={() => nav('/admin/templates')}>Back to products</button></div></div>
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const uploadPackage = async file => {
    if (!file) return
    setUploading(true)
    try {
      const result = await uploadFile(file)
      set('downloadUrl', result.url)
      setToast('Package uploaded')
    } catch (e) {
      setToast('Upload failed: ' + e.message)
    } finally {
      setUploading(false)
    }
  }
  const save = async () => {
    try {
      if (form.status === 'published' && !form.downloadUrl) {
        setToast('Upload a ZIP package before publishing this product.')
        return
      }
      await updateProduct(id, {
        slug: form.slug,
        name: form.name,
        description: form.description,
        category: form.category,
        categoryId: form.category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
        technologies: form.tech.split(',').map(s => s.trim()).filter(Boolean),
        priceType: form.priceType,
        price: form.priceType === 'premium' ? Number(form.price) || 0 : 0,
        version: form.version,
        license: form.license,
        featured: form.featured,
        published: form.status === 'published',
        demoUrl: form.previewUrl,
        image: form.image,
        downloadUrl: form.downloadUrl,
      })
      setToast('Saved'); setTimeout(() => setToast(''), 2000)
    } catch (e) { setToast('Failed: ' + e.message); setTimeout(() => setToast(''), 3000) }
  }
  return (
    <div className="admin-layout">
      <AdminSidebar />
      <div className="admin-content">
        <h1 className="orbit-h2 mb-4">Edit Product</h1>
        <div className="admin-card">
          <form className="form-orbit">
            <div className="row g-3">
              <div className="col-md-6"><label className="form-label">Template Name</label><input className="form-control" value={form.name} onChange={e=>set('name',e.target.value)} /></div>
              <div className="col-md-6"><label className="form-label">URL slug</label><input className="form-control" value={form.slug} onChange={e=>set('slug',e.target.value)} /></div>
              <div className="col-md-6"><label className="form-label">Image URL</label><input className="form-control" value={form.image} onChange={e=>set('image',e.target.value)} /></div>
              <div className="col-12"><label className="form-label">Description</label><textarea className="form-control" rows={3} value={form.description} onChange={e=>set('description',e.target.value)} /></div>
              <div className="col-md-4"><label className="form-label">Category</label><input className="form-control" value={form.category} onChange={e=>set('category',e.target.value)} /></div>
              <div className="col-md-4"><label className="form-label">Tech (comma)</label><input className="form-control" value={form.tech} onChange={e=>set('tech',e.target.value)} /></div>
              <div className="col-md-4"><label className="form-label">Price Type</label><select className="form-select" value={form.priceType} onChange={e=>set('priceType',e.target.value)}><option value="free">Free</option><option value="premium">Premium</option></select></div>
              {form.priceType === 'premium' && <div className="col-md-3"><label className="form-label">Price</label><input type="number" className="form-control" value={form.price} onChange={e=>set('price',e.target.value)} /></div>}
              <div className="col-md-3"><label className="form-label">Version</label><input className="form-control" value={form.version} onChange={e=>set('version',e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label">License</label><input className="form-control" value={form.license} onChange={e=>set('license',e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label">Status</label><select className="form-select" value={form.status} onChange={e=>set('status',e.target.value)}><option value="draft">Draft</option><option value="published">Published</option></select></div>
              <div className="col-md-6"><label className="form-label">Live Preview URL</label><input className="form-control" value={form.previewUrl} onChange={e=>set('previewUrl',e.target.value)} /></div>
              <div className="col-md-6"><label className="form-label">Download ZIP package</label><input type="file" accept=".zip,application/zip" className="form-control" disabled={uploading} onChange={e=>uploadPackage(e.target.files?.[0])} />{form.downloadUrl && <div className="orbit-small mt-1">Package uploaded.</div>}</div>
              <div className="col-12"><label className="filter-option"><input type="checkbox" checked={form.featured} onChange={e=>set('featured',e.target.checked)} /> Featured</label></div>
            </div>
            <div className="d-flex gap-2 mt-4">
              <button type="button" className="btn-orbit btn-orbit-primary" disabled={uploading} onClick={save}>Save Changes</button>
              <button type="button" className="btn-orbit btn-orbit-secondary" onClick={() => nav('/admin/templates')}>Back</button>
            </div>
          </form>
        </div>
        {toast && <div className="orbit-toast">{toast}</div>}
      </div>
    </div>
  )
}