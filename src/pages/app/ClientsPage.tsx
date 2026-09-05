import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useWasteStore } from '@/stores/waste'
import { useUiStore } from '@/stores/ui'
import { wsImage } from '@/data/mock'
import { diversionRate, lastMonths, materialById, materialsSorted, monthRange, settlement } from '@/data/query'
import { formatCurrency, formatDate, formatKg, formatMonth, formatSignedCurrency } from '@/lib/format'
import type { Frequency, Generator, GeneratorKind } from '@/data/types'
import PageHeader from '@/components/app/PageHeader'
import FilterBar, { FilterSelect } from '@/components/ui/FilterBar'
import EmptyState from '@/components/ui/EmptyState'
import Pagination from '@/components/ui/Pagination'
import IconBase from '@/components/ui/IconBase'
import Avatar from '@/components/ui/Avatar'
import Badge from '@/components/ui/Badge'
import ModalBase from '@/components/ui/ModalBase'
import Drawer from '@/components/ui/Drawer'
import SwitchToggle from '@/components/ui/SwitchToggle'
import StreamPill from '@/components/ws/StreamPill'
import DiversionDonut from '@/components/ws/DiversionDonut'

const KINDS: GeneratorKind[] = ['condominio', 'escola', 'industria', 'comercio', 'evento']
const FREQUENCIES: Frequency[] = ['semanal', 'quinzenal', 'mensal', 'sob-demanda']
const PAGE_SIZE = 8

const control =
  'h-11 w-full rounded-lg border border-themed bg-transparent px-3 text-sm text-body outline-none focus:border-brand-300 focus-ring'
const label = 'mb-1.5 block text-sm font-medium text-heading'

/** "YYYY-MM-DD" vira data local: sem a hora o `Date` lê como UTC e volta um dia. */
const dayDate = (day: string, lang: string) => formatDate(`${day}T00:00:00`, lang)

interface FormState {
  id?: number
  name: string
  kind: GeneratorKind
  cnpj: string
  contact: string
  email: string
  phone: string
  street: string
  district: string
  city: string
  uf: string
  zip: string
  frequency: Frequency
  materialIds: number[]
  contractSince: string
  active: boolean
}

function emptyForm(contractSince: string): FormState {
  return {
    name: '',
    kind: 'condominio',
    cnpj: '',
    contact: '',
    email: '',
    phone: '',
    street: '',
    district: '',
    city: '',
    uf: 'SP',
    zip: '',
    frequency: 'semanal',
    materialIds: [],
    contractSince,
    active: true,
  }
}

function toForm(generator: Generator): FormState {
  return {
    id: generator.id,
    name: generator.name,
    kind: generator.kind,
    cnpj: generator.cnpj,
    contact: generator.contact,
    email: generator.email,
    phone: generator.phone,
    street: generator.address.street,
    district: generator.address.district,
    city: generator.address.city,
    uf: generator.address.uf,
    zip: generator.address.zip,
    frequency: generator.frequency,
    materialIds: [...generator.materialIds],
    contractSince: generator.contractSince,
    active: generator.active,
  }
}

export default function ClientsPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  usePageTitle(t('clients.title'))

  const generators = useWasteStore((s) => s.generators)
  const materials = useWasteStore((s) => s.materials)
  const weighings = useWasteStore((s) => s.weighings)
  const routes = useWasteStore((s) => s.routes)
  // O "agora" é resolvido UMA vez e desce para as funções de `query.ts`.
  const seededAt = useWasteStore((s) => s.seededAt)
  const saveGenerator = useWasteStore((s) => s.saveGenerator)
  const removeGenerator = useWasteStore((s) => s.removeGenerator)
  const toggleGeneratorActive = useWasteStore((s) => s.toggleGeneratorActive)

  const notifySuccess = useUiStore((s) => s.notifySuccess)
  const notify = useUiStore((s) => s.notify)

  const [search, setSearch] = useState('')
  const [kind, setKind] = useState('')
  const [active, setActive] = useState('')
  const [page, setPage] = useState(1)

  const [form, setForm] = useState<FormState | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [month, setMonth] = useState('')

  const ctx = useMemo(() => ({ weighings, routes, materials }), [weighings, routes, materials])
  const months = useMemo(() => lastMonths(seededAt, 6), [seededAt])
  const activeMonth = month || months[months.length - 1]
  const sortedMaterials = useMemo(() => materialsSorted(materials), [materials])
  const today = useMemo(() => new Date(seededAt).toISOString().slice(0, 10), [seededAt])

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return generators
      .filter((g) => {
        if (kind && g.kind !== kind) return false
        if (active === 'yes' && !g.active) return false
        if (active === 'no' && g.active) return false
        if (!q) return true
        return [g.name, g.contact, g.address.district, g.address.city].some((v) => v.toLowerCase().includes(q))
      })
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [generators, search, kind, active])

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const current = Math.min(page, totalPages)
  const pageRows = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const selected = selectedId ? generators.find((g) => g.id === selectedId) ?? null : null

  // Mecânicas 4 e 5 do cliente aberto: desvio derivado das pesagens e acerto do mês.
  const diversion = useMemo(
    () => (selected ? diversionRate(ctx, monthRange(activeMonth), selected.id) : null),
    [ctx, activeMonth, selected]
  )
  const account = useMemo(
    () => (selected ? settlement(ctx, selected.id, activeMonth) : null),
    [ctx, activeMonth, selected]
  )

  function resetFilters() {
    setSearch('')
    setKind('')
    setActive('')
    setPage(1)
  }

  function submit() {
    if (!form) return
    saveGenerator({
      id: form.id,
      name: form.name.trim() || t('clients.new'),
      kind: form.kind,
      cnpj: form.cnpj,
      contact: form.contact,
      email: form.email,
      phone: form.phone,
      address: { street: form.street, district: form.district, city: form.city, uf: form.uf, zip: form.zip },
      frequency: form.frequency,
      materialIds: form.materialIds,
      contractSince: form.contractSince,
      active: form.active,
    })
    notifySuccess(t('clients.saved'))
    setForm(null)
  }

  function remove(generator: Generator) {
    if (!window.confirm(t('clients.confirmRemove'))) return
    if (selectedId === generator.id) setSelectedId(null)
    removeGenerator(generator.id)
    notify(t('clients.removed'), 'warning')
  }

  function toggleMaterial(id: number) {
    setForm((f) =>
      f
        ? {
            ...f,
            materialIds: f.materialIds.includes(id)
              ? f.materialIds.filter((m) => m !== id)
              : [...f.materialIds, id],
          }
        : f
    )
  }

  return (
    <div>
      <PageHeader
        title={t('clients.title')}
        subtitle={t('clients.subtitle')}
        action={
          <button
            type="button"
            onClick={() => setForm(emptyForm(today))}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            <IconBase name="plus" size={18} />
            {t('clients.new')}
          </button>
        }
      />

      <FilterBar
        search={search}
        onSearch={(v) => {
          setSearch(v)
          setPage(1)
        }}
        searchPlaceholder={t('clients.searchPlaceholder')}
        action={<span className="text-sm text-muted">{t('common.clientsCount', { count: rows.length })}</span>}
      >
        <FilterSelect
          value={kind}
          onChange={(v) => {
            setKind(v)
            setPage(1)
          }}
          label={t('clients.filterKind')}
        >
          <option value="">{t('common.all')}</option>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`kind.${k}`)}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          value={active}
          onChange={(v) => {
            setActive(v)
            setPage(1)
          }}
          label={t('clients.filterActive')}
        >
          <option value="">{t('common.all')}</option>
          <option value="yes">{t('clients.active')}</option>
          <option value="no">{t('clients.inactive')}</option>
        </FilterSelect>
      </FilterBar>

      {pageRows.length ? (
        <>
          <div className="surface-card overflow-hidden rounded-2xl border">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[68rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-themed text-xs uppercase tracking-wider text-muted">
                    <th className="px-5 py-3 font-medium">{t('clients.columns.name')}</th>
                    <th className="px-5 py-3 font-medium">{t('clients.columns.kind')}</th>
                    <th className="px-5 py-3 font-medium">{t('clients.columns.frequency')}</th>
                    <th className="px-5 py-3 font-medium">{t('clients.columns.materials')}</th>
                    <th className="px-5 py-3 font-medium">{t('clients.columns.city')}</th>
                    <th className="px-5 py-3 font-medium">{t('clients.columns.since')}</th>
                    <th className="px-5 py-3 font-medium">{t('clients.columns.status')}</th>
                    <th className="px-5 py-3 text-right font-medium">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((g) => {
                    const names = g.materialIds
                      .map((id) => materialById(materials, id)?.name)
                      .filter((n): n is string => Boolean(n))
                    return (
                      <tr key={g.id} className="border-b border-themed last:border-0">
                        <td className="px-5 py-3">
                          <button
                            type="button"
                            onClick={() => setSelectedId(g.id)}
                            className="flex items-center gap-3 text-left"
                          >
                            <Avatar src={wsImage(g.avatarSeed, 80, 80)} name={g.contact} size="sm" />
                            <span className="block min-w-0 max-w-[16rem]">
                              <span className="block truncate font-medium text-heading">{g.name}</span>
                              <span className="block truncate text-xs text-muted">{g.contact}</span>
                            </span>
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-muted">{t(`kind.${g.kind}`)}</td>
                        <td className="whitespace-nowrap px-5 py-3 text-muted">{t(`frequency.${g.frequency}`)}</td>
                        <td className="px-5 py-3">
                          <p className="font-medium text-body">
                            {t('common.materialsCount', { count: g.materialIds.length })}
                          </p>
                          <p className="max-w-[14rem] truncate text-xs text-muted">{names.slice(0, 3).join(' · ')}</p>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-muted">
                          {g.address.city}/{g.address.uf}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-muted">{dayDate(g.contractSince, lang)}</td>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2">
                            <SwitchToggle
                              size="sm"
                              checked={g.active}
                              onChange={() => toggleGeneratorActive(g.id)}
                            />
                            <span className="text-xs text-muted">
                              {g.active ? t('clients.active') : t('clients.inactive')}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setSelectedId(g.id)}
                              title={t('common.details')}
                              aria-label={t('common.details')}
                              className="rounded-lg border border-themed p-2 text-muted transition hover:text-brand-600"
                            >
                              <IconBase name="chart" size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setForm(toForm(g))}
                              title={t('common.edit')}
                              aria-label={t('common.edit')}
                              className="rounded-lg border border-themed p-2 text-muted transition hover:text-brand-600"
                            >
                              <IconBase name="edit" size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => remove(g)}
                              title={t('common.remove')}
                              aria-label={t('common.remove')}
                              className="rounded-lg border border-themed p-2 text-muted transition hover:text-error-500"
                            >
                              <IconBase name="trash" size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-6">
            <Pagination page={current} totalPages={totalPages} onChange={setPage} />
          </div>
        </>
      ) : (
        <div className="surface-card rounded-2xl border">
          <EmptyState
            icon="users"
            title={t('clients.empty')}
            description={t('clients.emptyDesc')}
            action={
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                {t('common.clearFilters')}
              </button>
            }
          />
        </div>
      )}

      {/* ---- Painel do cliente: desvio de aterro + acerto do mês ---------- */}
      <Drawer
        open={selected !== null}
        onClose={() => setSelectedId(null)}
        title={selected?.name}
        subtitle={selected ? `${t(`kind.${selected.kind}`)} · ${t(`frequency.${selected.frequency}`)}` : undefined}
        width="max-w-2xl"
      >
        {selected && diversion && account && (
          <div className="space-y-5">
            <div className="surface-card rounded-xl border p-4">
              <div className="flex items-start gap-3">
                <Avatar src={wsImage(selected.avatarSeed, 96, 96)} name={selected.contact} size="md" />
                <div className="min-w-0">
                  <p className="font-medium text-heading">{selected.contact}</p>
                  <p className="truncate text-xs text-muted">{selected.email}</p>
                  <p className="text-xs text-muted">{selected.phone}</p>
                </div>
                <span className="ml-auto">
                  {selected.active ? (
                    <Badge color="success" dot>
                      {t('clients.active')}
                    </Badge>
                  ) : (
                    <Badge color="gray" dot>
                      {t('clients.inactive')}
                    </Badge>
                  )}
                </span>
              </div>
              <dl className="mt-4 grid gap-3 border-t border-themed pt-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-muted">{t('clients.form.street')}</dt>
                  <dd className="text-body">
                    {selected.address.street} — {selected.address.district}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">{t('clients.columns.city')}</dt>
                  <dd className="text-body">
                    {selected.address.city}/{selected.address.uf} · {selected.address.zip}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">{t('clients.form.cnpj')}</dt>
                  <dd className="text-body">{selected.cnpj}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t('clients.columns.since')}</dt>
                  <dd className="text-body">{dayDate(selected.contractSince, lang)}</dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-themed pt-4">
                {selected.materialIds.map((id) => {
                  const material = materialById(materials, id)
                  return material ? (
                    <span key={id} className="inline-flex items-center gap-1.5 text-xs text-body">
                      <StreamPill stream={material.stream} size="sm" withIcon={false} />
                      {material.name}
                    </span>
                  ) : null
                })}
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-muted">
              <span className="whitespace-nowrap">{t('common.month')}</span>
              <select
                value={activeMonth}
                onChange={(e) => setMonth(e.target.value)}
                className="focus-ring rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body"
              >
                {[...months].reverse().map((m) => (
                  <option key={m} value={m}>
                    {formatMonth(m, lang)}
                  </option>
                ))}
              </select>
            </label>

            <section className="surface-card rounded-xl border p-4">
              <h3 className="text-sm font-semibold text-heading">{t('clients.diversionTitle')}</h3>
              <p className="mt-0.5 text-xs text-muted">{t('reports.diversion.subtitle')}</p>
              {diversion.totalKg > 0 ? (
                <div className="mt-3">
                  <DiversionDonut result={diversion} lang={lang} height={260} />
                </div>
              ) : (
                <p className="mt-6 text-center text-sm text-muted">{t('reports.diversion.empty')}</p>
              )}
            </section>

            <section className="surface-card rounded-xl border p-4">
              <h3 className="text-sm font-semibold text-heading">{t('clients.settlementTitle')}</h3>
              <p className="mt-0.5 text-xs text-muted">{t('clients.settlementNote')}</p>

              {account.lines.length ? (
                <>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-themed text-xs uppercase tracking-wider text-muted">
                          <th className="py-2 pr-3 font-medium">{t('reports.finance.columns.material')}</th>
                          <th className="py-2 px-3 text-right font-medium">{t('reports.finance.columns.kg')}</th>
                          <th className="py-2 pl-3 text-right font-medium">{t('reports.finance.columns.value')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {account.lines.map((line) => {
                          const material = materialById(materials, line.materialId)
                          return (
                            <tr key={line.materialId} className="border-b border-themed last:border-0">
                              <td className="py-2 pr-3">
                                <div className="flex items-center gap-2">
                                  {material && <StreamPill stream={material.stream} size="sm" withIcon={false} />}
                                  <span className="text-body">{material?.name ?? '—'}</span>
                                </div>
                              </td>
                              <td className="whitespace-nowrap py-2 px-3 text-right text-muted">
                                {formatKg(line.kg, lang)}
                              </td>
                              <td
                                className={`whitespace-nowrap py-2 pl-3 text-right font-medium ${
                                  line.value < 0 ? 'text-success-600 dark:text-success-500' : 'text-body'
                                }`}
                              >
                                {formatSignedCurrency(line.value, lang)}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>

                  <dl className="mt-4 space-y-2 border-t border-themed pt-4 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-muted">{t('reports.finance.credits')}</dt>
                      <dd className="font-medium text-success-600 dark:text-success-500">
                        {formatCurrency(account.credits, lang)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-muted">{t('reports.finance.debits')}</dt>
                      <dd className="font-medium text-body">{formatCurrency(account.debits, lang)}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-themed pt-2">
                      <dt className="font-medium text-heading">{t('reports.finance.net')}</dt>
                      <dd
                        className={`text-lg font-bold ${
                          account.total < 0 ? 'text-success-600 dark:text-success-500' : 'text-heading'
                        }`}
                      >
                        {formatSignedCurrency(account.total, lang)}
                      </dd>
                    </div>
                  </dl>

                  {/* Fechar negativo é resultado esperado, não erro de conta. */}
                  {account.total < 0 ? (
                    <div className="mt-4 rounded-xl border border-success-200 bg-success-50 p-4 dark:border-success-500/30 dark:bg-success-500/10">
                      <p className="flex items-center gap-2 text-sm font-semibold text-success-700 dark:text-success-500">
                        <IconBase name="check-circle" size={16} />
                        {t('reports.finance.favorClient')}
                      </p>
                      <p className="mt-1 text-xs text-muted">{t('reports.finance.note')}</p>
                    </div>
                  ) : (
                    <div className="mt-4 rounded-xl border border-themed bg-gray-50 p-4 dark:bg-white/5">
                      <p className="flex items-center gap-2 text-sm font-semibold text-heading">
                        <IconBase name="receipt" size={16} />
                        {t('reports.finance.favorCompany')}
                      </p>
                      <p className="mt-1 text-xs text-muted">{t('reports.finance.note')}</p>
                    </div>
                  )}
                </>
              ) : (
                <p className="mt-6 text-center text-sm text-muted">{t('reports.finance.empty')}</p>
              )}
            </section>

            <button
              type="button"
              onClick={() => setForm(toForm(selected))}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-themed text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              <IconBase name="edit" size={16} />
              {t('clients.edit')}
            </button>
          </div>
        )}
      </Drawer>

      {/* ---- Cadastro do gerador ------------------------------------------ */}
      <ModalBase
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.id ? t('clients.edit') : t('clients.new')}
        subtitle={t('clients.subtitle')}
        size="xl"
        footer={(close) => (
          <>
            <button
              type="button"
              onClick={close}
              className="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={submit}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              <IconBase name="check" size={16} />
              {t('common.save')}
            </button>
          </>
        )}
      >
        {form && (
          <div className="max-h-[65vh] space-y-5 overflow-y-auto pr-1">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={label}>{t('clients.form.name')}</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={control}
                />
              </div>
              <div>
                <label className={label}>{t('clients.form.kind')}</label>
                <select
                  value={form.kind}
                  onChange={(e) => setForm({ ...form, kind: e.target.value as GeneratorKind })}
                  className={control}
                >
                  {KINDS.map((k) => (
                    <option key={k} value={k}>
                      {t(`kind.${k}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label}>{t('clients.form.cnpj')}</label>
                <input
                  value={form.cnpj}
                  onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
                  className={control}
                />
              </div>
              <div>
                <label className={label}>{t('clients.form.contact')}</label>
                <input
                  value={form.contact}
                  onChange={(e) => setForm({ ...form, contact: e.target.value })}
                  className={control}
                />
              </div>
              <div>
                <label className={label}>{t('clients.form.email')}</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className={control}
                />
              </div>
              <div>
                <label className={label}>{t('clients.form.phone')}</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className={control}
                />
              </div>
              <div>
                <label className={label}>{t('clients.form.frequency')}</label>
                <select
                  value={form.frequency}
                  onChange={(e) => setForm({ ...form, frequency: e.target.value as Frequency })}
                  className={control}
                >
                  {FREQUENCIES.map((f) => (
                    <option key={f} value={f}>
                      {t(`frequency.${f}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 border-t border-themed pt-5 sm:grid-cols-6">
              <div className="sm:col-span-4">
                <label className={label}>{t('clients.form.street')}</label>
                <input
                  value={form.street}
                  onChange={(e) => setForm({ ...form, street: e.target.value })}
                  className={control}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={label}>{t('clients.form.district')}</label>
                <input
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  className={control}
                />
              </div>
              <div className="sm:col-span-3">
                <label className={label}>{t('clients.form.city')}</label>
                <input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className={control}
                />
              </div>
              <div className="sm:col-span-1">
                <label className={label}>{t('clients.form.uf')}</label>
                <input
                  maxLength={2}
                  value={form.uf}
                  onChange={(e) => setForm({ ...form, uf: e.target.value.toUpperCase() })}
                  className={control}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={label}>{t('clients.form.zip')}</label>
                <input
                  value={form.zip}
                  onChange={(e) => setForm({ ...form, zip: e.target.value })}
                  className={control}
                />
              </div>
            </div>

            <div className="border-t border-themed pt-5">
              <p className={label}>{t('clients.form.materials')}</p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {sortedMaterials.map((m) => {
                  const checked = form.materialIds.includes(m.id)
                  return (
                    <label
                      key={m.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-sm transition ${
                        checked ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : 'border-themed'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMaterial(m.id)}
                        className="h-4 w-4 accent-brand-500"
                      />
                      <span className="min-w-0 flex-1 truncate text-body">{m.name}</span>
                      <StreamPill stream={m.stream} size="sm" withIcon={false} />
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="grid gap-4 border-t border-themed pt-5 sm:grid-cols-2">
              <div>
                <label className={label}>{t('clients.form.contractSince')}</label>
                <input
                  type="date"
                  value={form.contractSince}
                  onChange={(e) => setForm({ ...form, contractSince: e.target.value })}
                  className={control}
                />
              </div>
              <div className="flex items-end justify-between gap-4 pb-1">
                <span className="text-sm font-medium text-heading">{t('clients.form.active')}</span>
                <SwitchToggle checked={form.active} onChange={(v) => setForm({ ...form, active: v })} />
              </div>
            </div>
          </div>
        )}
      </ModalBase>
    </div>
  )
}
