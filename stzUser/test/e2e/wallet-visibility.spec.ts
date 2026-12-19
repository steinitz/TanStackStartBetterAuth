import { test, expect } from './utils/console-buffer'
import { createAuthenticatedUser } from './utils/testAuthUtils'
import { readE2eEnvFromProcess } from './config/e2e-env'
import { expectWalletCredits, openAccountMenu, walletBadge } from './utils/accountMenu'

const e2eEnv = readE2eEnvFromProcess()

test.describe('Wallet Visibility and Reactivity', () => {
  test('admin credit adjustments and self-ledger purge react without a reload', async ({ page }) => {
    test.setTimeout(60_000)

    const {
      email: uniqueEmail,
      userId,
    } = await createAuthenticatedUser(page, { role: 'admin', welcomeClaimed: true })
    await page.goto('/')

    // The email and the balance live inside the account menu, not the header. Opening it
    // does not remount the widget — Disclosure always renders its panel and lets the native
    // <details> hide it — so nothing below can pass by virtue of a fresh mount.
    await openAccountMenu(page)

    await expect(page.locator('p', { hasText: uniqueEmail })).toBeVisible({
      timeout: 15_000,
    })

    // Every server call a signed-in user makes costs a credit, so the home page may already have
    // spent some. The balance is read at the admin lookup below, where every call is free.
    await expect(walletBadge(page)).toContainText(/\d+ Credits/)

    // A document navigation closes the menu; every read after this one re-opens.
    await page.goto('/admin')
    await expect(page.getByRole('heading', {
      name: 'Credit administration',
    })).toBeVisible({ timeout: 15_000 })

    await page.getByLabel('Please enter a user ID').fill(userId)
    await page.getByRole('button', { name: 'Look up user' }).click()
    await expect(page.getByText(`User ID: ${userId}`)).toBeVisible()
    const before = Number(
      (await page.getByText(/Credit balance:/).innerText()).match(/(\d+) credits/)?.[1],
    )
    expect(before).toBeGreaterThan(0)
    await expectWalletCredits(page, `${before} Credits`)

    await page.locator('#admin-add-amount').fill('10')
    await page.locator('#admin-add-description').fill('E2E add adjustment')
    await page.getByRole('button', { name: 'Add credits' }).click()
    await expect(page.getByText(/Credits added:/)).toContainText(
      `${before} → ${before + 10}`,
    )
    await expectWalletCredits(page, `${before + 10} Credits`)

    await page.locator('#admin-remove-amount').fill('1')
    await page.locator('#admin-remove-description').fill('E2E remove adjustment')
    await page.getByRole('button', { name: 'Remove credits' }).click()
    await expect(page.getByText(/Credits removed:/)).toContainText(
      `${before + 10} → ${before + 9}`,
    )
    await expectWalletCredits(page, `${before + 9} Credits`)

    await expect(page.getByText(/Purge all/)).toContainText(
      '0 Stripe purchase rows',
    )
    await page.getByLabel(/Type.*purge my ledger.*to confirm/).fill(
      'purge my ledger',
    )
    await page.getByRole('button', { name: 'Purge ledger' }).click()
    await expect(page.getByText(/Cached balance is zero/)).toBeVisible()
    // Read in the closed menu, with no click. An app that shows the low-credits dialog, as
    // ChessHurdles does, opens it as the balance falls below its line, and the dialog is modal:
    // the page behind, the account menu included, takes no clicks until it is closed. The text
    // is the same widget's either way, so the read still shows the balance changed without a
    // reload. The dialog's own check is the app's, which shows it; this test is about the
    // wallet. From 2026-10-28 it closed the dialog here, which upstream's own app, showing none,
    // could never answer. Steve, 2026-12-11: "at least part of the test should only be in
    // ChessHurdles".
    // Whole, not contained: "10 Credits" contains "0 Credits".
    await expect(walletBadge(page)).toHaveText('0 Credits', { timeout: 15_000 })

    // A later ordinary wallet read legitimately creates a fresh daily grant because purge
    // removed today's evidence. The old adjustment rows stay gone. Exact, because the Credits
    // page makes no charged call.
    await page.goto('/auth/credits')
    await expectWalletCredits(page, `${e2eEnv.DAILY_GRANT_CREDITS} Credits`)
    await expect(page.getByText('Daily credit grant')).toBeVisible()
    await expect(page.getByText('E2E add adjustment')).toHaveCount(0)
    await expect(page.getByText('E2E remove adjustment')).toHaveCount(0)
  })
})
