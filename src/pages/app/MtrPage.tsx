import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ColumnDef } from '@tanstack/react-table'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useWasteStore } from '@/stores/waste'
import { useUiStore } from '@/stores/ui'
import {
  destinationById,
  draftMtrs,
  generatorById,
  mtrTotalKg,
  mtrValidate,
  slugify,
  transporterById,
} from '@/data/query'
import { formatDate, formatKg } from '@/lib/format'
import type { Mtr, MtrStatus } from '@/data/types'
import PageHeader from '@/components/app/PageHeader'
import DataTable from '@/components/ui/DataTable'
import FilterBar, { FilterSelect } from '@/components/ui/FilterBar'
import EmptyState from '@/components/ui/EmptyState'
import IconBase from '@/components/ui/IconBase'
import StatusPill from '@/components/ws/StatusPill'
import MtrForm from '@/components/ws/MtrForm'
import MtrPreview from '@/components/ws/MtrPreview'

const STATUSES: MtrStatus[] = ['rascunho', 'emitido', 'recebido', 'cancelado']

const iconButton =
  'focus-ring rounded-lg border border-themed p-2 text-muted transition hover:text-brand-600 dark:hover:text-brand-400'

export default function MtrPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  usePageTitle(t('mtr.title'))

  const mtrs = useWasteStore((s) => s.mtrs)
  const generators = useWasteStore((s) => s.generators)
  const transporters = useWasteStore((s) => s.transporters)
  const destinations = useWasteStore((s) => s.destinations)
  const materials = useWasteStore((s) => s.materials)
  const saveMtr = useWasteStore((s) => s.saveMtr)
  const issueMtr = useWasteStore((s) => s.issueMtr)
  const setMtrStatus = useWasteStore((s) => s.setMtrStatus)

  const notify = useUiStore((s) => s.notify)
  const notifySuccess = useUiStore((s) => s.notifySuccess)
  const notifyError = useUiStore((s) => s.notifyError)

  // A tela abre num rascunho: é lá que a recusa da emissão fica explicada,
  // com o motivo em português — inclusive a classe fora da licença.
  const [selectedId, setSelectedId] = useState<number | null>(() => draftMtrs(mtrs)[0]?.id ?? mtrs[0]?.id ?? null)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')

  const selected = mtrs.find((m) => m.id === selectedId)
  const drafts = useMemo(() => draftMtrs(mtrs), [mtrs])

  const rows = useMemo(() => {
    const term = slugify(search)
    return mtrs
      .filter((mtr) => {
        if (status && mtr.status !== status) return false
        if (!term) return true
        const generator = generatorById(generators, mtr.generatorId)
        const destination = destinationById(destinations, mtr.destinationId)
        return slugify(`${mtr.number} ${generator?.name ?? ''} ${destination?.name ?? ''}`).includes(term)
      })
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))
  }, [mtrs, generators, destinations, status, search])

  function createDraft() {
    const draft = saveMtr({})
    setSelectedId(draft.id)
    setStatus('')
    notify(t('mtr.saved'), 'info')
  }

  function issue(mtr: Mtr) {
    const validation = issueMtr(mtr.id)
    if (validation.ok) notifySuccess(t('mtr.issued', { number: mtr.number }))
    // A recusa não some da tela: o MtrForm continua listando cada pendência.
    else notifyError(t('mtr.refusedTitle'))
  }

  function markReceived(mtr: Mtr) {
    setMtrStatus(mtr.id, 'recebido')
    notifySuccess(t('mtr.received'))
  }

  function markCanceled(mtr: Mtr) {
    setMtrStatus(mtr.id, 'cancelado')
    notify(t('mtr.canceled'), 'warning')
  }

  const columns = useMemo<ColumnDef<Mtr>[]>(
    () => [
      {
        id: 'number',
        header: t('mtr.columns.number'),
        accessorFn: (mtr) => mtr.number,
        cell: ({ row }) => {
          const mtr = row.original
          const pendings = mtr.status === 'rascunho' ? mtrValidate(mtr, { generators, transporters, destinations, materials }).missing.length : 0
          return (
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => setSelectedId(mtr.id)}
                className="focus-ring block truncate font-mono text-sm font-semibold text-heading transition hover:text-brand-600 dark:hover:text-brand-400"
              >
                {mtr.number}
              </button>
              {mtr.status === 'rascunho' && (
                <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-warning-50 px-2 py-0.5 text-[11px] font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-500">
                  <IconBase name="alert-triangle" size={11} strokeWidth={2.4} />
                  {t('mtr.draftBadge')}
                  {pendings > 0 && <span>· {t('common.reasonsCount', { count: pendings })}</span>}
                </span>
              )}
            </div>
          )
        },
      },
      {
        id: 'generator',
        header: t('mtr.columns.generator'),
        accessorFn: (mtr) => generatorById(generators, mtr.generatorId)?.name ?? '—',
        cell: ({ row }) => {
          const generator = generatorById(generators, row.original.generatorId)
          return (
            <div className="max-w-[14rem]">
              <span className="block truncate text-body">{generator?.name ?? '—'}</span>
              <span className="block truncate text-xs text-muted">
                {generator ? `${generator.address.city}/${generator.address.uf}` : t('mtr.issues.generator')}
              </span>
            </div>
          )
        },
      },
      {
        id: 'destination',
        header: t('mtr.columns.destination'),
        accessorFn: (mtr) => destinationById(destinations, mtr.destinationId)?.name ?? '—',
        cell: ({ row }) => {
          const destination = destinationById(destinations, row.original.destinationId)
          return (
            <div className="max-w-[14rem]">
              <span className="block truncate text-body">{destination?.name ?? '—'}</span>
              <span className="block truncate text-xs text-muted">
                {destination ? t(`destinationKind.${destination.kind}`) : t('mtr.issues.destination')}
              </span>
            </div>
          )
        },
      },
      {
        id: 'kg',
        header: t('mtr.columns.kg'),
        accessorFn: (mtr) => mtrTotalKg(mtr),
        cell: ({ row }) => (
          <span className="whitespace-nowrap font-medium text-heading">{formatKg(mtrTotalKg(row.original), lang)}</span>
        ),
      },
      {
        id: 'status',
        header: t('mtr.columns.status'),
        accessorFn: (mtr) => mtr.status,
        cell: ({ row }) => <StatusPill kind="mtr" status={row.original.status} size="sm" />,
      },
      {
        id: 'issuedAt',
        header: t('mtr.columns.issuedAt'),
        accessorFn: (mtr) => mtr.issuedAt,
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-muted">{formatDate(row.original.issuedAt.slice(0, 10), lang)}</span>
        ),
      },
      {
        id: 'actions',
        header: t('common.actions'),
        enableSorting: false,
        cell: ({ row }) => {
          const mtr = row.original
          return (
            <div className="flex items-center justify-end gap-1">
              <button
                type="button"
                onClick={() => setSelectedId(mtr.id)}
                title={t('common.edit')}
                aria-label={t('common.edit')}
                className={iconButton}
              >
                <IconBase name="edit" size={15} />
              </button>
              {mtr.status === 'emitido' && (
                <button
                  type="button"
                  onClick={() => markReceived(mtr)}
                  title={t('mtr.markReceived')}
                  aria-label={t('mtr.markReceived')}
                  className={`${iconButton} hover:text-success-600`}
                >
                  <IconBase name="check-circle" size={15} />
                </button>
              )}
              {mtr.status !== 'cancelado' && (
                <button
                  type="button"
                  onClick={() => markCanceled(mtr)}
                  title={t('mtr.markCanceled')}
                  aria-label={t('mtr.markCanceled')}
                  className={`${iconButton} hover:border-error-300 hover:text-error-500`}
                >
                  <IconBase name="ban" size={15} />
                </button>
              )}
            </div>
          )
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, lang, generators, transporters, destinations, materials]
  )

  return (
    <div>
      <PageHeader
        title={t('mtr.title')}
        subtitle={t('mtr.subtitle')}
        action={
          <button
            type="button"
            onClick={createDraft}
            className="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            <IconBase name="plus" size={18} />
            {t('mtr.new')}
          </button>
        }
      />

      {/* ---- Editor + prévia: a recusa aparece sem clique nenhum ---------- */}
      {selected && (
        <section className="mb-6 grid gap-5 xl:grid-cols-5">
          <div className="surface-card rounded-2xl border xl:col-span-3">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-themed px-5 py-4">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-muted">{t('mtr.number')}</p>
                <p className="font-mono text-lg font-bold text-heading">{selected.number}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusPill kind="mtr" status={selected.status} size="sm" />
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  title={t('common.close')}
                  aria-label={t('common.close')}
                  className={iconButton}
                >
                  <IconBase name="x" size={16} />
                </button>
              </div>
            </header>
            <div className="p-5">
              <MtrForm
                mtr={selected}
                generators={generators}
                transporters={transporters}
                destinations={destinations}
                materials={materials}
                lang={lang}
                onChange={(patch) => saveMtr({ id: selected.id, ...patch })}
                onIssue={() => issue(selected)}
              />
            </div>
          </div>

          <div className="space-y-3 xl:col-span-2">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-heading">{t('mtr.preview')}</h2>
                <p className="mt-0.5 text-xs text-muted">{t('mtr.previewHint')}</p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-themed px-3 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                <IconBase name="printer" size={14} />
                {t('mtr.print')}
              </button>
            </div>
            <MtrPreview
              mtr={selected}
              generator={generatorById(generators, selected.generatorId)}
              transporter={transporterById(transporters, selected.transporterId)}
              destination={destinationById(destinations, selected.destinationId)}
              materials={materials}
              lang={lang}
            />
          </div>
        </section>
      )}

      <FilterBar search={search} onSearch={setSearch} searchPlaceholder={t('common.search')}>
        <FilterSelect value={status} onChange={setStatus} label={t('mtr.statusFilter')}>
          <option value="">{t('common.all')}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`mtrStatus.${s}`)}
            </option>
          ))}
        </FilterSelect>
        {drafts.length > 0 && (
          <button
            type="button"
            onClick={() => setStatus('rascunho')}
            className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-warning-50 px-3 py-1.5 text-xs font-medium text-warning-700 transition hover:bg-warning-100 dark:bg-warning-500/15 dark:text-warning-500"
          >
            <IconBase name="alert-triangle" size={13} strokeWidth={2.2} />
            {t('mtr.draftBadge')} · {drafts.length}
          </button>
        )}
      </FilterBar>

      {rows.length ? (
        <DataTable columns={columns} data={rows} pageSize={10} searchable={false} />
      ) : (
        <div className="surface-card rounded-2xl border">
          <EmptyState
            icon="file-text"
            title={t('mtr.empty')}
            description={t('mtr.emptyDesc')}
            action={
              <button
                type="button"
                onClick={() => {
                  setStatus('')
                  setSearch('')
                }}
                className="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                {t('common.clearFilters')}
              </button>
            }
          />
        </div>
      )}
    </div>
  )
}
