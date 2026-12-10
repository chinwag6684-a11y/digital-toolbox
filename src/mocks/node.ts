import { setupServer } from 'msw/node'
import { handlers } from './handlers/catalog'
import { adminHandlers, resetAdminMockStore } from './handlers/admin'

export const server = setupServer(...handlers, ...adminHandlers)

export function resetMocks(): void {
  resetAdminMockStore()
  server.resetHandlers()
}
