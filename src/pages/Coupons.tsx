import React from 'react'
import { TicketPercent } from 'lucide-react'
import { PageHeader } from '../ui'
import { CouponManager } from '../components/CouponManager'
import { ownCouponsAdapter } from '../shared/couponAdapters'
import { translatePortalText } from '../i18n/runtime'

/** The marina's own coupon codes, for boat providers booking its berths. Owner only. */
export function Coupons() {
  return (
    <div>
      <PageHeader title="Coupons" icon={<TicketPercent className="text-ocean-500" />}
        sub="Discount codes boat providers enter when they lease a berth or book one by the day or hour." />
      <CouponManager
        adapter={ownCouponsAdapter}
        scopes={[
          { value: 'dock', label: translatePortalText('Berth leases') },
          { value: 'berth', label: translatePortalText('Hourly and daily berth bookings') },
        ]}
      />
    </div>
  )
}
