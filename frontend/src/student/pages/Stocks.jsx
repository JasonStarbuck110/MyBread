import { useEffect, useState } from 'react'
import PortfolioChart from '../components/PortfolioChart'
import PriceHistoryChart from '../components/PriceHistoryChart'
import { STOCKS, money } from '../data'
import { fetchQuote, tradeStock, searchStocks } from '../tradingApi'
import './stocks.css'

const SLICE_TONES = ['#1e6a55', '#5f9a7c', '#a9c79a', '#f2b04a', '#c9782f']

export default function Stocks({ cash, holdings, total, stockValue, gain, backendPrices, portfolioError, refreshPortfolio }) {
  const [query, setQuery] = useState('')
  const [tradeTab, setTradeTab] = useState('discover')
  const [portfolioTab, setPortfolioTab] = useState('holdings')
  const [detailSymbol, setDetailSymbol] = useState('')
  const [ticker, setTicker] = useState('')
  const [mode, setMode] = useState('buy')
  const [amount, setAmount] = useState('')
  const [msg, setMsg] = useState(null)
  const [quotes, setQuotes] = useState({})
  const [busy, setBusy] = useState(false)
  const [remoteResults, setRemoteResults] = useState([])
  const [searchError, setSearchError] = useState('')
  const [searching, setSearching] = useState(false)
  const [watchlist, setWatchlist] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('mybread:watchlist:v1') || '[]')
      return Array.isArray(stored) ? stored.filter(t => typeof t === 'string' && /^[A-Z][A-Z0-9.-]{0,14}$/.test(t)).slice(0, 50) : []
    } catch { return [] }
  })
  const toggleWatch = symbol => setWatchlist(old => old.includes(symbol) ? old.filter(t => t !== symbol) : [...old, symbol].slice(0, 50))
  useEffect(() => { try { localStorage.setItem('mybread:watchlist:v1', JSON.stringify(watchlist)) } catch { return } }, [watchlist])
  useEffect(() => {
    const term = query.trim()
    if (term.length < 2) return
    const controller = new AbortController()
    const timeout = setTimeout(() => {
      setSearching(true)
      searchStocks(term, controller.signal)
        .then(results => { if (!controller.signal.aborted) { setRemoteResults(results); setSearchError('') } })
        .catch(e => { if (e.name !== 'AbortError') setSearchError(e.message) })
        .finally(() => { if (!controller.signal.aborted) setSearching(false) })
    }, 650)
    return () => { clearTimeout(timeout); controller.abort() }
  }, [query])
const stockInfo = (symbol) => quotes[symbol] || { name: STOCKS[symbol]?.name || symbol, price: backendPrices?.[symbol] || 0 }
  useEffect(() => {
    if (!detailSymbol || quotes[detailSymbol]) return
    var active = true
    fetchQuote(detailSymbol)
      .then(q => { if (active) setQuotes(old => ({ ...old, [detailSymbol]: q })) })
      .catch(() => {  })
    return () => { active = false }
  }, [detailSymbol, quotes])

  const localSymbols = [...new Set([...Object.keys(STOCKS), ...Object.keys(holdings), ...watchlist])]
  const localMatches = localSymbols.filter(t =>
    t.includes(query.trim().toUpperCase()) || stockInfo(t).name.toLowerCase().includes(query.trim().toLowerCase()))
  const matchMap = new Map(localMatches.map(symbol => [symbol, {symbol, name: stockInfo(symbol).name}]))
  for (const item of remoteResults)
    if (!matchMap.has(item.symbol)) matchMap.set(item.symbol, item)

  const matches = [...matchMap.values()].slice(0, 30)
  const pickStock = symbol => { setDetailSymbol(symbol); setTicker(symbol); setMsg(null) }

  const submit = async (e) => {
    e.preventDefault()
    const amt = Number(amount)
    if (!ticker) return setMsg({ ok: false, text: 'Pick a stock first.' })
    if (!Number.isFinite(amt) || amt <= 0 || Math.round(amt * 100) <= 0) return setMsg({ ok: false, text: 'Enter an amount of at least $0.01.' })

    const price = stockInfo(ticker).price
    if (!(price > 0)) return setMsg({ ok: false, text: 'Stock price unavailable. Try again later.' })
    if (mode === 'buy' && amt > cash) return setMsg({ ok: false, text: `You only have ${money(cash)} available.` })

    const ownedShares = holdings[ticker] || 0
    if (mode === 'sell' && amt > ownedShares * price + 0.005) return setMsg({ ok: false, text: 'You cannot sell more than your holdings are worth.' })
    if (mode === 'sell' && ownedShares <= 0) return setMsg({ ok: false, text: 'You do not own this stock.' })

    const shares = Math.min(ownedShares, Math.floor((amt / price) * 1_000_000) / 1_000_000)
    if (mode === 'sell' && shares <= 0) return setMsg({ ok: false, text: 'Amount is too small to sell.' })
    setBusy(true)
    try {
      await tradeStock(mode, ticker, amt, shares)
      await refreshPortfolio()
      setMsg({ ok: true, text: `${mode === 'buy' ? 'Bought' : 'Sold'} ${ticker} successfully.` })
      setAmount('')
    } catch (error) {
      setMsg({ ok: false, text: error.message })
    } finally { setBusy(false) }
  }


  const held = Object.entries(holdings)
  const profit = gain ?? 0

  // Allocation strip: holdings by value, largest first, then cash
  const positions = held
    .map(([symbol, shares]) => ({ symbol, value: shares * stockInfo(symbol).price }))
    .filter(p => p.value > 0)
    .sort((a, b) => b.value - a.value)
  const shown = positions.slice(0, SLICE_TONES.length - (positions.length > SLICE_TONES.length ? 1 : 0))
  const rest = positions.slice(shown.length).reduce((sum, p) => sum + p.value, 0)
  const slices = [
    ...shown.map((p, i) => ({ key: p.symbol, label: p.symbol, value: p.value, tone: SLICE_TONES[i] })),
    ...(rest > 0 ? [{ key: 'other', label: 'Other stocks', value: rest, tone: SLICE_TONES.at(-1) }] : []),
    ...(cash > 0 ? [{ key: 'cash', label: 'Cash', value: cash, tone: 'cash' }] : []),
  ]
  const sliceTotal = slices.reduce((sum, s) => sum + s.value, 0)
  const pct = v => (sliceTotal > 0 ? (v / sliceTotal) * 100 : 0)
  const investedPct = Math.round(pct(sliceTotal - cash))

  const price = ticker ? stockInfo(ticker).price : 0
  const amt = Number(amount)
  const estShares = price > 0 && amt > 0 ? amt / price : 0
  const ownedValue = ticker ? (holdings[ticker] || 0) * price : 0

  return (
    <>
      <header className="page-head">
        <h1>Stocks</h1>
        <p>Practice investing with simulated cash. Nothing here is real money.</p>
      </header>
      {portfolioError && <p className="alert" role="alert">Your portfolio could not load: {portfolioError}. Trading is paused until it reconnects.</p>}

      <section className="panel loaf" aria-labelledby="loaf-total">
        <div className="loaf-head">
          <div>
            <p className="loaf-label">Your portfolio</p>
            <p className="loaf-total" id="loaf-total">{money(total)}</p>
          </div>
          <dl className="loaf-facts">
            <div><dt>Profit / loss</dt><dd className={profit >= 0 ? 'gain' : 'loss'}>{profit >= 0 ? '+' : '−'}{money(Math.abs(profit))}</dd></div>
            <div><dt>In stocks</dt><dd>{money(stockValue)}</dd></div>
            <div><dt>Cash to invest</dt><dd>{money(cash)}</dd></div>
          </dl>
        </div>

        {sliceTotal > 0 ? (
          <>
            <div className="loaf-strip" role="img"
              aria-label={`${investedPct}% invested in stocks, ${100 - investedPct}% held as cash.`}>
              {slices.map((s, i) => (
                <span key={s.key} className={s.tone === 'cash' ? 'slice is-cash' : 'slice'}
                  style={{ flexGrow: s.value, background: s.tone === 'cash' ? undefined : s.tone, animationDelay: `${i * 70}ms` }} />
              ))}
            </div>
            <ul className="loaf-legend">
              {slices.map(s => (
                <li key={s.key}>
                  <span className={s.tone === 'cash' ? 'swatch is-cash' : 'swatch'} style={s.tone === 'cash' ? undefined : { background: s.tone }} />
                  {s.key === 'cash' || s.key === 'other'
                    ? <span>{s.label}</span>
                    : <button type="button" className="stock-symbol-button" onClick={() => setDetailSymbol(s.key)}>{s.label}</button>}
                  <span className="muted">{Math.round(pct(s.value))}%</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="empty">Your portfolio is empty. Finish a lesson to earn your first simulated cash.</p>
        )}
        <p className="note">This is simulated money. Finish lessons to earn more cash to invest.</p>
      </section>

      <div className="stocks-layout">
        <div className="stocks-row">
          <section className="panel stocks-chart-card">
            <h3>Portfolio performance</h3>
            <PortfolioChart total={total} />
          </section>

          <section className="panel stocks-tab-card">
            <div className="stocks-tabs" role="group" aria-label="Stock tools">
              <button type="button" className={tradeTab === 'discover' ? 'active' : ''} aria-pressed={tradeTab === 'discover'} onClick={() => setTradeTab('discover')}>Discover stocks</button>
              <button type="button" className={tradeTab === 'trade' ? 'active' : ''} aria-pressed={tradeTab === 'trade'} onClick={() => setTradeTab('trade')}>Simulated trade</button>
            </div>
            <div className="stocks-discover-card" hidden={tradeTab !== 'discover'}>
              <label className="field">
                <span>Search by ticker or company</span>
                <input type="search" value={query} onChange={(e) => {
                  setQuery(e.target.value)
                  setRemoteResults([])
                  setSearchError('')
                  setSearching(false)
                }} placeholder="Try AAPL or Microsoft" />
              </label>
              <ul className="list picks">
                {matches.length === 0 && !searching && <li className="muted">No matches. Try a different ticker.</li>}
                {matches.map(({symbol: t, name}) => (
                  <li key={t}>
                    <div><button className="stock-symbol-button" onClick={() => pickStock(t)}><strong>{t}</strong> <span className="muted">{name}</span></button></div>
                    <span className="num">{stockInfo(t).price > 0 ? money(stockInfo(t).price) : ''}</span>
                    <button type="button" className="btn ghost small" aria-pressed={watchlist.includes(t)} aria-label={`${watchlist.includes(t) ? 'Remove' : 'Add'} ${t} ${watchlist.includes(t) ? 'from' : 'to'} watchlist`} onClick={() => toggleWatch(t)}>{watchlist.includes(t) ? 'Watching' : 'Watch'}</button>
                    <button className="btn ghost small" onClick={() => { pickStock(t); setMode('buy'); setTradeTab('trade') }}>Trade</button>
                  </li>
                ))}
              </ul>
              {searching && <p className="muted" role="status">Searching stock symbols…</p>}
              {searchError && <p className="loss" role="status">{searchError}</p>}
              <p className="note">Search uses Twelve Data. Prices load when you select a stock. For learning only.</p>
            </div>
            <div className="ticket" hidden={tradeTab !== 'trade'}>
              {!ticker ? (
                <p className="ticket-empty">Choose Trade next to any stock to buy or sell it here.</p>
              ) : (
                <form onSubmit={submit}>
                  <div className="ticket-stock">
                    <strong>{ticker}</strong>
                    <span>{price > 0 ? money(price) : 'Quote loading'}</span>
                  </div>
                  <p className="ticket-name">{stockInfo(ticker).name}</p>
                  <div className="ticket-mode" role="group" aria-label="Trade type">
                    {['buy', 'sell'].map((m) => (
                      <button type="button" key={m} aria-pressed={mode === m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
                        {m === 'buy' ? 'Buy' : 'Sell'}
                      </button>
                    ))}
                  </div>
                  <label className="ticket-field">
                    <span>Amount in dollars</span>
                    <input type="number" min="0" step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="25.00" />
                  </label>
                  <p className="ticket-hint">
                    {estShares > 0
                      ? `That's about ${estShares.toFixed(4)} shares.`
                      : mode === 'buy' ? `You have ${money(cash)} to invest.` : `You own ${money(ownedValue)} of ${ticker}.`}
                  </p>
                  <button className="ticket-submit" type="submit" disabled={busy || Boolean(portfolioError) || !(price > 0)}>
                    {busy ? (mode === 'buy' ? 'Buying…' : 'Selling…') : `${mode === 'buy' ? 'Buy' : 'Sell'} ${ticker}`}
                  </button>
                </form>
              )}
              {msg && <p className={msg.ok ? 'ticket-msg is-ok' : 'ticket-msg is-error'} role="status">{msg.text}</p>}
            </div>
          </section>
        </div>

        <div className="stocks-row">
          <section className="panel stock-detail stocks-chart-card" aria-label={detailSymbol ? `${detailSymbol} stock details` : 'Selected stock details'}>
            {detailSymbol ? (
              <>
                <div className="stock-detail-head">
                  <div><h3>{stockInfo(detailSymbol).name} ({detailSymbol})</h3>
                    <p className="muted">Real market prices, simulated trades</p>
                  </div>
                  <button className="btn ghost small" onClick={() => setDetailSymbol('')}>Close details</button>
                </div>
                <PriceHistoryChart key={detailSymbol} symbol={detailSymbol} />
                <div className="stock-detail-actions">
                  <span>Current price: <strong className="num">{stockInfo(detailSymbol).price > 0 ? money(stockInfo(detailSymbol).price) : 'Unavailable'}</strong></span>
                  <div className="stock-detail-buttons">
                    <button className="btn ghost" onClick={() => toggleWatch(detailSymbol)} aria-pressed={watchlist.includes(detailSymbol)}>{watchlist.includes(detailSymbol) ? 'Remove from watchlist' : 'Add to watchlist'}</button>
                    <button className="btn" onClick={() => { setTicker(detailSymbol); setMode('buy'); setMsg(null); setTradeTab('trade') }}>Trade {detailSymbol}</button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <h3>Price history</h3>
                <div className="stocks-empty-chart">
                  <p className="muted">Select any stock on this page to see how its price has moved.</p>
                </div>
              </>
            )}
          </section>

          <section className="panel stocks-tab-card stocks-side-card">
            <div className="stocks-tabs" role="group" aria-label="My stocks">
              <button type="button" className={portfolioTab === 'holdings' ? 'active' : ''} aria-pressed={portfolioTab === 'holdings'} onClick={() => setPortfolioTab('holdings')}>My holdings</button>
              <button type="button" className={portfolioTab === 'watchlist' ? 'active' : ''} aria-pressed={portfolioTab === 'watchlist'} onClick={() => setPortfolioTab('watchlist')}>My watchlist</button>
            </div>
            <div hidden={portfolioTab !== 'holdings'}>
              {held.length === 0 ? (
                <p className="muted">You don't own any stocks yet. Search Discover stocks to buy your first one.</p>
              ) : (
                <ul className="holdings">
                  {held.map(([t, sh]) => (
                    <li key={t}>
                      <button className="stock-symbol-button" onClick={() => setDetailSymbol(t)}>
                        <strong>{t}</strong>
                        <span className="muted">{sh.toFixed(5)} shares</span>
                      </button>
                      <span className="num">{money(sh * stockInfo(t).price)}</span>
                      <button className="btn ghost small" onClick={() => { setDetailSymbol(t); setTicker(t); setMode('sell'); setMsg(null); setTradeTab('trade') }}>Trade</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div hidden={portfolioTab !== 'watchlist'}>
              {watchlist.length === 0 ? (
                <p className="muted">Choose Watch beside any stock to keep an eye on it here.</p>
              ) : (
                <ul className="watch-chips">
                  {watchlist.map(t => (
                    <li key={t}>
                      <button type="button" className="chip-open" onClick={() => pickStock(t)}>{t}</button>
                      <button type="button" className="chip-remove" aria-label={`Remove ${t} from watchlist`} onClick={() => toggleWatch(t)}>×</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
