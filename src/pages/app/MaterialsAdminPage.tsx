import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useWasteStore } from '@/stores/waste'
import { useUiStore } from '@/stores/ui'
import { materialsSorted, searchMaterials } from '@/data/query'
import { formatNumber, formatSignedCurrency } from '@/lib/format'
import type { Material, Stream, WasteClass } from '@/data/types'
import PageHeader from '@/components/app/PageHeader'
import FilterBar, { FilterSelect } from '@/components/ui/FilterBar'
import EmptyState from '@/components/ui/EmptyState'
import IconBase from '@/components/ui/IconBase'
import Badge from '@/components/ui/Badge'
import ModalBase from '@/components/ui/ModalBase'
import SwitchToggle from '@/components/ui/SwitchToggle'
import StreamPill from '@/components/ws/StreamPill'
import ClassBadge from '@/components/ws/ClassBadge'

const STREAMS: Stream[] = ['reciclavel', 'organico', 'rejeito', 'perigoso']
const CLASSES: WasteClass[] = ['I', 'II-A', 'II-B']

const control =
  'h-11 w-full rounded-lg border border-themed bg-transparent px-3 text-sm text-body outline-none focus:border-brand-300 focus-ring'
const label = 'mb-1.5 block text-sm font-medium text-heading'
const hint = 'mt-1 text-xs text-muted'

interface FormState {
  id?: number
  name: string
  stream: Stream
  wasteClass: WasteClass
  pricePerTon: number
  co2FactorPerKg: number
  destination: string
  howToPrepare: string
  accepted: boolean
  refusalReason: string
  icon: string
  color: string
}

const EMPTY_FORM: FormState = {
  name: '',
  stream: 'reciclavel',
  wasteClass: 'II-B',
  pricePerTon: 0,
  co2FactorPerKg: 0,
  destination: '',
  howToPrepare: '',
  accepted: true,
  refusalReason: '',
  icon: 'package',
  color: '#1f9d55',
}

function toForm(material: Material): FormState {
  return {
    id: material.id,
    name: material.name,
    stream: material.stream,
    wasteClass: material.wasteClass,
    pricePerTon: material.pricePerTon,
    co2FactorPerKg: material.co2FactorPerKg,
    destination: material.destination,
    howToPrepare: material.howToPrepare,
    accepted: material.accepted,
    refusalReason: material.refusalReason ?? '',
    icon: material.icon,
    color: material.color,
  }
}

export default function MaterialsAdminPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  usePageTitle(t('materialsAdmin.title'))

  const materials = useWasteStore((s) => s.materials)
  const saveMaterial = useWasteStore((s) => s.saveMaterial)
  const removeMaterial = useWasteStore((s) => s.removeMaterial)

  const notifySuccess = useUiStore((s) => s.notifySuccess)
  const notify = useUiStore((s) => s.notify)

  const [search, setSearch] = useState('')
  const [stream, setStream] = useState('')
  const [wasteClass, setWasteClass] = useState('')
  const [form, setForm] = useState<FormState | null>(null)

  const rows = useMemo(() => {
    let list = searchMaterials(materials, search)
    if (stream) list = list.filter((m) => m.stream === stream)
    if (wasteClass) list = list.filter((m) => m.wasteClass === wasteClass)
    return materialsSorted(list)
  }, [materials, search, stream, wasteClass])

  function submit() {
    if (!form) return
    saveMaterial({
      id: form.id,
      name: form.name.trim() || t('materialsAdmin.new'),
      stream: form.stream,
      wasteClass: form.wasteClass,
      pricePerTon: form.pricePerTon,
      co2FactorPerKg: form.co2FactorPerKg,
      destination: form.destination,
      howToPrepare: form.howToPrepare,
      accepted: form.accepted,
      // O motivo da recusa só faz sentido quando o material não é aceito.
      refusalReason: form.accepted ? undefined : form.refusalReason,
      icon: form.icon,
      color: form.color,
    })
    notifySuccess(t('materialsAdmin.saved'))
    setForm(null)
  }

  function remove(material: Material) {
    if (!window.confirm(t('materialsAdmin.confirmRemove'))) return
    removeMaterial(material.id)
    notify(t('materialsAdmin.removed'), 'warning')
  }

  return (
    <div>
      <PageHeader
        title={t('materialsAdmin.title')}
        subtitle={t('materialsAdmin.subtitle')}
        action={
          <button
            type="button"
            onClick={() => setForm({ ...EMPTY_FORM })}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            <IconBase name="plus" size={18} />
            {t('materialsAdmin.new')}
          </button>
        }
      />

      <FilterBar
        search={search}
        onSearch={setSearch}
        searchPlaceholder={t('common.search')}
        action={<span className="text-sm text-muted">{t('common.itemsCount', { count: rows.length })}</span>}
      >
        <FilterSelect value={stream} onChange={setStream} label={t('common.stream')}>
          <option value="">{t('common.all')}</option>
          {STREAMS.map((s) => (
            <option key={s} value={s}>
              {t(`stream.${s}`)}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect value={wasteClass} onChange={setWasteClass} label={t('common.class')}>
          <option value="">{t('common.all')}</option>
          {CLASSES.map((c) => (
            <option key={c} value={c}>
              {t(`wasteClass.${c}`)}
            </option>
          ))}
        </FilterSelect>
      </FilterBar>

      {rows.length ? (
        <div className="surface-card overflow-hidden rounded-2xl border">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[68rem] text-left text-sm">
              <thead>
                <tr className="border-b border-themed text-xs uppercase tracking-wider text-muted">
                  <th className="px-5 py-3 font-medium">{t('materialsAdmin.columns.name')}</th>
                  <th className="px-5 py-3 font-medium">{t('materialsAdmin.columns.stream')}</th>
                  <th className="px-5 py-3 font-medium">{t('materialsAdmin.columns.class')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('materialsAdmin.columns.price')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('materialsAdmin.columns.co2')}</th>
                  <th className="px-5 py-3 font-medium">{t('materialsAdmin.columns.destination')}</th>
                  <th className="px-5 py-3 font-medium">{t('materialsAdmin.columns.accepted')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id} className="border-b border-themed last:border-0">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                          style={{ backgroundColor: m.color }}
                        >
                          <IconBase name={m.icon} size={17} />
                        </span>
                        <div className="min-w-0 max-w-[16rem]">
                          <p className="truncate font-medium text-heading">{m.name}</p>
                          <p className="truncate text-xs text-muted">{m.howToPrepare}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <StreamPill stream={m.stream} size="sm" />
                    </td>
                    <td className="px-5 py-3">
                      <ClassBadge wasteClass={m.wasteClass} size="sm" />
                    </td>
                    {/* Preço negativo = a empresa paga ao gerador: crédito, em verde. */}
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <span
                        className={`font-semibold ${
                          m.pricePerTon < 0 ? 'text-success-600 dark:text-success-500' : 'text-body'
                        }`}
                      >
                        {formatSignedCurrency(m.pricePerTon, lang)}
                      </span>
                      {m.pricePerTon !== 0 && (
                        <span className="mt-1 block">
                          <Badge color={m.pricePerTon < 0 ? 'success' : 'gray'}>
                            {m.pricePerTon < 0 ? t('materialsAdmin.credit') : t('materialsAdmin.debit')}
                          </Badge>
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right text-muted">
                      {formatNumber(m.co2FactorPerKg, lang)}
                    </td>
                    <td className="px-5 py-3">
                      <p className="max-w-[14rem] truncate text-body">{m.destination}</p>
                      {!m.accepted && m.refusalReason && (
                        <p className="max-w-[14rem] truncate text-xs text-error-500">{m.refusalReason}</p>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <SwitchToggle
                          size="sm"
                          checked={m.accepted}
                          onChange={(v) => saveMaterial({ id: m.id, accepted: v })}
                        />
                        <span className="text-xs text-muted">{m.accepted ? t('common.yes') : t('common.no')}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setForm(toForm(m))}
                          title={t('common.edit')}
                          aria-label={t('common.edit')}
                          className="rounded-lg border border-themed p-2 text-muted transition hover:text-brand-600"
                        >
                          <IconBase name="edit" size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(m)}
                          title={t('common.remove')}
                          aria-label={t('common.remove')}
                          className="rounded-lg border border-themed p-2 text-muted transition hover:text-error-500"
                        >
                          <IconBase name="trash" size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="surface-card rounded-2xl border">
          <EmptyState
            icon="package"
            title={t('materialsAdmin.empty')}
            description={t('materialsAdmin.emptyDesc')}
            action={
              <button
                type="button"
                onClick={() => setForm({ ...EMPTY_FORM })}
                className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                {t('materialsAdmin.new')}
              </button>
            }
          />
        </div>
      )}

      <ModalBase
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.id ? t('materialsAdmin.edit') : t('materialsAdmin.new')}
        subtitle={t('materialsAdmin.subtitle')}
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
                <label className={label}>{t('materialsAdmin.form.name')}</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={control}
                />
              </div>
              <div>
                <label className={label}>{t('materialsAdmin.form.stream')}</label>
                <select
                  value={form.stream}
                  onChange={(e) => setForm({ ...form, stream: e.target.value as Stream })}
                  className={control}
                >
                  {STREAMS.map((s) => (
                    <option key={s} value={s}>
                      {t(`stream.${s}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label}>{t('materialsAdmin.form.class')}</label>
                <select
                  value={form.wasteClass}
                  onChange={(e) => setForm({ ...form, wasteClass: e.target.value as WasteClass })}
                  className={control}
                >
                  {CLASSES.map((c) => (
                    <option key={c} value={c}>
                      {t(`wasteClass.${c}`)} · {t(`wasteClass.${c}_desc`)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label}>{t('materialsAdmin.form.price')}</label>
                <input
                  type="number"
                  step={10}
                  value={form.pricePerTon}
                  onChange={(e) => setForm({ ...form, pricePerTon: Number(e.target.value) })}
                  className={control}
                />
                <p className={hint}>{t('materialsAdmin.form.priceHint')}</p>
                <p className="mt-1 text-xs">
                  <span
                    className={
                      form.pricePerTon < 0 ? 'font-medium text-success-600 dark:text-success-500' : 'text-muted'
                    }
                  >
                    {formatSignedCurrency(form.pricePerTon, lang)} ·{' '}
                    {form.pricePerTon < 0 ? t('materialsAdmin.credit') : t('materialsAdmin.debit')}
                  </span>
                </p>
              </div>
              <div>
                <label className={label}>{t('materialsAdmin.form.co2')}</label>
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  value={form.co2FactorPerKg}
                  onChange={(e) => setForm({ ...form, co2FactorPerKg: Number(e.target.value) })}
                  className={control}
                />
                <p className={hint}>{t('materialsAdmin.form.co2Hint')}</p>
              </div>
              <div className="sm:col-span-2">
                <label className={label}>{t('materialsAdmin.form.destination')}</label>
                <input
                  value={form.destination}
                  onChange={(e) => setForm({ ...form, destination: e.target.value })}
                  className={control}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={label}>{t('materialsAdmin.form.howToPrepare')}</label>
                <textarea
                  rows={3}
                  value={form.howToPrepare}
                  onChange={(e) => setForm({ ...form, howToPrepare: e.target.value })}
                  className="w-full rounded-lg border border-themed bg-transparent p-3 text-sm text-body outline-none focus:border-brand-300 focus-ring"
                />
              </div>
            </div>

            <div className="space-y-4 border-t border-themed pt-5">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-heading">{t('materialsAdmin.form.accepted')}</p>
                  <p className="mt-0.5 text-xs text-muted">{t('materialsAdmin.subtitle')}</p>
                </div>
                <SwitchToggle checked={form.accepted} onChange={(v) => setForm({ ...form, accepted: v })} />
              </div>
              {!form.accepted && (
                <div>
                  <label className={label}>{t('materialsAdmin.form.refusalReason')}</label>
                  <input
                    value={form.refusalReason}
                    onChange={(e) => setForm({ ...form, refusalReason: e.target.value })}
                    className={control}
                  />
                </div>
              )}
            </div>

            <div className="grid gap-4 border-t border-themed pt-5 sm:grid-cols-2">
              <div>
                <label className={label}>{t('materialsAdmin.form.icon')}</label>
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white"
                    style={{ backgroundColor: form.color }}
                  >
                    <IconBase name={form.icon} size={19} />
                  </span>
                  <input
                    value={form.icon}
                    onChange={(e) => setForm({ ...form, icon: e.target.value })}
                    className={control}
                  />
                </div>
              </div>
              <div>
                <label className={label}>{t('materialsAdmin.form.color')}</label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    className="h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-themed bg-transparent"
                  />
                  <input
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    className={control}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </ModalBase>
    </div>
  )
}
