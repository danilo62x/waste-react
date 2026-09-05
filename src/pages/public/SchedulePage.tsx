import { useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useWasteStore } from '@/stores/waste'
import { useUiStore } from '@/stores/ui'
import { wsImage } from '@/data/mock'
import { materialById, materialBySlug, materialsSorted } from '@/data/query'
import { formatDayLabel, formatKg } from '@/lib/format'
import type { GeneratorKind } from '@/data/types'
import IconBase from '@/components/ui/IconBase'
import StreamPill from '@/components/ws/StreamPill'

const KINDS: GeneratorKind[] = ['condominio', 'escola', 'industria', 'comercio', 'evento']
const STEP_KEYS = ['one', 'two', 'three'] as const

const control =
  'h-11 w-full rounded-lg border border-themed bg-transparent px-3 text-sm text-body outline-none focus:border-brand-300 focus-ring'
const area =
  'w-full rounded-lg border border-themed bg-transparent p-3 text-sm leading-relaxed text-body outline-none focus:border-brand-300 focus-ring'

interface FormState {
  company: string
  kind: GeneratorKind
  contactName: string
  email: string
  phone: string
  city: string
  uf: string
  estimatedKg: string
  preferredDate: string
  windowFrom: string
  windowTo: string
  note: string
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-heading">
        {label}
      </label>
      {children}
    </div>
  )
}

function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2">
      <dt className="shrink-0 text-xs text-muted">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-medium text-heading">{children}</dd>
    </div>
  )
}

export default function SchedulePage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  usePageTitle(t('schedule.title'))

  const materials = useWasteStore((s) => s.materials)
  const seededAt = useWasteStore((s) => s.seededAt)
  const createRequest = useWasteStore((s) => s.createRequest)
  const notifySuccess = useUiStore((s) => s.notifySuccess)

  const [searchParams] = useSearchParams()

  // Só o que o caminhão leva entra na escolha — o não aceito nem aparece.
  const accepted = useMemo(() => materialsSorted(materials).filter((m) => m.accepted), [materials])

  // "Agora" resolvido UMA vez: a data mínima e a sugestão saem da mesma semente.
  const today = useMemo(() => new Date(seededAt).toISOString().slice(0, 10), [seededAt])
  const suggested = useMemo(() => new Date(seededAt + 2 * 86_400_000).toISOString().slice(0, 10), [seededAt])

  const emptyForm = useMemo<FormState>(
    () => ({
      company: '',
      kind: 'condominio',
      contactName: '',
      email: '',
      phone: '',
      city: '',
      uf: '',
      estimatedKg: '',
      preferredDate: suggested,
      windowFrom: '08:00',
      windowTo: '12:00',
      note: '',
    }),
    [suggested]
  )

  const [step, setStep] = useState(0)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [materialIds, setMaterialIds] = useState<number[]>(() => {
    // `?material=papelao` chega do card do material e já entra marcado.
    const slug = searchParams.get('material')
    const found = slug ? materialBySlug(materials, slug) : undefined
    return found && found.accepted ? [found.id] : []
  })
  const [error, setError] = useState<string | null>(null)
  const [sentCode, setSentCode] = useState<string | null>(null)

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const toggleMaterial = (id: number) =>
    setMaterialIds((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]))

  const chosen = useMemo(
    () => materialIds.map((id) => materialById(materials, id)).filter((m) => m !== undefined),
    [materialIds, materials]
  )

  /** Validação por etapa: o passo só avança com o que ele mesmo pede. */
  function stepError(index: number): string | null {
    if (index === 0) {
      const filled = [form.company, form.contactName, form.email, form.phone, form.city, form.uf]
      return filled.every((v) => v.trim().length > 0) ? null : t('schedule.required')
    }
    if (index === 1) {
      if (materialIds.length === 0) return t('schedule.pickOne')
      return Number(form.estimatedKg) > 0 ? null : t('schedule.required')
    }
    return form.preferredDate && form.windowFrom && form.windowTo ? null : t('schedule.required')
  }

  function next() {
    const problem = stepError(step)
    setError(problem)
    if (!problem) setStep((s) => Math.min(2, s + 1))
  }

  function back() {
    setError(null)
    setStep((s) => Math.max(0, s - 1))
  }

  function submit() {
    // Revalida os três passos: dá para chegar aqui e voltar a mexer nos anteriores.
    const problem = stepError(0) ?? stepError(1) ?? stepError(2)
    if (problem) {
      setError(problem)
      return
    }
    const request = createRequest({
      generatorId: null,
      company: form.company.trim(),
      contactName: form.contactName.trim(),
      kind: form.kind,
      email: form.email.trim(),
      phone: form.phone.trim(),
      city: form.city.trim(),
      uf: form.uf.trim().toUpperCase(),
      materialIds,
      estimatedKg: Number(form.estimatedKg) || 0,
      preferredDate: form.preferredDate,
      windowFrom: form.windowFrom,
      windowTo: form.windowTo,
      note: form.note.trim() || undefined,
      createdAt: new Date(seededAt).toISOString(),
    })
    setError(null)
    setSentCode(request.code)
    notifySuccess(t('schedule.success'))
  }

  function restart() {
    setForm(emptyForm)
    setMaterialIds([])
    setStep(0)
    setError(null)
    setSentCode(null)
  }

  const summary = (
    <aside className="surface-card h-fit rounded-2xl border p-5 shadow-theme-sm">
      <h3 className="text-sm font-semibold text-heading">{t('schedule.summary')}</h3>
      <dl className="mt-2 divide-y divide-themed border-themed">
        <SummaryRow label={t('schedule.step1.company')}>{form.company || '—'}</SummaryRow>
        <SummaryRow label={t('schedule.step1.kind')}>{t(`kind.${form.kind}`)}</SummaryRow>
        <SummaryRow label={t('schedule.step1.contact')}>{form.contactName || '—'}</SummaryRow>
        <SummaryRow label={t('schedule.step1.city')}>
          {form.city ? `${form.city}${form.uf ? ` / ${form.uf.toUpperCase()}` : ''}` : '—'}
        </SummaryRow>
        <SummaryRow label={t('schedule.step2.estimatedKg')}>
          {Number(form.estimatedKg) > 0 ? formatKg(Number(form.estimatedKg), lang) : '—'}
        </SummaryRow>
      </dl>
      <div className="mt-3 border-t border-themed pt-3">
        <p className="text-xs text-muted">{t('common.materialsCount', { count: chosen.length })}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {chosen.map((m) => (
            <span
              key={m.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-themed px-2 py-0.5 text-[11px] text-body"
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: m.color }} />
              {m.name}
            </span>
          ))}
          {chosen.length === 0 && <span className="text-xs text-muted">{t('common.none')}</span>}
        </div>
      </div>
    </aside>
  )

  return (
    <div>
      {/* ---- Faixa de topo ---- */}
      <section className="relative isolate">
        <div className="absolute inset-0">
          <img
            src={wsImage('agendar-coleta', 1600, 500)}
            alt=""
            className="h-full w-full object-cover"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gray-900/70" />
        </div>
        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
          <h1 className="text-title-sm font-bold text-white">{t('schedule.title')}</h1>
          <p className="mt-2 max-w-2xl text-base text-white/80">{t('schedule.subtitle')}</p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {sentCode ? (
          /* ---- Protocolo gerado ---- */
          <div className="surface-card mx-auto max-w-xl rounded-2xl border p-8 text-center shadow-theme-sm">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-50 text-success-600 dark:bg-success-500/15">
              <IconBase name="check-circle" size={28} />
            </span>
            <h2 className="mt-4 text-xl font-bold text-heading">{t('schedule.success')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {t('schedule.successDesc', { code: sentCode })}
            </p>
            <dl className="mt-6 divide-y divide-themed rounded-xl border border-themed px-4 text-left">
              <SummaryRow label={t('schedule.step1.company')}>{form.company}</SummaryRow>
              <SummaryRow label={t('common.materialsCount', { count: chosen.length })}>
                {chosen.map((m) => m.name).join(', ') || '—'}
              </SummaryRow>
              <SummaryRow label={t('schedule.step3.date')}>
                {formatDayLabel(form.preferredDate, lang)} · {form.windowFrom}–{form.windowTo}
              </SummaryRow>
              <SummaryRow label={t('schedule.step2.estimatedKg')}>
                {formatKg(Number(form.estimatedKg) || 0, lang)}
              </SummaryRow>
            </dl>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={restart}
                className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                <IconBase name="refresh-cw" size={16} />
                {t('schedule.newRequest')}
              </button>
              <Link
                to="/materiais"
                className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-themed px-5 text-sm font-medium text-body transition hover:border-brand-300"
              >
                <IconBase name="list" size={16} />
                {t('schedule.seeMaterials')}
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* ---- Barra de progresso ---- */}
            <div className="surface-card rounded-2xl border p-5 shadow-theme-sm">
              <ol className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
                {STEP_KEYS.map((key, i) => {
                  const done = i < step
                  const active = i === step
                  return (
                    <li key={key} className="flex min-w-0 flex-1 items-center gap-3">
                      <button
                        type="button"
                        // Voltar é livre; avançar continua passando pela validação.
                        onClick={() => i < step && setStep(i)}
                        disabled={i >= step}
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition ${
                          active
                            ? 'bg-brand-500 text-white'
                            : done
                              ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
                              : 'border border-themed text-muted'
                        }`}
                      >
                        {done ? <IconBase name="check-circle" size={16} /> : i + 1}
                      </button>
                      <span
                        className={`min-w-0 truncate text-sm ${active ? 'font-semibold text-heading' : 'text-muted'}`}
                      >
                        {t(`schedule.steps.${key}`)}
                      </span>
                    </li>
                  )
                })}
              </ol>
              <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <div
                  className="h-full rounded-full bg-brand-500 transition-all"
                  style={{ width: `${((step + 1) / STEP_KEYS.length) * 100}%` }}
                />
              </div>
            </div>

            {error && (
              <p className="mt-4 flex items-center gap-2 rounded-xl bg-error-50 px-4 py-3 text-sm text-error-600 dark:bg-error-500/15 dark:text-error-500">
                <IconBase name="alert-triangle" size={16} />
                {error}
              </p>
            )}

            <form
              className="mt-6 grid gap-6 lg:grid-cols-3"
              onSubmit={(e) => {
                e.preventDefault()
                if (step === 2) submit()
                else next()
              }}
            >
              <div className="surface-card rounded-2xl border p-6 shadow-theme-sm lg:col-span-2">
                {/* ---- Etapa 1: quem gera ---- */}
                {step === 0 && (
                  <div>
                    <h2 className="text-lg font-semibold text-heading">{t('schedule.step1.title')}</h2>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <Field id="company" label={t('schedule.step1.company')}>
                          <input
                            id="company"
                            value={form.company}
                            onChange={(e) => set('company', e.target.value)}
                            className={control}
                          />
                        </Field>
                      </div>
                      <Field id="kind" label={t('schedule.step1.kind')}>
                        <select
                          id="kind"
                          value={form.kind}
                          onChange={(e) => set('kind', e.target.value as GeneratorKind)}
                          className={control}
                        >
                          {KINDS.map((k) => (
                            <option key={k} value={k}>
                              {t(`kind.${k}`)}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field id="contact" label={t('schedule.step1.contact')}>
                        <input
                          id="contact"
                          value={form.contactName}
                          onChange={(e) => set('contactName', e.target.value)}
                          className={control}
                        />
                      </Field>
                      <Field id="email" label={t('schedule.step1.email')}>
                        <input
                          id="email"
                          type="email"
                          value={form.email}
                          onChange={(e) => set('email', e.target.value)}
                          className={control}
                        />
                      </Field>
                      <Field id="phone" label={t('schedule.step1.phone')}>
                        <input
                          id="phone"
                          type="tel"
                          value={form.phone}
                          onChange={(e) => set('phone', e.target.value)}
                          className={control}
                        />
                      </Field>
                      <Field id="city" label={t('schedule.step1.city')}>
                        <input
                          id="city"
                          value={form.city}
                          onChange={(e) => set('city', e.target.value)}
                          className={control}
                        />
                      </Field>
                      <Field id="uf" label={t('schedule.step1.uf')}>
                        <input
                          id="uf"
                          maxLength={2}
                          value={form.uf}
                          onChange={(e) => set('uf', e.target.value.toUpperCase())}
                          className={`${control} uppercase`}
                        />
                      </Field>
                    </div>
                  </div>
                )}

                {/* ---- Etapa 2: o que sai ---- */}
                {step === 1 && (
                  <div>
                    <h2 className="text-lg font-semibold text-heading">{t('schedule.step2.title')}</h2>
                    <p className="mt-1 text-sm text-muted">{t('schedule.step2.materialsHint')}</p>

                    <fieldset className="mt-5">
                      <legend className="mb-2 text-sm font-medium text-heading">
                        {t('schedule.step2.materials')}
                      </legend>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {accepted.map((material) => {
                          const on = materialIds.includes(material.id)
                          return (
                            <label
                              key={material.id}
                              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                                on
                                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10'
                                  : 'border-themed hover:border-brand-300'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={on}
                                onChange={() => toggleMaterial(material.id)}
                                className="mt-0.5 h-4 w-4 rounded border-themed accent-brand-500"
                              />
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-medium text-heading">
                                  {material.name}
                                </span>
                                <span className="mt-1.5 flex items-center gap-2">
                                  <StreamPill stream={material.stream} size="sm" />
                                </span>
                              </span>
                            </label>
                          )
                        })}
                      </div>
                    </fieldset>

                    <div className="mt-5 max-w-xs">
                      <Field id="estimatedKg" label={t('schedule.step2.estimatedKg')}>
                        <input
                          id="estimatedKg"
                          type="number"
                          min={0}
                          step={10}
                          value={form.estimatedKg}
                          onChange={(e) => set('estimatedKg', e.target.value)}
                          className={control}
                        />
                      </Field>
                      <p className="mt-1.5 text-xs text-muted">{t('schedule.step2.estimatedHint')}</p>
                    </div>
                  </div>
                )}

                {/* ---- Etapa 3: janela de atendimento ---- */}
                {step === 2 && (
                  <div>
                    <h2 className="text-lg font-semibold text-heading">{t('schedule.step3.title')}</h2>
                    <div className="mt-5 grid gap-4 sm:grid-cols-3">
                      <Field id="preferredDate" label={t('schedule.step3.date')}>
                        <input
                          id="preferredDate"
                          type="date"
                          min={today}
                          value={form.preferredDate}
                          onChange={(e) => set('preferredDate', e.target.value)}
                          className={control}
                        />
                      </Field>
                      <Field id="windowFrom" label={t('schedule.step3.from')}>
                        <input
                          id="windowFrom"
                          type="time"
                          value={form.windowFrom}
                          onChange={(e) => set('windowFrom', e.target.value)}
                          className={control}
                        />
                      </Field>
                      <Field id="windowTo" label={t('schedule.step3.to')}>
                        <input
                          id="windowTo"
                          type="time"
                          value={form.windowTo}
                          onChange={(e) => set('windowTo', e.target.value)}
                          className={control}
                        />
                      </Field>
                      <div className="sm:col-span-3">
                        <Field id="note" label={t('schedule.step3.note')}>
                          <textarea
                            id="note"
                            rows={4}
                            value={form.note}
                            onChange={(e) => set('note', e.target.value)}
                            placeholder={t('schedule.step3.notePlaceholder')}
                            className={area}
                          />
                        </Field>
                      </div>
                    </div>
                  </div>
                )}

                {/* ---- Navegação ---- */}
                <div className="mt-6 flex items-center justify-between gap-3 border-t border-themed pt-5">
                  <button
                    type="button"
                    onClick={back}
                    disabled={step === 0}
                    className="focus-ring inline-flex h-11 items-center gap-2 rounded-lg border border-themed px-5 text-sm font-medium text-body transition hover:border-brand-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {t('schedule.back')}
                  </button>
                  <button
                    type="submit"
                    className="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-6 text-sm font-medium text-white transition hover:bg-brand-600"
                  >
                    {step === 2 ? t('schedule.submit') : t('schedule.next')}
                    <IconBase name="arrow-right" size={16} />
                  </button>
                </div>
              </div>

              {summary}
            </form>
          </>
        )}
      </div>
    </div>
  )
}
