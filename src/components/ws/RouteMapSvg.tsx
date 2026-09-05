import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { Generator, RouteLoad } from '@/data/types'

interface Props {
  load: RouteLoad
  generators: Generator[]
  height?: number
}

const W = 800
const H = 420
const PAD = 56

/** Um círculo escrito como comando de path — sem `<circle>`, sem `.map()` no SVG. */
function circlePath(cx: number, cy: number, r: number): string {
  return `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0 `
}

/**
 * Traçado esquemático da rota.
 *
 * O desenho inteiro sai de **strings de `d`** montadas em JavaScript: uma para
 * a linha, uma para as paradas dentro da capacidade e uma para as que vêm
 * depois do estouro. Nada de `.map()` gerando elementos dentro do `<svg>` —
 * a conversão para Alpine/Vue quebraria (`<template x-if>` não funciona lá
 * dentro). Os números das paradas são HTML posicionado por cima.
 */
export default function RouteMapSvg({ load, generators, height = 340 }: Props) {
  const { t } = useTranslation()

  const model = useMemo(() => {
    const points = load.points
      .map((p) => {
        const generator = generators.find((g) => g.id === p.generatorId)
        return generator ? { ...p, lat: generator.lat, lng: generator.lng, name: generator.name } : null
      })
      .filter((p): p is NonNullable<typeof p> => p !== null)

    const depotXY = { x: PAD * 0.6, y: H / 2 }

    if (!points.length) {
      return {
        line: '',
        okDots: '',
        overDots: '',
        depot: '',
        depotXY,
        markers: [] as { x: number; y: number; order: number; over: boolean; name: string }[],
      }
    }

    const lats = points.map((p) => p.lat)
    const lngs = points.map((p) => p.lng)
    const minLat = Math.min(...lats)
    const maxLat = Math.max(...lats)
    const minLng = Math.min(...lngs)
    const maxLng = Math.max(...lngs)
    const spanLat = maxLat - minLat || 1
    const spanLng = maxLng - minLng || 1

    const project = (lat: number, lng: number) => ({
      // Longitude cresce para leste (direita); latitude cresce para norte (cima).
      x: PAD + ((lng - minLng) / spanLng) * (W - PAD * 2),
      y: H - PAD - ((lat - minLat) / spanLat) * (H - PAD * 2),
    })

    const markers = points.map((p) => {
      const xy = project(p.lat, p.lng)
      return { x: xy.x, y: xy.y, order: p.order, over: p.over, name: p.name }
    })

    // ---- Linha: uma única string de `d` -----------------------------------
    let line = `M ${depotXY.x.toFixed(1)} ${depotXY.y.toFixed(1)} `
    for (const m of markers) line += `L ${m.x.toFixed(1)} ${m.y.toFixed(1)} `
    line += `L ${depotXY.x.toFixed(1)} ${depotXY.y.toFixed(1)}`

    let okDots = ''
    let overDots = ''
    for (const m of markers) {
      if (m.over) overDots += circlePath(m.x, m.y, 13)
      else okDots += circlePath(m.x, m.y, 13)
    }

    const depot =
      `M ${depotXY.x - 11} ${depotXY.y - 9} h 22 v 18 h -22 z ` +
      `M ${depotXY.x - 11} ${depotXY.y - 9} l 11 -9 l 11 9`

    return { line, okDots, overDots, depot, markers, depotXY }
  }, [load, generators])

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        style={{ height }}
        role="img"
        aria-label={t('route.map.title')}
      >
        <path
          d={model.line}
          fill="none"
          stroke="var(--color-brand-500)"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="10 7"
          opacity={0.75}
        />
        <path d={model.okDots} fill="var(--color-brand-500)" />
        <path d={model.overDots} fill="var(--color-error-500)" />
        <path
          d={model.depot}
          fill="none"
          stroke="var(--tx-text-muted)"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Rótulos em HTML, por cima do SVG — nada de `.map()` dentro do `<svg>`. */}
      <div className="pointer-events-none absolute inset-0">
        {model.markers.map((m) => (
          <span
            key={m.order}
            className="absolute -translate-x-1/2 -translate-y-1/2 text-[11px] font-bold text-white"
            style={{ left: `${(m.x / W) * 100}%`, top: `${(m.y / H) * 100}%` }}
            title={m.name}
          >
            {m.order}
          </span>
        ))}
        {model.depotXY && (
          <span
            className="absolute -translate-x-1/2 translate-y-3 whitespace-nowrap text-[11px] font-medium text-muted"
            style={{ left: `${(model.depotXY.x / W) * 100}%`, top: `${(model.depotXY.y / H) * 100}%` }}
          >
            {t('route.map.depot')}
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-brand-500" />
          {t('route.map.legendStop')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-error-500" />
          {t('route.map.legendOver')}
        </span>
      </div>
    </div>
  )
}
