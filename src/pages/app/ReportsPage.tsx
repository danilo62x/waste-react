import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useWasteStore } from '@/stores/waste'
import {
  diversionRate,
  kgByMaterial,
  lastMonths,
  materialById,
  monthRange,
  routeProductivity,
  routesInRange,
  settlementByGenerator,
  vehicleById,
} from '@/data/query'
import {
  formatCurrency,
  formatDayLabel,
  formatKg,
  formatMonth,
  formatNumber,
  formatPercent,
  formatSignedCurrency,
  formatTons,
} from '@/lib/format'
import PageHeader from '@/components/app/PageHeader'
import Tabs from '@/components/ui/Tabs'
import IconBase from '@/components/ui/IconBase'
import KpiCard from '@/components/ws/KpiCard'
import StreamPill from '@/components/ws/StreamPill'

export default function ReportsPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  usePageTitle(t('reports.title'))

  const generators = useWasteStore((s) => s.generators)
  const materials = useWasteStore((s) => s.materials)
  const weighings = useWasteStore((s) => s.weighings)
  const routes = useWasteStore((s) => s.routes)
  const vehicles = useWasteStore((s) => s.vehicles)
  // "Agora" resolvido UMA vez: tudo abaixo é determinístico a partir daqui.
  const seededAt = useWasteStore((s) => s.seededAt)

  const [tab, setTab] = useState(0)
  const [month, setMonth] = useState('')

  const ctx = useMemo(() => ({ weighings, routes, materials }), [weighings, routes, materials])
  const months = useMemo(() => lastMonths(seededAt, 12), [seededAt])
  const activeMonth = month || months[months.length - 1]
  const range = useMemo(() => monthRange(activeMonth), [activeMonth])

  // ---- 1) Desvio de aterro por cliente — derivado das pesagens -----------
  const diversionRows = useMemo(
    () =>
      generators
        .map((generator) => ({ generator, result: diversionRate(ctx, range, generator.id) }))
        .filter((row) => row.result.totalKg > 0)
        .sort((a, b) => b.result.rate - a.result.rate),
    [ctx, generators, range]
  )

  // ---- 2) Receita × custo por material ------------------------------------
  const finance = useMemo(() => {
    const byMaterial = kgByMaterial(ctx, range)
    const lines = [...byMaterial.entries()]
      .map(([materialId, kg]) => {
        const material = materialById(materials, materialId)
        return { materialId, material, kg, value: (kg / 1000) * (material?.pricePerTon ?? 0) }
      })
      .filter((line) => line.material)
      .sort((a, b) => a.value - b.value)

    let credits = 0
    let debits = 0
    for (const line of lines) {
      if (line.value < 0) credits += -line.value
      else debits += line.value
    }
    return { lines, credits, debits, net: debits - credits }
  }, [ctx, materials, range])

  const byClient = useMemo(
    () => settlementByGenerator(ctx, generators, activeMonth).slice(0, 10),
    [ctx, generators, activeMonth]
  )

  // ---- 3) Produtividade das rotas concluídas ------------------------------
  const productivityRows = useMemo(
    () =>
      routesInRange(routes, range)
        .filter((route) => route.status === 'concluida')
        .map((route) => ({ route, stats: routeProductivity(route, weighings) }))
        .sort((a, b) => b.stats.netKg - a.stats.netKg),
    [routes, range, weighings]
  )

  const favorsClient = finance.net < 0

  const diversionTab = (
    <section>
      <header className="mb-4">
        <h2 className="text-base font-semibold text-heading">{t('reports.diversion.title')}</h2>
        <p className="mt-0.5 text-sm text-muted">{t('reports.diversion.subtitle')}</p>
      </header>

      {diversionRows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead>
              <tr className="border-b border-themed text-xs uppercase tracking-wider text-muted">
                <th className="px-4 py-3 font-medium">{t('reports.diversion.columns.client')}</th>
                <th className="px-4 py-3 text-right font-medium">{t('reports.diversion.columns.total')}</th>
                <th className="px-4 py-3 text-right font-medium">{t('reports.diversion.columns.diverted')}</th>
                <th className="w-64 px-4 py-3 font-medium">{t('reports.diversion.columns.rate')}</th>
              </tr>
            </thead>
            <tbody>
              {diversionRows.map(({ generator, result }) => (
                <tr key={generator.id} className="border-b border-themed last:border-0">
                  <td className="px-4 py-3">
                    <p className="max-w-[18rem] truncate font-medium text-heading">{generator.name}</p>
                    <p className="truncate text-xs text-muted">
                      {t(`kind.${generator.kind}`)} · {generator.address.city}/{generator.address.uf}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-muted">
                    {formatTons(result.totalKg, lang)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-body">
                    {formatTons(result.divertedKg, lang)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                        <div
                          className="h-full rounded-full bg-brand-500"
                          style={{ width: `${Math.min(100, Math.round(result.rate * 100))}%` }}
                        />
                      </div>
                      <span className="w-12 shrink-0 text-right font-semibold text-heading">
                        {formatPercent(result.rate, lang)}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="py-12 text-center text-sm text-muted">{t('reports.diversion.empty')}</p>
      )}
    </section>
  )

  const financeTab = (
    <section className="space-y-6">
      <header>
        <h2 className="text-base font-semibold text-heading">{t('reports.finance.title')}</h2>
        <p className="mt-0.5 text-sm text-muted">{t('reports.finance.subtitle')}</p>
      </header>

      {finance.lines.length ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard
              label={t('reports.finance.credits')}
              value={formatCurrency(finance.credits, lang)}
              icon="banknote"
              accent="success"
            />
            <KpiCard
              label={t('reports.finance.debits')}
              value={formatCurrency(finance.debits, lang)}
              icon="receipt"
              accent="warning"
            />
            {/* O resultado do mês pode fechar negativo — e isso é a favor do cliente. */}
            <KpiCard
              label={t('reports.finance.net')}
              value={formatSignedCurrency(finance.net, lang)}
              icon="calculator"
              accent={favorsClient ? 'success' : 'brand'}
              hint={favorsClient ? t('reports.finance.favorClient') : t('reports.finance.favorCompany')}
            />
          </div>

          <div
            className={`rounded-xl border p-4 ${
              favorsClient
                ? 'border-success-200 bg-success-50 dark:border-success-500/30 dark:bg-success-500/10'
                : 'border-themed bg-gray-50 dark:bg-white/5'
            }`}
          >
            <p
              className={`flex items-center gap-2 text-sm font-semibold ${
                favorsClient ? 'text-success-700 dark:text-success-500' : 'text-heading'
              }`}
            >
              <IconBase name={favorsClient ? 'check-circle' : 'info'} size={16} />
              {favorsClient ? t('reports.finance.favorClient') : t('reports.finance.favorCompany')}
              <span className="font-bold">{formatSignedCurrency(finance.net, lang)}</span>
            </p>
            <p className="mt-1 text-xs text-muted">{t('reports.finance.note')}</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead>
                <tr className="border-b border-themed text-xs uppercase tracking-wider text-muted">
                  <th className="px-4 py-3 font-medium">{t('reports.finance.columns.material')}</th>
                  <th className="px-4 py-3 text-right font-medium">{t('reports.finance.columns.kg')}</th>
                  <th className="px-4 py-3 text-right font-medium">{t('common.perTon')}</th>
                  <th className="px-4 py-3 text-right font-medium">{t('reports.finance.columns.value')}</th>
                </tr>
              </thead>
              <tbody>
                {finance.lines.map((line) => (
                  <tr key={line.materialId} className="border-b border-themed last:border-0">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {line.material && <StreamPill stream={line.material.stream} size="sm" withIcon={false} />}
                        <span className="font-medium text-heading">{line.material?.name}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-muted">{formatKg(line.kg, lang)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-muted">
                      {formatSignedCurrency(line.material?.pricePerTon ?? 0, lang)}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${
                        line.value < 0 ? 'text-success-600 dark:text-success-500' : 'text-body'
                      }`}
                    >
                      {formatSignedCurrency(line.value, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-themed">
                  <td className="px-4 py-3 font-semibold text-heading" colSpan={3}>
                    {t('reports.finance.net')}
                  </td>
                  <td
                    className={`whitespace-nowrap px-4 py-3 text-right text-base font-bold ${
                      favorsClient ? 'text-success-600 dark:text-success-500' : 'text-heading'
                    }`}
                  >
                    {formatSignedCurrency(finance.net, lang)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold text-heading">{t('reports.finance.byClient')}</h3>
            <ul className="divide-y divide-themed rounded-xl border border-themed">
              {byClient.map(({ generator, settlement }) => (
                <li key={generator.id} className="flex items-center justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-heading">{generator.name}</p>
                    <p className="truncate text-xs text-muted">
                      {t('reports.finance.credits')} {formatCurrency(settlement.credits, lang)} ·{' '}
                      {t('reports.finance.debits')} {formatCurrency(settlement.debits, lang)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-sm font-bold ${
                      settlement.total < 0 ? 'text-success-600 dark:text-success-500' : 'text-heading'
                    }`}
                  >
                    {formatSignedCurrency(settlement.total, lang)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : (
        <p className="py-12 text-center text-sm text-muted">{t('reports.finance.empty')}</p>
      )}
    </section>
  )

  const productivityTab = (
    <section>
      <header className="mb-4">
        <h2 className="text-base font-semibold text-heading">{t('reports.productivity.title')}</h2>
        <p className="mt-0.5 text-sm text-muted">{t('reports.productivity.subtitle')}</p>
      </header>

      {productivityRows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead>
              <tr className="border-b border-themed text-xs uppercase tracking-wider text-muted">
                <th className="px-4 py-3 font-medium">{t('reports.productivity.columns.route')}</th>
                <th className="px-4 py-3 font-medium">{t('reports.productivity.columns.date')}</th>
                <th className="px-4 py-3 font-medium">{t('reports.productivity.columns.vehicle')}</th>
                <th className="px-4 py-3 text-right font-medium">{t('reports.productivity.columns.stops')}</th>
                <th className="px-4 py-3 text-right font-medium">{t('reports.productivity.columns.net')}</th>
                <th className="px-4 py-3 text-right font-medium">{t('reports.productivity.columns.perStop')}</th>
                <th className="px-4 py-3 text-right font-medium">{t('reports.productivity.columns.perHour')}</th>
              </tr>
            </thead>
            <tbody>
              {productivityRows.map(({ route, stats }) => {
                const vehicle = vehicleById(vehicles, route.vehicleId)
                return (
                  <tr key={route.id} className="border-b border-themed last:border-0">
                    <td className="px-4 py-3">
                      <p className="font-medium text-heading">{route.code}</p>
                      <p className="truncate text-xs text-muted">{route.driver}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDayLabel(route.date, lang)}</td>
                    <td className="px-4 py-3">
                      <p className="text-body">{vehicle?.plate ?? '—'}</p>
                      <p className="truncate text-xs text-muted">{vehicle?.model}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-muted">
                      <span className="font-medium text-body">{stats.doneStops}</span>/{stats.stops}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-heading">
                      {formatKg(stats.netKg, lang)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-muted">
                      {formatKg(stats.kgPerStop, lang)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-muted">
                      {formatNumber(Math.round(stats.kgPerHour), lang)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="py-12 text-center text-sm text-muted">{t('reports.productivity.empty')}</p>
      )}
    </section>
  )

  return (
    <div>
      <PageHeader
        title={t('reports.title')}
        subtitle={t('reports.subtitle')}
        action={
          <label className="flex items-center gap-2 text-sm text-muted">
            <span className="whitespace-nowrap">{t('reports.month')}</span>
            <select
              value={activeMonth}
              onChange={(e) => setMonth(e.target.value)}
              className="focus-ring h-11 rounded-lg border border-themed bg-transparent px-3 text-sm text-body"
            >
              {[...months].reverse().map((m) => (
                <option key={m} value={m}>
                  {formatMonth(m, lang)}
                </option>
              ))}
            </select>
          </label>
        }
      />

      <div className="surface-card rounded-2xl border p-5">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { label: t('reports.tabs.diversion'), icon: 'refresh-cw', content: diversionTab },
            { label: t('reports.tabs.finance'), icon: 'banknote', content: financeTab },
            { label: t('reports.tabs.productivity'), icon: 'truck', content: productivityTab },
          ]}
        />
      </div>
    </div>
  )
}
