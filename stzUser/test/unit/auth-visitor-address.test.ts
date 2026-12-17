/**
 * @vitest-environment node
 *
 * better-auth limits how often one visitor may sign in, and counts every visitor it can't tell apart
 * as one. On Netlify a visitor is known by Netlify's own header; x-forwarded-for can hold a list,
 * which better-auth won't read. So this asks our real options to tell two visitors apart.
 *
 * The options are used as they are, with the limiter not switched on here: better-auth 1.7 left it
 * off on Netlify, and this test, which did switch it on, stayed green.
 */
import { betterAuth } from 'better-auth'
import { expect, it } from 'vitest'
import { authOptions } from '~stzUser/lib/auth'

it('limits sign-in per visitor, not for everyone at once', async () => {
  const limited = betterAuth({
    ...authOptions,
    baseURL: 'http://localhost:3000',
    secret: 'a-secret-for-this-test-only-of-32-characters',
  })
  // An empty body is refused before any user is looked up, and still counts.
  const signInFrom = async (address: string) => (await limited.handler(
    new Request('http://localhost:3000/api/auth/sign-in/email', {
      method: 'POST',
      body: '{}',
      headers: {
        'content-type': 'application/json',
        'x-nf-client-connection-ip': address,
        'x-forwarded-for': `${address}, 10.0.0.1`,
      },
    }),
  )).status

  const TOO_MANY = 429
  let first = 0
  for (let tries = 0; tries < 10 && first !== TOO_MANY; tries += 1) first = await signInFrom('203.0.113.1')
  expect(first).toBe(TOO_MANY)
  expect(await signInFrom('203.0.113.2')).not.toBe(TOO_MANY)
})
