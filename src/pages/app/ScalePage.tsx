import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useWasteStore } from '@/stores/waste'
import { useUiStore } from '@/stores/ui'
import { DIVERGENT_WEIGHING_TICKET } from '@/data/mock'
import { divergentWeighings, netKg, routeById, vehicleById, weighingByTicket, weighingCheck } from '@/data/query'
import { formatDayLabel, formatKg, formatSignedPct, formatTime } from '@/lib/format'
import type { Weighing } from '@/data/types'
import PageHeader from '@/components/app/PageHeader'
import EmptyState from '@/components/ui/EmptyState'
import IconBase from '@/components/ui/IconBase'
import ModalBase from '@/components/ui/ModalBase'
import SwitchToggle from '@/components/ui/SwitchToggle'
import ScaleTicket from '@/components/ws/ScaleTicket'

const control =
  'focus-ring h-11 w-full rounded-lg border border-themed bg-transparent px-3 text-sm text-body outline-none focus:border-brand-300'
const numberControl = `${control} text-right font-medium`

interface NewTicketForm {
  routeId: number
  vehicleId: number
  grossKg: number
  tareKg: number
}

export default function ScalePage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  usePageTitle(t('scale.title'))

  const weighings = useWasteStore((s) => s.weighings)
  const materials = useWasteStore((s) => s.materials)
  const vehicles = useWasteStore((s) => s.vehicles)
  const routes = useWasteStore((s) => s.routes)
  const saveWeighing = useWasteStore((s) => s.saveWeighing)
  const setWeighingLine = useWasteStore((s) => s.setWeighingLine)
  const removeWeighingLine = useWasteStore((s) => s.removeWeighingLine)
  const balanceWeighing = useWasteStore((s) => s.balanceWeighing)

  const notifySuccess = useUiStore((s) => s.notifySuccess)

  // A tela abre no bilhete que NÃO fecha: é a divergência de −3,4% que o
  // operador precisa ver antes de qualquer outra coisa.
  const [selectedId, setSelectedId] = useState<number | null>(
    () => weighingByTicket(weighings, DIVERGENT_WEIGHING_TICKET)?.id ?? weighings[0]?.id ?? null
  )
  const [onlyPending, setOnlyPending] = useState(false)
  const [newOpen, setNewOpen] = useState(false)
  const [form, setForm] = useState<NewTicketForm>({ routeId: 0, vehicleId: 0, grossKg: 0, tareKg: 0 })

  const pending = useMemo(() => divergentWeighings(weighings), [weighings])

  const list = useMemo(() => {
    const base = onlyPending ? divergentWeighings(weighings) : weighings
    return [...base].sort((a, b) => b.inAt.localeCompare(a.inAt))
  }, [weighings, onlyPending])

  // O bilhete aberto pode ter saído do filtro — cai no primeiro da lista.
  const selected: Weighing | undefined = weighings.find((w) => w.id === selectedId) ?? list[0]

  const recentRoutes = useMemo(() => [...routes].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40), [routes])

  function openNew() {
    const route = recentRoutes[0]
    const vehicle = vehicleById(vehicles, route?.vehicleId) ?? vehicles[0]
    setForm({
      routeId: route?.id ?? 0,
      vehicleId: vehicle?.id ?? 0,
      // Bruto começa igual à tara: líquido zero até a balança marcar de fato.
      grossKg: vehicle?.tareKg ?? 0,
      tareKg: vehicle?.tareKg ?? 0,
    })
    setNewOpen(true)
  }

  function pickRoute(routeId: number) {
    const route = routeById(routes, routeId)
    const vehicle = vehicleById(vehicles, route?.vehicleId)
    setForm((prev) => ({
      routeId,
      vehicleId: vehicle?.id ?? prev.vehicleId,
      tareKg: vehicle?.tareKg ?? prev.tareKg,
      grossKg: vehicle?.tareKg ?? prev.grossKg,
    }))
  }

  function pickVehicle(vehicleId: number) {
    const vehicle = vehicleById(vehicles, vehicleId)
    setForm((prev) => ({ ...prev, vehicleId, tareKg: vehicle?.tareKg ?? prev.tareKg }))
  }

  function createTicket() {
    const created = saveWeighing({
      routeId: form.routeId,
      vehicleId: form.vehicleId,
      grossKg: form.grossKg,
      tareKg: form.tareKg,
      lines: [],
    })
    setSelectedId(created.id)
    setOnlyPending(false)
    setNewOpen(false)
    notifySuccess(t('scale.saved'))
  }

  function balance(materialId: number) {
    if (!selected) return
    balanceWeighing(selected.id, materialId)
    notifySuccess(t('scale.check.fixed'))
  }

  const selectedCheck = selected ? weighingCheck(selected) : null

  return (
    <div>
      <PageHeader
        title={t('scale.title')}
        subtitle={t('scale.subtitle')}
        action={
          <button
            type="button"
            onClick={openNew}
            className="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            <IconBase name="plus" size={18} />
            {t('scale.newTicket')}
          </button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[21rem_minmax(0,1fr)] xl:grid-cols-[24rem_minmax(0,1fr)]">
        {/* ---- Fila de bilhetes ------------------------------------------ */}
        <aside className="surface-card overflow-hidden rounded-2xl border">
          <div className="border-b border-themed px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-heading">{t('scale.list.title')}</h2>
              <span className="text-xs text-muted">{t('common.ticketsCount', { count: weighings.length })}</span>
            </div>
            <label className="mt-3 flex items-center justify-between gap-3 text-xs text-muted">
              <span className="inline-flex items-center gap-2">
                {t('scale.list.onlyPending')}
                {pending.length > 0 && (
                  <span className="rounded-full bg-error-50 px-2 py-0.5 text-[11px] font-semibold text-error-600 dark:bg-error-500/15 dark:text-error-500">
                    {pending.length}
                  </span>
                )}
              </span>
              <SwitchToggle checked={onlyPending} onChange={setOnlyPending} size="sm" />
            </label>
          </div>

          {list.length ? (
            <ul className="max-h-[38rem] divide-y divide-themed overflow-y-auto">
              {list.map((weighing) => {
                const check = weighingCheck(weighing)
                const vehicle = vehicleById(vehicles, weighing.vehicleId)
                const route = routeById(routes, weighing.routeId)
                const active = selected?.id === weighing.id
                return (
                  <li key={weighing.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(weighing.id)}
                      className={`focus-ring block w-full px-4 py-3 text-left transition ${
                        active
                          ? 'bg-brand-50/70 dark:bg-brand-500/10'
                          : 'hover:bg-gray-50 dark:hover:bg-white/5'
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-semibold text-heading">{weighing.ticket}</span>
                        <span className="text-sm font-semibold text-brand-600 dark:text-brand-400">
                          {formatKg(netKg(weighing), lang)}
                        </span>
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                        <span>{vehicle?.plate ?? '—'}</span>
                        <span aria-hidden>·</span>
                        <span>{route?.code ?? '—'}</span>
                        <span aria-hidden>·</span>
                        <span>
                          {route ? formatDayLabel(route.date, lang) : formatTime(weighing.inAt, lang)}
                        </span>
                      </span>
                      {!check.ok && (
                        <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-error-50 px-2 py-0.5 text-[11px] font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500">
                          <IconBase name="alert-triangle" size={12} strokeWidth={2.4} />
                          {t('scale.pendingBadge')} {formatSignedPct(check.diffPct, lang)}
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState icon="calculator" title={t('scale.list.empty')} description={t('scale.list.emptyDesc')} />
          )}
        </aside>

        {/* ---- Bilhete aberto --------------------------------------------- */}
        <section className="min-w-0 space-y-5">
          {selected && selectedCheck ? (
            <>
              {/* Bruto e tara são digitados aqui; o líquido é conta, nunca campo. */}
              <div className="surface-card rounded-2xl border p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-muted">{t('scale.ticket')}</p>
                    <p className="font-mono text-lg font-bold text-heading">{selected.ticket}</p>
                  </div>
                  <span className="text-xs text-muted">{t('scale.check.tolerance')}</span>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-heading">{t('scale.gross')}</span>
                    <input
                      type="number"
                      min={0}
                      step={10}
                      value={selected.grossKg}
                      onChange={(e) => saveWeighing({ id: selected.id, grossKg: Number(e.target.value) || 0 })}
                      className={numberControl}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-heading">{t('scale.tare')}</span>
                    <input
                      type="number"
                      min={0}
                      step={10}
                      value={selected.tareKg}
                      onChange={(e) => saveWeighing({ id: selected.id, tareKg: Number(e.target.value) || 0 })}
                      className={numberControl}
                    />
                  </label>
                  <div className="rounded-lg bg-brand-50/60 px-3 py-2 dark:bg-brand-500/10">
                    <span className="block text-sm font-medium text-heading">{t('scale.net')}</span>
                    <span className="mt-1 block text-xl font-bold text-brand-700 dark:text-brand-400">
                      {formatKg(selectedCheck.net, lang)}
                    </span>
                  </div>
                </div>

                <p className="mt-4 rounded-lg border border-themed px-3 py-2 text-center font-mono text-xs text-muted">
                  {t('scale.formula')} · {formatKg(selected.grossKg, lang)} − {formatKg(selected.tareKg, lang)} ={' '}
                  <span className="font-semibold text-heading">{formatKg(selectedCheck.net, lang)}</span>
                </p>
              </div>

              {/* `key` por bilhete: o seletor de ajuste do ScaleTicket precisa
                  renascer junto com as linhas do bilhete escolhido. */}
              <ScaleTicket
                key={selected.id}
                weighing={selected}
                materials={materials}
                vehicle={vehicleById(vehicles, selected.vehicleId)}
                route={routeById(routes, selected.routeId)}
                lang={lang}
                editable
                onChangeLine={(materialId, kg) => setWeighingLine(selected.id, materialId, kg)}
                onRemoveLine={(materialId) => removeWeighingLine(selected.id, materialId)}
                onAddLine={(materialId) => setWeighingLine(selected.id, materialId, 0)}
                onBalance={balance}
              />
            </>
          ) : (
            <div className="surface-card rounded-2xl border">
              <EmptyState
                icon="calculator"
                title={t('scale.list.empty')}
                description={t('scale.list.emptyDesc')}
                action={
                  <button
                    type="button"
                    onClick={openNew}
                    className="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
                  >
                    {t('scale.newTicket')}
                  </button>
                }
              />
            </div>
          )}
        </section>
      </div>

      {/* ---- Novo bilhete ------------------------------------------------- */}
      <ModalBase
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title={t('scale.newTicket')}
        subtitle={t('scale.formula')}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setNewOpen(false)}
              className="focus-ring h-11 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={createTicket}
              className="focus-ring h-11 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {t('common.save')}
            </button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-heading">{t('scale.route')}</span>
            <select value={form.routeId} onChange={(e) => pickRoute(Number(e.target.value))} className={control}>
              {recentRoutes.map((route) => (
                <option key={route.id} value={route.id}>
                  {route.code} · {formatDayLabel(route.date, lang)}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-heading">{t('scale.vehicle')}</span>
            <select value={form.vehicleId} onChange={(e) => pickVehicle(Number(e.target.value))} className={control}>
              {vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.plate} · {vehicle.model}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-heading">{t('scale.gross')}</span>
            <input
              type="number"
              min={0}
              step={10}
              value={form.grossKg}
              onChange={(e) => setForm({ ...form, grossKg: Number(e.target.value) || 0 })}
              className={numberControl}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-heading">{t('scale.tare')}</span>
            <input
              type="number"
              min={0}
              step={10}
              value={form.tareKg}
              onChange={(e) => setForm({ ...form, tareKg: Number(e.target.value) || 0 })}
              className={numberControl}
            />
          </label>
          <p className="sm:col-span-2 rounded-lg border border-themed px-3 py-2 text-center font-mono text-xs text-muted">
            {formatKg(form.grossKg, lang)} − {formatKg(form.tareKg, lang)} ={' '}
            <span className="font-semibold text-heading">{formatKg(Math.max(0, form.grossKg - form.tareKg), lang)}</span>
          </p>
          <p className="sm:col-span-2 text-xs text-muted">{t('scale.check.title')}: {t('scale.check.tolerance')}</p>
        </div>
      </ModalBase>
    </div>
  )
}
