import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'
import SAMPLE_TICKETS from './data/sampleTickets'
import { matchDocs } from './data/knowledgeBase'
import buildWooFetch from './api/woo'
import analyzeTicket from './api/claude'
import { detectOrderIds, detectEmails } from './utils/detectStoreData'

const SETTINGS_STORAGE_KEY = 'wsc:settings-overrides'
const HISTORY_STORAGE_KEY = 'wsc:history'
const EMPTY_SETTINGS = { wooBaseUrl: '', wooKey: '', wooSecret: '', anthropicKey: '' }

const NAV_ITEMS = [
  { id: 'compose', label: 'Compose' },
  { id: 'history', label: 'History' },
  { id: 'settings', label: 'Settings' },
]

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // localStorage unavailable (private browsing, quota exceeded) — non-fatal
  }
}

function formatLabel(value) {
  if (!value) return '—'
  return value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

// Formats a fetched WooCommerce order into the flat, one-line-per-order
// string that gets injected into Claude's system prompt as store context —
// e.g. "ORDER #15: status=processing, total=149.00 INR, customer=Sarah Chen, items=WooCommerce Bookings x1"
function formatOrderForPrompt(order) {
  const customerName = order.billing
    ? `${order.billing.first_name || ''} ${order.billing.last_name || ''}`.trim()
    : ''
  const items = order.line_items?.length
    ? order.line_items.map((item) => `${item.name} x${item.quantity}`).join(', ')
    : ''
  return `ORDER #${order.id}: status=${order.status}, total=${order.total} ${order.currency}, customer=${customerName}, items=${items}`
}

function buildMarkdownExport({ ticketText, tone, analysis, draftReply, internalNote, docLinks, storeContext }) {
  const lines = []
  lines.push(`# Ticket Analysis — ${new Date().toLocaleString()}`)
  lines.push('')
  lines.push('## Ticket')
  lines.push('')
  lines.push('```')
  lines.push(ticketText)
  lines.push('```')
  lines.push('')
  lines.push('## Classification')
  lines.push('')
  lines.push(`- **Category:** ${formatLabel(analysis.category)}`)
  lines.push(`- **Severity:** ${formatLabel(analysis.severity)}`)
  lines.push(`- **Sentiment:** ${formatLabel(analysis.sentiment)}`)
  lines.push(`- **Confidence:** ${Math.round((analysis.confidence ?? 0) * 100)}%`)
  lines.push(
    `- **Escalate:** ${analysis.escalate ? `Yes — ${analysis.escalateReason || 'no reason given'}` : 'No'}`,
  )
  lines.push(`- **Tone used:** ${formatLabel(tone)}`)
  lines.push('')

  if (storeContext?.orders?.length || storeContext?.customers?.length) {
    lines.push('## Detected Store Data')
    lines.push('')
    storeContext.orders?.forEach((order) => {
      lines.push(`- Order #${order.id}: ${order.status}, total ${order.total} ${order.currency}`)
    })
    storeContext.customers?.forEach((customer) => {
      lines.push(
        `- Customer #${customer.id}: ${customer.first_name} ${customer.last_name} (${customer.email})`,
      )
    })
    lines.push('')
  }

  lines.push('## Draft Reply')
  lines.push('')
  lines.push(draftReply || '_No draft reply._')
  lines.push('')
  lines.push('## Suggested WooCommerce Action')
  lines.push('')
  lines.push(analysis.suggestedAction || '_None suggested._')
  lines.push('')
  lines.push('## Internal Note')
  lines.push('')
  lines.push(internalNote || '_No internal note._')
  lines.push('')

  if (docLinks?.length) {
    lines.push('## Related Docs')
    lines.push('')
    docLinks.forEach((doc) => {
      lines.push(`- [${doc.title}](${doc.href})`)
    })
    lines.push('')
  }

  return lines.join('\n')
}

function Header({ view, onNavigate }) {
  return (
    <header className="app-header">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          ◆
        </span>
        <span>Woo Support Copilot</span>
      </div>
      <nav className="main-nav" aria-label="Primary">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${view === item.id ? 'active' : ''}`}
            onClick={() => onNavigate(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </header>
  )
}

function StoreDataPanel({ orderIds, emails, storeContext, isMock }) {
  if (orderIds.length === 0 && emails.length === 0) return null

  const hasRecords = storeContext.orders?.length > 0 || storeContext.customers?.length > 0

  return (
    <div className="store-data-panel">
      <span className="field-label">
        Detected Store Data
        {isMock && <span className="mock-tag">mock data</span>}
      </span>
      <div className="chip-row">
        {orderIds.map((id) => (
          <span key={`order-${id}`} className="chip chip-mono">
            order #{id}
          </span>
        ))}
        {emails.map((email) => (
          <span key={email} className="chip chip-mono">
            {email}
          </span>
        ))}
      </div>
      {hasRecords && (
        <div className="store-records">
          {storeContext.orders?.map((order) => (
            <div key={order.id} className="store-record">
              <code className="record-detail">{formatOrderForPrompt(order)}</code>
            </div>
          ))}
          {storeContext.customers?.map((customer) => (
            <div key={customer.id} className="store-record">
              <span className="record-title">
                {customer.first_name} {customer.last_name}
              </span>
              <span className="record-detail">
                {customer.email} · {customer.orders_count} orders · ${customer.total_spent} spent
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function ClassificationCard({ analysis }) {
  const confidencePct = Math.round((analysis.confidence ?? 0) * 100)

  return (
    <div className="classification-card">
      <div className="badge-row">
        <span className="badge badge-category">{formatLabel(analysis.category)}</span>
        <span className={`badge badge-severity severity-${analysis.severity}`}>
          {formatLabel(analysis.severity)} severity
        </span>
        <span className="badge badge-sentiment">{formatLabel(analysis.sentiment)}</span>
      </div>
      <div className="confidence-row">
        <span className="field-label">Confidence</span>
        <div className="confidence-bar">
          <div className="confidence-fill" style={{ width: `${confidencePct}%` }} />
        </div>
        <span className="confidence-value">{confidencePct}%</span>
      </div>
    </div>
  )
}

function EscalationBanner({ reason }) {
  return (
    <div className="banner banner-escalation">
      <span className="pulse-dot" aria-hidden="true" />
      <div>
        <strong>Escalation recommended</strong>
        {reason && <p>{reason}</p>}
      </div>
    </div>
  )
}

function ComposeView({
  ticketText,
  onTicketTextChange,
  onSampleTicket,
  tone,
  onToneChange,
  detectedOrderIds,
  detectedEmails,
  storeContext,
  wooIsMock,
  loading,
  error,
  analysis,
  draftReply,
  onDraftReplyChange,
  internalNote,
  onInternalNoteChange,
  docLinks,
  onAnalyze,
  onExportMarkdown,
}) {
  return (
    <div className="compose-grid">
      <section className="panel input-panel">
        <h2>Ticket</h2>

        <div className="sample-tickets">
          <span className="field-label">Sample tickets</span>
          <div className="chip-row">
            {SAMPLE_TICKETS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                className="chip chip-button"
                onClick={() => onSampleTicket(sample)}
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field-block">
          <label className="field-label" htmlFor="ticket-text">
            Customer message
          </label>
          <textarea
            id="ticket-text"
            className="ticket-textarea"
            value={ticketText}
            onChange={(e) => onTicketTextChange(e.target.value)}
            placeholder="Paste or write the customer's support message here…"
            rows={10}
          />
        </div>

        <StoreDataPanel
          orderIds={detectedOrderIds}
          emails={detectedEmails}
          storeContext={storeContext}
          isMock={wooIsMock}
        />

        <div className="tone-row">
          <span className="field-label">Reply tone</span>
          <div className="segmented" role="tablist" aria-label="Tone">
            <button
              type="button"
              role="tab"
              aria-selected={tone === 'merchant'}
              className={`segment ${tone === 'merchant' ? 'active' : ''}`}
              onClick={() => onToneChange('merchant')}
            >
              Merchant
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tone === 'developer'}
              className={`segment ${tone === 'developer' ? 'active' : ''}`}
              onClick={() => onToneChange('developer')}
            >
              Developer
            </button>
          </div>
        </div>

        {error && <div className="banner banner-error">{error}</div>}

        <button
          type="button"
          className="primary-button"
          onClick={onAnalyze}
          disabled={loading || !ticketText.trim()}
        >
          {loading ? 'Analyzing…' : 'Analyze ticket'}
        </button>
      </section>

      <section className="panel results-panel">
        <h2>Analysis</h2>

        {!analysis && !loading && (
          <p className="empty-state">
            Run an analysis to see classification, a draft reply, and suggested actions here.
          </p>
        )}
        {loading && <p className="empty-state">Waiting on Claude…</p>}

        {analysis && (
          <div className="results-content">
            <ClassificationCard analysis={analysis} />
            {analysis.escalate && <EscalationBanner reason={analysis.escalateReason} />}

            <div className="field-block">
              <label className="field-label" htmlFor="draft-reply">
                Draft reply <span className="field-hint">editable</span>
              </label>
              <textarea
                id="draft-reply"
                className="draft-textarea"
                value={draftReply}
                onChange={(e) => onDraftReplyChange(e.target.value)}
                rows={8}
              />
            </div>

            <div className="field-block">
              <span className="field-label">Suggested WooCommerce action</span>
              <p className="suggested-action">{analysis.suggestedAction}</p>
            </div>

            <div className="field-block">
              <label className="field-label internal-label" htmlFor="internal-note">
                Internal note <span className="badge-internal">internal only</span>
              </label>
              <textarea
                id="internal-note"
                className="internal-textarea"
                value={internalNote}
                onChange={(e) => onInternalNoteChange(e.target.value)}
                rows={4}
              />
            </div>

            {docLinks.length > 0 && (
              <div className="field-block">
                <span className="field-label">Related docs</span>
                <ul className="doc-links">
                  {docLinks.map((doc) => (
                    <li key={doc.id}>
                      <a href={doc.href}>{doc.title}</a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <button type="button" className="secondary-button" onClick={onExportMarkdown}>
              Export to Markdown
            </button>
          </div>
        )}
      </section>
    </div>
  )
}

function HistoryView({ history, onSelect, onClear }) {
  return (
    <div className="panel history-panel">
      <div className="panel-header-row">
        <h2>Ticket history</h2>
        {history.length > 0 && (
          <button type="button" className="secondary-button" onClick={onClear}>
            Clear history
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <p className="empty-state">
          No analyzed tickets yet. Run an analysis from Compose to see it logged here.
        </p>
      ) : (
        <ul className="history-list">
          {history.map((entry) => (
            <li key={entry.id}>
              <button type="button" className="history-item" onClick={() => onSelect(entry)}>
                <div className="history-item-top">
                  <span className={`badge badge-severity severity-${entry.analysis?.severity}`}>
                    {formatLabel(entry.analysis?.severity)}
                  </span>
                  <span className="badge badge-category">{formatLabel(entry.analysis?.category)}</span>
                  {entry.analysis?.escalate && <span className="pulse-dot small" aria-hidden="true" />}
                  <time className="history-time">{new Date(entry.timestamp).toLocaleString()}</time>
                </div>
                <p className="history-excerpt">
                  {entry.ticketText.slice(0, 140)}
                  {entry.ticketText.length > 140 ? '…' : ''}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function SettingsView({ settings, onChange, wooIsMock, anthropicKeyPresent }) {
  const envWooUrl = import.meta.env.VITE_WOO_BASE_URL
  const envAnthropicKey = import.meta.env.VITE_ANTHROPIC_API_KEY

  function updateField(field, value) {
    onChange({ ...settings, [field]: value })
  }

  return (
    <div className="panel settings-panel">
      <h2>API credentials</h2>
      <p className="settings-intro">
        Overrides here are stored only in this browser's <code>localStorage</code> and take
        precedence over <code>.env</code> values for this session. Leave a field blank to fall back
        to <code>.env</code>, or to mock data if nothing is configured anywhere.
      </p>

      <div className="status-grid">
        <div className="status-card">
          <span className="field-label">WooCommerce API</span>
          <span className={`status-value ${wooIsMock ? 'status-mock' : 'status-live'}`}>
            {wooIsMock ? 'Using mock data' : 'Live store connected'}
          </span>
        </div>
        <div className="status-card">
          <span className="field-label">Claude API</span>
          <span className={`status-value ${anthropicKeyPresent ? 'status-live' : 'status-mock'}`}>
            {anthropicKeyPresent ? 'API key configured' : 'API key missing'}
          </span>
        </div>
      </div>

      <div className="settings-form">
        <label className="field-label" htmlFor="woo-base-url">
          Store URL {envWooUrl && <span className="field-hint">.env: {envWooUrl}</span>}
        </label>
        <input
          id="woo-base-url"
          type="text"
          value={settings.wooBaseUrl}
          onChange={(e) => updateField('wooBaseUrl', e.target.value)}
          placeholder="https://mystore.example.com"
        />

        <label className="field-label" htmlFor="woo-key">
          Consumer key
        </label>
        <input
          id="woo-key"
          type="password"
          value={settings.wooKey}
          onChange={(e) => updateField('wooKey', e.target.value)}
          placeholder="ck_…"
          autoComplete="off"
        />

        <label className="field-label" htmlFor="woo-secret">
          Consumer secret
        </label>
        <input
          id="woo-secret"
          type="password"
          value={settings.wooSecret}
          onChange={(e) => updateField('wooSecret', e.target.value)}
          placeholder="cs_…"
          autoComplete="off"
        />

        <label className="field-label" htmlFor="anthropic-key">
          Anthropic API key {envAnthropicKey && <span className="field-hint">.env value present</span>}
        </label>
        <input
          id="anthropic-key"
          type="password"
          value={settings.anthropicKey}
          onChange={(e) => updateField('anthropicKey', e.target.value)}
          placeholder="sk-ant-…"
          autoComplete="off"
        />
      </div>

      <button type="button" className="secondary-button" onClick={() => onChange(EMPTY_SETTINGS)}>
        Clear session overrides
      </button>
    </div>
  )
}

function App() {
  const [view, setView] = useState('compose')
  const [ticketText, setTicketText] = useState('')
  const [tone, setTone] = useState('merchant')
  const [storeContext, setStoreContext] = useState({ orders: [], customers: [] })
  const [analysis, setAnalysis] = useState(null)
  const [draftReply, setDraftReply] = useState('')
  const [internalNote, setInternalNote] = useState('')
  const [docLinks, setDocLinks] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [history, setHistory] = useState(() => loadJSON(HISTORY_STORAGE_KEY, []))
  const [settings, setSettings] = useState(() => loadJSON(SETTINGS_STORAGE_KEY, EMPTY_SETTINGS))

  const detectedOrderIds = useMemo(() => detectOrderIds(ticketText), [ticketText])
  const detectedEmails = useMemo(() => detectEmails(ticketText), [ticketText])

  const wooFetch = useMemo(
    () =>
      buildWooFetch({
        baseUrl: settings.wooBaseUrl || undefined,
        key: settings.wooKey || undefined,
        secret: settings.wooSecret || undefined,
      }),
    [settings.wooBaseUrl, settings.wooKey, settings.wooSecret],
  )

  const anthropicKey = settings.anthropicKey || import.meta.env.VITE_ANTHROPIC_API_KEY

  const fetchOrdersByIds = useCallback(
    async (ids) => {
      const results = await Promise.allSettled(ids.map((id) => wooFetch.getOrder(id)))
      return results.filter((r) => r.status === 'fulfilled').map((r) => r.value)
    },
    [wooFetch],
  )

  // Resolve detected order ids / emails into real (or mock) store records,
  // debounced so we don't re-fetch on every keystroke. This only drives the
  // live "Detected Store Data" preview as the agent types — handleAnalyze
  // does its own synchronous fetch right before calling Claude so the
  // request is never sent with stale (or not-yet-fetched) order data.
  useEffect(() => {
    if (detectedOrderIds.length === 0 && detectedEmails.length === 0) {
      setStoreContext({ orders: [], customers: [] })
      return
    }

    let cancelled = false
    const timer = setTimeout(async () => {
      const orders = await fetchOrdersByIds(detectedOrderIds)
      const emailResults = await Promise.allSettled(
        detectedEmails.map((email) => wooFetch.findCustomerByEmail(email)),
      )
      if (cancelled) return

      const customersFromEmail = emailResults
        .filter((r) => r.status === 'fulfilled')
        .map((r) => r.value)
        .filter(Boolean)

      const knownIds = new Set(customersFromEmail.map((c) => c.id))
      const extraCustomerIds = orders
        .map((order) => order.customer_id)
        .filter((id) => id && !knownIds.has(id))

      const extraCustomerResults = await Promise.allSettled(
        extraCustomerIds.map((id) => wooFetch.getCustomer(id)),
      )
      if (cancelled) return

      const extraCustomers = extraCustomerResults
        .filter((r) => r.status === 'fulfilled')
        .map((r) => r.value)
        .filter(Boolean)

      const dedupedCustomers = Array.from(
        new Map([...customersFromEmail, ...extraCustomers].map((c) => [c.id, c])).values(),
      )

      setStoreContext({ orders, customers: dedupedCustomers })
    }, 450)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [detectedOrderIds, detectedEmails, wooFetch, fetchOrdersByIds])

  useEffect(() => {
    saveJSON(HISTORY_STORAGE_KEY, history)
  }, [history])

  useEffect(() => {
    saveJSON(SETTINGS_STORAGE_KEY, settings)
  }, [settings])

  function handleSampleTicket(sample) {
    setTicketText(sample.text)
    setAnalysis(null)
    setDraftReply('')
    setInternalNote('')
    setDocLinks([])
    setError(null)
  }

  async function handleAnalyze() {
    if (!ticketText.trim() || loading) return
    setLoading(true)
    setError(null)
    try {
      // Extract order ids straight from the ticket text and fetch them from
      // WooCommerce right now — don't rely on the debounced background
      // effect, which may not have resolved yet (or may be stale) by the
      // time the button is clicked.
      const orderIds = detectOrderIds(ticketText)
      const orders = await fetchOrdersByIds(orderIds)
      const nextStoreContext = { ...storeContext, orders }
      setStoreContext(nextStoreContext)

      const storeContextText = orders.map(formatOrderForPrompt).join('\n')

      const result = await analyzeTicket({
        ticketText,
        tone,
        storeContext: storeContextText || undefined,
        apiKey: anthropicKey,
      })
      const matchedDocs = matchDocs(`${ticketText} ${result.category || ''}`)

      setAnalysis(result)
      setDraftReply(result.draftReply || '')
      setInternalNote(result.internalNote || '')
      setDocLinks(matchedDocs)

      const entry = {
        id: `${Date.now()}`,
        timestamp: new Date().toISOString(),
        ticketText,
        tone,
        analysis: result,
        storeContext: nextStoreContext,
        docLinks: matchedDocs,
      }
      setHistory((prev) => [entry, ...prev].slice(0, 50))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function handleExportMarkdown() {
    if (!analysis) return
    const markdown = buildMarkdownExport({
      ticketText,
      tone,
      analysis,
      draftReply,
      internalNote,
      docLinks,
      storeContext,
    })
    const blob = new Blob([markdown], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `ticket-analysis-${Date.now()}.md`
    link.click()
    URL.revokeObjectURL(url)
  }

  function handleLoadHistoryEntry(entry) {
    setTicketText(entry.ticketText)
    setTone(entry.tone)
    setAnalysis(entry.analysis)
    setDraftReply(entry.analysis?.draftReply || '')
    setInternalNote(entry.analysis?.internalNote || '')
    setDocLinks(entry.docLinks || [])
    setStoreContext(entry.storeContext || { orders: [], customers: [] })
    setError(null)
    setView('compose')
  }

  return (
    <div className="app">
      <Header view={view} onNavigate={setView} />
      <main className="app-main">
        {view === 'compose' && (
          <ComposeView
            ticketText={ticketText}
            onTicketTextChange={setTicketText}
            onSampleTicket={handleSampleTicket}
            tone={tone}
            onToneChange={setTone}
            detectedOrderIds={detectedOrderIds}
            detectedEmails={detectedEmails}
            storeContext={storeContext}
            wooIsMock={wooFetch.isMock}
            loading={loading}
            error={error}
            analysis={analysis}
            draftReply={draftReply}
            onDraftReplyChange={setDraftReply}
            internalNote={internalNote}
            onInternalNoteChange={setInternalNote}
            docLinks={docLinks}
            onAnalyze={handleAnalyze}
            onExportMarkdown={handleExportMarkdown}
          />
        )}
        {view === 'history' && (
          <HistoryView
            history={history}
            onSelect={handleLoadHistoryEntry}
            onClear={() => setHistory([])}
          />
        )}
        {view === 'settings' && (
          <SettingsView
            settings={settings}
            onChange={setSettings}
            wooIsMock={wooFetch.isMock}
            anthropicKeyPresent={Boolean(anthropicKey)}
          />
        )}
      </main>
    </div>
  )
}

export default App
