import { api } from '../api.js'

export async function getCategories() {
  const { data } = await api.get('/categories')
  return data.data
}

export async function getProducts(params) {
  const { data } = await api.get('/products', { params })
  return data.data
}

export async function getFeaturedProducts() {
  const { data } = await api.get('/products/featured')
  return data.data
}

export async function getProduct(slug) {
  const { data } = await api.get(`/products/${slug}`)
  return data.data
}

export async function getProductById(id) {
  const { data } = await api.get(`/products/id/${id}`)
  return data.data
}
