import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useWasteStore } from '@/stores/waste'
import { useUiStore } from '@/stores/ui'
import { generatorById, materialById, pickupRows, slugify } from '@/data/query'
import { formatDayLabel, formatKg } from '@/lib/format'
import type { PickupRequest, PickupStatus } from '@/data/types'
import PageHeader from '@/components/app/PageHeader'
import FilterBar, { FilterSelect } from '@/components/ui/FilterBar'
import EmptyState from '@/components/ui/EmptyState'
import IconBase from '@/components/ui/IconBase'
import Pagination from '@/components/ui/Pagination'
import Tabs from '@/components/ui/Tabs'
import StatusPill from '@/components/ws/StatusPill'

const STATUSES: PickupStatus[] = ['solicitada', 'agendada', 'em-rota', 'coletada', 'cancelada']
const PER_PAGE = 12

const th = 'px-5 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted'
const td = 'px-5 py-3 text-sm text-body'
const iconButton =
  'focus-ring rounded-lg border border-themed p-2 text-muted transition hover:text-brand-600 dark:hover:text-brand-400'

export default function PickupsPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  usePageTitle(t('pickups.title'))

  const requests = useWasteStore((s) => s.requests)
  const routes = useWasteStore((s) => s.routes)
  const generators = useWasteStore((s) => s.generators)
  const materials = useWasteStore((s) => s.materials)
  const setRequestStatus = useWasteStore((s) => s.setRequestStatus)

  const notify = useUiStore((s) => s.notify)
  const notifySuccess = useUiStore((s) => s.notifySuccess)

  const [tab, setTab] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [generatorId, setGeneratorId] = useState('')
  const [materialId, setMaterialId] = useState('')

  /** Qualquer mexida em filtro volta para a primeira página. */
  function onFilter<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value)
      setPage(1)
    }
  }

  function clearFilters() {
    setSearch('')
    setStatus('')
    setGeneratorId('')
    setMaterialId('')
    setPage(1)
  }

  const sortedGenerators = useMemo(
    () => [...generators].sort((a, b) => a.name.localeCompare(b.name)),
    [generators]
  )

  // ---- Solicitações ------------------------------------------------------
  const requestRows = useMemo(() => {
    const term = slugify(search)
    return requests
      .filter((request) => {
        if (status && request.status !== status) return false
        if (generatorId && String(request.generatorId) !== generatorId) return false
        if (materialId && !request.materialIds.includes(Number(materialId))) return false
        if (!term) return true
        return slugify(`${request.code} ${request.company} ${request.contactName} ${request.city}`).includes(term)
      })
      .sort((a, b) => b.preferredDate.localeCompare(a.preferredDate))
  }, [requests, search, status, generatorId, materialId])

  // ---- Coletas já achatadas das rotas ------------------------------------
  const routeRows = useMemo(() => {
    const term = slugify(search)
    return pickupRows(routes).filter((row) => {
      if (status && row.status !== status) return false
      if (generatorId && String(row.generatorId) !== generatorId) return false
      if (materialId) {
        const generator = generatorById(generators, row.generatorId)
        if (!generator?.materialIds.includes(Number(materialId))) return false
      }
      if (!term) return true
      const generator = generatorById(generators, row.generatorId)
      return slugify(`${row.routeCode} ${generator?.name ?? ''}`).includes(term)
    })
  }, [routes, generators, search, status, generatorId, materialId])

  const total = tab === 0 ? requestRows.length : routeRows.length
  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE))
  const current = Math.min(page, totalPages)
  const slice = <T,>(list: T[]) => list.slice((current - 1) * PER_PAGE, current * PER_PAGE)

  function materialsLabel(ids: number[]) {
    const names = ids.map((id) => materialById(materials, id)?.name).filter((name): name is string => Boolean(name))
    if (!names.length) return '—'
    // Lista longa vira contagem: a coluna não pode empurrar a tabela.
    return names.length > 2 ? t('common.materialsCount', { count: names.length }) : names.join(', ')
  }

  function schedule(request: PickupRequest) {
    setRequestStatus(request.id, 'agendada')
    notifySuccess(t('pickups.scheduled'))
  }

  function cancel(request: PickupRequest) {
    setRequestStatus(request.id, 'cancelada')
    notify(t('pickups.canceled'), 'warning')
  }

  const empty = (
    <div className="surface-card rounded-2xl border">
      <EmptyState
        icon="package"
        title={t('pickups.empty')}
        description={t('pickups.emptyDesc')}
        action={
          <button
            type="button"
            onClick={clearFilters}
            className="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            {t('common.clearFilters')}
          </button>
        }
      />
    </div>
  )

  const requestsTable = requestRows.length ? (
    <div className="surface-card overflow-hidden rounded-2xl border">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[62rem] text-left">
          <thead>
            <tr className="border-b border-themed">
              <th className={th}>{t('pickups.columns.code')}</th>
              <th className={th}>{t('pickups.columns.client')}</th>
              <th className={th}>{t('pickups.columns.kind')}</th>
              <th className={th}>{t('pickups.columns.materials')}</th>
              <th className={`${th} text-right`}>{t('pickups.columns.kg')}</th>
              <th className={th}>{t('pickups.columns.window')}</th>
              <th className={th}>{t('pickups.columns.date')}</th>
              <th className={th}>{t('pickups.columns.status')}</th>
              <th className={`${th} text-right`}>{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {slice(requestRows).map((request) => (
              <tr key={request.id} className="border-b border-themed last:border-0">
                <td className={`${td} whitespace-nowrap font-mono font-semibold text-heading`}>{request.code}</td>
                <td className={td}>
                  <div className="max-w-[16rem]">
                    <span className="block truncate font-medium text-heading">{request.company}</span>
                    <span className="block truncate text-xs text-muted">
                      {request.contactName} · {request.city}/{request.uf}
                    </span>
                    {request.generatorId === null && (
                      <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-blue-light-50 px-2 py-0.5 text-[11px] font-medium text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-500">
                        <IconBase name="globe" size={11} strokeWidth={2.2} />
                        {t('pickups.fromSite')}
                      </span>
                    )}
                  </div>
                </td>
                <td className={`${td} whitespace-nowrap text-muted`}>{t(`kind.${request.kind}`)}</td>
                <td className={`${td} max-w-[14rem] truncate text-muted`}>{materialsLabel(request.materialIds)}</td>
                <td className={`${td} whitespace-nowrap text-right font-medium text-heading`}>
                  {formatKg(request.estimatedKg, lang)}
                </td>
                <td className={`${td} whitespace-nowrap text-muted`}>
                  {request.windowFrom}–{request.windowTo}
                </td>
                <td className={`${td} whitespace-nowrap text-muted`}>
                  {formatDayLabel(request.preferredDate, lang)}
                </td>
                <td className={td}>
                  <StatusPill kind="pickup" status={request.status} size="sm" />
                </td>
                <td className={td}>
                  <div className="flex items-center justify-end gap-1">
                    {(request.status === 'solicitada' || request.status === 'cancelada') && (
                      <button
                        type="button"
                        onClick={() => schedule(request)}
                        title={t('pickups.schedule')}
                        aria-label={t('pickups.schedule')}
                        className={iconButton}
                      >
                        <IconBase name="calendar" size={15} />
                      </button>
                    )}
                    {request.status !== 'cancelada' && request.status !== 'coletada' && (
                      <button
                        type="button"
                        onClick={() => cancel(request)}
                        title={t('pickups.cancel')}
                        aria-label={t('pickups.cancel')}
                        className={`${iconButton} hover:border-error-300 hover:text-error-500`}
                      >
                        <IconBase name="ban" size={15} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  ) : (
    empty
  )

  const routesTable = routeRows.length ? (
    <div className="surface-card overflow-hidden rounded-2xl border">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[54rem] text-left">
          <thead>
            <tr className="border-b border-themed">
              <th className={th}>{t('pickups.columns.route')}</th>
              <th className={`${th} text-right`}>{t('pickups.columns.order')}</th>
              <th className={th}>{t('pickups.columns.client')}</th>
              <th className={`${th} text-right`}>{t('pickups.columns.kg')}</th>
              <th className={th}>{t('pickups.columns.window')}</th>
              <th className={th}>{t('pickups.columns.date')}</th>
              <th className={th}>{t('pickups.columns.status')}</th>
            </tr>
          </thead>
          <tbody>
            {slice(routeRows).map((row) => {
              const generator = generatorById(generators, row.generatorId)
              return (
                <tr key={`${row.routeId}-${row.stopId}`} className="border-b border-themed last:border-0">
                  <td className={`${td} whitespace-nowrap`}>
                    <Link
                      to={`/app/rota/${row.routeId}`}
                      className="font-mono font-semibold text-heading transition hover:text-brand-600 dark:hover:text-brand-400"
                    >
                      {row.routeCode}
                    </Link>
                  </td>
                  <td className={`${td} whitespace-nowrap text-right text-muted`}>{row.order}</td>
                  <td className={td}>
                    <div className="max-w-[18rem]">
                      <span className="block truncate text-heading">{generator?.name ?? '—'}</span>
                      <span className="block truncate text-xs text-muted">
                        {generator ? `${generator.address.district} · ${generator.address.city}` : '—'}
                      </span>
                    </div>
                  </td>
                  <td className={`${td} whitespace-nowrap text-right font-medium text-heading`}>
                    {formatKg(row.estimatedKg, lang)}
                  </td>
                  <td className={`${td} whitespace-nowrap text-muted`}>
                    {row.windowFrom}–{row.windowTo}
                  </td>
                  <td className={`${td} whitespace-nowrap text-muted`}>{formatDayLabel(row.date, lang)}</td>
                  <td className={td}>
                    <StatusPill kind="pickup" status={row.status} size="sm" />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  ) : (
    empty
  )

  return (
    <div>
      <PageHeader title={t('pickups.title')} subtitle={t('pickups.subtitle')} />

      <FilterBar
        search={search}
        onSearch={onFilter(setSearch)}
        searchPlaceholder={t('common.search')}
        action={
          <span className="text-xs text-muted">
            {tab === 0
              ? t('common.itemsCount', { count: requestRows.length })
              : t('common.stopsCount', { count: routeRows.length })}
          </span>
        }
      >
        <FilterSelect value={status} onChange={onFilter(setStatus)} label={t('pickups.filterStatus')}>
          <option value="">{t('common.all')}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`pickupStatus.${s}`)}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect value={generatorId} onChange={onFilter(setGeneratorId)} label={t('pickups.filterClient')}>
          <option value="">{t('common.all')}</option>
          {sortedGenerators.map((generator) => (
            <option key={generator.id} value={generator.id}>
              {generator.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect value={materialId} onChange={onFilter(setMaterialId)} label={t('pickups.filterMaterial')}>
          <option value="">{t('common.all')}</option>
          {materials.map((material) => (
            <option key={material.id} value={material.id}>
              {material.name}
            </option>
          ))}
        </FilterSelect>
      </FilterBar>

      <Tabs
        value={tab}
        onChange={(index) => {
          setTab(index)
          setPage(1)
        }}
        tabs={[
          { label: t('pickups.tabs.requests'), icon: 'list', content: requestsTable },
          { label: t('pickups.tabs.done'), icon: 'truck', content: routesTable },
        ]}
      />

      {totalPages > 1 && (
        <div className="mt-6">
          <Pagination page={current} totalPages={totalPages} onChange={setPage} />
        </div>
      )}
    </div>
  )
}
