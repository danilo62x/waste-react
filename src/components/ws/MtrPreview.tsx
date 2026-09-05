import { useTranslation } from 'react-i18next'
import IconBase from '@/components/ui/IconBase'
import ClassBadge from './ClassBadge'
import StatusPill from './StatusPill'
import { mtrTotalKg } from '@/data/query'
import { formatDate, formatKg } from '@/lib/format'
import type { Destination, Generator, Material, Mtr, Transporter } from '@/data/types'

interface Props {
  mtr: Mtr
  generator?: Generator
  transporter?: Transporter
  destination?: Destination
  materials: Material[]
  lang?: string
}

/** Prévia do manifesto — o papel que o motorista leva na cabine. */
export default function MtrPreview({ mtr, generator, transporter, destination, materials, lang = 'pt-BR' }: Props) {
  const { t } = useTranslation()

  const block = (title: string, name?: string, doc?: string, extra?: string) => (
    <div className="min-w-0">
      <p className="text-[11px] uppercase tracking-wider text-muted">{title}</p>
      <p className="mt-1 truncate text-sm font-semibold text-heading">{name ?? '—'}</p>
      {doc && <p className="truncate text-xs text-muted">{doc}</p>}
      {extra && <p className="truncate text-xs text-muted">{extra}</p>}
    </div>
  )

  return (
    <div className="surface-card rounded-2xl border shadow-theme-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-themed px-5 py-4">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted">{t('mtr.number')}</p>
          <p className="font-mono text-lg font-bold text-heading">{mtr.number}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <StatusPill kind="mtr" status={mtr.status} size="sm" />
          <p className="text-xs text-muted">
            {t('mtr.issuedAt')}: {formatDate(mtr.issuedAt.slice(0, 10), lang)}
          </p>
        </div>
      </div>

      <div className="grid gap-4 border-b border-themed px-5 py-4 sm:grid-cols-3">
        {block(t('mtr.generator'), generator?.name, generator?.cnpj, generator?.address.city)}
        {block(t('mtr.transporter'), transporter?.name, transporter?.cnpj, transporter?.licenseNumber)}
        {block(
          t('mtr.destination'),
          destination?.name,
          destination?.cnpj,
          destination ? `${t(`destinationKind.${destination.kind}`)} · ${destination.city}/${destination.uf}` : undefined
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-themed text-xs text-muted">
              <th className="px-5 py-2.5 font-medium">{t('mtr.material')}</th>
              <th className="px-5 py-2.5 font-medium">{t('mtr.class')}</th>
              <th className="px-5 py-2.5 text-right font-medium">{t('mtr.kg')}</th>
            </tr>
          </thead>
          <tbody>
            {mtr.lines.map((line, i) => {
              const material = materials.find((m) => m.id === line.materialId)
              return (
                <tr key={`${line.materialId}-${i}`} className="border-b border-themed last:border-0">
                  <td className="px-5 py-2.5 text-body">{material?.name ?? '—'}</td>
                  <td className="px-5 py-2.5">
                    <ClassBadge wasteClass={line.wasteClass} size="sm" />
                  </td>
                  <td className="px-5 py-2.5 text-right font-medium text-heading">{formatKg(line.kg, lang)}</td>
                </tr>
              )
            })}
            {!mtr.lines.length && (
              <tr>
                <td colSpan={3} className="px-5 py-6 text-center text-muted">
                  {t('common.none')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-themed px-5 py-3">
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <IconBase name="shield-check" size={14} />
          {destination ? `${t('mtr.licenseUntil')} ${formatDate(destination.licenseUntil, lang)}` : t('mtr.previewHint')}
        </span>
        <span className="text-sm font-bold text-heading">{formatKg(mtrTotalKg(mtr), lang)}</span>
      </div>
    </div>
  )
}
