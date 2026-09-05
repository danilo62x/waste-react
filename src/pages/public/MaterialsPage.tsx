import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useWasteStore } from '@/stores/waste'
import { materialBySlug, searchMaterials } from '@/data/query'
import { formatKg, formatSignedCurrency } from '@/lib/format'
import IconBase from '@/components/ui/IconBase'
import FilterBar, { FilterSelect } from '@/components/ui/FilterBar'
import EmptyState from '@/components/ui/EmptyState'
import MaterialCard from '@/components/ws/MaterialCard'
import StreamPill from '@/components/ws/StreamPill'
import ClassBadge from '@/components/ws/ClassBadge'
import type { Stream } from '@/data/types'

const STREAMS: Stream[] = ['reciclavel', 'organico', 'rejeito', 'perigoso']

export default function MaterialsPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  usePageTitle(t('materials.title'))

  const materials = useWasteStore((s) => s.materials)

  const [params] = useSearchParams()
  const slugParam = params.get('material') ?? ''

  const [term, setTerm] = useState('')
  const [stream, setStream] = useState<'todos' | Stream>('todos')

  // `/materiais?material=papelao` chega dos cartões e do rodapé: a busca já
  // entra preenchida com o nome do material, não com o slug.
  useEffect(() => {
    if (!slugParam) return
    const found = materialBySlug(materials, slugParam)
    if (found) setTerm(found.name)
  }, [slugParam, materials])

  const results = useMemo(() => {
    const found = searchMaterials(materials, term)
    return stream === 'todos' ? found : found.filter((m) => m.stream === stream)
  }, [materials, term, stream])

  const acceptedCount = useMemo(() => results.filter((m) => m.accepted).length, [results])

  const clear = () => {
    setTerm('')
    setStream('todos')
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <header className="max-w-3xl">
        <h1 className="text-title-sm font-bold text-heading">{t('materials.title')}</h1>
        <p className="mt-3 text-base leading-relaxed text-muted">{t('materials.subtitle')}</p>
      </header>

      {/* ---- Busca e filtro por fluxo ---- */}
      <div className="mt-8">
        <FilterBar
          search={term}
          onSearch={setTerm}
          searchPlaceholder={t('materials.searchPlaceholder')}
          action={
            <span className="text-sm text-muted">
              {t('common.materialsCount', { count: results.length })}
            </span>
          }
        >
          <FilterSelect value={stream} onChange={(v) => setStream(v as 'todos' | Stream)} label={t('materials.filterStream')}>
            <option value="todos">{t('common.all')}</option>
            {STREAMS.map((s) => (
              <option key={s} value={s}>
                {t(`stream.${s}`)}
              </option>
            ))}
          </FilterSelect>

          {(term || stream !== 'todos') && (
            <button
              type="button"
              onClick={clear}
              className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-themed px-3 text-sm text-body transition hover:border-brand-400 hover:text-brand-600"
            >
              <IconBase name="x" size={14} />
              {t('common.clearFilters')}
            </button>
          )}
        </FilterBar>
      </div>

      {/* ---- Grade de materiais ---- */}
      {results.length === 0 ? (
        <div className="surface-card rounded-2xl border">
          <EmptyState
            icon="search"
            title={t('materials.empty')}
            description={t('materials.emptyDesc')}
            action={
              <button
                type="button"
                onClick={clear}
                className="focus-ring inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                <IconBase name="refresh-cw" size={15} />
                {t('common.clearFilters')}
              </button>
            }
          />
        </div>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((material) => (
              <MaterialCard key={material.id} material={material} lang={lang} />
            ))}
          </div>

          <p className="mt-5 text-xs text-muted">
            {t('materials.accepted')}: {t('common.materialsCount', { count: acceptedCount })}
          </p>
        </>
      )}

      {/* ---- Notas de preço e de CO₂ ---- */}
      <section className="mt-12 grid gap-5 lg:grid-cols-2">
        <div className="surface-card rounded-2xl border p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-heading">
            <IconBase name="banknote" size={18} className="text-success-600 dark:text-success-500" />
            {t('materials.price')}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-body">{t('materials.priceNote')}</p>
          <dl className="mt-5 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-3 border-t border-themed pt-2">
              <dt className="text-muted">{t('materials.priceCredit')}</dt>
              <dd className="font-medium text-success-600 dark:text-success-500">
                {t('common.materialsCount', { count: results.filter((m) => m.pricePerTon < 0).length })}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-themed pt-2">
              <dt className="text-muted">{t('materials.priceDebit')}</dt>
              <dd className="font-medium text-heading">
                {t('common.materialsCount', { count: results.filter((m) => m.pricePerTon > 0).length })}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-themed pt-2">
              <dt className="text-muted">{t('materials.priceZero')}</dt>
              <dd className="font-medium text-heading">
                {t('common.materialsCount', { count: results.filter((m) => m.pricePerTon === 0).length })}
              </dd>
            </div>
          </dl>
        </div>

        <div className="surface-card rounded-2xl border p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-heading">
            <IconBase name="sparkles" size={18} className="text-brand-500" />
            {t('materials.co2')}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-body">{t('materials.co2Note')}</p>
          <p className="mt-5 border-t border-themed pt-4 text-sm text-muted">
            {t('transparency.methodText')}
          </p>
        </div>
      </section>

      {/* ---- Tabela-resumo: preço e CO₂e por tonelada lado a lado ---- */}
      {results.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold text-heading">{t('materials.title')}</h2>
          <p className="mt-1 text-sm text-muted">
            {t('materials.price')} · {t('materials.co2')}
          </p>

          <div className="surface-card mt-5 overflow-x-auto rounded-2xl border">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-themed text-xs uppercase tracking-wider text-muted">
                  <th className="px-5 py-3 font-medium">{t('common.material')}</th>
                  <th className="px-5 py-3 font-medium">{t('common.stream')}</th>
                  <th className="px-5 py-3 font-medium">{t('common.class')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('materials.price')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('materials.co2')}</th>
                </tr>
              </thead>
              <tbody>
                {results.map((material) => (
                  <tr key={material.id} className="border-b border-themed last:border-0">
                    <td className="px-5 py-3">
                      <span className="font-medium text-heading">{material.name}</span>
                      {!material.accepted && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                          <IconBase name="ban" size={11} strokeWidth={2.4} />
                          {t('materials.notAccepted')}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <StreamPill stream={material.stream} size="sm" />
                    </td>
                    <td className="px-5 py-3">
                      <ClassBadge wasteClass={material.wasteClass} size="sm" />
                    </td>
                    <td
                      className={`px-5 py-3 text-right font-medium tabular-nums ${
                        material.pricePerTon < 0 ? 'text-success-600 dark:text-success-500' : 'text-heading'
                      }`}
                    >
                      {material.pricePerTon === 0 ? '—' : formatSignedCurrency(material.pricePerTon, lang)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums text-body">
                      {/* Fator por kg × 1.000 = CO₂e evitado por tonelada desviada. */}
                      {formatKg(material.co2FactorPerKg * 1000, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-xs text-muted">
            {t('materials.priceNote')} {t('materials.co2Note')}
          </p>
        </section>
      )}

      {/* ---- Chamada ---- */}
      <section className="mt-12 overflow-hidden rounded-3xl bg-brand-500 px-6 py-10 text-center sm:px-12">
        <h2 className="mx-auto max-w-2xl text-2xl font-bold text-white">{t('home.cta.title')}</h2>
        <p className="mx-auto mt-3 max-w-xl text-sm text-white/80">{t('home.cta.text')}</p>
        <Link
          to="/agendar"
          className="focus-ring mt-7 inline-flex h-11 items-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold text-brand-600 transition hover:bg-brand-50"
        >
          <IconBase name="truck" size={16} />
          {t('materials.cta')}
        </Link>
      </section>
    </div>
  )
}
