import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import IconBase from '@/components/ui/IconBase'
import StreamPill from './StreamPill'
import ClassBadge from './ClassBadge'
import { wsImage } from '@/data/mock'
import { formatCurrency } from '@/lib/format'
import type { Material } from '@/data/types'

interface Props {
  material: Material
  lang?: string
  /** Versão compacta usada na home. */
  compact?: boolean
}

/**
 * Cartão de material. O preço por tonelada aparece com o sinal invertido em
 * palavra: negativo = "pagamos ao gerador", porque o número sozinho confunde.
 */
export default function MaterialCard({ material, lang = 'pt-BR', compact = false }: Props) {
  const { t } = useTranslation()
  const credit = material.pricePerTon < 0
  const free = material.pricePerTon === 0

  return (
    <article
      className={`surface-card group flex flex-col overflow-hidden rounded-2xl border transition hover:shadow-theme-md ${
        material.accepted ? '' : 'opacity-90'
      }`}
    >
      <div className="relative h-40 w-full overflow-hidden">
        <img
          src={wsImage(material.imageSeed, 640, 400)}
          alt={material.name}
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <span className="absolute left-3 top-3">
          <StreamPill stream={material.stream} size="sm" />
        </span>
        {!material.accepted && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-gray-900/80 px-2.5 py-1 text-[11px] font-medium text-white">
            <IconBase name="ban" size={12} strokeWidth={2.4} />
            {t('materials.notAccepted')}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold text-heading">{material.name}</h3>
          <ClassBadge wasteClass={material.wasteClass} size="sm" />
        </div>

        {!compact && (
          <>
            <p className="mt-3 text-xs uppercase tracking-wider text-muted">{t('materials.howToPrepare')}</p>
            <p className="mt-1 text-sm text-body">{material.howToPrepare}</p>

            <p className="mt-4 text-xs uppercase tracking-wider text-muted">{t('materials.destination')}</p>
            <p className="mt-1 text-sm text-body">{material.destination}</p>

            {!material.accepted && material.refusalReason && (
              <div className="mt-4 rounded-lg border border-warning-200 bg-warning-50/70 p-3 dark:border-warning-500/30 dark:bg-warning-500/10">
                <p className="text-xs font-semibold text-warning-700 dark:text-warning-500">{t('materials.why')}</p>
                <p className="mt-1 text-xs text-body">{material.refusalReason}</p>
              </div>
            )}
          </>
        )}

        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <div>
            <p className="text-xs text-muted">
              {free ? t('materials.priceZero') : credit ? t('materials.priceCredit') : t('materials.priceDebit')}
            </p>
            <p
              className={`text-lg font-bold ${
                credit ? 'text-success-600 dark:text-success-500' : free ? 'text-muted' : 'text-heading'
              }`}
            >
              {free ? '—' : formatCurrency(Math.abs(material.pricePerTon), lang)}
              {!free && <span className="text-xs font-normal text-muted"> /t</span>}
            </p>
          </div>
          {material.accepted && (
            <Link
              to={`/agendar?material=${material.slug}`}
              className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-themed px-3 text-xs font-medium text-body transition hover:border-brand-400 hover:text-brand-600"
            >
              <IconBase name="truck" size={14} />
              {t('nav.schedule')}
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}
