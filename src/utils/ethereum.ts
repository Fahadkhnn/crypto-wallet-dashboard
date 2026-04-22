import {
  AbstractProvider,
  BrowserProvider,
  JsonRpcProvider,
  TransactionResponse,
  formatEther,
  isAddress,
  parseEther,
} from 'ethers'

const DEFAULT_BALANCE_PRECISION = 4

export type WalletErrorKind =
  | 'metamask_missing'
  | 'request_rejected'
  | 'insufficient_funds'
  | 'request_pending'
  | 'unknown'

type NormalizedWalletError = {
  kind: WalletErrorKind
  message: string
}

export function normalizeWalletError(action: string, error: unknown): NormalizedWalletError {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 4001
  ) {
    return {
      kind: 'request_rejected',
      message: `Request rejected in MetaMask while trying to ${action}.`,
    }
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === -32002
  ) {
    return {
      kind: 'request_pending',
      message: 'A MetaMask request is already pending. Open the extension to continue.',
    }
  }

  if (error instanceof Error) {
    const lowerMessage = error.message.toLowerCase()
    if (
      lowerMessage.includes('insufficient funds') ||
      lowerMessage.includes('insufficient balance')
    ) {
      return {
        kind: 'insufficient_funds',
        message: 'Insufficient balance to cover the transaction amount and gas fee.',
      }
    }

    return {
      kind: 'unknown',
      message: error.message,
    }
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return {
      kind: 'unknown',
      message: error.message,
    }
  }

  return {
    kind: 'unknown',
    message: `Unable to ${action}.`,
  }
}

export function getMetaMaskMissingErrorMessage(action: string): string {
  return `MetaMask is not installed. Install MetaMask to ${action}.`
}

export function extractWalletErrorMessage(action: string, error: unknown): string {
  return normalizeWalletError(action, error).message
}

export function extractWalletErrorKind(action: string, error: unknown): WalletErrorKind {
  return normalizeWalletError(action, error).kind
}

export function createMetaMaskMissingError(action: string): NormalizedWalletError {
  return {
    kind: 'metamask_missing',
    message: getMetaMaskMissingErrorMessage(action),
  }
}

export function isUserFriendlyCriticalWalletError(kind: WalletErrorKind): boolean {
  return kind === 'metamask_missing' || kind === 'request_rejected' || kind === 'insufficient_funds'
}

export async function fetchEthereumWalletBalance(
  address: string,
  providerOrRpcUrl: AbstractProvider | string,
  precision = DEFAULT_BALANCE_PRECISION,
): Promise<string> {
  if (!isAddress(address)) {
    throw new Error('Invalid Ethereum wallet address.')
  }

  const provider =
    typeof providerOrRpcUrl === 'string'
      ? new JsonRpcProvider(providerOrRpcUrl)
      : providerOrRpcUrl

  const balance = await provider.getBalance(address)

  return Number(formatEther(balance)).toFixed(precision)
}

export async function sendEthereumTransaction(
  provider: BrowserProvider,
  to: string,
  amountInEth: string,
): Promise<TransactionResponse> {
  const recipient = to.trim()
  const amount = amountInEth.trim()

  if (!isAddress(recipient)) {
    throw new Error('Invalid recipient wallet address.')
  }

  if (!amount) {
    throw new Error('Enter an amount in ETH.')
  }

  const value = parseEther(amount)

  if (value <= 0n) {
    throw new Error('Amount must be greater than 0 ETH.')
  }

  const signer = await provider.getSigner()

  return signer.sendTransaction({
    to: recipient,
    value,
  })
}
