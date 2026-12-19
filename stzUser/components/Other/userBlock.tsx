import { Link, useNavigate } from '@tanstack/react-router'
import { signOut, useSession } from '~stzUser/lib/auth-client'
import { routeStrings } from "~/constants";
import { activeLinkStyle } from "~stzUtils/components/styles";
import { WalletWidget } from './WalletWidget'
import { useWallet } from '~stzUser/lib/wallet-queries'
import { Disclosure } from '~stzUtils/components/Disclosure'
import { BusySpinner } from '~stzUtils/components/BusySpinner'
import { useRef, useState } from 'react'
import type { MouseEvent } from 'react'


/*
const loggedInTextTopMarginTweak = 21

export const adjustVerticalLocationStyle = (fineAdjustment = 0) => {
  // Decommissioned tweak - messes with the whole header alignment
  return {
    marginTop: `${loggedInTextTopMarginTweak + (fineAdjustment || 0)}px`,
    marginBottom: `${loggedInTextTopMarginTweak * 2}px`,
  }
}
*/

export const navLinkStyle = {
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  display: 'flex',
  alignItems: 'center',
  color: 'var(--color-link)',
}

export const signOutTimeoutMs = 10_000

/** The signed-out visitor's icon's name, its tooltip and what a screen reader says. */
export const signedOutMenuName = 'Sign in or sign up'
const signOutFailureMessage = 'Sign-out could not be confirmed. Please try again.'

/**
 * Collapse the signed-in block — email, credits, Profile, Sign Out — behind a user icon.
 *
 * Always on, and this const is the whole affordance for changing that. The header used to
 * wrap to two lines on an iPad Mini, and measuring said spacing was not the cause: removing
 * every pixel of it bought two characters of email address. The email is the unshrinkable
 * item, so the only fix that holds for any address is to stop rendering it in the header.
 *
 * If wide screens ever want the open layout back, make this a width test — nothing else
 * changes, because both layouts are rendered from the same pieces below.
 *
 * A user icon rather than a hamburger, deliberately: a hamburger conventionally holds
 * navigation, and here the navigation is what stays visible. Play and Analysis get used
 * constantly; Sign Out approximately never.
 */
const collapseUserBlock = true

// The account icon's size, as a font size: a Font Awesome glyph is a letter, and sizes like
// one. 1.3rem, chosen by eye beside a header's info icon of the same size — Steve, 2026-10-10.
// It was a 1.4rem box around a glyph left at the inherited 1rem.
const userIconSize = '1.3rem'

// The icon's slot. 1.25em is Font Awesome's fixed width, fa-fw's, so the user icon, the wider fuel
// pump and the sign-out spinner all take the same space and the row never shifts between them;
// in em, so it follows the font size. Also what the pending state reserves. The 2px down is
// optical: a solid circle centred on a line of words looks high — Steve, 2026-10-10.
const userIconSlotStyle = {
  fontSize: userIconSize,
  width: '1.25em',
  display: 'inline-flex',
  justifyContent: 'center',
  transform: 'translateY(2px)',
} as const

/**
 * How the menu panel lays its items out. A column, because a 408px row cannot fit a
 * phone: right-anchored at an iPhone XS width it ran off the left edge and ate half
 * the email address. A column is also what a menu conventionally looks like.
 *
 * Kept as a switch because the row is a perfectly good desktop panel and Steve may
 * want it back there. Worth knowing before reaching for it: if desktop ever stops
 * collapsing at all, it gets the row in the header anyway, which may be the thing
 * actually wanted.
 */
const menuDirection: 'column' | 'row' = 'column'

/**
 * The panel under either icon, the account's or the signed-out visitor's: anchored at the icon's
 * trailing edge, its items laid out in `direction`.
 */
const menuPanelStyle = (direction: 'column' | 'row') => ({
  // Anchored to the trailing edge, not the leading one. The control sits at the
  // right of the header, so a panel opening leftward from it would run off the
  // page — this is the one place Disclosure's left: 0 default is wrong.
  left: 'auto',
  right: 0,
  display: 'flex',
  flexDirection: direction,
  alignItems: direction === 'column' ? 'flex-start' : 'center',
  gap: '0.75rem',
  // A ceiling, so the panel cannot overflow at ANY width rather than at the
  // ones we happened to test. The play panel carries the same guard for the
  // mirror-image reason — it is pinned to left: 0, so a long item runs off the
  // right. This one is pinned right and ran off the left.
  maxWidth: '90vw',
  // An email address is one long unbreakable token, and the panel is narrow on
  // a phone. HelpDisclosure does exactly this, for exactly this case. Both
  // properties inherit, so the <p> inside is covered without touching it.
  whiteSpace: 'normal',
  overflowWrap: 'break-word',
  padding: '1rem',
  borderRadius: 'var(--border-radius)',
  border: '1px solid var(--color-bg-secondary)',
  backgroundColor: 'var(--color-bg)',
}) as const

type UserBlockProps = {
  /**
   * The balance below which the user is warned: the account icon becomes a fuel pump in the warning
   * orange, and the credits readout in its menu turns the same orange. The app's number, since
   * only the app knows what its things cost; left out, nothing warns.
   *
   * On the icon rather than a line under the header, whose spacing is finely tuned and would
   * jump — Steve, 2026-09-30. The icon's box is fixed, so the swap moves nothing.
   */
  lowCreditsWarning?: number
}

export function UserBlock({ lowCreditsWarning }: UserBlockProps = {}) {
  const navigate = useNavigate()
  const { data: session, isPending } = useSession()
  const { wallet } = useWallet()
  const isRunningLow =
    lowCreditsWarning !== undefined && wallet != null && wallet.credits < lowCreditsWarning

  // Two pieces for one idea, and the ref is the load-bearing half. React hands each click
  // handler the state from its own render, so a second click in the same tick still sees
  // `isSigningOut` as false and fires a second request — the unit test dispatches three
  // clicks and watches exactly that. The ref is read and written synchronously, so it is
  // the guard; the state exists only to redraw.
  const signOutInFlight = useRef(false)
  const [isSigningOut, setIsSigningOut] = useState(false)

  const handleSignOut = async (event: MouseEvent<HTMLAnchorElement>) => {
    // This remains a Link to preserve the long-settled shared-header layout, but
    // its navigation must not outrun the request that makes that destination true.
    event.preventDefault()

    if (signOutInFlight.current) return
    signOutInFlight.current = true
    setIsSigningOut(true)

    try {
      const { error } = await signOut({
        fetchOptions: {
          timeout: signOutTimeoutMs,
        },
      })

      if (error) {
        console.error('Sign-out failed:', error)
        alert(signOutFailureMessage)
        return
      }

      navigate({ to: routeStrings.signin })
    } catch (error) {
      // Better Auth normally returns failures as { error }; retain this boundary
      // for an unexpected rejection, including an aborted or failed network request.
      console.error('Sign-out failed:', error)
      alert(signOutFailureMessage)
    } finally {
      // Cleared on every path, success included. On success this component is about to be
      // replaced by the signed-out header anyway; on either failure the user is still here
      // and must be able to try again.
      signOutInFlight.current = false
      setIsSigningOut(false)
    }
  }

  const containerStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    // The 260px reserve belongs to the open layout only. Collapsed, it would hold the
    // header exactly as wide as before and the menu would save nothing — the reserve
    // IS the width being reclaimed.
    minWidth: collapseUserBlock ? undefined : '260px',
    justifyContent: 'flex-end',
  } as const

  if (isPending) {
    return (
      <div style={containerStyle}>
        {collapseUserBlock ? (
          // Reserve exactly what is about to arrive, so the header cannot jump as the
          // session resolves. The open layout reserves a full-width bar for the same
          // reason; collapsed, the thing arriving is one icon.
          <span style={userIconSlotStyle} />
        ) : (
          <div style={{
            width: '100%',
            height: '24px',
            backgroundColor: 'var(--color-text)',
            borderRadius: 'var(--border-radius)',
            opacity: 0.1
          }} />
        )}
      </div>
    )
  }

  // Signed out, everything the signed-in block holds is either meaningless or
  // invisible: the email is undefined, the wallet returns null, and Profile leads to
  // a page that can only offer you a sign-in form. So the visitor gets an icon of their
  // own, a user struck through, whose panel holds Sign In and Sign Up.
  //
  // An icon, though this once held that hiding Sign In behind one was a poor trade for a
  // link this narrow. Steve, 2026-11-08: on an iPhone Xs the words Sign In were what kept an
  // app's header from holding one more link — ChessHurdles' Games — and the app asks a
  // visitor to sign up in its own words, elsewhere, so the header need not. The two icons
  // take the same slot, so signing in moves nothing in the row.
  if (!session?.user) {
    return (
      <div style={containerStyle}>
        <Disclosure
          summary={
            <span style={{ ...userIconSlotStyle, color: 'var(--color-link)' }}>
              <i className="fa-solid fa-user-slash" />
            </span>
          }
          title={signedOutMenuName}
          showClose={false}
          // Both items navigate; see the account panel's note below.
          closeOnPanelClick
          panelStyle={menuPanelStyle(menuDirection)}
        >
          <Link
            to={routeStrings.signin}
            style={navLinkStyle}
            activeProps={{
              style: { ...navLinkStyle, ...activeLinkStyle }
            }}
          >
            Sign In
          </Link>
          <Link
            to={routeStrings.signup}
            style={navLinkStyle}
            activeProps={{
              style: { ...navLinkStyle, ...activeLinkStyle }
            }}
          >
            Sign Up
          </Link>
        </Disclosure>
      </div>
    )
  }

  // How the signed-in pieces stack. In the header they are always a row — that is what
  // a header is. Only the menu gets a say, so this reads menuDirection through the
  // collapse switch rather than using it directly.
  const blockDirection = collapseUserBlock ? menuDirection : 'row'

  // Spacing that exists only to separate items along a row. In a column the panel's own
  // gap does that job, and a trailing margin would just make the panel wider than its
  // content — which is the width we are trying to keep down on a phone.
  const rowSpacing = blockDirection === 'row' ? '1rem' : 0

  // Rendered either straight into the header or into the menu panel, unchanged. That
  // is what keeps the open layout resurrectable: there is one copy of these pieces,
  // not a header version and a menu version drifting apart.
  const signedInBlock = (
          <>
            {/* Credits lead, so a new player's first line is the Free Credits invitation. The
                email closes the list, under Sign Out, where it reads as "signed in as". At the
                top it belongs inside an identity block like Chrome's, with an avatar and a name;
                a bare address there only shouted over the credits — Steve, 2026-12-19. Email
                and credits were once a pair, from the header's open layout; in a menu that
                grouping meant nothing. */}
            <WalletWidget warn={isRunningLow} style={{
              whiteSpace: 'nowrap',
              marginRight: rowSpacing,
            }} />
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <Link
                style={{ ...navLinkStyle, marginRight: rowSpacing }}
                to={'/auth/profile'}
                activeProps={{
                  style: { ...navLinkStyle, ...activeLinkStyle, marginRight: rowSpacing }
                }}
              >
                Profile
              </Link>
            </div>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <Link
                onClick={handleSignOut}
                style={{ ...navLinkStyle, marginRight: rowSpacing }}
                to={routeStrings.signin}
              >
                Sign Out
              </Link>
            </div>
            {/* The page's own weight and text color. A thin, faded email read as gray — Steve,
                2026-12-19. */}
            <p style={{ margin: 0 }}>
              {session.user.email}
            </p>
          </>
  )

  if (!collapseUserBlock) {
    return <div style={containerStyle}>{signedInBlock}</div>
  }

  return (
    <div style={containerStyle}>
      <Disclosure
        summary={
          // The box belongs to the wrapper, not to what it holds, so the icon and the
          // spinner cannot disagree about the width and the header cannot shift as one
          // replaces the other.
          //
          // The spinner goes HERE rather than on the Sign Out row, and that is the whole
          // decision in this control. The panel carries `closeOnPanelClick`, so the row is
          // gone the instant it is pressed; a spinner on it would replace something the
          // user can no longer see. This trigger is where their eye returns.
          <span
            style={{
              ...userIconSlotStyle,
              color: isRunningLow ? 'var(--color-warning)' : 'var(--color-link)',
            }}
          >
            {isSigningOut
              ? <BusySpinner size={userIconSize} label="Signing out" />
              : isRunningLow
                // Its own title, for the hover. The trigger keeps its name, Account, which is
                // how a screen reader and the tests find it whatever the balance.
                ? <i className="fa-solid fa-gas-pump" title="Running low on credits" />
                : <i className="fa-solid fa-user" />}
          </span>
        }
        title="Account"
        // No Close: picking something or clicking away already dismisses this, and a
        // button would be a fifth thing to read in a list of four.
        showClose={false}
        // What makes the first half of that sentence true. Every item here navigates, and
        // client-side routing does not remount this header — so without it the panel
        // followed you to the page you had just chosen, and its backdrop then ate your
        // next tap. Measured, not guessed: a probe drove the real app and found the
        // details still open on /auth/profile with the backdrop still in the DOM.
        closeOnPanelClick
        panelStyle={menuPanelStyle(blockDirection)}
      >
        {signedInBlock}
      </Disclosure>
    </div>
  )
}
