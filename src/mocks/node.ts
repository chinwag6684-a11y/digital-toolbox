import { setupServer } from 'msw/node'
import { handlers } from './handlers/catalog'
import { adminHandlers, resetAdminMockStore } from './handlers/admin'
import { inquiryHandlers, resetInquiryMockStore } from './handlers/inquiries'

export const server = setupServer(...handlers, ...adminHandlers, ...inquiryHandlers)

export function resetMocks(): void {
  resetAdminMockStore()
  resetInquiryMockStore()
  server.resetHandlers()
}
