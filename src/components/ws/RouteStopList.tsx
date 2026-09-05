import { useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import IconBase from '@/components/ui/IconBase'
import StatusPill from './StatusPill'
import { formatKg } from '@/lib/format'
import type { Generator, RouteLoad, Stop } from '@/data/types'

interface Props {
  stops: Stop[]
  load: RouteLoad
  generators: Generator[]
  lang?: string
  editable?: boolean
  onReorder?: (orderedStopIds: number[]) => void
  onRemove?: (stopId: number) => void
}

/**
 * Sequência de paradas, arrastável para reordenar.
 *
 * A coluna "acumulado" vem de `routeLoad`, então mover uma parada muda na hora
 * onde a carga passa do teto: as linhas depois do estouro ficam marcadas.
 */
export default function RouteStopList({
  stops,
  load,
  generators,
  lang = 'pt-BR',
  editable = false,
  onReorder,
  onRemove,
}: Props) {
  const { t } = useTranslation()
  const [dragId, setDragId] = useState<number | null>(null)
  const [overId, setOverId] = useState<number | null>(null)

  const ordered = [...stops].sort((a, b) => a.order - b.order)
  const pointById = new Map(load.points.map((p) => [p.stopId, p]))

  const move = (fromId: number, toId: number) => {
    if (fromId === toId || !onReorder) return
    const ids = ordered.map((s) => s.id)
    const from = ids.indexOf(fromId)
    const to = ids.indexOf(toId)
    if (from < 0 || to < 0) return
    ids.splice(to, 0, ids.splice(from, 1)[0])
    onReorder(ids)
  }

  const shift = (stopId: number, delta: number) => {
    if (!onReorder) return
    const ids = ordered.map((s) => s.id)
    const from = ids.indexOf(stopId)
    const to = from + delta
    if (to < 0 || to >= ids.length) return
    ids.splice(to, 0, ids.splice(from, 1)[0])
    onReorder(ids)
  }

  const onDragStart = (e: DragEvent<HTMLLIElement>, id: number) => {
    setDragId(id)
    e.dataTransfer.effectAllowed = 'move'
  }

  const onDragOver = (e: DragEvent<HTMLLIElement>, id: number) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setOverId(id)
  }

  const onDrop = (e: DragEvent<HTMLLIElement>, id: number) => {
    e.preventDefault()
    if (dragId !== null) move(dragId, id)
    setDragId(null)
    setOverId(null)
  }

  return (
    <ul className="flex flex-col gap-2">
      {ordered.map((stop) => {
        const point = pointById.get(stop.id)
        const generator = generators.find((g) => g.id === stop.generatorId)
        const over = point?.over ?? false
        const isOverflowStart = load.overflowFromOrder === stop.order

        return (
          <li
            key={stop.id}
            draggable={editable}
            onDragStart={(e) => onDragStart(e, stop.id)}
            onDragOver={(e) => onDragOver(e, stop.id)}
            onDrop={(e) => onDrop(e, stop.id)}
            onDragEnd={() => {
              setDragId(null)
              setOverId(null)
            }}
            className={`surface-card flex flex-col gap-3 rounded-xl border p-3.5 transition sm:flex-row sm:items-center ${
              overId === stop.id ? 'ring-2 ring-brand-400' : ''
            } ${dragId === stop.id ? 'opacity-60' : ''} ${
              over ? 'border-error-300 dark:border-error-500/40' : ''
            }`}
          >
            <div className="flex items-center gap-3">
              {editable && (
                <span className="cursor-grab text-gray-400 active:cursor-grabbing" title={t('route.stops.subtitle')}>
                  <IconBase name="dots-vertical" size={16} />
                </span>
              )}
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
                  over ? 'bg-error-500 text-white' : 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-400'
                }`}
              >
                {stop.order}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-heading">{generator?.name ?? '—'}</p>
              <p className="mt-0.5 truncate text-xs text-muted">
                {generator?.address.district} · {stop.windowFrom}–{stop.windowTo}
              </p>
              {stop.note && <p className="mt-1 text-xs text-muted italic">{stop.note}</p>}
              {isOverflowStart && (
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-error-600 dark:text-error-500">
                  <IconBase name="alert-triangle" size={13} strokeWidth={2.2} />
                  {t('routes.overflowText', { kg: formatKg(load.overflowKg, lang), order: load.overflowFromOrder })}
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-4 sm:gap-6">
              <div className="text-right">
                <p className="text-sm font-medium text-heading">{formatKg(stop.estimatedKg, lang)}</p>
                <p className={`text-xs ${over ? 'font-semibold text-error-600 dark:text-error-500' : 'text-muted'}`}>
                  {t('route.stops.cumulative')}: {formatKg(point?.cumulativeKg ?? 0, lang)}
                </p>
              </div>
              <StatusPill kind="pickup" status={stop.status} size="sm" />
              {editable && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => shift(stop.id, -1)}
                    aria-label={t('route.stops.moveUp')}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-heading"
                  >
                    <IconBase name="chevron-up" size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => shift(stop.id, 1)}
                    aria-label={t('route.stops.moveDown')}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-heading"
                  >
                    <IconBase name="chevron-down" size={14} />
                  </button>
                  {onRemove && (
                    <button
                      type="button"
                      onClick={() => onRemove(stop.id)}
                      aria-label={t('route.stops.remove')}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-themed text-error-500 transition hover:bg-error-50 dark:hover:bg-error-500/10"
                    >
                      <IconBase name="trash" size={14} />
                    </button>
                  )}
                </div>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
