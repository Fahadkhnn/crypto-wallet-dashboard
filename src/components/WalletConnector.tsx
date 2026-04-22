import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { BrowserProvider, formatEther } from 'ethers'
import {
  createMetaMaskMissingError,
  normalizeWalletError,
  fetchEthereumWalletBalance,
} from '../utils/ethereum'
import SendTransactionForm from './SendTransactionForm'
import PanelHeader from './common/PanelHeader'

type WalletDetails = {
  account: string
  balance: string
  networkName: string
  chainId: string
}

type EthereumEventHandler = (...args: unknown[]) => void

type EthereumProviderWithEvents = {
  isMetaMask?: boolean
  request: (args: { method: string; params?: unknown[] | object }) => Promise<unknown>
  on?: (event: string, listener: EthereumEventHandler) => void
  removeListener?: (event: string, listener: EthereumEventHandler) => void
}

type CoinMarketRow = {
  id: string
  symbol: string
  name: string
  current_price: number
  price_change_percentage_24h: number | null
  market_cap: number
  total_volume: number
  circulating_supply: number
  ath: number
  atl: number
  sparkline_in_7d?: {
    price: number[]
  }
}

type EtherscanTransaction = {
  blockNumber: string
  timeStamp: string
  hash: string
  nonce: string
  blockHash: string
  transactionIndex: string
  from: string
  to: string
  value: string
  gas: string
  gasPrice: string
  isError: string
  txreceipt_status: string
  input: string
  contractAddress: string
  cumulativeGasUsed: string
  gasUsed: string
  confirmations: string
}

type WalletTransactionRow = {
  hash: string
  from: string
  to: string
  valueEth: string
  status: 'Success' | 'Failed' | 'Pending'
}

const SEPOLIA_CHAIN_ID = '11155111'
const SEPOLIA_FAUCET_URL =
  'https://cloud.google.com/application/web3/faucet/ethereum/sepolia'
const THEME_STORAGE_KEY = 'crypto-wallet-dashboard-theme'
const ETHERSCAN_API_KEY = import.meta.env.VITE_ETHERSCAN_API_KEY ?? 'YourApiKeyToken'
const COIN_MARKET_URL =
  'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=10&page=1&sparkline=true&price_change_percentage=24h'

const WEB3_GUIDES = [
  {
    title: 'Wallet Security',
    description: 'Protect private keys and avoid common wallet attacks.',
    bullets: [
      'Never share your seed phrase, even with support teams.',
      'Use hardware wallets for long-term holdings.',
      'Review and revoke risky token approvals regularly.',
    ],
  },
  {
    title: 'Gas and Transaction Lifecycle',
    description: 'Understand why pending or failed transactions happen.',
    bullets: [
      'Gas price influences confirmation speed during congestion.',
      'Failed transactions can still consume gas fees.',
      'Testnet execution helps validate flows before mainnet.',
    ],
  },
  {
    title: 'Market Reading',
    description: 'Use multiple indicators for stronger decisions.',
    bullets: [
      'Market cap shows size, while liquidity shows depth.',
      'Volume spikes can indicate momentum shifts.',
      'ATH and ATL help frame risk-reward zones.',
    ],
  },
]

const FAQ_ITEMS = [
  {
    question: 'Why is Sepolia required in this dashboard?',
    answer:
      'Sepolia is a safe test network. It allows testing without risking real funds.',
  },
  {
    question: 'How frequently are prices updated?',
    answer:
      'Prices auto-refresh every 30 seconds when auto-refresh is enabled. You can refresh manually anytime.',
  },
  {
    question: 'Is this a trading platform?',
    answer:
      'No. This dashboard is educational and analytics-focused for Web3 learning.',
  },
]

type LazySectionProps = {
  className?: string
  minHeight?: number
  children: ReactNode
}

function LazySection({ className, minHeight = 260, children }: LazySectionProps) {
  const [isVisible, setIsVisible] = useState(false)
  const wrapperRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const node = wrapperRef.current
    if (!node || isVisible) {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '220px 0px' },
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [isVisible])

  return (
    <div ref={wrapperRef} className={`lazy-section ${isVisible ? 'is-visible' : ''} ${className ?? ''}`}>
      {isVisible ? (
        children
      ) : (
        <div className="lazy-skeleton-card" style={{ minHeight }}>
          <div className="skeleton-row" />
          <div className="skeleton-row" />
          <div className="skeleton-row" />
        </div>
      )}
    </div>
  )
}

declare global {
  interface Window {
    ethereum?: EthereumProviderWithEvents
  }
}

const shortenAddress = (address: string) =>
  `${address.slice(0, 6)}...${address.slice(-4)}`

const getEtherscanApiBase = (chainId: string) => {
  if (chainId === '1') {
    return 'https://api.etherscan.io/api'
  }

  if (chainId === SEPOLIA_CHAIN_ID) {
    return 'https://api-sepolia.etherscan.io/api'
  }

  return null
}

const getExplorerBase = (chainId: string) => {
  if (chainId === '1') {
    return 'https://etherscan.io'
  }
  if (chainId === SEPOLIA_CHAIN_ID) {
    return 'https://sepolia.etherscan.io'
  }
  return ''
}

const formatEthValue = (valueInWei: string) => {
  try {
    return Number(formatEther(BigInt(valueInWei))).toFixed(6)
  } catch {
    return '0.000000'
  }
}

type ThemeMode = 'light' | 'dark'

const getInitialTheme = (): ThemeMode => {
  const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY)

  if (savedTheme === 'light' || savedTheme === 'dark') {
    return savedTheme
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function WalletConnector() {
  const [wallet, setWallet] = useState<WalletDetails | null>(null)
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme)
  const [coins, setCoins] = useState<CoinMarketRow[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [sortBy, setSortBy] = useState<'market_cap' | 'current_price' | 'price_change_percentage_24h'>(
    'market_cap',
  )
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)
  const [converterUsd, setConverterUsd] = useState('100')
  const [converterCoinId, setConverterCoinId] = useState('')
  const [watchlist, setWatchlist] = useState<string[]>([])
  const [showWatchlistOnly, setShowWatchlistOnly] = useState(false)
  const [activeGuideIndex, setActiveGuideIndex] = useState(0)
  const [isConnecting, setIsConnecting] = useState(false)
  const [isLoadingWallet, setIsLoadingWallet] = useState(false)
  const [isLoadingCoins, setIsLoadingCoins] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [coinError, setCoinError] = useState<string | null>(null)
  const [transactions, setTransactions] = useState<WalletTransactionRow[]>([])
  const [isLoadingTransactions, setIsLoadingTransactions] = useState(false)
  const [transactionError, setTransactionError] = useState<string | null>(null)
  const [copyToast, setCopyToast] = useState<string | null>(null)
  const [globalError, setGlobalError] = useState<string | null>(null)

  const ethereum = useMemo(() => window.ethereum, [])
  const hasMetaMask = Boolean(ethereum?.isMetaMask)

  const loadWallet = useCallback(
    async (selectedAccount?: string) => {
      if (!ethereum) {
        setWallet(null)
        return
      }

      try {
        setIsLoadingWallet(true)

        const provider = new BrowserProvider(ethereum)
        const accountsResponse = selectedAccount
          ? [selectedAccount]
          : ((await ethereum.request({ method: 'eth_accounts' })) as string[])
        const [account] = accountsResponse

        if (!account) {
          setWallet(null)
          return
        }

        const network = await provider.getNetwork()
        const balance = await fetchEthereumWalletBalance(account, provider)

        setWallet({
          account,
          balance,
          networkName: network.name,
          chainId: network.chainId.toString(),
        })
      } catch (loadError) {
        setWallet(null)
        const normalizedError = normalizeWalletError('load wallet details', loadError)
        setError(normalizedError.message)
        setGlobalError(normalizedError.message)
      } finally {
        setIsLoadingWallet(false)
      }
    },
    [ethereum],
  )

  const loadCoinPrices = useCallback(async () => {
    try {
      setIsLoadingCoins(true)
      setCoinError(null)

      const response = await fetch(COIN_MARKET_URL)
      if (!response.ok) {
        throw new Error('Unable to fetch live prices.')
      }

      const data = (await response.json()) as CoinMarketRow[]
      setCoins(data)
      if (!converterCoinId && data[0]) {
        setConverterCoinId(data[0].id)
      }
      setLastUpdated(new Date().toLocaleTimeString())
    } catch (marketError) {
      const normalizedError = normalizeWalletError('load coin prices', marketError)
      setCoinError(normalizedError.message)
    } finally {
      setIsLoadingCoins(false)
    }
  }, [])

  const loadTransactions = useCallback(
    async (address: string, chainId: string) => {
      const apiBase = getEtherscanApiBase(chainId)
      if (!apiBase) {
        setTransactions([])
        setTransactionError('Transaction history is supported for Ethereum and Sepolia only.')
        return
      }

      try {
        setIsLoadingTransactions(true)
        setTransactionError(null)

        const searchParams = new URLSearchParams({
          module: 'account',
          action: 'txlist',
          address,
          startblock: '0',
          endblock: '99999999',
          page: '1',
          offset: '10',
          sort: 'desc',
          apikey: ETHERSCAN_API_KEY,
        })

        const response = await fetch(`${apiBase}?${searchParams.toString()}`)
        if (!response.ok) {
          throw new Error('Unable to fetch transaction history right now.')
        }

        const data = (await response.json()) as {
          status: string
          message: string
          result: EtherscanTransaction[] | string
        }

        const noTransactions =
          data.status === '0' &&
          typeof data.result === 'string' &&
          data.result.toLowerCase().includes('no transactions found')

        if (noTransactions) {
          setTransactions([])
          return
        }

        if (data.status === '0' || !Array.isArray(data.result)) {
          throw new Error(
            typeof data.result === 'string'
              ? data.result
              : 'Transaction history API returned an error.',
          )
        }

        const mappedRows = data.result.map((tx) => {
          let status: WalletTransactionRow['status'] = 'Pending'
          if (tx.txreceipt_status === '1' && tx.isError === '0') {
            status = 'Success'
          } else if (tx.txreceipt_status === '0' || tx.isError === '1') {
            status = 'Failed'
          }

          return {
            hash: tx.hash,
            from: tx.from,
            to: tx.to,
            valueEth: formatEthValue(tx.value),
            status,
          }
        })

        setTransactions(mappedRows)
      } catch (historyError) {
        const normalizedError = normalizeWalletError('load transaction history', historyError)
        setTransactionError(normalizedError.message)
        setTransactions([])
      } finally {
        setIsLoadingTransactions(false)
      }
    },
    [],
  )

  const connectWallet = async () => {
    if (!ethereum) {
      const metaMaskError = createMetaMaskMissingError('connect a wallet')
      setError(metaMaskError.message)
      setGlobalError(metaMaskError.message)
      return
    }

    try {
      setIsConnecting(true)
      setError(null)

      const accounts = (await ethereum.request({
        method: 'eth_requestAccounts',
      })) as string[]
      await loadWallet(accounts[0])
    } catch (requestError) {
      const normalizedError = normalizeWalletError('connect to MetaMask', requestError)
      setError(normalizedError.message)
      setGlobalError(normalizedError.message)
    } finally {
      setIsConnecting(false)
    }
  }

  const disconnectWallet = () => {
    setWallet(null)
    setError(null)
    setGlobalError(null)
  }

  const copyWalletAddress = async () => {
    if (!wallet?.account) {
      return
    }

    try {
      await window.navigator.clipboard.writeText(wallet.account)
      setCopyToast('Wallet address copied.')
      window.setTimeout(() => setCopyToast(null), 1800)
    } catch {
      setCopyToast('Could not copy address.')
      window.setTimeout(() => setCopyToast(null), 1800)
    }
  }

  const toggleTheme = () => {
    setTheme((currentTheme) => (currentTheme === 'dark' ? 'light' : 'dark'))
  }

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  }, [theme])

  useEffect(() => {
    if (!ethereum) {
      return
    }

    // Detect and restore an existing MetaMask session on first load.
    void loadWallet()

    const handleAccountsChanged: EthereumEventHandler = (accounts) => {
      const nextAccount = Array.isArray(accounts) ? accounts[0] : undefined
      if (typeof nextAccount === 'string') {
        void loadWallet(nextAccount)
        return
      }
      disconnectWallet()
    }

    const handleChainChanged: EthereumEventHandler = () => {
      void loadWallet()
    }

    ethereum.on?.('accountsChanged', handleAccountsChanged)
    ethereum.on?.('chainChanged', handleChainChanged)

    return () => {
      ethereum.removeListener?.('accountsChanged', handleAccountsChanged)
      ethereum.removeListener?.('chainChanged', handleChainChanged)
    }
  }, [ethereum, loadWallet])

  useEffect(() => {
    void loadCoinPrices()
    if (!autoRefresh) {
      return
    }

    const intervalId = window.setInterval(() => {
      void loadCoinPrices()
    }, 30000)

    return () => window.clearInterval(intervalId)
  }, [autoRefresh, loadCoinPrices])

  useEffect(() => {
    if (!wallet) {
      return
    }

    const intervalId = window.setInterval(() => {
      void loadWallet(wallet.account)
    }, 10000)

    return () => window.clearInterval(intervalId)
  }, [loadWallet, wallet])

  useEffect(() => {
    if (!wallet) {
      setTransactions([])
      setTransactionError(null)
      return
    }

    void loadTransactions(wallet.account, wallet.chainId)
  }, [loadTransactions, wallet])

  const isSepolia = wallet?.chainId === SEPOLIA_CHAIN_ID
  const explorerBase = wallet ? getExplorerBase(wallet.chainId) : ''
  const isBusy = isConnecting || isLoadingWallet
  const filteredCoins = coins
    .filter((coin) =>
      `${coin.name} ${coin.symbol}`.toLowerCase().includes(searchTerm.trim().toLowerCase()),
    )
    .filter((coin) => (showWatchlistOnly ? watchlist.includes(coin.id) : true))
    .sort((a, b) => {
      if (sortBy === 'price_change_percentage_24h') {
        return (b.price_change_percentage_24h ?? 0) - (a.price_change_percentage_24h ?? 0)
      }
      return b[sortBy] - a[sortBy]
    })

  const totalTop10MarketCap = filteredCoins.reduce((sum, coin) => sum + coin.market_cap, 0)
  const gainers = filteredCoins.filter((coin) => (coin.price_change_percentage_24h ?? 0) >= 0).length
  const selectedConverterCoin = filteredCoins.find((coin) => coin.id === converterCoinId)
  const usdValue = Number(converterUsd || 0)
  const estimatedCoinAmount =
    selectedConverterCoin && selectedConverterCoin.current_price > 0
      ? usdValue / selectedConverterCoin.current_price
      : 0
  const average24hChange =
    filteredCoins.length > 0
      ? filteredCoins.reduce((sum, coin) => sum + (coin.price_change_percentage_24h ?? 0), 0) /
        filteredCoins.length
      : 0
  const topVolumeCoin = filteredCoins.reduce<CoinMarketRow | null>((top, coin) => {
    if (!top || coin.total_volume > top.total_volume) {
      return coin
    }
    return top
  }, null)
  const biggestGainer = filteredCoins.reduce<CoinMarketRow | null>((best, coin) => {
    if (!best || (coin.price_change_percentage_24h ?? -Infinity) > (best.price_change_percentage_24h ?? -Infinity)) {
      return coin
    }
    return best
  }, null)
  const biggestLoser = filteredCoins.reduce<CoinMarketRow | null>((worst, coin) => {
    if (!worst || (coin.price_change_percentage_24h ?? Infinity) < (worst.price_change_percentage_24h ?? Infinity)) {
      return coin
    }
    return worst
  }, null)
  const bullishRatio =
    filteredCoins.length > 0 ? Math.round((gainers / filteredCoins.length) * 100) : 0

  const buildSparklinePath = (points: number[]) => {
    if (!points.length) {
      return ''
    }
    const width = 120
    const height = 36
    const min = Math.min(...points)
    const max = Math.max(...points)
    const range = max - min || 1

    return points
      .map((point, index) => {
        const x = (index / (points.length - 1 || 1)) * width
        const y = height - ((point - min) / range) * height
        return `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`
      })
      .join(' ')
  }

  const formatCompact = (value: number) =>
    Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(value)

  const getWeekBounds = (points?: number[]) => {
    if (!points || points.length === 0) {
      return null
    }
    return {
      high: Math.max(...points),
      low: Math.min(...points),
    }
  }

  return (
    <section className="wallet-shell">
      <div className="dashboard-shell">
        <header className="dashboard-header">
          <div className="dashboard-intro">
            <p className="wallet-eyebrow">Crypto Wallet Dashboard</p>
            <h1 className="dashboard-title">Simple crypto dashboard</h1>
            <p className="wallet-copy">
              A modern Web3 dashboard with wallet visibility, market intelligence,
              and educational crypto analytics.
            </p>
            {isBusy ? (
              <div className="dashboard-inline-status" role="status" aria-live="polite">
                <span className="button-spinner" aria-hidden="true" />
                {isConnecting ? 'Connecting MetaMask...' : 'Refreshing wallet...'}
              </div>
            ) : null}
          </div>

          <div className="wallet-actions">
            <button
              type="button"
              className="wallet-button wallet-button-secondary theme-toggle-button"
              onClick={toggleTheme}
              title="Switch between light and dark mode"
            >
              {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </button>
            {wallet ? (
              <>
                <span className={`network-status ${isSepolia ? 'network-status-good' : ''}`}>
                  Network: {wallet.networkName}
                </span>
                <span className="network-status network-status-good">
                  {shortenAddress(wallet.account)}
                </span>
                <button
                  type="button"
                  className="wallet-button wallet-button-secondary"
                  onClick={disconnectWallet}
                  title="Disconnect current wallet"
                >
                  Disconnect Wallet
                </button>
              </>
            ) : (
              <button
                type="button"
                className="wallet-button wallet-button-primary"
                onClick={connectWallet}
                disabled={isConnecting || !ethereum}
                title={hasMetaMask ? 'Connect your MetaMask wallet' : 'Install MetaMask to continue'}
              >
                {isConnecting ? 'Connecting...' : hasMetaMask ? 'Connect Wallet' : 'Install MetaMask'}
              </button>
            )}
          </div>
        </header>

        {globalError ? (
          <p className="wallet-error">
            <strong>Wallet error</strong>
            {globalError}
            <button
              type="button"
              className="wallet-error-dismiss"
              onClick={() => setGlobalError(null)}
              title="Dismiss this message"
            >
              Dismiss
            </button>
          </p>
        ) : error ? (
          <p className="wallet-error">{error}</p>
        ) : null}

        <section className="network-banner">
          <div>
            <p className="dashboard-kicker">Test Network</p>
            <h2>Use Sepolia testnet only</h2>
            <p>
              Avoid real ETH in this demo. Use faucet funds to test flows safely
              and learn Web3 interactions without financial risk.
            </p>
          </div>
          <div className="network-banner-actions">
            <a
              className="wallet-button wallet-button-primary network-link-button"
              href={SEPOLIA_FAUCET_URL}
              target="_blank"
              rel="noreferrer"
            >
              Get Sepolia ETH
            </a>
            <span className={`network-status ${isSepolia ? 'network-status-good' : ''}`}>
              {wallet ? `Chain: ${wallet.chainId} (${wallet.networkName})` : 'No wallet connected'}
            </span>
          </div>
        </section>

        {wallet && !isSepolia ? (
          <p className="wallet-error">
            <strong>Wrong network detected.</strong>
            You are connected to {wallet.networkName} (chain {wallet.chainId}). Switch to Sepolia to send
            transactions.
          </p>
        ) : null}

        <section className="simple-grid">
          <article className="dashboard-panel">
            <PanelHeader
              kicker="Wallet"
              title="Wallet details"
              actions={
                <button
                  type="button"
                  className="wallet-button wallet-button-secondary refresh-button"
                  onClick={() => (wallet ? void loadWallet(wallet.account) : undefined)}
                  disabled={!wallet || isLoadingWallet}
                  title="Refresh wallet balance and network"
                >
                  {isLoadingWallet ? 'Refreshing...' : 'Refresh Balance'}
                </button>
              }
            />

            <div className="dashboard-stack">
              <div className="dashboard-list-row">
                <span>Status</span>
                <strong>{wallet ? 'Connected' : 'Not connected'}</strong>
              </div>
              <div className="dashboard-list-row">
                <span>Address</span>
                <strong>
                  {wallet ? shortenAddress(wallet.account) : '--'}
                  {wallet ? (
                    <button
                      type="button"
                      className="wallet-button wallet-button-secondary copy-address-button"
                      onClick={() => void copyWalletAddress()}
                      title="Copy full wallet address"
                    >
                      Copy Address
                    </button>
                  ) : null}
                </strong>
              </div>
              <div className="dashboard-list-row">
                <span>Balance</span>
                <strong>
                  {isLoadingWallet ? (
                    <span className="balance-skeleton" aria-hidden="true" />
                  ) : wallet ? (
                    `${wallet.balance} ETH`
                  ) : (
                    '--'
                  )}
                </strong>
              </div>
              <div className="dashboard-list-row">
                <span>Network</span>
                <strong>{wallet ? wallet.networkName : '--'}</strong>
              </div>
            </div>
          </article>

          <article className="dashboard-panel">
            <PanelHeader
              kicker="Transactions"
              title="Recent wallet activity"
              actions={
                <button
                  type="button"
                  className="wallet-button wallet-button-secondary refresh-button"
                  onClick={() => (wallet ? void loadTransactions(wallet.account, wallet.chainId) : undefined)}
                  disabled={!wallet || isLoadingTransactions}
                  title="Refresh wallet transaction history"
                >
                  {isLoadingTransactions ? 'Loading...' : 'Refresh'}
                </button>
              }
            />
            {!wallet ? (
              <p className="dashboard-section-copy">
                Connect a wallet to fetch your last 10 transactions via Etherscan.
              </p>
            ) : null}
            {transactionError ? <p className="wallet-error">{transactionError}</p> : null}
            <div className="table-wrap">
              <table className="coin-table">
                <thead>
                  <tr>
                    <th>Hash</th>
                    <th>From</th>
                    <th>To</th>
                    <th>Value (ETH)</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoadingTransactions
                    ? Array.from({ length: 4 }, (_, index) => (
                        <tr key={`tx-skeleton-${index}`}>
                          <td colSpan={5}>
                            <div className="skeleton-row skeleton-row-table" />
                          </td>
                        </tr>
                      ))
                    : transactions.map((tx) => (
                        <tr key={tx.hash}>
                          <td title={tx.hash} className="mono-cell">{shortenAddress(tx.hash)}</td>
                          <td title={tx.from} className="mono-cell">{shortenAddress(tx.from)}</td>
                          <td title={tx.to} className="mono-cell">{shortenAddress(tx.to)}</td>
                          <td>{tx.valueEth}</td>
                          <td>
                            <span
                              className={`tx-status ${
                                tx.status === 'Success'
                                  ? 'tx-status-success'
                                  : tx.status === 'Failed'
                                    ? 'tx-status-failed'
                                    : 'tx-status-pending'
                              }`}
                            >
                              {tx.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
              {!isLoadingTransactions && wallet && transactions.length === 0 && !transactionError ? (
                <p className="dashboard-section-copy">No transactions found for this wallet.</p>
              ) : null}
            </div>
          </article>
        </section>

        <section className="dashboard-grid">
          <LazySection className="reveal-delay-1" minHeight={460}>
            <article className="dashboard-panel">
            <div className="dashboard-panel-head">
              <div>
                <p className="dashboard-kicker">Market</p>
                <h2>Top 10 coins live price + charts</h2>
              </div>
              <div className="market-actions">
                <button
                  type="button"
                  className="wallet-button wallet-button-secondary refresh-button"
                  onClick={() => void loadCoinPrices()}
                  disabled={isLoadingCoins}
                  title="Fetch latest market prices"
                >
                  {isLoadingCoins ? 'Refreshing...' : 'Refresh'}
                </button>
                <button
                  type="button"
                  className="wallet-button wallet-button-secondary refresh-button"
                  onClick={() => setAutoRefresh((current) => !current)}
                  title="Toggle market auto refresh"
                >
                  {autoRefresh ? 'Auto: ON' : 'Auto: OFF'}
                </button>
              </div>
            </div>

            {coinError ? <p className="wallet-error">{coinError}</p> : null}
            <div className="market-meta">
              <span>Last updated: {lastUpdated ?? '--'}</span>
              <span>Top10 market cap: ${totalTop10MarketCap.toLocaleString()}</span>
              <span>Gainers today: {gainers}</span>
              <span>Average 24h move: {average24hChange.toFixed(2)}%</span>
              <span>
                Highest volume coin: {topVolumeCoin ? topVolumeCoin.symbol.toUpperCase() : '--'}
              </span>
            </div>

            <div className="highlight-grid">
              <div className="highlight-card">
                <span>Market Mood</span>
                <strong>{bullishRatio}% bullish</strong>
                <p>Based on positive 24h movers in the table.</p>
              </div>
              <div className="highlight-card">
                <span>Top Gainer</span>
                <strong>{biggestGainer ? biggestGainer.symbol.toUpperCase() : '--'}</strong>
                <p>
                  {biggestGainer?.price_change_percentage_24h?.toFixed(2) ?? '--'}% in 24h
                </p>
              </div>
              <div className="highlight-card">
                <span>Top Loser</span>
                <strong>{biggestLoser ? biggestLoser.symbol.toUpperCase() : '--'}</strong>
                <p>
                  {biggestLoser?.price_change_percentage_24h?.toFixed(2) ?? '--'}% in 24h
                </p>
              </div>
            </div>

            <div className="market-filters">
              <input
                className="market-input"
                type="text"
                placeholder="Search coin..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
              <select
                className="market-select"
                value={sortBy}
                onChange={(event) =>
                  setSortBy(
                    event.target.value as
                      | 'market_cap'
                      | 'current_price'
                      | 'price_change_percentage_24h',
                  )
                }
              >
                <option value="market_cap">Sort: Market Cap</option>
                <option value="current_price">Sort: Price</option>
                <option value="price_change_percentage_24h">Sort: 24h Change</option>
              </select>
              <button
                type="button"
                className="wallet-button wallet-button-secondary filter-toggle"
                onClick={() => setShowWatchlistOnly((current) => !current)}
                title="Filter table by watchlist"
              >
                {showWatchlistOnly ? 'Show All Coins' : 'Watchlist Only'}
              </button>
            </div>

            <div className="table-wrap">
              <table className="coin-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Watch</th>
                    <th>Name</th>
                    <th>Symbol</th>
                    <th>Price (USD)</th>
                    <th>24h %</th>
                    <th>Market Cap</th>
                    <th>Volume</th>
                    <th>Circulating Supply</th>
                    <th>ATH / ATL</th>
                    <th>7D</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCoins.map((coin, index) => (
                    <tr key={coin.id}>
                      <td>{index + 1}</td>
                      <td>
                        <button
                          type="button"
                          className={`watch-btn ${watchlist.includes(coin.id) ? 'watch-btn-active' : ''}`}
                          onClick={() =>
                            setWatchlist((current) =>
                              current.includes(coin.id)
                                ? current.filter((id) => id !== coin.id)
                                : [...current, coin.id],
                            )
                          }
                          title={
                            watchlist.includes(coin.id) ? 'Remove from watchlist' : 'Add to watchlist'
                          }
                        >
                          {watchlist.includes(coin.id) ? '★' : '☆'}
                        </button>
                      </td>
                      <td>{coin.name}</td>
                      <td>{coin.symbol.toUpperCase()}</td>
                      <td>
                        <div className="price-stack">
                          <strong>${coin.current_price.toLocaleString()}</strong>
                          <span>
                            7D high/low:{' '}
                            {(() => {
                              const bounds = getWeekBounds(coin.sparkline_in_7d?.price)
                              if (!bounds) {
                                return '--'
                              }
                              return `${formatCompact(bounds.high)} / ${formatCompact(bounds.low)}`
                            })()}
                          </span>
                        </div>
                      </td>
                      <td
                        className={
                          (coin.price_change_percentage_24h ?? 0) >= 0
                            ? 'price-up'
                            : 'price-down'
                        }
                      >
                        {coin.price_change_percentage_24h?.toFixed(2) ?? '--'}%
                      </td>
                      <td>${coin.market_cap.toLocaleString()}</td>
                      <td>${coin.total_volume.toLocaleString()}</td>
                      <td>{coin.circulating_supply.toLocaleString()}</td>
                      <td>
                        ${coin.ath.toLocaleString()} / ${coin.atl.toLocaleString()}
                      </td>
                      <td>
                        <svg className="sparkline" viewBox="0 0 120 36" preserveAspectRatio="none">
                          <path
                            d={buildSparklinePath(coin.sparkline_in_7d?.price ?? [])}
                            className={
                              (coin.price_change_percentage_24h ?? 0) >= 0
                                ? 'sparkline-up'
                                : 'sparkline-down'
                            }
                          />
                        </svg>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!isLoadingCoins && coins.length === 0 ? (
                <p className="dashboard-section-copy">No market data available.</p>
              ) : null}
              {isLoadingCoins ? (
                <div className="skeleton-stack">
                  <div className="skeleton-row" />
                  <div className="skeleton-row" />
                  <div className="skeleton-row" />
                </div>
              ) : null}
            </div>
            </article>
          </LazySection>

          <LazySection className="reveal-delay-2" minHeight={300}>
            <article className="dashboard-panel">
            <div className="dashboard-panel-head">
              <div>
                <p className="dashboard-kicker">Quick Notes</p>
                <h2>Important checks</h2>
              </div>
            </div>
            <ul className="quick-notes">
              <li>Receiver address must be valid before any transfer action.</li>
              <li>Never use real ETH in this test environment.</li>
              <li>If errors occur, verify MetaMask connection and selected network.</li>
              <li>Live prices change frequently, especially during high volatility.</li>
            </ul>
            </article>
          </LazySection>

          <LazySection className="reveal-delay-3" minHeight={360}>
            <article className="dashboard-panel">
              <div className="dashboard-panel-head">
                <div>
                  <p className="dashboard-kicker">Send Transaction</p>
                  <h2>Transfer ETH</h2>
                </div>
              </div>
              {wallet && ethereum ? (
                <SendTransactionForm
                  ethereum={ethereum}
                  senderAddress={shortenAddress(wallet.account)}
                  networkName={wallet.networkName}
                  isSepoliaNetwork={isSepolia}
                  onGlobalError={setGlobalError}
                  onTransactionSent={async (_details) => {
                    await loadWallet(wallet.account)
                    await loadTransactions(wallet.account, wallet.chainId)
                  }}
                  txExplorerBaseUrl={explorerBase}
                />
              ) : (
                <p className="dashboard-section-copy">
                  Connect your wallet first to send transactions.
                </p>
              )}
            </article>
          </LazySection>

          <LazySection className="reveal-delay-4" minHeight={280}>
            <article className="dashboard-panel">
            <div className="dashboard-panel-head">
              <div>
                <p className="dashboard-kicker">FAQ</p>
                <h2>Frequently asked questions</h2>
              </div>
            </div>
            <div className="faq-list">
              {FAQ_ITEMS.map((faq) => (
                <details key={faq.question} className="faq-item">
                  <summary>{faq.question}</summary>
                  <p>{faq.answer}</p>
                </details>
              ))}
            </div>

            {copyToast ? (
              <div className="copy-toast" role="status" aria-live="polite">
                {copyToast}
              </div>
            ) : null}
            </article>
          </LazySection>

          <LazySection className="reveal-delay-5" minHeight={340}>
            <article className="dashboard-panel panel-wide">
            <div className="dashboard-panel-head">
              <div>
                <p className="dashboard-kicker">Web3 Knowledge</p>
                <h2>Crypto + blockchain basics</h2>
              </div>
            </div>
            <ul className="quick-notes">
              <li><strong>Wallet:</strong> controls funds through private key ownership.</li>
              <li><strong>Gas fee:</strong> computation fee paid for blockchain execution.</li>
              <li><strong>Mainnet vs Testnet:</strong> real value vs safe experimentation.</li>
              <li><strong>Smart contract:</strong> immutable on-chain logic.</li>
              <li><strong>Token standard:</strong> ERC-20 creates interoperability.</li>
              <li><strong>TVL:</strong> total value locked across DeFi protocols.</li>
            </ul>
            </article>
          </LazySection>

          <LazySection className="reveal-delay-6" minHeight={500}>
            <article className="dashboard-panel panel-wide">
            <div className="dashboard-panel-head">
              <div>
                <p className="dashboard-kicker">Learning Hub</p>
                <h2>Advanced Web3 modules</h2>
              </div>
            </div>

            <div className="guide-tabs" role="tablist" aria-label="Advanced Web3 modules">
              {WEB3_GUIDES.map((guide, index) => (
                <button
                  key={guide.title}
                  type="button"
                  role="tab"
                  aria-selected={activeGuideIndex === index}
                  className={`guide-tab ${activeGuideIndex === index ? 'guide-tab-active' : ''}`}
                  onClick={() => setActiveGuideIndex(index)}
                >
                  {guide.title}
                </button>
              ))}
            </div>

            <div className="guide-card guide-card-single" role="tabpanel">
              <h3>{WEB3_GUIDES[activeGuideIndex].title}</h3>
              <p>{WEB3_GUIDES[activeGuideIndex].description}</p>
              <ul className="quick-notes">
                {WEB3_GUIDES[activeGuideIndex].bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </div>
            </article>
          </LazySection>

          <LazySection className="reveal-delay-7" minHeight={260}>
            <article className="dashboard-panel converter-panel">
            <div className="dashboard-panel-head">
              <div>
                <p className="dashboard-kicker">Converter</p>
                <h2>USD to coin estimator</h2>
              </div>
            </div>
            <div className="converter-grid">
              <input
                className="market-input"
                type="number"
                min="0"
                step="0.01"
                value={converterUsd}
                onChange={(event) => setConverterUsd(event.target.value)}
                placeholder="USD amount"
              />
              <select
                className="market-select"
                value={converterCoinId}
                onChange={(event) => setConverterCoinId(event.target.value)}
              >
                {filteredCoins.map((coin) => (
                  <option key={coin.id} value={coin.id}>
                    {coin.name} ({coin.symbol.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>
            <p className="converter-result">
              {usdValue.toLocaleString()} USD ≈{' '}
              <strong>{estimatedCoinAmount.toFixed(6)}</strong>{' '}
              {selectedConverterCoin?.symbol.toUpperCase() ?? '--'}
            </p>
            </article>
          </LazySection>
        </section>
      </div>
    </section>
  )
}

export default WalletConnector
