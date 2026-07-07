// Mock WooCommerce REST API data used when no live store credentials are
// configured. Shapes loosely mirror the real `wc/v3/orders` and
// `wc/v3/customers` response schemas so buildWooFetch can swap live/mock
// data transparently.

export const MOCK_CUSTOMERS = {
  88: {
    id: 88,
    first_name: 'Priya',
    last_name: 'Nair',
    email: 'priya.nair@example.com',
    date_created: '2024-11-02T14:22:00',
    orders_count: 4,
    total_spent: '312.50',
    is_paying_customer: true,
  },
  91: {
    id: 91,
    first_name: 'Marcus',
    last_name: 'Webb',
    email: 'marcus.webb@example.com',
    date_created: '2026-06-28T09:03:00',
    orders_count: 1,
    total_spent: '89.00',
    is_paying_customer: true,
  },
  72: {
    id: 72,
    first_name: 'Elena',
    last_name: 'Fischer',
    email: 'elena.fischer@example.com',
    date_created: '2023-05-14T11:47:00',
    orders_count: 7,
    total_spent: '540.75',
    is_paying_customer: true,
  },
}

export const MOCK_ORDERS = {
  1042: {
    id: 1042,
    status: 'processing',
    date_created: '2026-06-30T10:15:00',
    currency: 'USD',
    total: '78.40',
    customer_id: 88,
    payment_method_title: 'Credit Card (Stripe)',
    billing: {
      first_name: 'Priya',
      last_name: 'Nair',
      email: 'priya.nair@example.com',
    },
    line_items: [
      { name: 'Organic Cotton Tote Bag', quantity: 2, total: '38.00', sku: 'TOTE-ORG-01' },
      { name: 'Bamboo Utensil Set', quantity: 1, total: '18.00', sku: 'BAM-UTN-03' },
    ],
    shipping_lines: [{ method_title: 'Standard Shipping', total: '6.40' }],
  },
  1041: {
    id: 1041,
    status: 'on-hold',
    date_created: '2026-07-02T08:40:00',
    currency: 'USD',
    total: '89.00',
    customer_id: 91,
    payment_method_title: 'Credit Card (Stripe)',
    billing: {
      first_name: 'Marcus',
      last_name: 'Webb',
      email: 'marcus.webb@example.com',
    },
    line_items: [
      { name: 'Weighted Sleep Blanket', quantity: 1, total: '79.00', sku: 'BLK-WGT-15' },
    ],
    shipping_lines: [{ method_title: 'Express Shipping', total: '10.00' }],
  },
  1039: {
    id: 1039,
    status: 'completed',
    date_created: '2026-06-24T16:05:00',
    currency: 'USD',
    total: '54.00',
    customer_id: 72,
    payment_method_title: 'PayPal',
    billing: {
      first_name: 'Elena',
      last_name: 'Fischer',
      email: 'elena.fischer@example.com',
    },
    line_items: [
      { name: 'Merino Wool Crew Socks (Medium)', quantity: 1, total: '18.00', sku: 'SOCK-MW-M' },
      { name: 'Merino Wool Crew Socks (Small)', quantity: 2, total: '36.00', sku: 'SOCK-MW-S' },
    ],
    shipping_lines: [{ method_title: 'Standard Shipping', total: '0.00' }],
  },
  1055: {
    id: 1055,
    status: 'refunded',
    date_created: '2026-07-01T19:30:00',
    currency: 'USD',
    total: '124.00',
    customer_id: 88,
    payment_method_title: 'Credit Card (Stripe)',
    billing: {
      first_name: 'Priya',
      last_name: 'Nair',
      email: 'priya.nair@example.com',
    },
    line_items: [
      { name: 'Cast Iron Skillet 10"', quantity: 1, total: '124.00', sku: 'SKL-CI-10' },
    ],
    shipping_lines: [{ method_title: 'Standard Shipping', total: '0.00' }],
    refunds: [{ id: 9001, date_created: '2026-07-03T08:12:00', amount: '124.00', reason: '' }],
  },
}
