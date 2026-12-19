import type { CSSProperties } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useWallet } from '~stzUser/lib/wallet-queries'

// Until the welcome grant is claimed, the readout is an invitation rather than a number, and selecting
// it opens the Credits page, where the claim is. Steve, 2026-12-08: "maybe it's good to acclimatize
// them to the friendly payment page". See planning doc pd-c8r2wn.
export const FREE_CREDITS = 'Free Credits'

// warn: the user is running low, so the readout wears the warning orange. See UserBlock's
// lowCreditsWarning, which decides it.
export function WalletWidget({ style = {}, warn = false }: { style?: CSSProperties; warn?: boolean }) {
  const { wallet } = useWallet()
  const navigate = useNavigate()

  if (!wallet) return null

  return (
    <span
      title="View Transaction History"
      onClick={() => navigate({ to: '/auth/credits' })}
      style={{
        padding: '0.2rem 0.6rem',
        border: '1px solid var(--color-bg-secondary)',
        borderRadius: 'var(--border-radius)',
        fontSize: '0.85rem',
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        color: warn ? 'var(--color-warning)' : undefined,
        ...style
      }}
    >
      <i className="fa-solid fa-wallet" style={{ marginRight: '0.5rem', opacity: 0.7 }}></i>
      {wallet.welcomeClaimed ? `${wallet.credits} Credits` : FREE_CREDITS}
    </span>
  )
}
