import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { seedData } from '@/data/mock'
import { canAddStop, mtrValidate, slugify } from '@/data/query'
import type {
  Destination,
  Generator,
  Material,
  Mtr,
  MtrValidation,
  PickupRequest,
  PickupStatus,
  Route,
  RouteStatus,
  Stop,
  Transporter,
  Vehicle,
  Weighing,
} from '@/data/types'

/**
 * A semente nasce com datas relativas a "agora". Guardada por muito tempo no
 * navegador, as rotas de hoje virariam passado — por isso a base é refeita
 * depois de algumas horas.
 */
const SEED_TTL_MS = 6 * 3_600_000

const nextId = (list: { id: number }[]) => (list.length ? Math.max(...list.map((i) => i.id)) + 1 : 1)

/** O que a operação recebe ao tentar encaixar uma parada numa rota. */
export interface AddStopResult {
  ok: boolean
  /** kg que passariam da capacidade útil (0 quando cabe). */
  overflowKg: number
  capacity: number
  wouldBe: number
  /** Ordem da parada a partir da qual a carga estoura. */
  fromOrder: number | null
}

export interface NewStopInput {
  generatorId: number
  estimatedKg: number
  windowFrom: string
  windowTo: string
  note?: string
}

interface WasteState {
  materials: Material[]
  generators: Generator[]
  vehicles: Vehicle[]
  routes: Route[]
  weighings: Weighing[]
  mtrs: Mtr[]
  destinations: Destination[]
  transporters: Transporter[]
  requests: PickupRequest[]
  seededAt: number

  // materiais e clientes
  saveMaterial: (patch: Partial<Material> & { id?: number }) => Material
  removeMaterial: (id: number) => void
  saveGenerator: (patch: Partial<Generator> & { id?: number }) => Generator
  removeGenerator: (id: number) => void
  toggleGeneratorActive: (id: number) => void

  // rotas
  saveRoute: (patch: Partial<Route> & { id?: number }) => Route
  removeRoute: (id: number) => void
  /** Recusa a parada que estoura a capacidade, dizendo quanto passou e onde. */
  addStop: (routeId: number, input: NewStopInput) => AddStopResult
  removeStop: (routeId: number, stopId: number) => void
  reorderStops: (routeId: number, orderedStopIds: number[]) => void
  setStopStatus: (routeId: number, stopId: number, status: PickupStatus) => void
  setRouteStatus: (routeId: number, status: RouteStatus) => void

  // balança
  saveWeighing: (patch: Partial<Weighing> & { id?: number }) => Weighing
  setWeighingLine: (weighingId: number, materialId: number, kg: number) => void
  removeWeighingLine: (weighingId: number, materialId: number) => void
  /** Joga a diferença do rateio na linha escolhida — a correção da conferência. */
  balanceWeighing: (weighingId: number, materialId: number) => void

  // MTR
  saveMtr: (patch: Partial<Mtr> & { id?: number }) => Mtr
  removeMtr: (id: number) => void
  /** Só emite se `mtrValidate` passar; senão devolve o que falta. */
  issueMtr: (id: number) => MtrValidation
  setMtrStatus: (id: number, status: Mtr['status']) => void

  // solicitações
  createRequest: (input: Omit<PickupRequest, 'id' | 'code' | 'status' | 'createdAt'> & { createdAt: string }) => PickupRequest
  setRequestStatus: (id: number, status: PickupStatus) => void

  reset: () => void
}

function freshSeed() {
  return seedData()
}

export const useWasteStore = create<WasteState>()(
  persist(
    (set, get) => ({
      ...freshSeed(),

      // ---- materiais e clientes ------------------------------------------
      saveMaterial(patch) {
        const list = get().materials
        if (patch.id) {
          const updated = list.map((m) => (m.id === patch.id ? { ...m, ...patch } : m))
          set({ materials: updated })
          return updated.find((m) => m.id === patch.id)!
        }
        const material: Material = {
          id: nextId(list),
          slug: slugify(patch.name ?? 'material'),
          name: patch.name ?? 'Material',
          stream: patch.stream ?? 'reciclavel',
          wasteClass: patch.wasteClass ?? 'II-B',
          pricePerTon: patch.pricePerTon ?? 0,
          accepted: patch.accepted ?? true,
          refusalReason: patch.refusalReason,
          howToPrepare: patch.howToPrepare ?? '',
          destination: patch.destination ?? '',
          icon: patch.icon ?? 'package',
          color: patch.color ?? '#1f9d55',
          co2FactorPerKg: patch.co2FactorPerKg ?? 0,
          imageSeed: patch.imageSeed ?? `material-${slugify(patch.name ?? 'novo')}`,
        }
        set({ materials: [...list, material] })
        return material
      },
      removeMaterial(id) {
        set({ materials: get().materials.filter((m) => m.id !== id) })
      },

      saveGenerator(patch) {
        const list = get().generators
        if (patch.id) {
          const updated = list.map((g) => (g.id === patch.id ? { ...g, ...patch } : g))
          set({ generators: updated })
          return updated.find((g) => g.id === patch.id)!
        }
        const generator: Generator = {
          id: nextId(list),
          slug: slugify(patch.name ?? 'cliente'),
          name: patch.name ?? 'Cliente',
          kind: patch.kind ?? 'comercio',
          cnpj: patch.cnpj ?? '',
          contact: patch.contact ?? '',
          email: patch.email ?? '',
          phone: patch.phone ?? '',
          address: patch.address ?? { street: '', district: '', city: '', uf: 'SP', zip: '' },
          lat: patch.lat ?? -23.55,
          lng: patch.lng ?? -46.63,
          frequency: patch.frequency ?? 'semanal',
          materialIds: patch.materialIds ?? [],
          contractSince: patch.contractSince ?? new Date(get().seededAt).toISOString().slice(0, 10),
          active: patch.active ?? true,
          avatarSeed: patch.avatarSeed ?? `contato-${slugify(patch.contact ?? 'novo')}`,
        }
        set({ generators: [...list, generator] })
        return generator
      },
      removeGenerator(id) {
        set({ generators: get().generators.filter((g) => g.id !== id) })
      },
      toggleGeneratorActive(id) {
        set({ generators: get().generators.map((g) => (g.id === id ? { ...g, active: !g.active } : g)) })
      },

      // ---- rotas ----------------------------------------------------------
      saveRoute(patch) {
        const list = get().routes
        if (patch.id) {
          const updated = list.map((r) => (r.id === patch.id ? { ...r, ...patch } : r))
          set({ routes: updated })
          return updated.find((r) => r.id === patch.id)!
        }
        const id = nextId(list)
        const route: Route = {
          id,
          code: patch.code ?? `RT-${String(id).padStart(4, '0')}`,
          date: patch.date ?? new Date(get().seededAt).toISOString().slice(0, 10),
          vehicleId: patch.vehicleId ?? get().vehicles[0]?.id ?? 1,
          driver: patch.driver ?? get().vehicles[0]?.driver ?? '',
          status: patch.status ?? 'planejada',
          stops: patch.stops ?? [],
        }
        set({ routes: [...list, route] })
        return route
      },
      removeRoute(id) {
        set({ routes: get().routes.filter((r) => r.id !== id) })
      },

      addStop(routeId, input) {
        const route = get().routes.find((r) => r.id === routeId)
        if (!route) return { ok: false, overflowKg: 0, capacity: 0, wouldBe: 0, fromOrder: null }

        const check = canAddStop(route, get().vehicles, input.estimatedKg)
        if (!check.ok) {
          // A parada NÃO entra: a rota estouraria a capacidade útil do veículo.
          // Devolvemos de qual parada em diante a carga passa do teto.
          let cumulative = 0
          let fromOrder: number | null = null
          const ordered = [...route.stops].sort((a, b) => a.order - b.order)
          for (const stop of ordered) {
            cumulative += stop.estimatedKg
            if (cumulative > check.capacity) {
              fromOrder = stop.order
              break
            }
          }
          if (fromOrder === null) fromOrder = ordered.length + 1
          return { ...check, fromOrder }
        }

        const allStops = get().routes.flatMap((r) => r.stops)
        const stop: Stop = {
          id: nextId(allStops),
          generatorId: input.generatorId,
          order: route.stops.length + 1,
          windowFrom: input.windowFrom,
          windowTo: input.windowTo,
          estimatedKg: input.estimatedKg,
          status: 'agendada',
          note: input.note,
        }
        set({
          routes: get().routes.map((r) => (r.id === routeId ? { ...r, stops: [...r.stops, stop] } : r)),
        })
        return { ...check, fromOrder: null }
      },

      removeStop(routeId, stopId) {
        set({
          routes: get().routes.map((r) =>
            r.id === routeId
              ? { ...r, stops: r.stops.filter((s) => s.id !== stopId).map((s, i) => ({ ...s, order: i + 1 })) }
              : r
          ),
        })
      },

      reorderStops(routeId, orderedStopIds) {
        set({
          routes: get().routes.map((r) => {
            if (r.id !== routeId) return r
            const byId = new Map(r.stops.map((s) => [s.id, s]))
            const stops: Stop[] = []
            orderedStopIds.forEach((id, i) => {
              const stop = byId.get(id)
              if (stop) {
                stops.push({ ...stop, order: i + 1 })
                byId.delete(id)
              }
            })
            // Qualquer parada que tenha ficado de fora entra no fim, em ordem.
            for (const rest of byId.values()) stops.push({ ...rest, order: stops.length + 1 })
            return { ...r, stops }
          }),
        })
      },

      setStopStatus(routeId, stopId, status) {
        set({
          routes: get().routes.map((r) =>
            r.id === routeId ? { ...r, stops: r.stops.map((s) => (s.id === stopId ? { ...s, status } : s)) } : r
          ),
        })
      },

      setRouteStatus(routeId, status) {
        set({ routes: get().routes.map((r) => (r.id === routeId ? { ...r, status } : r)) })
      },

      // ---- balança ---------------------------------------------------------
      saveWeighing(patch) {
        const list = get().weighings
        if (patch.id) {
          const updated = list.map((w) => (w.id === patch.id ? { ...w, ...patch } : w))
          set({ weighings: updated })
          return updated.find((w) => w.id === patch.id)!
        }
        const id = nextId(list)
        const vehicleId = patch.vehicleId ?? get().vehicles[0]?.id ?? 1
        const vehicle = get().vehicles.find((v) => v.id === vehicleId)
        const weighing: Weighing = {
          id,
          ticket: patch.ticket ?? `BL-${String(2400 + id).padStart(4, '0')}`,
          routeId: patch.routeId ?? 0,
          vehicleId,
          inAt: patch.inAt ?? new Date(get().seededAt).toISOString(),
          outAt: patch.outAt ?? new Date(get().seededAt).toISOString(),
          grossKg: patch.grossKg ?? 0,
          // A tara padrão vem do cadastro do veículo; a balança pode sobrescrever.
          tareKg: patch.tareKg ?? vehicle?.tareKg ?? 0,
          lines: patch.lines ?? [],
          operator: patch.operator ?? 'Operação',
        }
        set({ weighings: [...list, weighing] })
        return weighing
      },

      setWeighingLine(weighingId, materialId, kg) {
        set({
          weighings: get().weighings.map((w) => {
            if (w.id !== weighingId) return w
            const exists = w.lines.some((l) => l.materialId === materialId)
            const lines = exists
              ? w.lines.map((l) => (l.materialId === materialId ? { ...l, kg } : l))
              : [...w.lines, { materialId, kg }]
            return { ...w, lines }
          }),
        })
      },

      removeWeighingLine(weighingId, materialId) {
        set({
          weighings: get().weighings.map((w) =>
            w.id === weighingId ? { ...w, lines: w.lines.filter((l) => l.materialId !== materialId) } : w
          ),
        })
      },

      balanceWeighing(weighingId, materialId) {
        set({
          weighings: get().weighings.map((w) => {
            if (w.id !== weighingId) return w
            const net = w.grossKg - w.tareKg
            const declared = w.lines.reduce((acc, l) => acc + l.kg, 0)
            const diff = net - declared
            const exists = w.lines.some((l) => l.materialId === materialId)
            const lines = exists
              ? w.lines.map((l) => (l.materialId === materialId ? { ...l, kg: Math.max(0, l.kg + diff) } : l))
              : [...w.lines, { materialId, kg: Math.max(0, diff) }]
            return { ...w, lines }
          }),
        })
      },

      // ---- MTR --------------------------------------------------------------
      saveMtr(patch) {
        const list = get().mtrs
        if (patch.id) {
          const updated = list.map((m) => (m.id === patch.id ? { ...m, ...patch } : m))
          set({ mtrs: updated })
          return updated.find((m) => m.id === patch.id)!
        }
        const id = nextId(list)
        const mtr: Mtr = {
          id,
          number: patch.number ?? `MTR-2026${String(100 + id).padStart(4, '0')}`,
          status: patch.status ?? 'rascunho',
          issuedAt: patch.issuedAt ?? new Date(get().seededAt).toISOString(),
          generatorId: patch.generatorId ?? null,
          transporterId: patch.transporterId ?? null,
          destinationId: patch.destinationId ?? null,
          lines: patch.lines ?? [],
        }
        set({ mtrs: [...list, mtr] })
        return mtr
      },
      removeMtr(id) {
        set({ mtrs: get().mtrs.filter((m) => m.id !== id) })
      },

      issueMtr(id) {
        const state = get()
        const mtr = state.mtrs.find((m) => m.id === id)
        if (!mtr) return { ok: false, missing: [{ key: 'mtr.issues.notFound' }] }

        const validation = mtrValidate(mtr, {
          generators: state.generators,
          transporters: state.transporters,
          destinations: state.destinations,
          materials: state.materials,
        })
        // Recusa explícita: o manifesto continua rascunho e a tela lista o motivo.
        if (!validation.ok) return validation

        set({ mtrs: state.mtrs.map((m) => (m.id === id ? { ...m, status: 'emitido' } : m)) })
        return validation
      },

      setMtrStatus(id, status) {
        set({ mtrs: get().mtrs.map((m) => (m.id === id ? { ...m, status } : m)) })
      },

      // ---- solicitações ------------------------------------------------------
      createRequest(input) {
        const list = get().requests
        const id = nextId(list)
        const request: PickupRequest = {
          ...input,
          id,
          code: `SC-${String(3100 + id).padStart(4, '0')}`,
          status: 'solicitada',
        }
        set({ requests: [request, ...list] })
        return request
      },

      setRequestStatus(id, status) {
        set({ requests: get().requests.map((r) => (r.id === id ? { ...r, status } : r)) })
      },

      reset() {
        set({ ...freshSeed() })
      },
    }),
    {
      name: 'ws-data',
      version: 1,
      partialize: (s) => ({
        materials: s.materials,
        generators: s.generators,
        vehicles: s.vehicles,
        routes: s.routes,
        weighings: s.weighings,
        mtrs: s.mtrs,
        destinations: s.destinations,
        transporters: s.transporters,
        requests: s.requests,
        seededAt: s.seededAt,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return
        if (Date.now() - state.seededAt > SEED_TTL_MS) state.reset()
      },
    }
  )
)
