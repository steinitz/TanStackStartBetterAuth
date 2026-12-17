// src/lib/auth.ts
import { betterAuth, type BetterAuthOptions } from "better-auth"
import { tanstackStartCookies } from "better-auth/tanstack-start"
import { admin, testUtils } from "better-auth/plugins"
import { createAccessControl } from "better-auth/plugins/access"
import { adminAc } from "better-auth/plugins/admin/access"
import { oneTimeToken } from "better-auth/plugins/one-time-token"
import nodemailer from "nodemailer"
import { transportOptions, sendEmail } from "~stzUser/lib/mail.server"
import { routeStrings } from "~/constants"
import { libsqlClient, db } from "./database"
import { minPasswordLength } from "./password-validation"
import { verifyTurnstileToken } from "~stzUser/lib/turnstile.server"
import { APIError } from "better-auth/api"
import { adminUserIds, firstUserIsAdmin } from './admin-config.server'
import { createFirstUserAdminHook } from './admin-bootstrap.server'

// import { getEnvVar } from "./env"

const from = process.env.SMTP_FROM_ADDRESS

// new email address verification text
const verifyEmailSubject = 'Verify your email address'
const verifyEmailInstructions = 'Click the link below to verify your email address' // signup
const verifyEmailLinkText = 'Confirm Email Address' // signup

// change email address verification text
const verifyChangeEmailSubject = 'Verify your new email address'
const verifyChangeEmailInstructions = 'Click the link below to verify your new email address' // email change
const verifyChangeEmailLinkText = 'Confirm New Email Address'

// password Reset text
const passwordResetSubject = 'Reset your password'
const passwordResetLinkText = 'Click the link to reset your password: '

export { passwordResetSubject }

// Create email transport that automatically handles test vs production environments
let emailTransport: any = null

async function getEmailTransport() {
  if (!emailTransport) {
    emailTransport = nodemailer.createTransport(transportOptions!)
  }
  return emailTransport
}

let _auth: any = null

export const authOptions: BetterAuthOptions = {
  trustedOrigins: [
    // Localhost floor — always trusted for local dev. Machine- and deploy-specific
    // origins are deliberately NOT hardcoded here: a developer's LAN IP (for an iPad
    // hitting the Mac dev server, on whatever port) belongs in
    // BETTER_AUTH_ADDITIONAL_TRUSTED_ORIGINS in .env.development, and every *deployed*
    // origin is auto-trusted by better-auth via BETTER_AUTH_URL. That keeps this
    // reusable module free of one person's network address and one site's hostname.
    "http://localhost:3000",
    "https://localhost:3000",
    // Optional dev/test/preview extras: the test port (.env.e2e), a LAN IP
    // (.env.development). Additive to the floor above, so unset is fine.
    ...(process.env.BETTER_AUTH_ADDITIONAL_TRUSTED_ORIGINS?.split(',').map(s => s.trim()) ?? []),
  ],
  database: {
    db: db,
    type: "sqlite",
  },
  advanced: {
    ipAddress: {
      // How better-auth tells visitors apart for its rate limits. Netlify sets this header. The
      // default, x-forwarded-for, can hold a list, which better-auth 1.7 won't trust, and it counts
      // every visitor it can't place as one: three sign-ins per ten seconds for the whole site.
      ipAddressHeaders: ['x-nf-client-connection-ip'],
    },
  },
  // On unless we say otherwise, rather than left to better-auth, which limits only when NODE_ENV is
  // production: 1.7 asks that as the server runs, and Netlify's functions leave NODE_ENV unset. Off
  // for E2E, which has no Netlify in front of it, so every test would count as that one visitor.
  rateLimit: { enabled: process.env.PLAYWRIGHT_RUNNING !== 'true' },
  logger: {
    level: 'debug',
    log: (level, message, ...args) => {
      console.log(`[Better Auth ${level.toUpperCase()}]`, message, ...args);
    },
  },
  user: {
    changeEmail: {
      enabled: true,
      sendChangeEmailConfirmation: async (
        { user, newEmail, url }
      ) => {
        console.log('🔧 sendChangeEmailVerification called:', { user: user.email, newEmail, url });
        console.log('🔧 DEBUG: This function should send email to NEW address:', newEmail);
        // Send verification email to the NEW email address for email changes
        await sendEmail({
            to: newEmail, // Send to the new email address, not the old one
            from: from || 'test@example.com',
            subject: verifyChangeEmailSubject /* + ' - sendChangeEmailVerification' */,
            text: `${verifyChangeEmailInstructions} ${newEmail} 

          ${verifyChangeEmailLinkText}
          ${url}`,
            html: `<p>${verifyChangeEmailInstructions} ${newEmail}</p>
          <br />
          <a href=${url}>${verifyChangeEmailLinkText}</a>`,
          })
      }
    },
    deleteUser: {
      enabled: true
    }
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength,
    sendResetPassword: async (
      { user, url }
    ) => {
      console.log('🔄 sendResetPassword called for user:', user.email);
      console.log('🔄 Current time:', new Date().toISOString());

      await sendEmail({
          to: user.email,
          from: from || 'test@example.com',
          subject: passwordResetSubject,
          text: `${passwordResetLinkText}${url}`,
          html: `<a href="${url}">${passwordResetLinkText}</a>`,
        })
    },
    onPasswordReset: async ({ user }, request) => {
      console.log('✅ Password reset completed for user:', user.email);
      console.log('✅ Current time:', new Date().toISOString());
    },
  },
  emailVerification: {
    // Fixed in better-auth 1.6: sendChangeEmailVerification renamed to sendChangeEmailConfirmation,
    // separating email-change confirmation from signup verification (was issue #2538)
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({
      user,
      url,
    },
      request
    ) => {
      // Email verification data is available here:
      // - user: contains email and id
      // - url: the verification URL
      // - text/html: the email content

      // only send the email if it's not a change email request
      // An email change is known by where its link returns to, which Profile sets to the profile page.
      // Read it as a parameter: better-auth 1.7 encodes it, so the plain path isn't in the url's text.
      console.log('🔍 DEBUG: request.url =', request?.url);
      console.log('🔍 DEBUG: routeStrings.profile =', routeStrings.profile);
      const callbackURL = request && new URL(request.url).searchParams.get('callbackURL')
      const isEmailChange = callbackURL?.includes(routeStrings.profile)
      console.log('🔍 DEBUG: isEmailChange =', isEmailChange);
      if (!isEmailChange) {
        console.log('📧 sendVerificationEmail: sending signup verification email to', user.email);

        await sendEmail({
            to: user.email,
            from: from || 'test@example.com',
            subject: verifyEmailSubject /* + ' - sendVerificationEmail' */,
            text: `${verifyEmailInstructions}

${verifyEmailLinkText}
${url}`,
            html: `<p>${verifyEmailInstructions}</p>
          <br />
          <a href="${url}">${verifyEmailLinkText}</a>`,
          })
      }
      else {
        console.log('🚫 sendVerificationEmail: skipping old-email verification for change-email flow.  Calling verifyEmail directly, maybe for no good reason');

        // Experiment - get the token and verify the email address old email address.
        // I may have observed the changed email address not being verified but now i'm not sure. 
        // The following uses server-side auth.api.verifyEmail instead of client-side verifyEmail
        const temp = new URL(url)
        const searchParams = new URLSearchParams(temp.search)
        const token = searchParams.get("token") ?? ""
        if (_auth) {
          await _auth.api.verifyEmail({
            query: {
              token
            }
          })
        }
      }
    },
  },
  databaseHooks: {
    user: {
      create: {
        // Better Auth awaits this after-create hook before the sign-up request returns.
        // With required email verification, the persisted role therefore exists before
        // the user's first session can be issued.
        after: createFirstUserAdminHook(firstUserIsAdmin),
      },
    },
  },
  // session: {
  //   expiresIn: 60 * 60 * 24 * 7, // 7 days
  //   updateAge: 60 * 60 * 24, // 1 day (how often the session expiration is updated)
  // },
  hooks: {
    before: async (context) => {
      // Better Auth paths are relative to the auth base path (usually /api/auth)
      // but the context.request URL might vary depending on how it's called.
      if (context.request?.url.includes("/sign-up/email")) {
        const token = context.request.headers.get("x-turnstile-token");
        if (!token) {
          throw new APIError("BAD_REQUEST", {
            message: "Anti-bot verification required",
          });
        }
        const isValid = await verifyTurnstileToken(token);
        if (!isValid) {
          throw new APIError("BAD_REQUEST", {
            message: "Anti-bot verification failed",
          });
        }
      }
      return { context };
    },
  },
  plugins: [
    admin({
      adminUserIds: [...adminUserIds],
      // Better Auth v1.x Bridge: New signups default to "user". 
      // This Access Control (AC) mapping tells the plugin that any user with the 
      // database role 'admin' should inherit all standard administrative permissions.
      // Without this, the 'admin' column in the DB is just a string without plugin power.
      ac: createAccessControl({
        ...adminAc.statements
      })
    }), // Admin plugin for user management
    oneTimeToken(), // One-time token plugin for email verification testing
    // Test utilities: programmatic user creation and login for E2E tests.
    // Gated on PLAYWRIGHT_RUNNING so it is never active in production.
    ...(process.env.PLAYWRIGHT_RUNNING === 'true' ? [testUtils()] : []),
    tanstackStartCookies() // This plugin handles cookie setting for TanStack Start.  Leave it as the last plugin.
  ],
}

export const auth = betterAuth(authOptions)
_auth = auth
