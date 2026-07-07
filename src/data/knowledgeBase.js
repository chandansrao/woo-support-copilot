// Internal knowledge-base article index used to surface relevant help docs
// next to a classified ticket. These are in-app references (not external
// URLs) — a real deployment would point `href` at the team's actual KB.

const KNOWLEDGE_BASE = [
  {
    id: 'kb-shipping-delay',
    title: 'Investigating delayed or stuck shipments',
    href: '#kb/shipping-delays',
    keywords: ['shipping', 'delay', 'delayed', 'tracking', 'processing', 'stuck', 'delivery', 'shipped'],
  },
  {
    id: 'kb-refunds',
    title: 'Issuing full and partial refunds',
    href: '#kb/refunds',
    keywords: ['refund', 'money back', 'return', 'reimburse', 'reimbursement'],
  },
  {
    id: 'kb-payment-failed',
    title: 'Troubleshooting failed or declined payments',
    href: '#kb/payment-troubleshooting',
    keywords: ['payment failed', 'declined', 'charged', 'card', 'checkout error', 'on-hold', 'on hold'],
  },
  {
    id: 'kb-duplicate-charge',
    title: 'Resolving duplicate or double charges',
    href: '#kb/duplicate-charges',
    keywords: ['duplicate', 'charged twice', 'double charge', 'twice', 'charged again'],
  },
  {
    id: 'kb-wrong-item',
    title: 'Handling wrong-item and exchange requests',
    href: '#kb/wrong-item-exchanges',
    keywords: ['wrong item', 'wrong size', 'exchange', 'incorrect item', 'wrong product'],
  },
  {
    id: 'kb-coupons',
    title: 'Why a coupon code might be rejected at checkout',
    href: '#kb/coupon-troubleshooting',
    keywords: ['coupon', 'discount code', 'promo code', 'invalid coupon', 'sale code'],
  },
  {
    id: 'kb-escalation',
    title: 'Escalation playbook for angry or at-risk customers',
    href: '#kb/escalation-playbook',
    keywords: ['dispute', 'chargeback', 'ridiculous', 'unacceptable', 'refund now', 'bank'],
  },
  {
    id: 'kb-account-access',
    title: 'Helping customers locked out of their account',
    href: '#kb/account-access',
    keywords: ['login', 'password', 'locked out', "can't sign in", 'cannot sign in', 'account access'],
  },
  {
    id: 'kb-general-order-help',
    title: 'General order lookup and status guide',
    href: '#kb/general-order-help',
    keywords: ['order', 'status', 'purchase', 'account'],
  },
]

/**
 * Returns up to `limit` knowledge-base articles whose keywords appear most
 * often in `text` (case-insensitive substring match). Falls back to the
 * general order-help article when nothing else scores.
 */
export function matchDocs(text, limit = 3) {
  const haystack = text.toLowerCase()

  const scored = KNOWLEDGE_BASE.map((article) => {
    const score = article.keywords.reduce(
      (count, keyword) => (haystack.includes(keyword) ? count + 1 : count),
      0,
    )
    return { article, score }
  }).filter(({ score }) => score > 0)

  scored.sort((a, b) => b.score - a.score)

  if (scored.length === 0) {
    const fallback = KNOWLEDGE_BASE.find((a) => a.id === 'kb-general-order-help')
    return fallback ? [fallback] : []
  }

  return scored.slice(0, limit).map(({ article }) => article)
}

export default KNOWLEDGE_BASE
