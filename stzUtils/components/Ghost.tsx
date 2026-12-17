import type { ReactNode } from 'react'

/**
 * A table's ghost: the table itself with stand-in rows, its words hidden and a bar over each. Show it
 * while the real rows are on their way.
 *
 * Being the same table, it has the real one's columns, wrapping and stripes at every width, and
 * still has them when the table changes. The caller gives a few stand-in rows, in words about as long
 * as the real ones, and says when it is waiting. The motion that says "working" is `BusySpinner`'s,
 * beside the table's heading.
 *
 * The bars are `.ghost` in public/styles.css, which each app has its own copy of. `inert` keeps the
 * stand-ins from being clicked, selected, found in the page, or read out as if they were real.
 */
export function Ghost({ children }: { children: ReactNode }) {
  return <div className="ghost" inert>{children}</div>
}
