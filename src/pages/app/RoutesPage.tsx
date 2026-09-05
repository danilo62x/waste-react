import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useWasteStore } from '@/stores/waste'
import { routeLoad, vehicleById } from '@/data/query'
import { formatDayLabel, formatKg, formatPct } from '@/lib/format'
import type { Route, RouteLoad, RouteStatus } from '@/data/types'
import PageHeader from '@/components/app/PageHeader'
import FilterBar, { FilterSelect } from '@/components/ui/FilterBar'
import EmptyState from '@/components/ui/EmptyState'
import IconBase from '@/components/ui/IconBase'
import Pagination from '@/components/ui/Pagination'
import SwitchToggle from '@/components/ui/SwitchToggle'
import LoadGauge from '@/components/ws/LoadGauge'
import StatusPill from '@/components/ws/StatusPill'

const PAGE_SIZE = 12
const STATUSES: RouteStatus[] = ['planejada', 'em-curso', 'concluida']

interface RouteRow {
  route: Route
  load: RouteLoad
  over: boolean
}

export default function RoutesPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  usePageTitle(t('routes.title'))

  const routes = useWasteStore((s) => s.routes)
  const vehicles = useWasteStore((s) => s.vehicles)

  const [date, setDate] = useState('')
  const [vehicleId, setVehicleId] = useState('')
  const [status, setStatus] = useState('')
  const [onlyOverloaded, setOnlyOverloaded] = useState(false)
  const [page, setPage] = useState(1)

  // Toda a lista já vem com a carga resolvida: a ocupação é o que a tela
  // ordena, filtra e destaca, então calcular uma vez evita `routeLoad` por célula.
  const rows = useMemo<RouteRow[]>(
    () =>
      [...routes]
        .sort((a, b) => b.date.localeCompare(a.date) || a.vehicleId - b.vehicleId)
        .map((route) => {
          const load = routeLoad(route, vehicles)
          return { route, load, over: load.overflowFromOrder !== null }
        }),
    [routes, vehicles]
  )

  const dates = useMemo(() => [...new Set(rows.map((r) => r.route.date))], [rows])

  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        if (date && row.route.date !== date) return false
        if (vehicleId && String(row.route.vehicleId) !== vehicleId) return false
        if (status && row.route.status !== status) return false
        if (onlyOverloaded && !row.over) return false
        return true
      }),
    [rows, date, vehicleId, status, onlyOverloaded]
  )

  const overCount = useMemo(() => filtered.filter((r) => r.over).length, [filtered])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  // Trocou o filtro, volta para a primeira página — senão a lista some.
  useEffect(() => {
    setPage(1)
  }, [date, vehicleId, status, onlyOverloaded])

  const hasFilters = Boolean(date || vehicleId || status || onlyOverloaded)

  function clearFilters() {
    setDate('')
    setVehicleId('')
    setStatus('')
    setOnlyOverloaded(false)
  }

  return (
    <div>
      <PageHeader
        title={t('routes.title')}
        subtitle={t('routes.subtitle')}
        action={
          <button
            type="button"
            onClick={() => setOnlyOverloaded(true)}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-error-300 bg-error-50 px-4 text-sm font-medium text-error-600 transition hover:bg-error-100 dark:border-error-500/40 dark:bg-error-500/10 dark:text-error-500 dark:hover:bg-error-500/20"
          >
            <IconBase name="alert-triangle" size={17} strokeWidth={2} />
            {t('routes.overflowTitle')}
            <span className="rounded-full bg-error-500 px-2 py-0.5 text-xs font-bold text-white">
              {rows.filter((r) => r.over).length}
            </span>
          </button>
        }
      />

      <FilterBar
        action={
          hasFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="text-sm font-medium text-brand-500 transition hover:text-brand-600"
            >
              {t('common.clearFilters')}
            </button>
          ) : undefined
        }
      >
        <FilterSelect label={t('routes.filterDate')} value={date} onChange={setDate}>
          <option value="">{t('common.all')}</option>
          {dates.map((d) => (
            <option key={d} value={d}>
              {formatDayLabel(d, lang)}
            </option>
          ))}
        </FilterSelect>

        <FilterSelect label={t('routes.filterVehicle')} value={vehicleId} onChange={setVehicleId}>
          <option value="">{t('common.all')}</option>
          {vehicles.map((v) => (
            <option key={v.id} value={String(v.id)}>
              {v.plate} — {v.model}
            </option>
          ))}
        </FilterSelect>

        <FilterSelect label={t('routes.filterStatus')} value={status} onChange={setStatus}>
          <option value="">{t('common.all')}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`routeStatus.${s}`)}
            </option>
          ))}
        </FilterSelect>

        <label className="flex items-center gap-2 text-sm text-muted">
          <SwitchToggle checked={onlyOverloaded} onChange={setOnlyOverloaded} size="sm" />
          <span className="whitespace-nowrap">{t('routes.onlyOverloaded')}</span>
        </label>
      </FilterBar>

      {/* Resumo do filtro: quantas rotas e quantas passam do teto do veículo. */}
      <div className="mb-5 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-gray-100 px-3 py-1 font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300">
          {t('common.routesCount', { count: filtered.length })}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-error-50 px-3 py-1 font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500">
          <IconBase name="alert-triangle" size={13} strokeWidth={2.2} />
          {t('routes.overflowTitle')}: {overCount}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-success-50 px-3 py-1 font-medium text-success-700 dark:bg-success-500/15 dark:text-success-500">
          <IconBase name="check-circle" size={13} strokeWidth={2.2} />
          {t('routes.withinCapacity')}: {filtered.length - overCount}
        </span>
      </div>

      {pageRows.length ? (
        <>
          <div className="surface-card overflow-hidden rounded-2xl border shadow-theme-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[68rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-themed text-xs uppercase tracking-wider text-muted">
                    <th className="px-5 py-3 font-medium">{t('routes.columns.code')}</th>
                    <th className="px-5 py-3 font-medium">{t('routes.columns.date')}</th>
                    <th className="px-5 py-3 font-medium">{t('routes.columns.vehicle')}</th>
                    <th className="px-5 py-3 font-medium">{t('routes.columns.driver')}</th>
                    <th className="px-5 py-3 font-medium">{t('routes.columns.stops')}</th>
                    <th className="w-72 px-5 py-3 font-medium">{t('routes.columns.load')}</th>
                    <th className="px-5 py-3 font-medium">{t('routes.columns.status')}</th>
                    <th className="px-5 py-3 text-right font-medium">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map(({ route, load, over }) => {
                    const vehicle = vehicleById(vehicles, route.vehicleId)
                    return (
                      <tr
                        key={route.id}
                        className={`border-b border-themed last:border-0 ${
                          over ? 'bg-error-50/50 dark:bg-error-500/[0.07]' : ''
                        }`}
                      >
                        <td className="px-5 py-3">
                          <div className={`border-l-2 pl-3 ${over ? 'border-error-500' : 'border-transparent'}`}>
                            <Link
                              to={`/app/rota/${route.id}`}
                              className="font-semibold text-heading transition hover:text-brand-600 dark:hover:text-brand-400"
                            >
                              {route.code}
                            </Link>
                            {over && (
                              <span className="mt-1 flex w-fit items-center gap-1 rounded-full bg-error-500 px-2 py-0.5 text-[11px] font-semibold text-white">
                                <IconBase name="alert-triangle" size={11} strokeWidth={2.4} />
                                {t('routes.overflowTitle')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-body">{formatDayLabel(route.date, lang)}</td>
                        <td className="px-5 py-3">
                          <span className="block font-medium text-body">{vehicle?.plate ?? '—'}</span>
                          <span className="block truncate text-xs text-muted">{vehicle?.model ?? '—'}</span>
                        </td>
                        <td className="max-w-[12rem] truncate px-5 py-3 text-body">{route.driver}</td>
                        <td className="whitespace-nowrap px-5 py-3 text-body">
                          {t('common.stopsCount', { count: route.stops.length })}
                        </td>
                        <td className="px-5 py-3">
                          <LoadGauge load={load} lang={lang} size="sm" />
                        </td>
                        <td className="px-5 py-3">
                          <StatusPill kind="route" status={route.status} size="sm" />
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex justify-end">
                            <Link
                              to={`/app/rota/${route.id}`}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-themed px-3 py-2 text-xs font-medium text-body transition hover:border-brand-300 hover:text-brand-600 dark:hover:text-brand-400"
                            >
                              {t('routes.open')}
                              <IconBase name="chevron-right" size={14} />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* A mesma leitura em cartão para telas pequenas fica cara; a tabela
              rola na horizontal e o resumo do estouro vem repetido abaixo. */}
          {overCount > 0 && (
            <ul className="mt-4 flex flex-col gap-2">
              {pageRows
                .filter((row) => row.over)
                .map(({ route, load }) => (
                  <li
                    key={route.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-error-300 bg-error-50/60 px-4 py-3 text-sm dark:border-error-500/40 dark:bg-error-500/10"
                  >
                    <IconBase name="alert-triangle" size={16} strokeWidth={2.2} className="text-error-500" />
                    <Link to={`/app/rota/${route.id}`} className="font-semibold text-error-600 dark:text-error-500">
                      {route.code}
                    </Link>
                    <span className="text-error-600 dark:text-error-500">
                      {t('routes.overflowText', {
                        kg: formatKg(load.overflowKg, lang),
                        order: load.overflowFromOrder,
                      })}
                    </span>
                    <span className="ml-auto text-xs font-medium text-error-600 dark:text-error-500">
                      {formatKg(load.total, lang)} / {formatKg(load.capacity, lang)} ·{' '}
                      {formatPct(load.ratio * 100, lang, 0)}
                    </span>
                  </li>
                ))}
            </ul>
          )}

          {totalPages > 1 && (
            <div className="mt-6">
              <Pagination page={page} totalPages={totalPages} onChange={setPage} />
            </div>
          )}
        </>
      ) : (
        <div className="surface-card rounded-2xl border">
          <EmptyState
            icon="truck"
            title={t('routes.empty')}
            description={t('routes.emptyDesc')}
            action={
              hasFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  <IconBase name="refresh-cw" size={17} />
                  {t('common.clearFilters')}
                </button>
              ) : undefined
            }
          />
        </div>
      )}
    </div>
  )
}
