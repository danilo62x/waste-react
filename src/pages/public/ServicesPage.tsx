import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useWasteStore } from '@/stores/waste'
import { SERVICES, wsImage } from '@/data/mock'
import { expiringLicenses } from '@/data/query'
import { formatDate } from '@/lib/format'
import IconBase from '@/components/ui/IconBase'
import ClassBadge from '@/components/ws/ClassBadge'

export default function ServicesPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  usePageTitle(t('services.title'))

  const destinations = useWasteStore((s) => s.destinations)
  // "Agora" resolvido uma vez: a mesma referência decide vencida × a vencer.
  const seededAt = useWasteStore((s) => s.seededAt)

  const today = useMemo(() => new Date(seededAt).toISOString().slice(0, 10), [seededAt])

  /** Ids com licença vencida ou vencendo em até 60 dias — mesma regra do MTR. */
  const alerting = useMemo(
    () => new Set(expiringLicenses(destinations, seededAt).map((d) => d.id)),
    [destinations, seededAt]
  )

  return (
    <div>
      {/* ---- Cabeçalho ---- */}
      <section className="border-b border-themed" style={{ backgroundColor: 'var(--tx-card-bg)' }}>
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-400">
              <IconBase name="refresh-cw" size={13} />
              {t('home.hero.eyebrow')}
            </p>
            <h1 className="mt-5 text-title-sm font-bold text-heading">{t('services.title')}</h1>
            <p className="mt-3 text-base leading-relaxed text-muted">{t('services.subtitle')}</p>
          </div>

          {/* Índice rápido dos quatro contratos. */}
          <div className="mt-8 flex flex-wrap gap-3">
            {SERVICES.map((item) => (
              <a
                key={item.id}
                href={`#servico-${item.slug}`}
                className="focus-ring inline-flex h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:border-brand-400 hover:text-brand-600"
              >
                <IconBase name={item.icon} size={15} />
                {t(`services.items.${item.slug}.name`)}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ---- Um bloco alternado por serviço ---- */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {SERVICES.map((item, index) => {
          const flipped = index % 2 === 1
          return (
            <section
              key={item.id}
              id={`servico-${item.slug}`}
              className="scroll-mt-24 border-b border-themed py-14 last:border-0"
            >
              <div className="grid items-center gap-10 lg:grid-cols-2">
                <div className={`min-w-0 ${flipped ? 'lg:order-2' : ''}`}>
                  <div className="overflow-hidden rounded-3xl">
                    <img
                      src={wsImage(item.imageSeed, 800, 560)}
                      alt={t(`services.items.${item.slug}.name`)}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>

                <div className={`min-w-0 ${flipped ? 'lg:order-1' : ''}`}>
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                    <IconBase name={item.icon} size={22} />
                  </span>

                  <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-brand-500">
                    {String(index + 1).padStart(2, '0')}
                  </p>
                  <h2 className="mt-1 text-2xl font-bold text-heading">
                    {t(`services.items.${item.slug}.name`)}
                  </h2>
                  <p className="mt-3 text-base leading-relaxed text-muted">
                    {t(`services.items.${item.slug}.desc`)}
                  </p>

                  <p className="mt-7 text-xs uppercase tracking-wider text-muted">
                    {t('services.includesTitle')}
                  </p>
                  <ul className="mt-3 space-y-2.5">
                    {item.includes.map((key) => (
                      <li key={key} className="flex items-start gap-3 text-sm text-body">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-500">
                          <IconBase name="check" size={13} strokeWidth={2.6} />
                        </span>
                        {t(`services.includes.${key}`)}
                      </li>
                    ))}
                  </ul>

                  <Link
                    to="/agendar"
                    className="focus-ring mt-8 inline-flex h-11 items-center gap-2 rounded-lg border border-themed px-5 text-sm font-medium text-body transition hover:border-brand-400 hover:text-brand-600"
                  >
                    <IconBase name="file-text" size={16} />
                    {t('services.cta')}
                  </Link>
                </div>
              </div>
            </section>
          )
        })}
      </div>

      {/* ---- Para onde o resíduo vai: destinadores licenciados ---- */}
      <section className="border-y border-themed" style={{ backgroundColor: 'var(--tx-card-bg)' }}>
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <h2 className="text-title-sm font-bold text-heading">{t('settings.licenses.destinations')}</h2>
            <p className="mt-2 text-base text-muted">{t('mtr.subtitle')}</p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {destinations.map((d) => {
              const expired = d.licenseUntil < today
              const expiring = !expired && alerting.has(d.id)
              const statusLabel = expired
                ? t('settings.licenses.expired')
                : expiring
                  ? t('settings.licenses.expiring')
                  : t('settings.licenses.valid')
              const statusStyle = expired
                ? 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500'
                : expiring
                  ? 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400'
                  : 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500'

              return (
                <article key={d.id} className="flex flex-col rounded-2xl border border-themed p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-heading">{d.name}</h3>
                      <p className="mt-1 text-xs text-muted">{t(`destinationKind.${d.kind}`)}</p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-medium ${statusStyle}`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-body">
                    <IconBase name="map-pin" size={14} className="text-muted" />
                    {d.city} — {d.uf}
                  </p>

                  <p className="mt-5 text-xs uppercase tracking-wider text-muted">{t('mtr.licensed')}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {d.licensedClasses.map((cls) => (
                      <ClassBadge key={cls} wasteClass={cls} size="sm" />
                    ))}
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-themed pt-4 text-sm">
                    <span className="text-muted">{t('mtr.licenseUntil')}</span>
                    <span className={`font-medium ${expired ? 'text-error-600 dark:text-error-500' : 'text-heading'}`}>
                      {formatDate(d.licenseUntil, lang)}
                    </span>
                  </div>
                </article>
              )
            })}
          </div>

          <p className="mt-6 inline-flex items-start gap-2 text-xs text-muted">
            <IconBase name="info" size={14} className="mt-0.5" />
            {t('settings.licenses.note')}
          </p>
        </div>
      </section>

      {/* ---- Chamada final ---- */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl bg-brand-500 px-6 py-12 text-center sm:px-12">
          <h2 className="mx-auto max-w-3xl text-2xl font-bold text-white sm:text-title-sm">
            {t('home.cta.title')}
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-white/80">{t('home.cta.text')}</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/agendar"
              className="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold text-brand-600 transition hover:bg-brand-50"
            >
              <IconBase name="truck" size={16} />
              {t('services.cta')}
            </Link>
            <Link
              to="/materiais"
              className="focus-ring inline-flex h-11 items-center gap-2 rounded-lg border border-white/40 px-6 text-sm font-medium text-white transition hover:bg-white/10"
            >
              {t('home.hero.secondary')}
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
