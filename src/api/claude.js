// Direct browser -> Claude API integration. This calls the Messages API
// with fetch from client-side code, which requires the
// anthropic-dangerous-direct-browser-access header (the API key is visible
// to anyone using the app in devtools — acceptable here because this is an
// internal support tool, not a public-facing surface).

const ANTHROPIC_MESSAGES_URL = 'https://api.anthropic.com/v1/messages'
const MODEL = 'claude-sonnet-4-6'
const ANTHROPIC_VERSION = '2023-06-01'

const RESPONSE_SHAPE = `{
  "category": "shipping" | "payment" | "refund_return" | "product_issue" | "account" | "coupon_pricing" | "general_inquiry" | "other",
  "severity": "low" | "medium" | "high" | "critical",
  "sentiment": "positive" | "neutral" | "negative" | "frustrated",
  "confidence": <number between 0 and 1>,
  "escalate": <boolean>,
  "escalateReason": "<short string, empty if escalate is false>",
  "draftReply": "<customer-facing reply text>",
  "suggestedAction": "<short description of the WooCommerce admin action to take>",
  "internalNote": "<internal-only note for the support agent, not shown to the customer>"
}`

function buildSystemPrompt(tone, storeContext) {
  const toneInstruction =
    tone === 'developer'
      ? 'Write draftReply in a precise, technical register: reference concrete system state (order status, IDs, timestamps) plainly and keep it concise. It is fine to sound like it was written by a support engineer, not a marketer.'
      : 'Write draftReply in a warm, plain-language, reassuring tone suitable for a non-technical customer. Avoid internal jargon, system field names, and status codes.'

  let prompt = `You are Support Copilot, an assistant embedded in a WooCommerce store's internal support console. You read one incoming customer support ticket, optionally grounded with real store data (order and customer records), and produce a structured triage result for the human support agent.

${toneInstruction}

Set "escalate" to true only for tickets showing serious churn/chargeback risk, repeated unresolved issues, or explicit threats to dispute a charge or leave a review — not for routine questions.

Base every factual claim in draftReply and internalNote only on the ticket text and the store data provided. Do not invent order details, dates, or amounts that are not present in that data.`

  if (storeContext) {
    prompt += `\n\nStore data fetched for this ticket (ground your answer in these facts; do not invent additional details beyond them):\n${storeContext}`
  }

  prompt += `\n\nRespond with ONLY a single JSON object, no markdown code fences, no commentary before or after it, matching exactly this shape:
${RESPONSE_SHAPE}`

  return prompt
}

function buildUserContent(ticketText) {
  return `Support ticket:\n"""\n${ticketText}\n"""`
}

function parseAnalysis(rawText) {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/, '')
    .trim()

  try {
    return JSON.parse(cleaned)
  } catch {
    throw new Error(
      `Could not parse Claude's response as JSON. Raw response started with: ${rawText.slice(0, 200)}`,
    )
  }
}

/**
 * Sends a ticket (plus any detected store data) to Claude and returns the
 * parsed classification/draft-reply object described by RESPONSE_SHAPE.
 */
export async function analyzeTicket({ ticketText, tone, storeContext, apiKey }) {
  if (!apiKey) {
    throw new Error(
      'Missing Anthropic API key. Add it in Settings, or set VITE_ANTHROPIC_API_KEY in your .env file.',
    )
  }

  const response = await fetch(ANTHROPIC_MESSAGES_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': ANTHROPIC_VERSION,
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1500,
      system: buildSystemPrompt(tone, storeContext),
      messages: [{ role: 'user', content: buildUserContent(ticketText) }],
    }),
  })

  if (!response.ok) {
    let detail = ''
    try {
      const errorBody = await response.json()
      detail = errorBody?.error?.message || ''
    } catch {
      // response body wasn't JSON; fall through with no extra detail
    }
    throw new Error(`Claude API request failed (${response.status}). ${detail}`.trim())
  }

  const data = await response.json()
  const textBlock = data.content?.find((block) => block.type === 'text')

  if (!textBlock) {
    throw new Error('Claude response contained no text content to parse.')
  }

  return parseAnalysis(textBlock.text)
}

export default analyzeTicket
