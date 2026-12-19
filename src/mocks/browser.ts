import { setupWorker } from 'msw/browser'
import { handlers } from './handlers/catalog'
import { adminHandlers } from './handlers/admin'
import { adminInquiryHandlers } from './handlers/adminInquiries'
import { inquiryHandlers } from './handlers/inquiries'
import { formTemplateHandlers } from './handlers/formTemplates'
import { packageHandlers } from './handlers/packages'
import { pricingAdminHandlers } from './handlers/pricingAdmin'
import { productTemplateHandlers } from './handlers/productTemplates'
import { variantHandlers } from './handlers/variants'
import { orderHandlers } from './handlers/orders'
import { invitationHandlers } from './handlers/invitations'

export const worker = setupWorker(
  ...handlers,
  ...adminHandlers,
  ...adminInquiryHandlers,
  ...inquiryHandlers,
  ...formTemplateHandlers,
  ...packageHandlers,
  ...pricingAdminHandlers,
  ...productTemplateHandlers,
  ...variantHandlers,
  ...orderHandlers,
  ...invitationHandlers,
)
