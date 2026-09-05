import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useWasteStore } from '@/stores/waste'
import { wsImage, TESTIMONIALS } from '@/data/mock'
import { generatorsByKind, impactStats, materialsSorted } from '@/data/query'
import { formatCompact, formatNumber, formatPercent, formatTons } from '@/lib/format'
import IconBase from '@/components/ui/IconBase'
import Avatar from '@/components/ui/Avatar'
import MaterialCard from '@/components/ws/MaterialCard'
import type { GeneratorKind } from '@/data/types'

/** Os quatro passos do fluxo — o texto vem do i18n, aqui fica só o ícone. */
const STEPS = [
  { key: 's1', icon: 'search' },
  { key: 's2', icon: 'truck' },
  { key: 's3', icon: 'calculator' },
  { key: 's4', icon: 'file-text' },
] as const

/** Tipos de gerador na ordem do contrato — a contagem sai dos dados. */
const KINDS: { kind: GeneratorKind; icon: string }[] = [
  { kind: 'condominio', icon: 'home' },
  { kind: 'escola', icon: 'award' },
  { kind: 'industria', icon: 'wrench' },
  { kind: 'comercio', icon: 'store' },
  { kind: 'evento', icon: 'calendar' },
]

export default function HomePage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  usePageTitle()

  const materials = useWasteStore((s) => s.materials)
  const generators = useWasteStore((s) => s.generators)
  const routes = useWasteStore((s) => s.routes)
  const weighings = useWasteStore((s) => s.weighings)
  // "Agora" é lido UMA vez e desce para todas as derivações — nada de Date.now()
  // espalhado pela árvore, senão dois números da mesma tela discordam.
  const seededAt = useWasteStore((s) => s.seededAt)

  const stats = useMemo(
    () => impactStats({ weighings, routes, materials }, generators, seededAt),
    [weighings, routes, materials, generators, seededAt]
  )

  const byKind = useMemo(() => generatorsByKind(generators), [generators])

  const featuredMaterials = useMemo(
    () => materialsSorted(materials).filter((m) => m.accepted).slice(0, 4),
    [materials]
  )

  const statBand = [
    { key: 'diverted', icon: 'refresh-cw', value: formatTons(stats.divertedKg, lang) },
    { key: 'total', icon: 'package', value: formatTons(stats.totalKg, lang) },
    { key: 'rate', icon: 'trending-up', value: formatPercent(stats.rate, lang) },
    { key: 'co2', icon: 'sparkles', value: `${formatCompact(stats.co2Kg, lang)} kg` },
    { key: 'clients', icon: 'users', value: formatNumber(stats.clients, lang) },
  ]

  return (
    <div>
      {/* ---- Capa ---- */}
      <section className="relative isolate overflow-hidden border-b border-themed">
        <div className="absolute inset-0">
          <img
            src={wsImage('hero-coleta-seletiva', 1600, 900)}
            alt=""
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gray-900/80" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur">
                <IconBase name="refresh-cw" size={13} />
                {t('home.hero.eyebrow')}
              </p>

              <h1 className="mt-5 text-3xl font-bold text-white sm:text-title-md lg:text-title-lg">
                {t('home.hero.title')}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/80">{t('home.hero.subtitle')}</p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/agendar"
                  className="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  <IconBase name="truck" size={16} />
                  {t('home.hero.cta')}
                </Link>
                <Link
                  to="/materiais"
                  className="focus-ring inline-flex h-11 items-center gap-2 rounded-lg border border-white/30 px-5 text-sm font-medium text-white transition hover:bg-white/10"
                >
                  {t('home.hero.secondary')}
                </Link>
              </div>

              <p className="mt-6 inline-flex items-center gap-2 text-xs text-white/60">
                <IconBase name="shield-check" size={14} />
                {t('home.hero.badge')}
              </p>
            </div>

            {/* Cartão com os números do período — todos derivados das pesagens. */}
            <div className="min-w-0 rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur">
              <p className="text-xs uppercase tracking-wider text-white/60">{t('home.stats.title')}</p>

              <p className="mt-4 text-title-md font-bold leading-none text-white">
                {formatPercent(stats.rate, lang)}
              </p>
              <p className="mt-2 text-sm text-white/70">{t('home.stats.rate')}</p>

              <dl className="mt-6 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3 border-t border-white/15 pt-3">
                  <dt className="text-white/60">{t('home.stats.diverted')}</dt>
                  <dd className="font-medium text-white">{formatTons(stats.divertedKg, lang)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-white/15 pt-3">
                  <dt className="text-white/60">{t('home.stats.clients')}</dt>
                  <dd className="font-medium text-white">
                    {t('common.clientsCount', { count: stats.clients })}
                  </dd>
                </div>
              </dl>

              <Link
                to="/transparencia"
                className="focus-ring mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-white/90 transition hover:text-white"
              >
                {t('nav.transparency')}
                <IconBase name="arrow-right" size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---- Faixa de impacto ---- */}
      <section className="border-b border-themed" style={{ backgroundColor: 'var(--tx-card-bg)' }}>
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <h2 className="text-title-sm font-bold text-heading">{t('home.stats.title')}</h2>

          <dl className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {statBand.map((item) => (
              <div key={item.key} className="rounded-2xl border border-themed p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                  <IconBase name={item.icon} size={18} />
                </span>
                <dd className="mt-4 text-2xl font-bold text-heading">{item.value}</dd>
                <dt className="mt-1 text-sm text-muted">{t(`home.stats.${item.key}`)}</dt>
              </div>
            ))}
          </dl>

          <p className="mt-6 inline-flex items-start gap-2 text-xs text-muted">
            <IconBase name="info" size={14} className="mt-0.5" />
            {t('home.stats.note')}
          </p>
        </div>
      </section>

      {/* ---- Como funciona ---- */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-title-sm font-bold text-heading">{t('home.how.title')}</h2>
          <p className="mt-2 text-base text-muted">{t('home.how.subtitle')}</p>
        </div>

        <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <li key={step.key} className="surface-card rounded-2xl border p-6">
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                  <IconBase name={step.icon} size={20} />
                </span>
                <span className="text-2xl font-bold text-brand-500/25">{String(i + 1).padStart(2, '0')}</span>
              </div>
              <h3 className="mt-4 font-semibold text-heading">{t(`home.how.${step.key}.title`)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t(`home.how.${step.key}.text`)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---- Quem atendemos ---- */}
      <section className="border-y border-themed" style={{ backgroundColor: 'var(--tx-card-bg)' }}>
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-title-sm font-bold text-heading">{t('home.kinds.title')}</h2>
            <p className="mt-2 text-base text-muted">{t('home.kinds.subtitle')}</p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {KINDS.map(({ kind, icon }) => {
              const count = byKind.get(kind)?.length ?? 0
              return (
                <article key={kind} className="group overflow-hidden rounded-2xl border border-themed">
                  <div className="relative h-32 overflow-hidden">
                    <img
                      src={wsImage(`gerador-${kind}`, 480, 320)}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <span className="absolute inset-0 bg-gray-900/35" />
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-2 text-sm font-semibold text-white">
                      <IconBase name={icon} size={16} />
                      {t(`kind.${kind}`)}
                    </span>
                  </div>
                  <div className="p-5">
                    <p className="text-sm leading-relaxed text-muted">{t(`home.kinds.${kind}`)}</p>
                    <p className="mt-4 text-xs font-medium text-brand-600 dark:text-brand-400">
                      {t('common.clientsCount', { count })}
                    </p>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* ---- Materiais em destaque ---- */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-title-sm font-bold text-heading">{t('home.materials.title')}</h2>
            <p className="mt-2 text-base text-muted">{t('home.materials.subtitle')}</p>
          </div>
          <Link
            to="/materiais"
            className="focus-ring inline-flex h-10 items-center gap-1.5 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:border-brand-400 hover:text-brand-600"
          >
            {t('home.materials.cta')}
            <IconBase name="arrow-right" size={15} />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featuredMaterials.map((material) => (
            <MaterialCard key={material.id} material={material} lang={lang} compact />
          ))}
        </div>

        <p className="mt-6 text-xs text-muted">{t('materials.priceNote')}</p>
      </section>

      {/* ---- Depoimentos ---- */}
      <section className="border-y border-themed" style={{ backgroundColor: 'var(--tx-card-bg)' }}>
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-title-sm font-bold text-heading">{t('home.testimonials.title')}</h2>
            <p className="mt-2 text-base text-muted">{t('home.testimonials.subtitle')}</p>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {TESTIMONIALS.map((tm) => (
              <figure key={tm.id} className="flex flex-col rounded-2xl border border-themed p-6">
                <IconBase name="message-circle" size={20} className="text-brand-500" />
                <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-body">“{tm.quote}”</blockquote>
                <figcaption className="mt-6 flex items-center gap-3 border-t border-themed pt-5">
                  <Avatar src={wsImage(tm.avatarSeed, 120, 120)} name={tm.name} size="md" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-heading">{tm.name}</span>
                    <span className="block truncate text-xs text-muted">{tm.role}</span>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* ---- Chamada final ---- */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl bg-brand-500 px-6 py-12 text-center sm:px-12">
          <h2 className="mx-auto max-w-3xl text-2xl font-bold text-white sm:text-title-sm">
            {t('home.cta.title')}
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-white/80">{t('home.cta.text')}</p>
          <Link
            to="/agendar"
            className="focus-ring mt-8 inline-flex h-11 items-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold text-brand-600 transition hover:bg-brand-50"
          >
            <IconBase name="truck" size={16} />
            {t('home.cta.button')}
          </Link>
        </div>
      </section>
    </div>
  )
}
