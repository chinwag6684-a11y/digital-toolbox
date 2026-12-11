import { setupServer } from 'msw/node'
import { handlers } from './handlers/catalog'
import { adminHandlers, resetAdminMockStore } from './handlers/admin'
import { adminInquiryHandlers } from './handlers/adminInquiries'
import { inquiryHandlers } from './handlers/inquiries'
import { resetInquiryMockStore } from './inquiryStore'

export const server = setupServer(
  ...handlers,
  ...adminHandlers,
  ...adminInquiryHandlers,
  ...inquiryHandlers,
)

export function resetMocks(): void {
  resetAdminMockStore()
  resetInquiryMockStore()
  server.resetHandlers()
}
