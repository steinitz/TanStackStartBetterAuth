import { test, expect } from './utils/console-buffer'
import { createAuthenticatedUser } from './utils/testAuthUtils'

/**
 * Another website can send a signed-in user's browser to a server function's address, by a link, and
 * the session cookie goes with it. The app's `src/start.ts` refuses such a call by what the browser
 * says about where it came from. The call is a real one the page made, sent again with only that
 * changed, so the refusal can have no other cause.
 */
test('a server function refuses a call from another website', async ({ page }) => {
  await createAuthenticatedUser(page)

  const walletRead = page.waitForRequest(
    (request) => request.url().includes('/_serverFn/') && request.method() === 'GET',
  )
  await page.goto('/auth/credits')
  const call = await walletRead
  const headers = await call.allHeaders()
  const sendAgainFrom = (site: string) =>
    page.request.get(call.url(), { headers: { ...headers, 'sec-fetch-site': site } })

  expect((await sendAgainFrom('same-origin')).status()).toBe(200)
  expect((await sendAgainFrom('cross-site')).status()).toBe(403)
})
