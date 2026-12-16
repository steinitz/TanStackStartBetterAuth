// The app's start instance. Its global function middleware wraps every server function, including
// the ones a loader calls directly during server rendering.
//
// This app charges for nothing, so its price table is empty and every call is free. An app built
// on this one fills the table with its own events — see the middleware's own comment.
import { createCsrfMiddleware, createStart } from '@tanstack/react-start'
import { createServerCallCharge } from '~stzUser/lib/server-call-charge'
import { createAppUpdateCheck } from '~stzUser/lib/app-update-middleware'

export const startInstance = createStart(() => ({
  // Refuses a server function call that another website sent the browser to, since the session
  // cookie goes with a link. Start does this by default only for an app without this file.
  requestMiddleware: [
    createCsrfMiddleware({ filter: ({ handlerType }) => handlerType === 'serverFn' }),
  ],
  // The update check first, so it wraps the charge and sees its failures too.
  functionMiddleware: [createAppUpdateCheck(), createServerCallCharge([])],
}))
