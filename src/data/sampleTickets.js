// Six sample support tickets covering a spread of categories, severities,
// and sentiments. Used to populate the ticket textarea with one click so the
// Claude integration can be exercised without typing a ticket by hand.

const SAMPLE_TICKETS = [
  {
    id: 'shipping-delay',
    label: 'Shipping delay',
    text: "Hi, I placed order #1042 three days ago and it still shows \"processing\". The tracking page says nothing has shipped yet. Can you tell me what's going on? My email on the account is priya.nair@example.com.",
  },
  {
    id: 'payment-failed',
    label: 'Payment failed but charged',
    text: 'My payment for order 1041 shows as failed / on-hold, but my card was still charged. This is urgent, I need this sorted before the item goes out of stock. Email: marcus.webb@example.com',
  },
  {
    id: 'wrong-item',
    label: 'Wrong item received',
    text: "I received the wrong size in order #1039. I ordered a medium and got two smalls instead. I'd like a refund or an exchange please. Thanks, Elena (elena.fischer@example.com)",
  },
  {
    id: 'duplicate-charge',
    label: 'Duplicate charge',
    text: 'I was charged twice for order 1055 — once on July 1st and again on July 3rd. Please refund the duplicate charge immediately, this is the second time this has happened to me!',
  },
  {
    id: 'coupon-question',
    label: 'Coupon question',
    text: "How do I apply a discount code at checkout? I tried entering SAVE20 but it says \"invalid coupon\". Not urgent, just wondering if it's expired.",
  },
  {
    id: 'angry-escalation',
    label: 'Angry / at risk of chargeback',
    text: "This is absolutely ridiculous. I've emailed three times about order #1042 and no one has responded. I want a full refund NOW or I'm disputing the charge with my bank.",
  },
]

export default SAMPLE_TICKETS
