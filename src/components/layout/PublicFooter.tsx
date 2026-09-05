import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import IconBase from '@/components/ui/IconBase'
import { useWasteStore } from '@/stores/waste'
import { materialsSorted } from '@/data/query'

export default function PublicFooter() {
  const { t } = useTranslation()
  const materials = useWasteStore((s) => s.materials)
  const year = new Date(useWasteStore.getState().seededAt).getFullYear()

  return (
    <footer className="surface-card border-t border-themed">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-8 lg:flex-row">
          <div className="max-w-sm">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white">
                <IconBase name="refresh-cw" size={18} />
              </span>
              <span className="text-lg font-bold text-heading">{t('brand')}</span>
            </Link>
            <p className="mt-4 text-sm text-muted">{t('footer.tagline')}</p>
          </div>

          <div className="flex flex-wrap gap-x-10 gap-y-2 text-sm">
            <Link to="/materiais" className="text-muted transition hover:text-brand-600">
              {t('nav.materials')}
            </Link>
            {materialsSorted(materials)
              .filter((m) => m.accepted)
              .slice(0, 4)
              .map((material) => (
                <Link
                  key={material.id}
                  to={`/materiais?material=${material.slug}`}
                  className="text-muted transition hover:text-brand-600"
                >
                  {material.name}
                </Link>
              ))}
            <Link to="/servicos" className="text-muted transition hover:text-brand-600">
              {t('nav.services')}
            </Link>
            <Link to="/transparencia" className="text-muted transition hover:text-brand-600">
              {t('nav.transparency')}
            </Link>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-themed pt-6 sm:flex-row">
          <p className="text-xs text-muted">
            © {year} {t('brand')}. {t('footer.rights')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-muted">
            <Link to="/servicos" className="hover:text-brand-500">
              {t('footer.notice')}
            </Link>
            <a href="#" className="hover:text-brand-500">
              {t('footer.privacy')}
            </a>
            <a href="#" className="hover:text-brand-500">
              {t('footer.terms')}
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
