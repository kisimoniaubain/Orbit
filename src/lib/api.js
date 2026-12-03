export const API_BASE = import.meta.env.VITE_API_URL
  || (import.meta.env.DEV ? 'http://localhost:5000' : window.location.origin)

export function getToken() { return localStorage.getItem('orbit_token') }
export function setToken(t) { if (t) localStorage.setItem('orbit_token', t); else localStorage.removeItem('orbit_token') }

export async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(API_BASE + path, { ...options, headers })
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  if (!res.ok) throw new Error((data && data.error) || res.statusText)
  return data
}

export async function downloadFile(path, filename) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch(API_BASE + path, { headers })
  if (!res.ok) {
    let error = res.statusText
    try {
      const data = await res.json()
      if (data?.error) error = data.error
    } catch {}
    throw new Error(error)
  }

  const objectUrl = URL.createObjectURL(await res.blob())
  const link = document.createElement('a')
  link.href = objectUrl
  if (filename) link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}

export async function uploadFile(file) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const formData = new FormData()
  formData.append('file', file)

  const res = await fetch(`${API_BASE}/api/upload`, { method: 'POST', headers, body: formData })
  const text = await res.text()
  let data
  try { data = text ? JSON.parse(text) : null } catch { data = null }
  if (!res.ok) throw new Error(data?.error || res.statusText || 'Upload failed')
  if (!data || typeof data.url !== 'string') throw new Error('The upload service returned an invalid response')
  return { ...data, url: new URL(data.url, API_BASE).href }
}
