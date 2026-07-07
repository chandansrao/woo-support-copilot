// Pure-regex detectors that scan raw ticket text for order references and
// email addresses. No network calls here — resolving the ids/emails into
// real store records happens separately via buildWooFetch.

// Matches "#15" (hash prefix, any digit length) or a bare 4-5 digit number
// like "1042" — bare numbers are restricted to 4-5 digits so we don't treat
// every stray quantity or year in the ticket text as an order id.
const ORDER_ID_PATTERN = /#\s?(\d+)\b|\b(\d{4,5})\b/g
const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g

export function detectOrderIds(text) {
  if (!text) return []
  const ids = new Set()
  let match
  ORDER_ID_PATTERN.lastIndex = 0
  while ((match = ORDER_ID_PATTERN.exec(text)) !== null) {
    const id = match[1] || match[2]
    if (id) ids.add(id)
  }
  return [...ids]
}

export function detectEmails(text) {
  if (!text) return []
  const matches = text.match(EMAIL_PATTERN)
  return matches ? [...new Set(matches)] : []
}
