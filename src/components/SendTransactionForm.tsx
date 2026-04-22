import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { BrowserProvider, formatEther, isAddress, parseEther } from 'ethers'
import { normalizeWalletError, sendEthereumTransaction } from '../utils/ethereum'

type SendTransactionFormProps = {
  ethereum: {
    request: (args: { method: string; params?: unknown[] | object }) => Promise<unknown>
  }
  senderAddress: string
  onTransactionSent: (details: {
    hash: string
    recipient: string
    amount: string
    confirmedAt: string
  }) => Promise<void>
  txExplorerBaseUrl?: string
  networkName?: string
  isSepoliaNetwork: boolean
  onGlobalError: (message: string) => void
}

function SendTransactionForm({
  ethereum,
  senderAddress,
  onTransactionSent,
  txExplorerBaseUrl,
  networkName,
  isSepoliaNetwork,
  onGlobalError,
}: SendTransactionFormProps) {
  const [recipient, setRecipient] = useState('')
  const [amount, setAmount] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isEstimatingGas, setIsEstimatingGas] = useState(false)
  const [estimatedGasEth, setEstimatedGasEth] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [transactionHash, setTransactionHash] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const trimmedRecipient = useMemo(() => recipient.trim(), [recipient])
  const trimmedAmount = useMemo(() => amount.trim(), [amount])

  useEffect(() => {
    const shouldEstimate = isAddress(trimmedRecipient) && Boolean(trimmedAmount) && Number(trimmedAmount) > 0
    if (!shouldEstimate) {
      setEstimatedGasEth(null)
      return
    }

    let isActive = true

    const estimate = async () => {
      try {
        setIsEstimatingGas(true)
        const provider = new BrowserProvider(ethereum)
        const signer = await provider.getSigner()
        const feeData = await provider.getFeeData()
        const gasLimit = await signer.estimateGas({
          to: trimmedRecipient,
          value: parseEther(trimmedAmount),
        })
        const gasPrice = feeData.maxFeePerGas ?? feeData.gasPrice
        if (!gasPrice) {
          if (isActive) setEstimatedGasEth(null)
          return
        }

        const estimatedFeeWei = gasLimit * gasPrice
        if (isActive) {
          setEstimatedGasEth(Number(formatEther(estimatedFeeWei)).toFixed(6))
        }
      } catch {
        if (isActive) {
          setEstimatedGasEth(null)
        }
      } finally {
        if (isActive) {
          setIsEstimatingGas(false)
        }
      }
    }

    void estimate()
    return () => {
      isActive = false
    }
  }, [ethereum, trimmedAmount, trimmedRecipient])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!isSepoliaNetwork) {
      const message = `Switch to Sepolia testnet to send transactions. Current network: ${networkName ?? 'Unknown network'}.`
      setError(message)
      onGlobalError(message)
      return
    }

    if (!isAddress(trimmedRecipient)) {
      setError('Receiver address must be a valid Ethereum address.')
      return
    }

    if (!trimmedAmount) {
      setError('Enter an ETH amount before sending.')
      return
    }

    const parsedAmount = Number(trimmedAmount)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Amount must be greater than 0 ETH.')
      return
    }

    try {
      setIsSubmitting(true)
      setError(null)
      setTransactionHash(null)
      setSuccessMessage(null)

      const provider = new BrowserProvider(ethereum)
      const transaction = await sendEthereumTransaction(provider, recipient, amount)

      setTransactionHash(transaction.hash)

      await transaction.wait()
      await onTransactionSent({
        hash: transaction.hash,
        recipient: recipient.trim(),
        amount: amount.trim(),
        confirmedAt: new Date().toISOString(),
      })

      setRecipient('')
      setAmount('')
      setEstimatedGasEth(null)
      setSuccessMessage('Transaction submitted and confirmed successfully.')
    } catch (submitError) {
      const normalizedError = normalizeWalletError('send ETH', submitError)
      setError(normalizedError.message)
      onGlobalError(normalizedError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className="transaction-form" onSubmit={handleSubmit}>
      <div className="transaction-form-header">
        <div>
          <h2>Send ETH</h2>
          <p>Submit a Sepolia test transaction with your connected MetaMask account.</p>
        </div>
        <span className="transaction-pill">{senderAddress}</span>
      </div>

      <div className="transaction-checklist">
        <p className="transaction-checklist-title">Important</p>
        <ul>
          <li>Receiver address must be a valid Ethereum wallet address.</li>
          <li>Do not use real ETH. This form is for the Sepolia test network only.</li>
          <li>If an error appears, first check whether MetaMask is connected and unlocked.</li>
        </ul>
      </div>

      {!isSepoliaNetwork ? (
        <p className="transaction-status transaction-status-error">
          Transactions are blocked on this network. Please switch MetaMask to Sepolia.
        </p>
      ) : null}

      <label className="transaction-field">
        <span>Recipient address</span>
        <input
          type="text"
          placeholder="0x..."
          value={recipient}
          onChange={(event) => setRecipient(event.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
      </label>

      <label className="transaction-field">
        <span>Amount (ETH)</span>
        <input
          type="text"
          inputMode="decimal"
          placeholder="0.05"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
      </label>

      <p className="transaction-gas">
        Estimated gas fee:{' '}
        {isEstimatingGas ? 'Calculating...' : estimatedGasEth ? `${estimatedGasEth} ETH` : '--'}
      </p>

      {error ? <p className="transaction-status transaction-status-error">{error}</p> : null}

      {transactionHash && successMessage ? (
        <p className="transaction-status transaction-status-success">
          {successMessage}{' '}
          {txExplorerBaseUrl ? (
            <a href={`${txExplorerBaseUrl}/tx/${transactionHash}`} target="_blank" rel="noreferrer">
              View transaction
            </a>
          ) : (
            <code>{transactionHash}</code>
          )}
        </p>
      ) : null}

      <button
        type="submit"
        className="wallet-button wallet-button-primary transaction-submit"
        disabled={isSubmitting || !isSepoliaNetwork}
      >
        {isSubmitting ? (
          <>
            <span className="button-spinner" aria-hidden="true" />
            Sending...
          </>
        ) : (
          'Send ETH'
        )}
      </button>
    </form>
  )
}

export default SendTransactionForm
