import type { WalletTransaction } from '~stzUser/lib/wallet'
import { Ghost } from '~stzUtils/components/Ghost'
import { TableViewport } from '~stzUtils/components/TableViewport'

type TransactionLedgerProps = {
  transactions: WalletTransaction[] | undefined
  isPending: boolean
  isError: boolean
  /**
   * The app's own word for a type in the Type column, where it has one: ChessHurdles calls a
   * charge "Training". A type left out shows its stored name in words.
   */
  typeNames?: Partial<Record<WalletTransaction['type'], string>>
}

// The ledger's ghost is drawn with these. The words are only for their length, and deliberately not a
// real entry's, so a test that looks for one can't find it here. Ten fill the ledger's box.
const STAND_INS: WalletTransaction[] = Array.from({ length: 10 }, (_, index) => ({
  id: `stand-in-${index}`,
  user_id: '',
  type: index % 3 === 1 ? 'purchase' : 'daily_grant',
  amount: 100,
  description: index % 3 === 1 ? 'Words of one length' : 'Others, not as long',
  created_at: '2026-12-17T12:00:00.000Z',
  stripe_payment_intent_id: null,
}))

export function TransactionLedger({
  transactions,
  isPending,
  isError,
  typeNames,
}: TransactionLedgerProps) {
  if (isPending) {
    return <Ghost><LedgerTable transactions={STAND_INS} typeNames={typeNames} /></Ghost>
  }

  if (isError) {
    return <p>Credit information could not be refreshed. Please try again.</p>
  }

  if (!transactions?.length) return <p>No transactions found.</p>

  return <LedgerTable transactions={transactions} typeNames={typeNames} />
}

function LedgerTable({ transactions, typeNames }: {
  transactions: WalletTransaction[]
  typeNames: TransactionLedgerProps['typeNames']
}) {
  // Scrolls inside its own box rather than growing the page: a ledger gains a row for every
  // charge — Steve, 2026-10-06. 27rem is the height ChessHurdles' game lists scroll at.
  return (
    <div style={{ maxHeight: '27rem', overflowY: 'auto' }}>
      <TableViewport>
        <table style={{
          borderCollapse: 'collapse',
          boxSizing: 'border-box',
          whiteSpace: 'normal',
          width: '100%',
        }}>
          <thead>
            <tr style={{ borderBottom: '2px solid var(--color-bg-secondary)' }}>
              <th style={{ textAlign: 'left', padding: '0.5rem' }}>Date</th>
              <th style={{ textAlign: 'left', padding: '0.5rem' }}>Type</th>
              <th style={{ textAlign: 'right', padding: '0.5rem' }}>Amount</th>
              <th style={{ textAlign: 'left', padding: '0.5rem' }}>Description</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((transaction) => (
              <tr key={transaction.id} style={{ borderBottom: '1px solid var(--color-bg-secondary)' }}>
                {/* The ghost is drawn on the server first, whose date may be written another way. */}
                <td style={{ padding: '0.5rem' }} suppressHydrationWarning>
                  {new Date(transaction.created_at).toLocaleDateString()}
                </td>
                <td style={{ padding: '0.5rem', textAlign: 'left', textTransform: 'capitalize' }}>
                  {typeNames?.[transaction.type] ?? transaction.type.replace(/_/g, ' ')}
                </td>
                <td style={{
                  padding: '0.5rem',
                  textAlign: 'right',
                  color: transaction.amount > 0 ? 'var(--color-success)' : 'inherit'
                }}>
                  {transaction.amount > 0 ? `+${transaction.amount}` : transaction.amount}
                </td>
                <td style={{ overflowWrap: 'break-word', padding: '0.5rem', textAlign: 'left' }}>
                  {transaction.description}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableViewport>
    </div>
  )
}
