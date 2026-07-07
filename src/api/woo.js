import { MOCK_ORDERS } from '../data/mockWooData'

/**
 * Builds a small client for the store's custom `woo-dev/v1` endpoint.
 * Orders are fetched from the live endpoint when VITE_WOO_BASE_URL is set,
 * falling back to bundled mock data otherwise. Customers aren't exposed by
 * this endpoint, so those lookups always resolve to null.
 */
export function buildWooFetch() {
  const env = import.meta.env
  const baseUrl = env.VITE_WOO_BASE_URL

  const isMock = !baseUrl

  async function request(path) {
    const response = await fetch(`${baseUrl}/wp-json/woo-dev/v1/${path}`)

    if (!response.ok) {
      throw new Error(`wooFetch: request to ${path} failed with status ${response.status}`)
    }

    return response.json()
  }

  async function getOrder(id) {
    if (isMock) {
      const order = MOCK_ORDERS[id]
      if (!order) throw new Error(`Mock order #${id} not found`)
      return order
    }
    return request(`orders/${id}`)
  }

  async function getCustomer() {
    return null
  }

  async function findCustomerByEmail() {
    return null
  }

  return { isMock, getOrder, getCustomer, findCustomerByEmail }
}

export default buildWooFetch
