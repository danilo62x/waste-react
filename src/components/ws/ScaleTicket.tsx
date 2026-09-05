import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconBase from '@/components/ui/IconBase'
import StreamPill from './StreamPill'
import { netKg, weighingCheck } from '@/data/query'
import { formatDateTime, formatKg, formatPct, formatSignedKg, formatSignedPct } from '@/lib/format'
import type { Material, Route, Vehicle, Weighing } from '@/data/types'

interface Props {
  weighing: Weighing
  materials: Material[]
  vehicle?: Vehicle
  route?: Route
  lang?: string
  editable?: boolean
  onChangeLine?: (materialId: number, kg: number) => void
  onRemoveLine?: (materialId: number) => void
  onAddLine?: (materialId: number) => void
  onBalance?: (materialId: number) => void
}

/**
 * O bilhete da balança.
 *
 * Duas contas ficam explícitas: `líquido = bruto − tara` e a conferência do
 * rateio contra esse líquido. Quando a soma dos materiais não fecha, a tela
 * mostra a diferença **em kg e em %** e oferece jogar o resto num material —
 * ela não esconde o erro nem trava a página.
 */
export default function ScaleTicket({
  weighing,
  materials,
  vehicle,
  route,
  lang = 'pt-BR',
  editable = false,
  onChangeLine,
  onRemoveLine,
  onAddLine,
  onBalance,
}: Props) {
  const { t } = useTranslation()
  const check = weighingCheck(weighing)
  const net = netKg(weighing)

  const used = new Set(weighing.lines.map((l) => l.materialId))
  const available = materials.filter((m) => m.accepted && !used.has(m.id))
  const [fixMaterial, setFixMaterial] = useState<number>(weighing.lines[0]?.materialId ?? materials[0]?.id ?? 0)

  return (
    <div className="surface-card rounded-2xl border shadow-theme-sm">
      {/* ---- Cabeçalho do bilhete ---- */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-themed p-5">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted">{t('scale.ticket')}</p>
          <p className="text-lg font-bold text-heading">{weighing.ticket}</p>
          <p className="mt-1 text-xs text-muted">
            {vehicle ? `${vehicle.plate} · ${vehicle.model}` : '—'}
            {route ? ` · ${route.code}` : ''}
          </p>
        </div>
        <div className="text-right text-xs text-muted">
          <p>
            {t('scale.in')}: <span className="text-body">{formatDateTime(weighing.inAt, lang)}</span>
          </p>
          <p className="mt-0.5">
            {t('scale.out')}: <span className="text-body">{formatDateTime(weighing.outAt, lang)}</span>
          </p>
          <p className="mt-0.5">
            {t('scale.operator')}: <span className="text-body">{weighing.operator}</span>
          </p>
        </div>
      </div>

      {/* ---- Bruto − tara = líquido ---- */}
      <div className="grid grid-cols-3 divide-x divide-themed border-b border-themed">
        <div className="p-5 text-center">
          <p className="text-xs text-muted">{t('scale.gross')}</p>
          <p className="mt-1 text-lg font-semibold text-heading">{formatKg(weighing.grossKg, lang)}</p>
        </div>
        <div className="p-5 text-center">
          <p className="text-xs text-muted">{t('scale.tare')}</p>
          <p className="mt-1 text-lg font-semibold text-heading">− {formatKg(weighing.tareKg, lang)}</p>
        </div>
        <div className="bg-brand-50/60 p-5 text-center dark:bg-brand-500/10">
          <p className="text-xs text-muted">{t('scale.net')}</p>
          <p className="mt-1 text-lg font-bold text-brand-700 dark:text-brand-400">{formatKg(net, lang)}</p>
        </div>
      </div>
      <p className="border-b border-themed px-5 py-2 text-center font-mono text-[11px] text-muted">
        {t('scale.formula')}
      </p>

      {/* ---- Rateio por material ---- */}
      <div className="p-5">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-heading">{t('scale.lines')}</h4>
          <span className="text-xs text-muted">
            {t('scale.declared')}: <span className="font-medium text-body">{formatKg(check.declared, lang)}</span>
          </span>
        </div>

        <ul className="mt-3 divide-y divide-themed">
          {weighing.lines.map((line) => {
            const material = materials.find((m) => m.id === line.materialId)
            const share = net > 0 ? (line.kg / net) * 100 : 0
            return (
              <li key={line.materialId} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-body">{material?.name ?? '—'}</span>
                  {material && (
                    <span className="mt-1 inline-flex">
                      <StreamPill stream={material.stream} size="sm" />
                    </span>
                  )}
                </span>
                <span className="w-14 text-right text-xs text-muted">{formatPct(share, lang, 0)}</span>
                {editable && onChangeLine ? (
                  <input
                    type="number"
                    min={0}
                    step={5}
                    value={line.kg}
                    onChange={(e) => onChangeLine(line.materialId, Number(e.target.value) || 0)}
                    className="focus-ring w-28 rounded-lg border border-themed bg-transparent px-3 py-1.5 text-right text-sm text-body"
                  />
                ) : (
                  <span className="w-28 text-right text-sm font-medium text-heading">{formatKg(line.kg, lang)}</span>
                )}
                {editable && onRemoveLine && (
                  <button
                    type="button"
                    onClick={() => onRemoveLine(line.materialId)}
                    aria-label={t('common.remove')}
                    className="text-gray-400 transition hover:text-error-500"
                  >
                    <IconBase name="x" size={16} />
                  </button>
                )}
              </li>
            )
          })}
        </ul>

        {editable && onAddLine && available.length > 0 && (
          <div className="mt-3 flex items-center gap-2">
            <select
              defaultValue=""
              onChange={(e) => {
                const id = Number(e.target.value)
                if (id) onAddLine(id)
                e.target.value = ''
              }}
              className="focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body"
            >
              <option value="">{t('scale.addMaterial')}</option>
              {available.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* ---- A conferência: é aqui que a divergência aparece ---- */}
      <div
        className={`border-t p-5 ${
          check.ok
            ? 'border-themed bg-success-50/60 dark:bg-success-500/10'
            : 'border-error-200 bg-error-50/70 dark:border-error-500/30 dark:bg-error-500/10'
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              check.ok ? 'bg-success-500 text-white' : 'bg-error-500 text-white'
            }`}
          >
            <IconBase name={check.ok ? 'check' : 'alert-triangle'} size={20} strokeWidth={2.2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-heading">{check.ok ? t('scale.check.ok') : t('scale.check.bad')}</p>
            <p className="mt-1 text-sm text-body">
              {check.ok
                ? t('scale.check.okDesc', {
                    kg: formatSignedKg(check.diffKg, lang),
                    pct: formatSignedPct(check.diffPct, lang),
                  })
                : t('scale.check.badDesc', {
                    diff:
                      check.diffKg < 0
                        ? t('scale.check.missing', { kg: formatKg(Math.abs(check.diffKg), lang) })
                        : t('scale.check.extra', { kg: formatKg(Math.abs(check.diffKg), lang) }),
                    pct: formatSignedPct(check.diffPct, lang),
                  })}
            </p>

            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-4">
              <div>
                <dt className="text-muted">{t('scale.net')}</dt>
                <dd className="font-medium text-heading">{formatKg(check.net, lang)}</dd>
              </div>
              <div>
                <dt className="text-muted">{t('scale.declared')}</dt>
                <dd className="font-medium text-heading">{formatKg(check.declared, lang)}</dd>
              </div>
              <div>
                <dt className="text-muted">{t('common.total')}</dt>
                <dd
                  className={`font-semibold ${
                    check.ok ? 'text-success-700 dark:text-success-500' : 'text-error-600 dark:text-error-500'
                  }`}
                >
                  {formatSignedKg(check.diffKg, lang)}
                </dd>
              </div>
              <div>
                <dt className="text-muted">{t('scale.check.tolerance')}</dt>
                <dd
                  className={`font-semibold ${
                    check.ok ? 'text-success-700 dark:text-success-500' : 'text-error-600 dark:text-error-500'
                  }`}
                >
                  {formatSignedPct(check.diffPct, lang)}
                </dd>
              </div>
            </dl>

            {!check.ok && editable && onBalance && weighing.lines.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted">{t('scale.check.fix')}</span>
                <select
                  value={fixMaterial}
                  onChange={(e) => setFixMaterial(Number(e.target.value))}
                  className="focus-ring rounded-lg border border-themed bg-transparent px-3 py-1.5 text-sm text-body"
                >
                  {weighing.lines.map((line) => {
                    const material = materials.find((m) => m.id === line.materialId)
                    return (
                      <option key={line.materialId} value={line.materialId}>
                        {material?.name ?? line.materialId}
                      </option>
                    )
                  })}
                </select>
                <button
                  type="button"
                  onClick={() => onBalance(fixMaterial)}
                  className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg bg-error-500 px-3 text-sm font-medium text-white transition hover:bg-error-600"
                >
                  <IconBase name="calculator" size={15} />
                  {t('scale.check.fixCta')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
