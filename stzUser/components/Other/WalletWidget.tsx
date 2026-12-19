import type { CSSProperties } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useWallet } from '~stzUser/lib/wallet-queries'

// Until the welcome grant is claimed, the readout is an invitation rather than a number, and selecting
// it opens the Credits page, where the claim is. Steve, 2026-12-08: "maybe it's good to acclimatize
// them to the friendly payment page". See planning doc pd-c8r2wn.
export const FREE_CREDITS = 'Free Credits'

// warn: the user is running low, so the readout wears the warning orange, its border too, so the
// warning reads as one thing. See UserBlock's lowCreditsWarning, which decides it.
//
// Otherwise the border is the link blue at 2px, as mvp.css draws its own buttons. The faint
// one before it barely showed, so the eye aligned the text instead of the box, and the text
// looked indented against Profile and Sign Out — Steve, 2026-12-19.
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
        border: `2px solid ${warn ? 'var(--color-warning)' : 'var(--color-link)'}`,
        borderRadius: 'var(--border-radius)',
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        color: warn ? 'var(--color-warning)' : undefined,
        ...style
      }}
    >
      {wallet.welcomeClaimed ? `${wallet.credits} Credits` : FREE_CREDITS}
    </span>
  )
}
