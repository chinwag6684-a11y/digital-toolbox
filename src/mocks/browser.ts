import { setupWorker } from 'msw/browser'
import { handlers } from './handlers/catalog'
import { adminHandlers } from './handlers/admin'
import { adminInquiryHandlers } from './handlers/adminInquiries'
import { inquiryHandlers } from './handlers/inquiries'

export const worker = setupWorker(
  ...handlers,
  ...adminHandlers,
  ...adminInquiryHandlers,
  ...inquiryHandlers,
)
