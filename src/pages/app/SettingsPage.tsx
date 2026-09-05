import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { useWasteStore } from '@/stores/waste'
import { expiringLicenses } from '@/data/query'
import { COMPANY } from '@/data/mock'
import { formatDate } from '@/lib/format'
import { LANGUAGES } from '@/i18n'
import PageHeader from '@/components/app/PageHeader'
import Tabs from '@/components/ui/Tabs'
import IconBase from '@/components/ui/IconBase'
import SwitchToggle from '@/components/ui/SwitchToggle'
import Badge from '@/components/ui/Badge'
import ClassBadge from '@/components/ws/ClassBadge'

/** Mesma janela de aviso que `expiringLicenses` usa por padrão. */
const LICENSE_WINDOW_DAYS = 60

type LicenseState = 'valid' | 'expiring' | 'expired'

const LICENSE_COLOR: Record<LicenseState, 'success' | 'warning' | 'error'> = {
  valid: 'success',
  expiring: 'warning',
  expired: 'error',
}

/**
 * Situação da licença a partir de duas datas já resolvidas pela tela — o
 * "hoje" e o limite da janela de aviso entram prontos para que a linha não
 * chame o relógio de novo a cada render.
 */
function licenseState(until: string, today: string, limit: string): LicenseState {
  if (until < today) return 'expired'
  if (until <= limit) return 'expiring'
  return 'valid'
}

const control =
  'h-11 w-full rounded-lg border border-themed bg-transparent px-3 text-sm text-body outline-none focus:border-brand-300 focus-ring'
const labelClass = 'mb-1.5 block text-sm font-medium text-heading'
const th = 'py-2 pr-4 text-left text-xs font-medium uppercase tracking-wide text-muted'

function Field({
  label,
  value,
  onChange,
  type = 'text',
  hint,
}: {
  label: string
  value: string | number
  onChange: (value: string) => void
  type?: string
  hint?: string
}) {
  return (
    <div>
      <label className={labelClass}>{label}</label>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} className={control} />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  )
}

function SaveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="focus-ring h-11 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
    >
      {label}
    </button>
  )
}

export default function SettingsPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  usePageTitle(t('settings.title'))

  const user = useAuthStore((s) => s.user)
  const updateProfile = useAuthStore((s) => s.updateProfile)

  const darkMode = useUiStore((s) => s.darkMode)
  const setDarkMode = useUiStore((s) => s.setDarkMode)
  const openCookieBanner = useUiStore((s) => s.openCookieBanner)
  const notifySuccess = useUiStore((s) => s.notifySuccess)

  const destinations = useWasteStore((s) => s.destinations)
  const transporters = useWasteStore((s) => s.transporters)
  // "Agora" da demonstração: uma única referência decide vencida × a vencer.
  const seededAt = useWasteStore((s) => s.seededAt)
  const reset = useWasteStore((s) => s.reset)

  const [tab, setTab] = useState(0)

  const [profile, setProfile] = useState({
    name: user?.name ?? '',
    email: user?.email ?? '',
    role: user?.role ?? '',
    registration: user?.registration ?? '',
    phone: user?.phone ?? '',
  })

  const [company, setCompany] = useState({
    name: COMPANY.name,
    cnpj: COMPANY.cnpj,
    address: COMPANY.address,
    city: COMPANY.city,
    site: COMPANY.site,
    tolerance: COMPANY.tolerancePct,
  })

  const [emailAlerts, setEmailAlerts] = useState(true)

  const dates = useMemo(
    () => ({
      today: new Date(seededAt).toISOString().slice(0, 10),
      limit: new Date(seededAt + LICENSE_WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10),
    }),
    [seededAt]
  )

  /** Ids que a emissão do MTR já trava ou vai travar — mesma regra do manifesto. */
  const alerting = useMemo(
    () => new Set(expiringLicenses(destinations, seededAt, LICENSE_WINDOW_DAYS).map((d) => d.id)),
    [destinations, seededAt]
  )

  function saveProfile() {
    updateProfile(profile)
    notifySuccess(t('settings.saved'))
  }

  function saveCompany() {
    notifySuccess(t('settings.saved'))
  }

  function resetDemo() {
    reset()
    notifySuccess(t('settings.danger.done'))
  }

  // ---- Perfil ------------------------------------------------------------
  const profileTab = (
    <div className="max-w-2xl space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t('settings.profile.name')}
          value={profile.name}
          onChange={(v) => setProfile({ ...profile, name: v })}
        />
        <Field
          label={t('settings.profile.email')}
          type="email"
          value={profile.email}
          onChange={(v) => setProfile({ ...profile, email: v })}
        />
        <Field
          label={t('settings.profile.role')}
          value={profile.role}
          onChange={(v) => setProfile({ ...profile, role: v })}
        />
        <Field
          label={t('settings.profile.phone')}
          value={profile.phone}
          onChange={(v) => setProfile({ ...profile, phone: v })}
        />
        <div className="sm:col-span-2">
          <Field
            label={t('settings.profile.registration')}
            value={profile.registration}
            onChange={(v) => setProfile({ ...profile, registration: v })}
          />
        </div>
      </div>

      <SaveButton label={t('common.save')} onClick={saveProfile} />
    </div>
  )

  // ---- Empresa -----------------------------------------------------------
  const companyTab = (
    <div className="max-w-2xl space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t('settings.company.name')}
          value={company.name}
          onChange={(v) => setCompany({ ...company, name: v })}
        />
        <Field
          label={t('settings.company.document')}
          value={company.cnpj}
          onChange={(v) => setCompany({ ...company, cnpj: v })}
        />
        <div className="sm:col-span-2">
          <Field
            label={t('settings.company.address')}
            value={company.address}
            onChange={(v) => setCompany({ ...company, address: v })}
          />
        </div>
        <Field
          label={t('settings.company.city')}
          value={company.city}
          onChange={(v) => setCompany({ ...company, city: v })}
        />
        <Field
          label={t('settings.company.site')}
          value={company.site}
          onChange={(v) => setCompany({ ...company, site: v })}
        />
        <div className="sm:col-span-2">
          <Field
            label={t('settings.company.tolerance')}
            type="number"
            value={company.tolerance}
            onChange={(v) => setCompany({ ...company, tolerance: Number(v) })}
            hint={t('settings.company.toleranceHint')}
          />
        </div>
      </div>

      <SaveButton label={t('common.save')} onClick={saveCompany} />
    </div>
  )

  // ---- Licenças ----------------------------------------------------------
  const licensesTab = (
    <div className="space-y-8">
      <p className="flex items-start gap-2 rounded-xl bg-warning-50 p-4 text-sm text-body dark:bg-warning-500/10">
        <IconBase name="alert-triangle" size={16} className="mt-0.5 shrink-0 text-warning-500" />
        {t('settings.licenses.note')}
      </p>

      <section>
        <h2 className="text-base font-semibold text-heading">{t('settings.licenses.destinations')}</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-themed">
                <th className={th}>{t('settings.licenses.columns.name')}</th>
                <th className={th}>{t('settings.licenses.columns.kind')}</th>
                <th className={th}>{t('settings.licenses.columns.classes')}</th>
                <th className={th}>{t('settings.licenses.columns.until')}</th>
                <th className={th}>{t('settings.licenses.columns.status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-themed">
              {destinations.map((destination) => {
                const state = licenseState(destination.licenseUntil, dates.today, dates.limit)
                return (
                  <tr key={destination.id} className={alerting.has(destination.id) ? 'bg-warning-50/40 dark:bg-warning-500/5' : ''}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-heading">{destination.name}</p>
                      <p className="mt-0.5 text-xs text-muted">{destination.cnpj}</p>
                    </td>
                    <td className="py-3 pr-4 text-muted">{t(`destinationKind.${destination.kind}`)}</td>
                    <td className="py-3 pr-4">
                      <span className="flex flex-wrap gap-1">
                        {destination.licensedClasses.map((wasteClass) => (
                          <ClassBadge key={wasteClass} wasteClass={wasteClass} size="sm" />
                        ))}
                      </span>
                    </td>
                    <td className="py-3 pr-4 tabular-nums text-body">{formatDate(destination.licenseUntil, lang)}</td>
                    <td className="py-3 pr-4">
                      <Badge color={LICENSE_COLOR[state]} dot>
                        {t(`settings.licenses.${state}`)}
                      </Badge>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-base font-semibold text-heading">{t('settings.licenses.transporters')}</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-themed">
                <th className={th}>{t('settings.licenses.columns.name')}</th>
                <th className={th}>{t('settings.licenses.columns.number')}</th>
                <th className={th}>{t('settings.licenses.columns.until')}</th>
                <th className={th}>{t('settings.licenses.columns.status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-themed">
              {transporters.map((transporter) => {
                const state = licenseState(transporter.licenseUntil, dates.today, dates.limit)
                return (
                  <tr key={transporter.id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-heading">{transporter.name}</p>
                      <p className="mt-0.5 text-xs text-muted">{transporter.cnpj}</p>
                    </td>
                    <td className="py-3 pr-4 text-body">{transporter.licenseNumber}</td>
                    <td className="py-3 pr-4 tabular-nums text-body">{formatDate(transporter.licenseUntil, lang)}</td>
                    <td className="py-3 pr-4">
                      <Badge color={LICENSE_COLOR[state]} dot>
                        {t(`settings.licenses.${state}`)}
                      </Badge>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )

  // ---- Preferências ------------------------------------------------------
  const preferencesTab = (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-4 rounded-xl border border-themed p-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-heading">{t('settings.preferences.darkMode')}</p>
          <p className="mt-0.5 text-xs text-muted">{t('settings.preferences.darkModeHint')}</p>
        </div>
        <SwitchToggle checked={darkMode} onChange={setDarkMode} />
      </div>

      <div className="flex items-center justify-between gap-4 rounded-xl border border-themed p-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-heading">{t('settings.preferences.emailAlerts')}</p>
        </div>
        <SwitchToggle checked={emailAlerts} onChange={setEmailAlerts} />
      </div>

      <div>
        <label className={labelClass}>{t('settings.preferences.language')}</label>
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((language) => (
            <button
              key={language.code}
              type="button"
              onClick={() => i18n.changeLanguage(language.code)}
              className={`focus-ring flex h-11 items-center gap-2 rounded-lg border px-4 text-sm font-medium transition ${
                lang === language.code
                  ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400'
                  : 'border-themed text-body hover:border-brand-400'
              }`}
            >
              <span aria-hidden>{language.flag}</span>
              {language.label}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={openCookieBanner}
        className="focus-ring inline-flex h-11 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:border-brand-400 hover:text-brand-600"
      >
        <IconBase name="cookie" size={16} />
        {t('settings.preferences.cookieBanner')}
      </button>

      <div className="rounded-xl border border-dashed border-error-200 p-4 dark:border-error-500/30">
        <p className="flex items-center gap-2 text-sm font-semibold text-heading">
          <IconBase name="refresh-cw" size={16} className="text-error-500" />
          {t('settings.danger.title')}
        </p>
        <p className="mt-1 text-xs text-muted">{t('settings.danger.text')}</p>
        <button
          type="button"
          onClick={resetDemo}
          className="focus-ring mt-3 h-10 rounded-lg border border-error-200 px-4 text-sm font-medium text-error-600 transition hover:bg-error-50 dark:border-error-500/30 dark:text-error-500 dark:hover:bg-error-500/10"
        >
          {t('settings.danger.button')}
        </button>
      </div>
    </div>
  )

  return (
    <div>
      <PageHeader
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
        crumbs={[{ label: t('appNav.dashboard'), href: '/app' }, { label: t('settings.title') }]}
      />

      <div className="surface-card rounded-2xl border p-5">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { label: t('settings.tabs.profile'), icon: 'user', content: profileTab },
            { label: t('settings.tabs.company'), icon: 'briefcase', content: companyTab },
            { label: t('settings.tabs.licenses'), icon: 'shield-check', content: licensesTab },
            { label: t('settings.tabs.preferences'), icon: 'settings', content: preferencesTab },
          ]}
        />
      </div>
    </div>
  )
}
