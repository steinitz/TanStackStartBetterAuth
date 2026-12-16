import { test, expect } from '~stzUser/test/e2e/utils/console-buffer'
import { APP_STARTED_FLAG } from '~stzUser/lib/entry-load-guard'

test.use({ ignoreHTTPSErrors: true })

/**
 * A tab from before a deploy asks for an entry file the deploy removed, and stayed blank: Steve's
 * stale tab, 2026-11-03. The cause is faked as it happens, the entry file answering 404 until the
 * reload, which brings a page naming the new one. Every request before the reload is refused, since a
 * page can ask twice, once to preload and once to run. See planning doc pd-3e5lmh.
 */
test("a page whose entry file is gone reloads itself and starts", async ({ page }) => {
  // The build chooses the entry's name, so the page says which file it is.
  await page.goto('/')
  const entry = await page.locator('script[type="module"][src]').getAttribute('src')

  let loads = 0
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) loads += 1
  })
  await page.route(`**${entry}`, async (route) => {
    if (loads <= 1) await route.fulfill({ status: 404, body: '' })
    else await route.continue()
  })

  await page.goto('/')

  await expect.poll(() => loads, { timeout: 20_000 }).toBe(2)
  await expect.poll(
    () => page.evaluate((flag) => (window as unknown as Record<string, unknown>)[flag] === true, APP_STARTED_FLAG),
    { timeout: 20_000 },
  ).toBe(true)
})
