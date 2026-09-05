import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useWasteStore } from '@/stores/waste'
import {
  collectedByDay,
  collectedKg,
  divergentWeighings,
  diversionRate,
  draftMtrs,
  expiringLicenses,
  kgByMaterial,
  materialById,
  mtrTotalKg,
  overloadedRoutes,
  routeLoad,
  routesOfDay,
  vehicleById,
  weighingCheck,
} from '@/data/query'
import { formatDate, formatDayLabel, formatKg, formatNumber, formatPercent, formatSignedPct } from '@/lib/format'
import type { Range } from '@/data/types'
import PageHeader from '@/components/app/PageHeader'
import ApexChart from '@/components/ui/ApexChart'
import EmptyState from '@/components/ui/EmptyState'
import IconBase from '@/components/ui/IconBase'
import KpiCard from '@/components/ws/KpiCard'
import LoadGauge from '@/components/ws/LoadGauge'
import StatusPill from '@/components/ws/StatusPill'

const DAY_MS = 86_400_000
const WINDOW_DAYS = 30

/** "YYYY-MM-DD" de um instante — o "agora" da tela sai daqui, uma vez só. */
function dayOf(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

type AlertTone = 'error' | 'warning' | 'info'

interface OpsAlert {
  id: string
  tone: AlertTone
  icon: string
  text: string
  to: string
}

const ALERT_BG: Record<AlertTone, string> = {
  error: 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500',
  warning: 'bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-500',
  info: 'bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-blue-light-500',
}

export default function DashboardPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  usePageTitle(t('dashboard.title'))

  const materials = useWasteStore((s) => s.materials)
  const generators = useWasteStore((s) => s.generators)
  const vehicles = useWasteStore((s) => s.vehicles)
  const routes = useWasteStore((s) => s.routes)
  const weighings = useWasteStore((s) => s.weighings)
  const mtrs = useWasteStore((s) => s.mtrs)
  const destinations = useWasteStore((s) => s.destinations)
  // "Agora" resolvido UMA vez pela semente da base — nada de `Date.now()` no render.
  const now = useWasteStore((s) => s.seededAt)

  const today = useMemo(() => dayOf(now), [now])
  const range30 = useMemo<Range>(() => ({ from: dayOf(now - (WINDOW_DAYS - 1) * DAY_MS), to: today }), [now, today])

  const ctx = useMemo(() => ({ weighings, routes, materials }), [weighings, routes, materials])

  // ---- KPIs -------------------------------------------------------------
  const collectedToday = useMemo(() => collectedKg(ctx, { from: today, to: today }), [ctx, today])
  const diversion = useMemo(() => diversionRate(ctx, range30), [ctx, range30])
  const running = useMemo(() => routes.filter((r) => r.status === 'em-curso'), [routes])
  const drafts = useMemo(() => draftMtrs(mtrs), [mtrs])
  const runningStops = useMemo(() => running.reduce((acc, r) => acc + r.stops.length, 0), [running])
  const draftKg = useMemo(() => drafts.reduce((acc, m) => acc + mtrTotalKg(m), 0), [drafts])

  // ---- Coleta por dia ---------------------------------------------------
  const byDay = useMemo(() => collectedByDay(ctx, range30), [ctx, range30])

  const daySeries = useMemo(
    () => [{ name: t('dashboard.chart.title'), data: byDay.map((d) => Math.round(d.kg)) }],
    [byDay, t]
  )

  const dayOptions = useMemo(
    () => ({
      chart: { id: 'ws-collected-by-day' },
      colors: ['#12b76a'],
      xaxis: {
        categories: byDay.map((d) => formatDayLabel(d.date, lang)),
        labels: { rotate: 0, hideOverlappingLabels: true },
        tickAmount: 8,
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: { labels: { formatter: (v: number) => formatNumber(Math.round(v), lang) } },
      fill: { type: 'gradient', gradient: { opacityFrom: 0.35, opacityTo: 0.03 } },
      tooltip: { y: { formatter: (v: number) => formatKg(v, lang) } },
    }),
    [byDay, lang]
  )

  // ---- Composição por material -----------------------------------------
  const composition = useMemo(() => {
    const map = kgByMaterial(ctx, range30)
    return [...map.entries()]
      .map(([materialId, kg]) => ({ material: materialById(materials, materialId), kg }))
      .filter((row): row is { material: NonNullable<typeof row.material>; kg: number } => Boolean(row.material))
      .sort((a, b) => b.kg - a.kg)
  }, [ctx, range30, materials])

  const compositionSeries = useMemo(() => composition.map((row) => Math.round(row.kg)), [composition])

  const compositionOptions = useMemo(
    () => ({
      chart: { id: 'ws-composition' },
      labels: composition.map((row) => row.material.name),
      colors: composition.map((row) => row.material.color),
      stroke: { width: 0 },
      legend: { position: 'bottom' as const, itemMargin: { horizontal: 8, vertical: 3 } },
      plotOptions: { pie: { donut: { size: '62%' } } },
      tooltip: { y: { formatter: (v: number) => formatKg(v, lang) } },
    }),
    [composition, lang]
  )

  // ---- Alertas ----------------------------------------------------------
  // Toda linha aqui sai de uma regra de `query.ts`: capacidade estourada,
  // rateio fora da tolerância, licença vencendo e manifesto em rascunho.
  const alerts = useMemo<OpsAlert[]>(() => {
    const out: OpsAlert[] = []

    for (const route of overloadedRoutes(routes, vehicles)) {
      const load = routeLoad(route, vehicles)
      out.push({
        id: `overload-${route.id}`,
        tone: 'error',
        icon: 'alert-triangle',
        text: t('dashboard.alerts.overload', {
          route: route.code,
          kg: formatKg(load.overflowKg, lang),
          order: load.overflowFromOrder,
        }),
        to: `/app/rota/${route.id}`,
      })
    }

    for (const weighing of divergentWeighings(weighings)) {
      const check = weighingCheck(weighing)
      out.push({
        id: `divergence-${weighing.id}`,
        tone: 'warning',
        icon: 'calculator',
        text: t('dashboard.alerts.divergence', {
          ticket: weighing.ticket,
          pct: formatSignedPct(check.diffPct, lang),
        }),
        to: '/app/balanca',
      })
    }

    for (const destination of expiringLicenses(destinations, now, 45)) {
      out.push({
        id: `license-${destination.id}`,
        tone: 'warning',
        icon: 'shield-check',
        text: t('dashboard.alerts.license', {
          name: destination.name,
          date: formatDate(destination.licenseUntil, lang),
        }),
        to: '/app/configuracoes',
      })
    }

    if (drafts.length) {
      out.push({
        id: 'drafts',
        tone: 'info',
        icon: 'file-text',
        text: t('dashboard.alerts.drafts', { count: drafts.length }),
        to: '/app/mtr',
      })
    }

    return out
  }, [routes, vehicles, weighings, destinations, drafts, now, lang, t])

  // ---- Rotas de hoje ----------------------------------------------------
  const todayRoutes = useMemo(() => routesOfDay(routes, today), [routes, today])

  return (
    <div>
      <PageHeader title={t('dashboard.title')} subtitle={t('dashboard.subtitle')} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={t('dashboard.kpi.collectedToday')}
          value={formatKg(collectedToday, lang)}
          hint={formatDayLabel(today, lang)}
          icon="truck"
          accent="brand"
        />
        <KpiCard
          label={t('dashboard.kpi.diversion')}
          value={formatPercent(diversion.rate, lang)}
          hint={`${formatKg(diversion.divertedKg, lang)} / ${formatKg(diversion.totalKg, lang)}`}
          icon="refresh-cw"
          accent="success"
        />
        <KpiCard
          label={t('dashboard.kpi.routesRunning')}
          value={formatNumber(running.length, lang)}
          hint={t('common.stopsCount', { count: runningStops })}
          icon="map-pin"
          accent="warning"
        />
        <KpiCard
          label={t('dashboard.kpi.mtrPending')}
          value={formatNumber(drafts.length, lang)}
          hint={formatKg(draftKg, lang)}
          icon="file-text"
          accent="info"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {/* ---- Coleta por dia ---- */}
        <section className="surface-card min-w-0 rounded-2xl border p-5 shadow-theme-sm xl:col-span-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-heading">{t('dashboard.chart.title')}</h2>
            <p className="text-xs text-muted">{t('dashboard.chart.subtitle')}</p>
          </div>
          {byDay.length ? (
            <div className="mt-4">
              <ApexChart type="area" height={290} series={daySeries} options={dayOptions} />
            </div>
          ) : (
            <EmptyState icon="chart" title={t('common.noResults')} />
          )}
        </section>

        {/* ---- Composição por material ---- */}
        <section className="surface-card min-w-0 rounded-2xl border p-5 shadow-theme-sm">
          <h2 className="text-base font-semibold text-heading">{t('dashboard.composition.title')}</h2>
          <p className="mt-1 text-xs text-muted">{t('dashboard.composition.subtitle')}</p>
          {composition.length ? (
            <div className="mt-4">
              <ApexChart type="donut" height={300} series={compositionSeries} options={compositionOptions} />
            </div>
          ) : (
            <EmptyState icon="package" title={t('common.noResults')} />
          )}
        </section>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {/* ---- Alertas ---- */}
        <section className="surface-card min-w-0 rounded-2xl border p-5 shadow-theme-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-heading">{t('dashboard.alerts.title')}</h2>
            {alerts.length > 0 && (
              <span className="rounded-full bg-error-50 px-2.5 py-1 text-xs font-semibold text-error-600 dark:bg-error-500/15 dark:text-error-500">
                {t('common.itemsCount', { count: alerts.length })}
              </span>
            )}
          </div>

          {alerts.length ? (
            <ul className="mt-4 divide-y divide-themed">
              {alerts.map((alert) => (
                <li key={alert.id}>
                  <Link
                    to={alert.to}
                    className="group flex items-center gap-3 py-3 transition hover:bg-gray-50 dark:hover:bg-white/[0.03]"
                  >
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${ALERT_BG[alert.tone]}`}>
                      <IconBase name={alert.icon} size={17} strokeWidth={2} />
                    </span>
                    <p className="min-w-0 flex-1 text-sm text-body group-hover:text-heading">{alert.text}</p>
                    <IconBase name="chevron-right" size={16} className="shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon="check-circle"
              title={t('dashboard.alerts.none')}
              description={t('dashboard.alerts.noneDesc')}
            />
          )}
        </section>

        {/* ---- Rotas de hoje ---- */}
        <section className="surface-card min-w-0 rounded-2xl border p-5 shadow-theme-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-heading">{t('dashboard.routesToday.title')}</h2>
            <Link to="/app/rotas" className="text-xs font-medium text-brand-500 transition hover:text-brand-600">
              {t('common.viewAll')}
            </Link>
          </div>

          {todayRoutes.length ? (
            <ul className="mt-4 flex flex-col gap-3">
              {todayRoutes.map((route) => {
                const load = routeLoad(route, vehicles)
                const vehicle = vehicleById(vehicles, route.vehicleId)
                const over = load.overflowFromOrder !== null
                return (
                  <li
                    key={route.id}
                    className={`rounded-xl border p-4 transition ${
                      over
                        ? 'border-error-300 bg-error-50/40 dark:border-error-500/40 dark:bg-error-500/5'
                        : 'border-themed'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        to={`/app/rota/${route.id}`}
                        className="text-sm font-semibold text-heading transition hover:text-brand-600 dark:hover:text-brand-400"
                      >
                        {route.code}
                      </Link>
                      <StatusPill kind="route" status={route.status} size="sm" />
                    </div>
                    <p className="mt-1 truncate text-xs text-muted">
                      {vehicle?.plate ?? '—'} · {vehicle?.model ?? '—'} · {route.driver} ·{' '}
                      {t('common.stopsCount', { count: route.stops.length })}
                    </p>
                    <div className="mt-3">
                      <LoadGauge load={load} lang={lang} size="sm" />
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState
              icon="truck"
              title={t('dashboard.routesToday.empty')}
              description={t('dashboard.routesToday.emptyDesc')}
              action={
                <Link
                  to="/app/rotas"
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  <IconBase name="truck" size={17} />
                  {t('routes.title')}
                </Link>
              }
            />
          )}
        </section>
      </div>
    </div>
  )
}
