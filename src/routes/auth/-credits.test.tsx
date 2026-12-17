import { render } from '@testing-library/react'
import type { ComponentType, ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { useSession, useWallet, useTransactions, search, returnHandlerMounted } = vi.hoisted(() => ({
  useSession: vi.fn(),
  useWallet: vi.fn(),
  useTransactions: vi.fn(),
  search: { current: {} as { stripe_return?: '1' } },
  returnHandlerMounted: vi.fn(),
}))

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (config: { component: ComponentType }) => ({
    options: config,
    useSearch: () => search.current,
  }),
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
  useNavigate: () => vi.fn(),
}))
vi.mock('~stzUser/lib/auth-client', () => ({ useSession }))
vi.mock('~stzUser/lib/useGoBack', () => ({ useGoBack: () => vi.fn() }))
vi.mock('~stzUser/lib/wallet-queries', () => ({ useWallet, useTransactions }))
vi.mock('~stzUser/lib/wallet', () => ({ claimWelcomeGrant: vi.fn(), requestBankTransfer: vi.fn() }))
vi.mock('~stzUser/components/stripe/PaymentForm', () => ({
  PaymentForm: () => <p>Card form</p>,
  StripeReturnHandler: () => {
    returnHandlerMounted()
    return <p>Back from the bank</p>
  },
}))
vi.mock('~stzUser/lib/env', async (original) => {
  const actual = await original<typeof import('~stzUser/lib/env')>()
  return { ...actual, clientEnv: { ...actual.clientEnv, IS_STRIPE_ENABLED: true } }
})

import { Route } from './credits'

const Component = Route.options.component as ComponentType

const signIn = /Please sign in/
const ghost = (view: ReturnType<typeof render>) => view.container.querySelector('.ghost')
const unread = { wallet: null, refreshWallet: vi.fn(), isFetching: false }
const noLedgerYet = { transactions: undefined, isPending: true, isError: false, isFetching: false }

describe('/auth/credits', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    search.current = {}
    useSession.mockReturnValue({ data: { user: { id: 'user-1', name: 'Player' } }, isPending: false })
    useWallet.mockReturnValue({ ...unread, wallet: { credits: 10, welcomeClaimed: true } })
    useTransactions.mockReturnValue({ ...noLedgerYet, transactions: [], isPending: false })
  })

  it('draws the page around a ghost ledger while the session is unknown, and asks nobody to sign in', () => {
    useSession.mockReturnValue({ data: null, isPending: true })
    useWallet.mockReturnValue(unread)
    useTransactions.mockReturnValue(noLedgerYet)

    const view = render(<Component />)

    expect(view.queryByText(signIn)).not.toBeInTheDocument()
    expect(ghost(view)).toBeInTheDocument()
    expect(view.getByText('Loading the ledger')).toBeInTheDocument()
  })

  it('asks a visitor known to be signed out to sign in', () => {
    useSession.mockReturnValue({ data: null, isPending: false })
    useWallet.mockReturnValue(unread)
    useTransactions.mockReturnValue(noLedgerYet)

    const view = render(<Component />)

    expect(view.getByText(signIn)).toBeInTheDocument()
    expect(ghost(view)).not.toBeInTheDocument()
  })

  it('says it is working while a ledger already on screen is refreshed', () => {
    useWallet.mockReturnValue({ ...unread, wallet: { credits: 10, welcomeClaimed: true }, isFetching: true })

    const view = render(<Component />)

    expect(view.getByText('Loading the ledger')).toBeInTheDocument()
    expect(ghost(view)).not.toBeInTheDocument()
  })

  it('offers the welcome grant only once it is known to be unclaimed', () => {
    useWallet.mockReturnValue(unread)
    const view = render(<Component />)
    const claim = () => view.getByRole('button', { name: /Welcome Grant/ })
    expect(claim()).toBeDisabled()

    useWallet.mockReturnValue({ ...unread, wallet: { credits: 10, welcomeClaimed: false } })
    view.rerender(<Component />)
    expect(claim()).toBeEnabled()
  })

  it('waits for the session before finishing a payment that went through the bank', () => {
    search.current = { stripe_return: '1' }
    useSession.mockReturnValue({ data: null, isPending: true })

    const view = render(<Component />)
    expect(returnHandlerMounted).not.toHaveBeenCalled()

    useSession.mockReturnValue({ data: { user: { id: 'user-1', name: 'Player' } }, isPending: false })
    view.rerender(<Component />)
    expect(returnHandlerMounted).toHaveBeenCalled()
  })
})
