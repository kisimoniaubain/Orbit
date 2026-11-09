const KEY = 'orbit_favorites'
const listeners = new Set()
function emitFavorites(favorites) { listeners.forEach(listener => listener(favorites)) }

export function getFavorites() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] }
}
export function setFavorites(favorites) {
  const unique = [...new Set((Array.isArray(favorites) ? favorites : []).filter(id => typeof id === 'string'))]
  localStorage.setItem(KEY, JSON.stringify(unique))
  emitFavorites(unique)
  return unique
}
export function subscribeFavorites(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export function isFavorite(id) { return getFavorites().includes(id) }
export function toggleFavorite(id) {
  const favs = getFavorites()
  const next = favs.includes(id) ? favs.filter(x => x !== id) : [...favs, id]
  return setFavorites(next)
}
