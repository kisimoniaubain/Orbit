import { api } from './api'
import { categories as defaultCategories } from '../data/templates'

export async function loadCategories() {
  const result = await api('/api/categories')
  if (!Array.isArray(result)) throw new Error('The category service returned an invalid response')
  const persisted = result.map(category => ({ ...category, id: category.slug || category._id }))
  const persistedIds = new Set(persisted.map(category => category.id))
  return [...defaultCategories.filter(category => !persistedIds.has(category.id)), ...persisted]
}
