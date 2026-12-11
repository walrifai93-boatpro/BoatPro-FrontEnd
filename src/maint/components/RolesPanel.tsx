import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, Tag, Users, Loader2, Check, AlertCircle } from 'lucide-react'
import { Modal } from '../../ui'
import { money } from '../../format'
import { MAINT_CATEGORIES, catByKey, type ServiceCat } from '../maintData'
import { loadShopTrades, useMaintTrades, useShopTradeOptions } from '../../shared/maintTrades'
import { maintenancePortalApi, type MaintenanceRoleData } from '../../api'
import { formatPortalNumber, localizedField, translatePortalTemplate, translatePortalText } from '../../i18n/runtime'
import { maintToast } from '../maintUi'

/** The services a role covers — its list, or its one `category` on an older record. */
export const roleServices = (role: Pick<MaintenanceRoleData, 'category' | 'categories'>): string[] =>
  role.categories?.length ? role.categories : role.category ? [role.category] : []

/**
 * Roles & rates: the job titles this workshop's technicians hold.
 *
 * Three layers, each named once:
 *   · **Services** — what boaters book (Workshop Profile → Services you offer)
 *   · **Roles** (here) — a job title with an hourly rate, covering one or more
 *     of those services. This is the only place a role or its price is set.
 *   · **Technicians** — people, who pick from these roles and nothing else.
 *
 * A service is staffed when an approved technician holds a role covering it;
 * a technician's skills are derived from their roles on the server.
 */
export function RolesPanel({ onChanged }: { onChanged?: () => void }) {
  const [roles, setRoles] = useState<MaintenanceRoleData[]>([])
  const [loading, setLoading] = useState(true)
  const [showRetired, setShowRetired] = useState(false)
  const [busy, setBusy] = useState(false)

  const [editing, setEditing] = useState<MaintenanceRoleData | null>(null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<{ name: string; services: string[]; rate: string; keywords: string }>({ name: '', services: [], rate: '', keywords: '' })

  // A role covers services on this workshop's list (main and its own), named
  // from the server. Falls back to the built-in list when that cannot load.
  // Services a role already covers stay shown while editing even if they have
  // since left the list, so saving never silently drops them.
  const shopTrades = useShopTradeOptions()
  useMaintTrades()
  const listed: ServiceCat[] = shopTrades.failed || !shopTrades.payload
    ? MAINT_CATEGORIES
    : shopTrades.options.filter((t) => t.isActive).map((t) => catByKey(t.key))
  const serviceOptions: ServiceCat[] = [
    ...listed,
    ...form.services.filter((k) => !listed.some((c) => c.key === k)).map((k) => catByKey(k)),
  ]

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await maintenancePortalApi.listRoles(showRetired ? { includeInactive: true } : undefined)
      setRoles(res.data.roles)
    } catch (e) {
      maintToast(e instanceof Error ? e.message : 'Could not load your roles', 'warn')
    } finally {
      setLoading(false)
    }
  }, [showRetired])

  useEffect(() => {
    void load()
  }, [load])

  // Services on the list that no active role covers: boaters can still book
  // them, but nobody can be assigned until a role covers them.
  const uncovered = useMemo(() => {
    if (shopTrades.failed || !shopTrades.payload) return []
    const covered = new Set(roles.filter((r) => r.active).flatMap(roleServices))
    return listed.filter((c) => !covered.has(c.key))
  }, [roles, listed, shopTrades.failed, shopTrades.payload])

  const openNew = (service?: string) => {
    setEditing(null)
    setForm({ name: '', services: service ? [service] : [], rate: '', keywords: '' })
    setOpen(true)
  }

  const openEdit = (role: MaintenanceRoleData) => {
    setEditing(role)
    setForm({
      name: role.name,
      services: roleServices(role),
      rate: String(role.defaultHourlyRate),
      keywords: role.keywords.join(', '),
    })
    setOpen(true)
  }

  const toggleService = (key: string) =>
    setForm((f) => ({ ...f, services: f.services.includes(key) ? f.services.filter((k) => k !== key) : [...f.services, key] }))

  const submit = async () => {
    const name = form.name.trim()
    if (name.length < 2) {
      maintToast('Give the role a name', 'warn')
      return
    }
    if (form.services.length === 0) {
      maintToast('Pick at least one service this role covers', 'warn')
      return
    }
    const rate = Number(form.rate)
    if (form.rate.trim() === '' || !Number.isFinite(rate) || rate < 0) {
      maintToast('Set the hourly rate for this role', 'warn')
      return
    }
    // Blank means "let the server build them from the name and services".
    const keywords = form.keywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean)

    setBusy(true)
    try {
      if (editing) {
        await maintenancePortalApi.updateRole(editing.id, {
          name,
          // `category` too: a server from before roles covered several reads only it.
          category: form.services[0],
          categories: form.services,
          defaultHourlyRate: rate,
          keywords: keywords.length ? keywords : undefined,
        })
        maintToast(`"${name}" updated`)
      } else {
        await maintenancePortalApi.createRole({
          name,
          category: form.services[0],
          categories: form.services,
          defaultHourlyRate: rate,
          keywords: keywords.length ? keywords : undefined,
        })
        maintToast(`"${name}" added`)
      }
      setOpen(false)
      await load()
      // The server puts a role's services on the workshop's list, and a newly
      // staffed service changes what boaters see: refresh the cached list.
      void loadShopTrades(true).catch(() => undefined)
      // Technicians' services and rates follow their roles.
      onChanged?.()
    } catch (e) {
      maintToast(e instanceof Error ? e.message : 'Could not save that role', 'warn')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (role: MaintenanceRoleData) => {
    setBusy(true)
    try {
      const res = await maintenancePortalApi.deleteRole(role.id)
      // The server retires rather than deletes a role someone still holds, and
      // says so — pass that on instead of claiming it was removed.
      maintToast(res.message ?? `"${role.name}" removed`, res.message ? 'info' : 'success')
      await load()
      onChanged?.()
    } catch (e) {
      maintToast(e instanceof Error ? e.message : 'Could not remove that role', 'warn')
    } finally {
      setBusy(false)
    }
  }

  const rateChanged = !!editing && form.rate.trim() !== '' && Number(form.rate) !== editing.defaultHourlyRate

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 font-display text-base font-extrabold text-deep-900">
            <Tag size={16} className="text-violet-500" /> {translatePortalText('Roles & rates')}
          </p>
          <p className="text-[11px] text-slate-400">
            {translatePortalText('The job titles your technicians hold and what each bills per hour. A role covers one or more of your services.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
            <input
              type="checkbox"
              className="h-3.5 w-3.5 rounded border-slate-300 text-violet-600"
              checked={showRetired}
              onChange={(e) => setShowRetired(e.target.checked)}
            />
            {translatePortalText('Show retired')}
          </label>
          <button className="btn-maint !py-1.5 !px-3 !text-xs" onClick={() => openNew()}>
            <Plus size={13} /> {translatePortalText('Add role')}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-400">
          <Loader2 size={14} className="animate-spin" /> {translatePortalText('Loading roles…')}
        </div>
      ) : roles.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center">
          <p className="text-sm font-bold text-deep-900">{translatePortalText('No roles yet')}</p>
          <p className="mt-1 text-xs text-slate-400">
            {translatePortalText('Add the roles your technicians hold, such as Marine Mechanic, with the services each covers and its hourly rate. You pick from these when you add a technician.')}
          </p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {roles.map((role) => {
            const services = roleServices(role).map((k) => catByKey(k))
            const first = services[0] ?? catByKey(role.category)
            const keywords = (localizedField<string[]>(role, 'keywords') as string[] | undefined) ?? role.keywords
            return (
              <div
                key={role.id}
                className={`flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2 ${
                  role.active ? 'border-slate-200 bg-white' : 'border-slate-100 bg-sand/40 opacity-70'
                }`}
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm"
                  style={{ backgroundColor: `${first.color}1f` }}
                >
                  {first.icon}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-[13px] font-bold text-deep-900"><bdi dir="auto">{localizedField(role, 'name') ?? role.name}</bdi></p>
                    {!role.active && (
                      <span className="rounded-md bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
                        {translatePortalText('Retired')}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1">
                    <span className="text-[10px] font-semibold text-slate-400">{translatePortalText('Covers:')}</span>
                    {services.map((c) => (
                      <span key={c.key} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        <span>{c.icon}</span> {translatePortalText(c.name)}
                      </span>
                    ))}
                  </div>
                  {keywords.length > 0 && (
                    <p className="mt-0.5 text-[10px] font-semibold text-slate-400">
                      {translatePortalText('found by:')} <bdi dir="auto">{keywords.slice(0, 5).join(', ')}</bdi>
                      {keywords.length > 5 && ` ${translatePortalTemplate('+{{count}} more', { count: keywords.length - 5 })}`}
                    </p>
                  )}
                </div>

                {role.technicians != null && (
                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-sand px-2 py-0.5 text-[10px] font-bold text-slate-500"
                    title={translatePortalText('Technicians holding this role')}
                  >
                    <Users size={10} /> {formatPortalNumber(role.technicians)}
                  </span>
                )}

                <span className="shrink-0 text-end font-display text-sm font-extrabold text-deep-900">
                  {money(role.defaultHourlyRate)}
                  <span className="text-[10px] font-semibold text-slate-400">{translatePortalText('/hr')}</span>
                </span>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    disabled={busy}
                    onClick={() => openEdit(role)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
                    title={`${translatePortalText('Edit')} ${localizedField(role, 'name') ?? role.name}`}
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void remove(role)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                    title={`${translatePortalText('Remove')} ${localizedField(role, 'name') ?? role.name}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {!loading && uncovered.length > 0 && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-amber-700">
            <AlertCircle size={12} /> {translatePortalText('No role covers these services yet:')}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {uncovered.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => openNew(c.key)}
                className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-amber-800 hover:bg-amber-100"
                title={translatePortalText('Add a role for this service')}
              >
                <span>{c.icon}</span> {translatePortalText(c.name)} <Plus size={10} />
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[10px] text-amber-700/80">
            {translatePortalText('Boaters can still book them. Add them to a role so a technician can be assigned.')}
          </p>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? `${translatePortalText('Edit')} ${editing.name}` : translatePortalText('Add a role')}>
        <div className="space-y-4">
          <div>
            <label className="label">{translatePortalText('Role name')}</label>
            <input
              className="input w-full"
              placeholder={translatePortalText('Marine Mechanic')}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            {editing && (
              <p className="mt-1 text-[11px] text-amber-600">
                {translatePortalText('Renaming this also renames it on every technician who holds it.')}
              </p>
            )}
          </div>

          <div>
            <label className="label">{translatePortalText('Services this role covers')}</label>
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5">
              {serviceOptions.map((c) => {
                const on = form.services.includes(c.key)
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => toggleService(c.key)}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      on
                        ? 'bg-violet-600 text-white shadow-sm ring-2 ring-violet-400/40'
                        : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <span>{c.icon}</span>
                    <span>{translatePortalText(c.name)}</span>
                    {on && <Check size={11} />}
                  </button>
                )
              })}
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              {translatePortalText('A technician with this role can be assigned to jobs in each of these. Only services on your list are shown — add more under Workshop Profile → Services you offer.')}
            </p>
          </div>

          <div>
            <label className="label">{translatePortalText('Hourly rate (SAR)')}</label>
            <input
              type="number"
              min={0}
              step={5}
              className="input w-full"
              placeholder={formatPortalNumber(150)}
              value={form.rate}
              onChange={(e) => setForm({ ...form, rate: e.target.value })}
            />
            <p className={`mt-1 text-[11px] ${rateChanged && (editing?.technicians ?? 0) > 0 ? 'font-semibold text-amber-600' : 'text-slate-400'}`}>
              {rateChanged && (editing?.technicians ?? 0) > 0
                ? translatePortalTemplate('The new rate applies to all {{count}} technicians with this role, on jobs from now on.', { count: editing?.technicians ?? 0 })
                : translatePortalText('Every technician with this role bills this rate.')}
            </p>
          </div>

          <div>
            <label className="label">{translatePortalText('Search keywords (optional)')}</label>
            <input
              className="input w-full"
              placeholder={translatePortalText('sterndrive, bellows, outdrive')}
              value={form.keywords}
              onChange={(e) => setForm({ ...form, keywords: e.target.value })}
            />
            <p className="mt-1 text-[11px] text-slate-400">
              {translatePortalText('What a boat owner might type looking for this job. Leave blank and we will build them from the name and services.')}
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setOpen(false)}>
              {translatePortalText('Cancel')}
            </button>
            <button className="btn-maint" disabled={busy} onClick={submit}>
              {editing ? translatePortalText('Save changes') : translatePortalText('Add role')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
