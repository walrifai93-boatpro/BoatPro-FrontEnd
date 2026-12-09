import React from 'react'
import { TicketPercent } from 'lucide-react'
import { MaintHeader } from '../maintUi'
import { PageWrap } from './_shared'
import { CouponManager } from '../../components/CouponManager'
import { ownCouponsAdapter } from '../../shared/couponAdapters'
import { translatePortalText } from '../../i18n/runtime'

/**
 * The workshop's own coupon codes, for boat providers requesting work. The
 * price is not known until the quote, so the discount is worked out when the
 * workshop quotes and taken off the final invoice. Owner only.
 */
export function MaintCoupons() {
  return (
    <PageWrap>
      <MaintHeader title={translatePortalText('Coupons')} icon={<TicketPercent className="text-violet-500" />}
        sub="Discount codes boat providers enter when they request work. The discount is worked out on your quote and taken off the invoice before VAT." />
      <CouponManager accent="btn-maint" adapter={ownCouponsAdapter} scopes={[{ value: 'maintenance', label: translatePortalText('Maintenance jobs') }]} />
    </PageWrap>
  )
}
