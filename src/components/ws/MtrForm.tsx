import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import IconBase from '@/components/ui/IconBase'
import ClassBadge from './ClassBadge'
import { mtrTotalKg, mtrValidate } from '@/data/query'
import { formatDate, formatKg } from '@/lib/format'
import type { Destination, Generator, Material, Mtr, MtrLine, Transporter } from '@/data/types'

interface Props {
  mtr: Mtr
  generators: Generator[]
  transporters: Transporter[]
  destinations: Destination[]
  materials: Material[]
  lang?: string
  onChange: (patch: Partial<Mtr>) => void
  onIssue: () => void
}

/**
 * Formulário do manifesto.
 *
 * A validação roda a cada tecla: o botão de emitir só libera com os três elos
 * preenchidos, com linha válida e com a classe dentro da licença do
 * destinador. Quando não libera, a lista abaixo diz **exatamente** o que falta
 * — inclusive "esse destinador não é licenciado para classe I".
 */
export default function MtrForm({
  mtr,
  generators,
  transporters,
  destinations,
  materials,
  lang = 'pt-BR',
  onChange,
  onIssue,
}: Props) {
  const { t } = useTranslation()

  const validation = useMemo(
    () => mtrValidate(mtr, { generators, transporters, destinations, materials }),
    [mtr, generators, transporters, destinations, materials]
  )

  const destination = destinations.find((d) => d.id === mtr.destinationId)

  const setLine = (index: number, patch: Partial<MtrLine>) => {
    const lines = mtr.lines.map((line, i) => {
      if (i !== index) return line
      const merged = { ...line, ...patch }
      if (patch.materialId !== undefined) {
        // A classe acompanha o material: é ela que a licença confere.
        const material = materials.find((m) => m.id === patch.materialId)
        if (material) merged.wasteClass = material.wasteClass
      }
      return merged
    })
    onChange({ lines })
  }

  const addLine = () => {
    const material = materials.find((m) => m.accepted) ?? materials[0]
    onChange({
      lines: [...mtr.lines, { materialId: material?.id ?? 0, kg: 0, wasteClass: material?.wasteClass ?? 'II-B' }],
    })
  }

  const removeLine = (index: number) => {
    onChange({ lines: mtr.lines.filter((_, i) => i !== index) })
  }

  const selectClass =
    'focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2.5 text-sm text-body'

  return (
    <div className="space-y-5">
      {/* ---- Os três elos ---- */}
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-heading">{t('mtr.generator')}</span>
          <select
            value={mtr.generatorId ?? ''}
            onChange={(e) => onChange({ generatorId: e.target.value ? Number(e.target.value) : null })}
            className={selectClass}
          >
            <option value="">—</option>
            {generators.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-heading">{t('mtr.transporter')}</span>
          <select
            value={mtr.transporterId ?? ''}
            onChange={(e) => onChange({ transporterId: e.target.value ? Number(e.target.value) : null })}
            className={selectClass}
          >
            <option value="">—</option>
            {transporters.map((tr) => (
              <option key={tr.id} value={tr.id}>
                {tr.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-heading">{t('mtr.destination')}</span>
          <select
            value={mtr.destinationId ?? ''}
            onChange={(e) => onChange({ destinationId: e.target.value ? Number(e.target.value) : null })}
            className={selectClass}
          >
            <option value="">—</option>
            {destinations.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {destination && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-themed px-4 py-3 text-xs">
          <span className="text-muted">
            {t('mtr.licensed')}:{' '}
            <span className="inline-flex flex-wrap gap-1 align-middle">
              {destination.licensedClasses.map((c) => (
                <ClassBadge key={c} wasteClass={c} size="sm" />
              ))}
            </span>
          </span>
          <span className="text-muted">
            {t('mtr.licenseUntil')}: <span className="text-body">{formatDate(destination.licenseUntil, lang)}</span>
          </span>
          <span className="text-muted">{t(`destinationKind.${destination.kind}`)}</span>
        </div>
      )}

      {/* ---- Linhas do manifesto ---- */}
      <div className="surface-card rounded-xl border">
        <div className="flex items-center justify-between border-b border-themed px-4 py-3">
          <h4 className="text-sm font-semibold text-heading">{t('mtr.lines')}</h4>
          <button
            type="button"
            onClick={addLine}
            className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-themed px-3 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <IconBase name="plus" size={14} />
            {t('mtr.addLine')}
          </button>
        </div>

        <ul className="divide-y divide-themed">
          {mtr.lines.map((line, index) => {
            const material = materials.find((m) => m.id === line.materialId)
            const notLicensed = destination ? !destination.licensedClasses.includes(line.wasteClass) : false
            return (
              <li key={index} className="flex flex-wrap items-end gap-3 px-4 py-3">
                <label className="min-w-0 flex-1">
                  <span className="mb-1 block text-xs text-muted">{t('mtr.material')}</span>
                  <select
                    value={line.materialId || ''}
                    onChange={(e) => setLine(index, { materialId: Number(e.target.value) })}
                    className={selectClass}
                  >
                    <option value="">—</option>
                    {materials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="w-32">
                  <span className="mb-1 block text-xs text-muted">{t('mtr.kg')}</span>
                  <input
                    type="number"
                    min={0}
                    step={10}
                    value={line.kg}
                    onChange={(e) => setLine(index, { kg: Number(e.target.value) || 0 })}
                    className="focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2.5 text-right text-sm text-body"
                  />
                </label>
                <div className="pb-2.5">
                  <ClassBadge wasteClass={material?.wasteClass ?? line.wasteClass} size="sm" />
                  {notLicensed && (
                    <span className="ml-2 inline-flex items-center gap-1 text-xs font-medium text-error-600 dark:text-error-500">
                      <IconBase name="ban" size={12} strokeWidth={2.4} />
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeLine(index)}
                  aria-label={t('common.remove')}
                  className="mb-3 text-gray-400 transition hover:text-error-500"
                >
                  <IconBase name="trash" size={16} />
                </button>
              </li>
            )
          })}
          {!mtr.lines.length && <li className="px-4 py-6 text-center text-sm text-muted">{t('mtr.issues.noLines')}</li>}
        </ul>

        <div className="flex items-center justify-between border-t border-themed px-4 py-3 text-sm">
          <span className="text-muted">{t('mtr.totalKg')}</span>
          <span className="font-semibold text-heading">{formatKg(mtrTotalKg(mtr), lang)}</span>
        </div>
      </div>

      {/* ---- Recusa explicada ---- */}
      {!validation.ok && (
        <div className="rounded-xl border border-error-200 bg-error-50/70 p-4 dark:border-error-500/30 dark:bg-error-500/10">
          <p className="flex items-center gap-2 text-sm font-semibold text-error-700 dark:text-error-400">
            <IconBase name="alert-triangle" size={16} strokeWidth={2.2} />
            {t('mtr.refusedTitle')}
            <span className="font-normal text-muted">
              · {t('common.reasonsCount', { count: validation.missing.length })}
            </span>
          </p>
          <p className="mt-1 text-xs text-muted">{t('mtr.refusedText')}</p>
          <ul className="mt-3 space-y-1.5">
            {validation.missing.map((issue, i) => (
              <li key={`${issue.key}-${i}`} className="flex gap-2 text-sm text-body">
                <IconBase name="x" size={15} className="mt-0.5 shrink-0 text-error-500" strokeWidth={2.4} />
                <span>{t(issue.key, issue.params)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onIssue}
          disabled={!validation.ok}
          className="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <IconBase name="file-text" size={16} />
          {t('mtr.issue')}
        </button>
        {validation.ok && (
          <span className="inline-flex items-center gap-1.5 text-sm text-success-600 dark:text-success-500">
            <IconBase name="check-circle" size={15} strokeWidth={2.2} />
            {t('settings.licenses.valid')}
          </span>
        )}
      </div>
    </div>
  )
}
