import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { ApexOptions } from 'apexcharts'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useWasteStore } from '@/stores/waste'
import {
  co2Avoided,
  diversionByMonth,
  diversionRate,
  kgByMaterial,
  lastMonths,
  materialById,
  monthRange,
  routesInRange,
} from '@/data/query'
import { formatMonth, formatPercent, formatTons } from '@/lib/format'
import type { DiversionContext } from '@/data/query'
import type { Range } from '@/data/types'
import ApexChart from '@/components/ui/ApexChart'
import IconBase from '@/components/ui/IconBase'
import KpiCard from '@/components/ws/KpiCard'
import DiversionDonut from '@/components/ws/DiversionDonut'
import StreamPill from '@/components/ws/StreamPill'

/** Divide o texto do método nos trechos entre crases para destacar a fórmula. */
function formulaParts(text: string): { value: string; code: boolean }[] {
  return text.split('`').map((value, i) => ({ value, code: i % 2 === 1 }))
}

export default function TransparencyPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  usePageTitle(t('transparency.title'))

  const weighings = useWasteStore((s) => s.weighings)
  const routes = useWasteStore((s) => s.routes)
  const materials = useWasteStore((s) => s.materials)
  // "Agora" resolvido UMA vez: os 12 meses e o período saem daqui.
  const seededAt = useWasteStore((s) => s.seededAt)

  const ctx = useMemo<DiversionContext>(() => ({ weighings, routes, materials }), [weighings, routes, materials])

  const months = useMemo(() => lastMonths(seededAt, 12), [seededAt])
  const range = useMemo<Range>(
    () => ({ from: monthRange(months[0]).from, to: monthRange(months[months.length - 1]).to }),
    [months]
  )

  const diversion = useMemo(() => diversionRate(ctx, range), [ctx, range])
  const co2Kg = useMemo(() => co2Avoided(ctx, range), [ctx, range])
  const routeCount = useMemo(() => routesInRange(routes, range).length, [routes, range])
  const byMonth = useMemo(() => diversionByMonth(ctx, months), [ctx, months])

  /** Composição do período: kg por material cruzado com o cadastro (nome e cor). */
  const composition = useMemo(() => {
    const byMaterial = kgByMaterial(ctx, range)
    const total = [...byMaterial.values()].reduce((acc, kg) => acc + kg, 0)
    return [...byMaterial.entries()]
      .map(([materialId, kg]) => ({ material: materialById(materials, materialId), kg }))
      .filter((row) => row.material !== undefined && row.kg > 0)
      .map((row) => ({ material: row.material!, kg: row.kg, share: total > 0 ? row.kg / total : 0 }))
      .sort((a, b) => b.kg - a.kg)
  }, [ctx, range, materials])

  // ---- Séries do gráfico mensal (desviado × aterrado, em toneladas) ----
  const monthSeries = useMemo<ApexOptions['series']>(
    () => [
      {
        name: t('transparency.kpi.diverted'),
        data: byMonth.map((m) => Number((m.divertedKg / 1000).toFixed(2))),
      },
      {
        name: t('destinationKind.aterro'),
        data: byMonth.map((m) => Number(((m.totalKg - m.divertedKg) / 1000).toFixed(2))),
      },
    ],
    [byMonth, t]
  )

  const monthOptions = useMemo<ApexOptions>(
    () => ({
      chart: { type: 'bar', stacked: true },
      colors: ['#1f9d55', '#98a2b3'],
      plotOptions: { bar: { columnWidth: '55%', borderRadius: 4, borderRadiusApplication: 'end' } },
      xaxis: {
        categories: byMonth.map((m) => formatMonth(m.month, lang)),
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: { labels: { formatter: (value: number) => formatTons(value * 1000, lang) } },
      tooltip: { y: { formatter: (value: number) => formatTons(value * 1000, lang) } },
      legend: { position: 'top', horizontalAlign: 'left' },
      stroke: { width: 0 },
    }),
    [byMonth, lang]
  )

  // ---- Composição por material (barra horizontal, cor de cada material) ----
  const compositionSeries = useMemo<ApexOptions['series']>(
    () => [
      {
        name: t('common.weight'),
        data: composition.map((row) => Number((row.kg / 1000).toFixed(2))),
      },
    ],
    [composition, t]
  )

  const compositionOptions = useMemo<ApexOptions>(
    () => ({
      chart: { type: 'bar' },
      colors: composition.map((row) => row.material.color),
      plotOptions: { bar: { horizontal: true, distributed: true, borderRadius: 4, barHeight: '65%' } },
      xaxis: {
        categories: composition.map((row) => row.material.name),
        labels: { formatter: (value: string) => formatTons(Number(value) * 1000, lang) },
      },
      legend: { show: false },
      tooltip: { y: { formatter: (value: number) => formatTons(value * 1000, lang) } },
      grid: { xaxis: { lines: { show: true } }, yaxis: { lines: { show: false } } },
    }),
    [composition, lang]
  )

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-title-sm font-bold text-heading">{t('transparency.title')}</h1>
          <p className="mt-2 max-w-2xl text-base text-muted">{t('transparency.subtitle')}</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-400">
          <IconBase name="calendar" size={14} />
          {t('transparency.period')}
        </span>
      </header>

      {/* ---- Os quatro números do período ---- */}
      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label={t('transparency.kpi.diverted')}
          value={formatTons(diversion.divertedKg, lang)}
          icon="refresh-cw"
          accent="brand"
          hint={t('transparency.period')}
        />
        <KpiCard
          label={t('transparency.kpi.total')}
          value={formatTons(diversion.totalKg, lang)}
          icon="truck"
          accent="earth"
          hint={t('common.routesCount', { count: routeCount })}
        />
        <KpiCard
          label={t('transparency.kpi.rate')}
          value={formatPercent(diversion.rate, lang)}
          icon="chart"
          accent="success"
          hint={`${formatTons(diversion.divertedKg, lang)} / ${formatTons(diversion.totalKg, lang)}`}
        />
        <KpiCard
          label={t('transparency.kpi.co2')}
          value={formatTons(co2Kg, lang)}
          icon="sparkles"
          accent="info"
          hint={t('materials.co2Note')}
        />
      </section>

      {/* ---- Toneladas desviadas por mês ---- */}
      <section className="surface-card mt-6 rounded-2xl border p-5 shadow-theme-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-heading">{t('transparency.monthTitle')}</h2>
            <p className="mt-1 text-sm text-muted">{t('transparency.monthSubtitle')}</p>
          </div>
          <p className="text-xs text-muted">{t('transparency.period')}</p>
        </div>
        <div className="mt-4">
          <ApexChart type="bar" series={monthSeries} options={monthOptions} height={330} />
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        {/* ---- Composição por material ---- */}
        <section className="surface-card rounded-2xl border p-5 shadow-theme-sm sm:p-6 lg:col-span-3">
          <h2 className="text-lg font-semibold text-heading">{t('transparency.compositionTitle')}</h2>
          <p className="mt-1 text-sm text-muted">{t('transparency.compositionSubtitle')}</p>
          <div className="mt-4">
            <ApexChart
              type="bar"
              series={compositionSeries}
              options={compositionOptions}
              height={Math.max(260, composition.length * 38)}
            />
          </div>

          <ul className="mt-4 divide-y divide-themed border-t border-themed">
            {composition.map((row) => (
              <li key={row.material.id} className="flex items-center gap-3 py-2.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: row.material.color }}
                />
                <span className="min-w-0 flex-1 truncate text-sm text-heading">{row.material.name}</span>
                <StreamPill stream={row.material.stream} size="sm" withIcon={false} />
                <span className="w-20 shrink-0 text-right text-sm text-body">{formatTons(row.kg, lang)}</span>
                <span className="w-12 shrink-0 text-right text-xs text-muted">
                  {formatPercent(row.share, lang)}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* ---- Participação por fluxo ---- */}
        <section className="surface-card rounded-2xl border p-5 shadow-theme-sm sm:p-6 lg:col-span-2">
          <h2 className="text-lg font-semibold text-heading">{t('transparency.streamTitle')}</h2>
          <p className="mt-1 text-sm text-muted">{t('transparency.period')}</p>
          <div className="mt-4">
            <DiversionDonut result={diversion} lang={lang} height={300} />
          </div>
        </section>
      </div>

      {/* ---- Metodologia ---- */}
      <section className="surface-card mt-6 rounded-2xl border p-5 shadow-theme-sm sm:p-6">
        <div className="flex items-start gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-light-50 text-blue-light-500 dark:bg-blue-light-500/15">
            <IconBase name="info" size={20} />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-heading">{t('transparency.methodTitle')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {formulaParts(t('transparency.methodText')).map((part, i) =>
                part.code ? (
                  <code
                    key={i}
                    className="mx-1 rounded-md bg-brand-50 px-1.5 py-0.5 text-[13px] font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-400"
                  >
                    {part.value}
                  </code>
                ) : (
                  <span key={i}>{part.value}</span>
                )
              )}
            </p>
            <p className="mt-3 text-xs text-muted">
              {t('materials.co2Note')} · {t('common.estimate')}
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
