import { useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useWasteStore, type AddStopResult } from '@/stores/waste'
import { useUiStore } from '@/stores/ui'
import { generatorById, routeById, routeLoad, vehicleById } from '@/data/query'
import { formatDayLabel, formatKg, formatPct } from '@/lib/format'
import PageHeader from '@/components/app/PageHeader'
import EmptyState from '@/components/ui/EmptyState'
import IconBase from '@/components/ui/IconBase'
import Tabs from '@/components/ui/Tabs'
import LoadGauge from '@/components/ws/LoadGauge'
import RouteMapSvg from '@/components/ws/RouteMapSvg'
import RouteStopList from '@/components/ws/RouteStopList'
import StatusPill from '@/components/ws/StatusPill'

const CHECKS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'] as const
type CheckKey = (typeof CHECKS)[number]

const control =
  'h-11 w-full rounded-lg border border-themed bg-transparent px-3 text-sm text-body outline-none transition focus:border-brand-300 focus-ring'

export default function RouteDetailPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language

  const { id } = useParams<{ id: string }>()
  const routeId = Number(id)

  const routes = useWasteStore((s) => s.routes)
  const vehicles = useWasteStore((s) => s.vehicles)
  const generators = useWasteStore((s) => s.generators)
  const addStop = useWasteStore((s) => s.addStop)
  const removeStop = useWasteStore((s) => s.removeStop)
  const reorderStops = useWasteStore((s) => s.reorderStops)
  const setStopStatus = useWasteStore((s) => s.setStopStatus)

  const notify = useUiStore((s) => s.notify)
  const notifySuccess = useUiStore((s) => s.notifySuccess)

  const route = useMemo(() => routeById(routes, routeId), [routes, routeId])
  const vehicle = useMemo(() => (route ? vehicleById(vehicles, route.vehicleId) : undefined), [route, vehicles])
  const load = useMemo(() => (route ? routeLoad(route, vehicles) : null), [route, vehicles])

  const activeGenerators = useMemo(
    () => generators.filter((g) => g.active).sort((a, b) => a.name.localeCompare(b.name)),
    [generators]
  )

  const [tab, setTab] = useState(0)
  const [genId, setGenId] = useState(() => String(activeGenerators[0]?.id ?? ''))
  const [kg, setKg] = useState('400')
  const [from, setFrom] = useState('08:00')
  const [to, setTo] = useState('09:30')
  const [note, setNote] = useState('')
  /** Recusa da última tentativa de encaixe — fica na tela até dar certo. */
  const [refusal, setRefusal] = useState<AddStopResult | null>(null)
  const [checked, setChecked] = useState<Record<CheckKey, boolean>>({
    c1: false,
    c2: false,
    c3: false,
    c4: false,
    c5: false,
    c6: false,
  })

  usePageTitle(route ? route.code : t('routes.title'))

  if (!route || !load) {
    return (
      <div>
        <PageHeader title={t('routes.title')} subtitle={t('routes.subtitle')} />
        <div className="surface-card rounded-2xl border">
          <EmptyState
            icon="truck"
            title={t('routes.empty')}
            description={t('routes.emptyDesc')}
            action={
              <Link
                to="/app/rotas"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                <IconBase name="chevron-left" size={17} />
                {t('route.back')}
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  const over = load.overflowFromOrder !== null
  const editable = route.status !== 'concluida'
  const doneChecks = CHECKS.filter((c) => checked[c]).length
  const orderedStops = [...route.stops].sort((a, b) => a.order - b.order)

  function submitStop(e: FormEvent) {
    e.preventDefault()
    if (!route) return

    const result = addStop(route.id, {
      generatorId: Number(genId),
      estimatedKg: Math.max(0, Math.round(Number(kg) || 0)),
      windowFrom: from,
      windowTo: to,
      note: note.trim() || undefined,
    })

    if (result.ok) {
      // Cabe: a folga que sobrou é o que a operação precisa saber para o próximo encaixe.
      setRefusal(null)
      setNote('')
      notifySuccess(t('route.add.accepted', { kg: formatKg(result.capacity - result.wouldBe, lang) }))
      return
    }
    // Recusada: a parada NÃO entra na rota — a tela diz quanto passou e onde.
    setRefusal(result)
  }

  // ---- Aba: paradas -------------------------------------------------------
  const stopsTab = (
    <div className="grid gap-6 xl:grid-cols-5">
      <section className="min-w-0 xl:col-span-3">
        <div className="mb-3">
          <h2 className="text-base font-semibold text-heading">{t('route.stops.title')}</h2>
          <p className="mt-0.5 text-xs text-muted">{t('route.stops.subtitle')}</p>
        </div>

        {orderedStops.length ? (
          <RouteStopList
            stops={route.stops}
            load={load}
            generators={generators}
            lang={lang}
            editable={editable}
            onReorder={(ids) => {
              reorderStops(route.id, ids)
              notifySuccess(t('route.stops.reordered'))
            }}
            onRemove={(stopId) => {
              removeStop(route.id, stopId)
              notify(t('route.stops.removed'), 'warning')
            }}
          />
        ) : (
          <div className="surface-card rounded-2xl border">
            <EmptyState icon="map-pin" title={t('route.stops.empty')} description={t('route.stops.emptyDesc')} />
          </div>
        )}
      </section>

      {/* ---- Encaixar parada: aqui mora a recusa de capacidade ---- */}
      <section className="surface-card min-w-0 self-start rounded-2xl border p-5 shadow-theme-sm xl:col-span-2">
        <h2 className="text-base font-semibold text-heading">{t('route.add.title')}</h2>
        <p className="mt-0.5 text-xs text-muted">
          {t('route.load.capacity')}: {formatKg(load.capacity, lang)} · {vehicle?.plate ?? '—'}
        </p>

        <form onSubmit={submitStop} className="mt-4 space-y-4">
          <div>
            <label htmlFor="add-generator" className="mb-1.5 block text-sm font-medium text-heading">
              {t('route.add.generator')}
            </label>
            <select id="add-generator" value={genId} onChange={(e) => setGenId(e.target.value)} className={control}>
              {activeGenerators.map((g) => (
                <option key={g.id} value={String(g.id)}>
                  {g.name} — {g.address.district}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="add-kg" className="mb-1.5 block text-sm font-medium text-heading">
              {t('route.add.kg')}
            </label>
            <input
              id="add-kg"
              type="number"
              min={0}
              step={10}
              value={kg}
              onChange={(e) => setKg(e.target.value)}
              className={control}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="add-from" className="mb-1.5 block text-sm font-medium text-heading">
                {t('route.add.from')}
              </label>
              <input id="add-from" type="time" value={from} onChange={(e) => setFrom(e.target.value)} className={control} />
            </div>
            <div>
              <label htmlFor="add-to" className="mb-1.5 block text-sm font-medium text-heading">
                {t('route.add.to')}
              </label>
              <input id="add-to" type="time" value={to} onChange={(e) => setTo(e.target.value)} className={control} />
            </div>
          </div>

          <div>
            <label htmlFor="add-note" className="mb-1.5 block text-sm font-medium text-heading">
              {t('route.add.note')} <span className="font-normal text-muted">({t('common.optional')})</span>
            </label>
            <textarea
              id="add-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2.5 text-sm text-body outline-none transition focus:border-brand-300"
            />
          </div>

          <button
            type="submit"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            <IconBase name="plus" size={17} />
            {t('route.add.cta')}
          </button>
        </form>

        {refusal && !refusal.ok && (
          <div
            role="alert"
            className="mt-5 rounded-2xl border-2 border-error-400 bg-error-50 p-4 dark:border-error-500/60 dark:bg-error-500/10"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-error-500 text-white">
                <IconBase name="ban" size={20} strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-error-600 dark:text-error-500">{t('route.add.refusedTitle')}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-error-600 dark:text-error-500">
                  {t('route.add.refusedText', {
                    total: formatKg(refusal.wouldBe, lang),
                    over: formatKg(refusal.overflowKg, lang),
                    capacity: formatKg(refusal.capacity, lang),
                    vehicle: vehicle?.plate ?? '—',
                    order: refusal.fromOrder,
                  })}
                </p>
                <p className="mt-2 inline-flex items-start gap-1.5 text-xs text-error-600/90 dark:text-error-500/90">
                  <IconBase name="info" size={13} strokeWidth={2.2} className="mt-px" />
                  {t('route.add.refusedHint')}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  )

  // ---- Aba: mapa ----------------------------------------------------------
  const mapTab = (
    <section className="surface-card rounded-2xl border p-5 shadow-theme-sm">
      <h2 className="text-base font-semibold text-heading">{t('route.map.title')}</h2>
      <p className="mt-0.5 text-xs text-muted">{t('route.map.subtitle')}</p>
      <div className="mt-4">
        <RouteMapSvg load={load} generators={generators} height={360} />
      </div>
    </section>
  )

  // ---- Aba: execução ------------------------------------------------------
  const runTab = (
    <div className="grid gap-6 xl:grid-cols-5">
      <section className="surface-card min-w-0 self-start rounded-2xl border p-5 shadow-theme-sm xl:col-span-2">
        <h2 className="text-base font-semibold text-heading">{t('route.run.title')}</h2>
        <p className="mt-0.5 text-xs text-muted">{t('route.run.subtitle')}</p>

        <div className="mt-4">
          <div className="flex items-center justify-between text-xs font-medium text-muted">
            <span>{t('route.run.progress', { done: doneChecks, total: CHECKS.length })}</span>
            <span className="text-heading">{formatPct((doneChecks / CHECKS.length) * 100, lang, 0)}</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
            <span
              className="block h-full rounded-full bg-brand-500 transition-all"
              style={{ width: `${(doneChecks / CHECKS.length) * 100}%` }}
            />
          </div>
        </div>

        <ul className="mt-4 flex flex-col gap-1">
          {CHECKS.map((key) => (
            <li key={key}>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg p-2.5 transition hover:bg-gray-50 dark:hover:bg-white/[0.03]">
                <input
                  type="checkbox"
                  checked={checked[key]}
                  onChange={(e) => setChecked((prev) => ({ ...prev, [key]: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-brand-500"
                />
                <span className={`text-sm ${checked[key] ? 'text-muted line-through' : 'text-body'}`}>
                  {t(`route.run.checklist.${key}`)}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="min-w-0 xl:col-span-3">
        <div className="mb-3">
          <h2 className="text-base font-semibold text-heading">{t('route.stops.title')}</h2>
          <p className="mt-0.5 text-xs text-muted">{t('route.stops.status')}</p>
        </div>

        {orderedStops.length ? (
          <ul className="flex flex-col gap-2">
            {orderedStops.map((stop) => {
              const generator = generatorById(generators, stop.generatorId)
              const point = load.points.find((p) => p.stopId === stop.id)
              return (
                <li
                  key={stop.id}
                  className={`surface-card flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center ${
                    point?.over ? 'border-error-300 dark:border-error-500/40' : ''
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
                      point?.over
                        ? 'bg-error-500 text-white'
                        : 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-400'
                    }`}
                  >
                    {stop.order}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-heading">{generator?.name ?? '—'}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {stop.windowFrom}–{stop.windowTo} · {formatKg(stop.estimatedKg, lang)}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <StatusPill kind="pickup" status={stop.status} size="sm" />
                    <button
                      type="button"
                      disabled={stop.status === 'coletada'}
                      onClick={() => {
                        setStopStatus(route.id, stop.id, 'coletada')
                        notify(t('route.run.statusChanged'))
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-themed px-3 py-2 text-xs font-medium text-success-600 transition hover:bg-success-50 disabled:opacity-40 dark:text-success-500 dark:hover:bg-success-500/10"
                    >
                      <IconBase name="check-circle" size={14} strokeWidth={2.2} />
                      {t('route.run.markCollected')}
                    </button>
                    <button
                      type="button"
                      disabled={stop.status === 'cancelada'}
                      onClick={() => {
                        setStopStatus(route.id, stop.id, 'cancelada')
                        notify(t('route.run.statusChanged'))
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-themed px-3 py-2 text-xs font-medium text-muted transition hover:text-error-600 disabled:opacity-40 dark:hover:text-error-500"
                    >
                      <IconBase name="ban" size={14} strokeWidth={2.2} />
                      {t('route.run.markSkipped')}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="surface-card rounded-2xl border">
            <EmptyState icon="map-pin" title={t('route.stops.empty')} description={t('route.stops.emptyDesc')} />
          </div>
        )}
      </section>
    </div>
  )

  return (
    <div>
      <PageHeader
        title={route.code}
        subtitle={t('route.subtitle', { vehicle: vehicle?.plate ?? '—', driver: route.driver })}
        crumbs={[
          { label: t('routes.title'), href: '/app/rotas', icon: 'truck' },
          { label: route.code },
        ]}
        action={
          <Link
            to="/app/rotas"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:border-brand-300 hover:text-brand-600 dark:hover:text-brand-400"
          >
            <IconBase name="chevron-left" size={17} />
            {t('route.back')}
          </Link>
        }
      />

      {/* ---- Ocupação da carga ---- */}
      <section
        className={`surface-card rounded-2xl border p-5 shadow-theme-sm ${
          over ? 'border-error-300 dark:border-error-500/40' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-heading">{t('route.load.title')}</h2>
            <p className="mt-0.5 text-xs text-muted">
              {formatDayLabel(route.date, lang)} · {vehicle?.model ?? '—'} ·{' '}
              {t('common.stopsCount', { count: route.stops.length })}
            </p>
          </div>
          <StatusPill kind="route" status={route.status} />
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-themed p-4">
            <p className="text-xs text-muted">{t('route.load.used')}</p>
            <p className="mt-1 text-xl font-bold text-heading">{formatKg(load.total, lang)}</p>
          </div>
          <div className="rounded-xl border border-themed p-4">
            <p className="text-xs text-muted">{t('route.load.capacity')}</p>
            <p className="mt-1 text-xl font-bold text-heading">{formatKg(load.capacity, lang)}</p>
            <p className="mt-0.5 text-xs text-muted">{vehicle?.plate ?? '—'}</p>
          </div>
          <div
            className={`rounded-xl border p-4 ${
              over
                ? 'border-error-300 bg-error-50/60 dark:border-error-500/40 dark:bg-error-500/10'
                : 'border-success-200 bg-success-50/60 dark:border-success-500/30 dark:bg-success-500/10'
            }`}
          >
            <p className={`text-xs ${over ? 'text-error-600 dark:text-error-500' : 'text-success-700 dark:text-success-500'}`}>
              {over ? t('route.load.over') : t('route.load.free')}
            </p>
            <p
              className={`mt-1 text-xl font-bold ${
                over ? 'text-error-600 dark:text-error-500' : 'text-success-700 dark:text-success-500'
              }`}
            >
              {formatKg(over ? load.overflowKg : load.capacity - load.total, lang)}
            </p>
            <p className="mt-0.5 text-xs text-muted">{formatPct(load.ratio * 100, lang, 0)}</p>
          </div>
        </div>

        <div className="mt-5">
          <LoadGauge load={load} lang={lang} />
        </div>
      </section>

      <div className="mt-6">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { label: t('route.tabs.stops'), icon: 'list', content: stopsTab },
            { label: t('route.tabs.map'), icon: 'map-pin', content: mapTab },
            { label: t('route.tabs.run'), icon: 'check-circle', content: runTab },
          ]}
        />
      </div>
    </div>
  )
}
