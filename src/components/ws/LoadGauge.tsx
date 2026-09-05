import { useTranslation } from 'react-i18next'
import { formatKg, formatPct } from '@/lib/format'
import IconBase from '@/components/ui/IconBase'
import type { RouteLoad } from '@/data/types'

interface Props {
  load: RouteLoad
  lang?: string
  size?: 'sm' | 'md'
  /** Esconde os rótulos e deixa só a barra — usado dentro da tabela. */
  compact?: boolean
}

/**
 * Barra de ocupação da carga. Quando a rota estoura, a barra ganha a faixa
 * vermelha do excedente e a marca do teto fica visível — é a leitura rápida
 * de "passou daqui".
 */
export default function LoadGauge({ load, lang = 'pt-BR', size = 'md', compact = false }: Props) {
  const { t } = useTranslation()
  const over = load.overflowFromOrder !== null

  // Dentro da capacidade a barra é proporcional ao teto. Estourando, o teto
  // vira uma marca em `capacity/total` e o resto é excedente.
  const okWidth = over ? (load.capacity / load.total) * 100 : load.capacity > 0 ? (load.total / load.capacity) * 100 : 0
  const overWidth = over ? 100 - okWidth : 0

  const height = size === 'sm' ? 'h-2' : 'h-3'

  return (
    <div className="w-full">
      {!compact && (
        <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs">
          <span className="font-medium text-heading">
            {formatKg(load.total, lang)}
            <span className="font-normal text-muted"> / {formatKg(load.capacity, lang)}</span>
          </span>
          <span className={over ? 'font-semibold text-error-600 dark:text-error-500' : 'text-muted'}>
            {formatPct(load.ratio * 100, lang, 0)}
          </span>
        </div>
      )}

      <div className={`relative w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800 ${height}`}>
        <div
          className={`absolute inset-y-0 left-0 ${over ? 'bg-warning-500' : 'bg-brand-500'}`}
          style={{ width: `${Math.min(100, okWidth)}%` }}
        />
        {over && (
          <div
            className="absolute inset-y-0 bg-error-500"
            style={{ left: `${okWidth}%`, width: `${overWidth}%` }}
          />
        )}
        {over && (
          <span
            className="absolute inset-y-0 w-px bg-gray-900 dark:bg-white"
            style={{ left: `${okWidth}%` }}
            aria-hidden
          />
        )}
      </div>

      {!compact && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          {over ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-error-600 dark:text-error-500">
              <IconBase name="alert-triangle" size={13} strokeWidth={2.2} />
              {t('routes.overflowText', {
                kg: formatKg(load.overflowKg, lang),
                order: load.overflowFromOrder,
              })}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-success-600 dark:text-success-500">
              <IconBase name="check-circle" size={13} strokeWidth={2.2} />
              {t('route.load.free')}: {formatKg(load.capacity - load.total, lang)}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
