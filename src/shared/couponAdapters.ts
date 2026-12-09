import { couponsApi } from '../api'
import type { CouponAdapter } from '../components/CouponManager'

/**
 * A business owner's own codes through `/coupons`. The server forces what each
 * role's codes can apply to (a marina's berths and services, a workshop's
 * jobs) and ties each code to the business, so this is all the portal needs.
 */
export const ownCouponsAdapter: CouponAdapter = {
  list: async () => (await couponsApi.list({ limit: 100, kind: 'service' })).data.items,
  create: (input) => couponsApi.create(input),
  update: (id, input) => couponsApi.update(id, input),
  remove: (id) => couponsApi.remove(id),
  redemptions: async (id) => (await couponsApi.redemptions(id)).data.items,
}
