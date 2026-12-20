import React, { useState } from 'react'
import { Anchor, LifeBuoy, MapPin, Shield, User, Users, Wrench } from 'lucide-react'
import { Modal } from '../../ui'
import { fileUrl, type AIDocument, type AdminBoatApproval } from '../../api'
import { formatPortalDate, formatPortalNumber, translatePortalText } from '../../i18n/runtime'
import { businessNameOf } from '../../utils/localizedName'
import { fuelTypeName, useFuelTypes } from '../../shared/fuelTypes'
import { AiDocumentVerificationModal } from '../../components/AiDocumentVerificationModal'
import { AdminBoatDocumentsSection } from './AdminBoatDocumentsSection'

const CATEGORY_ICON: Record<string, string> = {
  sailing_boat: '⛵', motorboat: '🚤', yacht: '🛥️', jet_ski: '🏄',
  car_jet: '🚀', sports_jet_boat: '🛶', floating_restaurant: '🍽️',
  water_bus: '⛴️', cruise_ship: '🚢',
}

function approvalBadgeClass(status?: string) {
  if (status === 'approved') return 'bg-emerald-100 text-emerald-700'
  if (status === 'rejected') return 'bg-rose-100 text-rose-700'
  return 'bg-amber-100 text-amber-700'
}

export function AdminBoatDetailsModal({
  boat,
  onClose,
  onRefresh,
}: {
  boat: any | null
  onClose: () => void
  onRefresh?: () => Promise<void> | void
}) {
  const fuelTypes = useFuelTypes()
  const [imgIdx, setImgIdx] = useState(0)
  const [aiDocument, setAiDocument] = useState<AIDocument | null>(null)

  const id = boat ? String(boat._id || boat.id || '') : ''
  const prov = boat?.provider || boat?.providerId
  const isDiver = prov?.providerKind === 'scuba_diver'

  return (
    <>
      <Modal
        open={!!boat}
        onClose={() => { setImgIdx(0); onClose() }}
        title={boat ? `${CATEGORY_ICON[boat.category] || '🛥️'} ${boat.name}${boat.code ? ` (${boat.code})` : ''}` : ''}
        wide
      >
        {boat && (
          <div className="space-y-5 text-sm">
            {(boat.images?.length ?? 0) > 0 && (
              <div>
                <div className="relative mb-2 h-52 overflow-hidden rounded-xl bg-slate-100">
                  <img src={fileUrl(boat.images[imgIdx] || boat.images[0])} alt="" className="h-full w-full object-cover" />
                  {boat.images.length > 1 && (
                    <div className="absolute bottom-2 end-2 flex gap-1">
                      {boat.images.map((_: string, idx: number) => (
                        <button key={idx} onClick={() => setImgIdx(idx)}
                          className={`h-2 w-2 rounded-full transition ${idx === imgIdx ? 'bg-white' : 'bg-white/40'}`} />
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {boat.images.map((img: string, idx: number) => (
                    <button key={idx} onClick={() => setImgIdx(idx)}
                      className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg ring-2 transition ${idx === imgIdx ? 'ring-sky-400' : 'ring-transparent'}`}>
                      <img src={fileUrl(img)} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-50 px-3 py-1.5 font-bold text-sky-700">
                <span>{CATEGORY_ICON[boat.category] || '🛥️'}</span>
                <span className="capitalize">{translatePortalText(boat.category?.replace(/_/g, ' ') ?? '')}</span>
              </span>
              {boat.approvalStatus && (
                <span className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-bold ${approvalBadgeClass(boat.approvalStatus)}`}>
                  <span className="capitalize">{translatePortalText('Status: ')}{translatePortalText(boat.approvalStatus)}</span>
                </span>
              )}
              {boat.code && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 font-mono font-bold text-slate-700">
                  {boat.code}
                </span>
              )}
              {(boat.city || boat.marina) && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 font-bold text-amber-700">
                  <MapPin size={13} /> {[boat.city, boat.marina].filter(Boolean).join(' · ')}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 font-bold text-emerald-700">
                <Users size={13} /> {formatPortalNumber(boat.capacity || 0)} {translatePortalText('Passengers')}
              </span>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-800">
                <Anchor size={15} className="text-sky-500" />
                <span>{translatePortalText('Vessel Dimensions & Build')}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                {[
                  ['Make & Model', [boat.manufacturer, boat.model].filter(Boolean).join(' ') || '—'],
                  ['Year Built', boat.yearBuilt ? formatPortalNumber(boat.yearBuilt, { useGrouping: false }) : '—'],
                  ['Length', boat.lengthFt ? `${formatPortalNumber(boat.lengthFt)} ${translatePortalText('ft')}` : '—'],
                  ['Beam (Width)', boat.beamFt ? `${formatPortalNumber(boat.beamFt)} ${translatePortalText('ft')}` : '—'],
                  ['Draft (Depth)', boat.draftFt ? `${formatPortalNumber(boat.draftFt)} ${translatePortalText('ft')}` : '—'],
                  ['Gross Tonnage', boat.grossTonnage ? `${formatPortalNumber(boat.grossTonnage)} ${translatePortalText('GT')}` : '—'],
                  ['Hull Material', boat.hullMaterial ? translatePortalText(boat.hullMaterial.replace(/_/g, ' ')) : '—'],
                  ['Pax Capacity', `${formatPortalNumber(boat.capacity || 0)} ${translatePortalText('pax')}`],
                  ['Crew Capacity', boat.crewCapacity ? `${formatPortalNumber(boat.crewCapacity)} ${translatePortalText('crew')}` : '—'],
                  ['Cabins / Berths', `${boat.cabins == null ? '—' : formatPortalNumber(boat.cabins)} / ${boat.berths == null ? '—' : formatPortalNumber(boat.berths)}`],
                  ['Heads (Bathrooms)', boat.heads == null ? '—' : formatPortalNumber(boat.heads)],
                ].map(([l, v]) => (
                  <div key={String(l)} className="rounded-xl bg-sand/60 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase text-slate-400">{translatePortalText(String(l))}</p>
                    <p className="truncate font-bold capitalize text-deep-900">{String(v)}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-800">
                <Wrench size={15} className="text-amber-500" />
                <span>{translatePortalText('Engine, Propulsion & Machinery')}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                {[
                  ['Engine Setup', boat.engine?.count ? `${formatPortalNumber(boat.engine.count)}× ${translatePortalText(boat.engine.type?.replace(/_/g, ' ') || 'Engine')}` : (translatePortalText(boat.engine?.type?.replace(/_/g, ' ') || '—'))],
                  ['Horsepower', boat.engine?.horsepowerHp ? `${formatPortalNumber(boat.engine.horsepowerHp)} ${translatePortalText('HP')}` : '—'],
                  ['Engine Make/Model', [boat.engine?.manufacturer, boat.engine?.model].filter(Boolean).join(' ') || '—'],
                  ['Fuel Type', boat.engine?.fuelType ? fuelTypeName(fuelTypes, boat.engine.fuelType) : '—'],
                  ['Engine Hours', boat.engine?.engineHours ? `${formatPortalNumber(boat.engine.engineHours)} ${translatePortalText('hrs')}` : '—'],
                  ['Fuel Tank Volume', boat.fuelCapacityL ? `${formatPortalNumber(boat.fuelCapacityL)} ${translatePortalText('L')}` : '—'],
                  ['Fresh Water Tank', boat.freshWaterCapacityL ? `${formatPortalNumber(boat.freshWaterCapacityL)} ${translatePortalText('L')}` : '—'],
                  ['Cruise / Max Speed', (boat.cruiseSpeedKn || boat.maxSpeedKn) ? `${boat.cruiseSpeedKn ? formatPortalNumber(boat.cruiseSpeedKn) : '—'} / ${boat.maxSpeedKn ? formatPortalNumber(boat.maxSpeedKn) : '—'} ${translatePortalText('kn')}` : '—'],
                ].map(([l, v]) => (
                  <div key={String(l)} className="rounded-xl bg-sand/60 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase text-slate-400">{translatePortalText(String(l))}</p>
                    <p className="truncate font-bold capitalize text-deep-900">{String(v)}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-800">
                <Shield size={15} className="text-emerald-500" />
                <span>{translatePortalText('Registration, Legal & Identification')}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                {[
                  ['Owner Name', boat.ownerName || '—'],
                  ['Owner National ID', boat.ownerId || '—'],
                  ['Registration No.', boat.registrationNumber || '—'],
                  ['Registration Expiry', boat.registrationExpiry ? formatPortalDate(new Date(boat.registrationExpiry)) : '—'],
                  ['Vessel Licence', boat.vesselLicense || '—'],
                  ['Hull ID (HIN)', boat.hullId || '—'],
                  ['Flag State', boat.flag || '—'],
                  ['Port of Registry', boat.portOfRegistry || '—'],
                  ['Insurance Provider', boat.insuranceProvider || '—'],
                  ['Policy Number', boat.insurancePolicyNumber || '—'],
                  ['Insurance Expiry', boat.insuranceExpiry ? formatPortalDate(new Date(boat.insuranceExpiry)) : '—'],
                  ['VHF Channel', boat.vhfChannel ? `${translatePortalText('CH')} ${boat.vhfChannel}` : '—'],
                  ['MMSI Number', boat.mmsi || '—'],
                  ['IMO Number', boat.imo || '—'],
                  ['Call Sign', boat.callSign || '—'],
                  ['Country of Origin', boat.countryOfOrigin || '—'],
                ].map(([l, v]) => (
                  <div key={String(l)} className="rounded-xl bg-sand/60 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase text-slate-400">{translatePortalText(String(l))}</p>
                    <p className="truncate font-bold text-deep-900">{String(v)}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-800">
                <User size={15} className="text-indigo-500" />
                <span>{translatePortalText('Captain & Operational Logistics')}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                {[
                  ['Captain Name', boat.captain?.name || '—'],
                  ['Captain License', boat.captain?.licenseNumber || '—'],
                  ['Captain Phone', boat.captain?.phone || '—'],
                  ['Experience', boat.captain?.yearsExperience ? `${formatPortalNumber(boat.captain.yearsExperience)} ${translatePortalText('yrs')}` : '—'],
                  ['Home Berth', boat.homeBerth || '—'],
                  ['Turnaround Time', boat.turnaroundMinutes ? `${formatPortalNumber(boat.turnaroundMinutes)} ${translatePortalText('min')}` : '—'],
                  ['Operating Hours', (boat.operatingWindow?.from && boat.operatingWindow?.to) ? `${boat.operatingWindow.from} – ${boat.operatingWindow.to}` : translatePortalText('No restriction')],
                  ['Pickup Address', boat.pickupAddress || '—'],
                ].map(([l, v]) => (
                  <div key={String(l)} className="rounded-xl bg-sand/60 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase text-slate-400">{translatePortalText(String(l))}</p>
                    <p className="truncate font-bold text-deep-900">{String(v)}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <LifeBuoy size={15} className="text-rose-500" />
                <span>{translatePortalText('Safety & Navigation Equipment')}</span>
              </div>
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase text-slate-400">
                  {translatePortalText('Safety Equipment ')}{boat.lifeJacketCount ? `(${translatePortalText('Life Jackets: ')}${formatPortalNumber(boat.lifeJacketCount)})` : ''}
                </p>
                {(!boat.safetyEquipment || boat.safetyEquipment.length === 0) ? (
                  <p className="text-xs italic text-slate-400">{translatePortalText('None specified')}</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {boat.safetyEquipment.map((eq: string) => (
                      <span key={eq} className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold capitalize text-rose-700">
                        🛡️ {translatePortalText(eq.replace(/_/g, ' '))}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase text-slate-400">{translatePortalText('Navigation Equipment')}</p>
                {(!boat.navigationEquipment || boat.navigationEquipment.length === 0) ? (
                  <p className="text-xs italic text-slate-400">{translatePortalText('None specified')}</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {boat.navigationEquipment.map((eq: string) => (
                      <span key={eq} className="rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-semibold capitalize text-sky-700">
                        🧭 {translatePortalText(eq.replace(/_/g, ' '))}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {prov && typeof prov === 'object' && (
              <div>
                <p className="label">{translatePortalText('Provider')}</p>
                <div className="space-y-0.5 rounded-xl border border-slate-100 p-3 text-slate-600">
                  <p className="font-bold text-deep-900">{businessNameOf(prov.business) || prov.name}</p>
                  {prov.email && <p className="text-xs text-slate-400">{prov.email}</p>}
                </div>
              </div>
            )}

            {boat.description && (
              <div>
                <p className="label">{translatePortalText('Description')}</p>
                <p className="rounded-xl border border-slate-100 p-3 text-sm leading-relaxed text-slate-600">{boat.description}</p>
              </div>
            )}

            <AdminBoatDocumentsSection
              boatId={id}
              documents={boat.documents as AdminBoatApproval['documents']}
              isDiver={isDiver}
              onUploaded={onRefresh}
              onOpenAiDoc={(doc) => setAiDocument(doc)}
            />
          </div>
        )}
      </Modal>

      <AiDocumentVerificationModal
        document={aiDocument}
        isOpen={!!aiDocument}
        onClose={() => setAiDocument(null)}
        onStatusUpdated={(updated) => {
          setAiDocument(updated)
          void onRefresh?.()
        }}
      />
    </>
  )
}
