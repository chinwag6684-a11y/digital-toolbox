import { setupServer } from 'msw/node'
import { handlers } from './handlers/catalog'
import { adminHandlers, resetAdminMockStore } from './handlers/admin'
import { adminInquiryHandlers } from './handlers/adminInquiries'
import { inquiryHandlers } from './handlers/inquiries'
import { formTemplateHandlers, resetFormTemplateMockStore } from './handlers/formTemplates'
import { packageHandlers, resetPackageMockStore } from './handlers/packages'
import { pricingAdminHandlers, resetPricingMockStore } from './handlers/pricingAdmin'
import { productTemplateHandlers, resetProductTemplateMockStore } from './handlers/productTemplates'
import { variantHandlers, resetVariantMockStore } from './handlers/variants'
import { orderHandlers } from './handlers/orders'
import { invitationHandlers } from './handlers/invitations'
import { resetInquiryMockStore } from './inquiryStore'
import { resetGenericOrderMockStore } from './genericOrderStore'
import { resetOrderMockStore } from './orderStore'
import { resetInvitationMockStore } from './invitationStore'

export const server = setupServer(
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

export function resetMocks(): void {
  resetAdminMockStore()
  resetInquiryMockStore()
  resetFormTemplateMockStore()
  resetPackageMockStore()
  resetPricingMockStore()
  resetProductTemplateMockStore()
  resetVariantMockStore()
  resetOrderMockStore()
  resetGenericOrderMockStore()
  resetInvitationMockStore()
  server.resetHandlers()
}
