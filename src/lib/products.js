import { API_BASE, api } from './api'

export async function loadProducts() {
  const data = await api('/api/products')
  if (!Array.isArray(data)) throw new Error('The product service returned an invalid response')
  return data.map(product => ({
    ...product,
    id: product.slug || product.id || product._id,
    image: typeof product.image === 'string' && product.image.startsWith('/uploads/')
      ? new URL(product.image, API_BASE).href
      : typeof product.image === 'string' && product.image.startsWith('/api/assets/')
        ? new URL(product.image, API_BASE).href
        : product.image,
  }))
}



export async function addProduct(p) {
  return api('/api/products', { method: 'POST', body: JSON.stringify(p) })
}

export async function updateProduct(id, patch) {
  return api('/api/products/' + id, { method: 'PUT', body: JSON.stringify(patch) })
}

export async function deleteProduct(id) {
  return api('/api/products/' + id, { method: 'DELETE' })
}
