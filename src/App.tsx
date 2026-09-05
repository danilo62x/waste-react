import { useEffect, lazy, Suspense, type ReactNode } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import PublicLayout from '@/components/layout/PublicLayout'
import AppLayout from '@/components/layout/AppLayout'
import { useUiStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'

// Site público
const HomePage = lazy(() => import('@/pages/public/HomePage'))
const MaterialsPage = lazy(() => import('@/pages/public/MaterialsPage'))
const ServicesPage = lazy(() => import('@/pages/public/ServicesPage'))
const SchedulePage = lazy(() => import('@/pages/public/SchedulePage'))
const TransparencyPage = lazy(() => import('@/pages/public/TransparencyPage'))

// Autenticação (layout em branco)
const LoginPage = lazy(() => import('@/pages/public/LoginPage'))
const RegisterPage = lazy(() => import('@/pages/public/RegisterPage'))

// Área da operação
const DashboardPage = lazy(() => import('@/pages/app/DashboardPage'))
const RoutesPage = lazy(() => import('@/pages/app/RoutesPage'))
const RouteDetailPage = lazy(() => import('@/pages/app/RouteDetailPage'))
const PickupsPage = lazy(() => import('@/pages/app/PickupsPage'))
const ScalePage = lazy(() => import('@/pages/app/ScalePage'))
const MtrPage = lazy(() => import('@/pages/app/MtrPage'))
const ClientsPage = lazy(() => import('@/pages/app/ClientsPage'))
const MaterialsAdminPage = lazy(() => import('@/pages/app/MaterialsAdminPage'))
const ReportsPage = lazy(() => import('@/pages/app/ReportsPage'))
const SettingsPage = lazy(() => import('@/pages/app/SettingsPage'))
const NotFoundPage = lazy(() => import('@/pages/app/NotFoundPage'))

function RequireAuth({ children }: { children: ReactNode }) {
  const isAuth = useAuthStore((s) => s.isAuthenticated())
  const location = useLocation()
  if (!isAuth) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />
  }
  return <>{children}</>
}

function PageLoader() {
  return (
    <div
      className="flex h-screen w-full items-center justify-center"
      style={{ backgroundColor: 'var(--tx-body-bg)' }}
    >
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
    </div>
  )
}

export default function App() {
  const applyTheme = useUiStore((s) => s.applyTheme)

  useEffect(() => {
    applyTheme()
    document.title = 'Ciclo — Coleta & Reciclagem'
  }, [applyTheme])

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Site público */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/materiais" element={<MaterialsPage />} />
          <Route path="/servicos" element={<ServicesPage />} />
          <Route path="/agendar" element={<SchedulePage />} />
          <Route path="/transparencia" element={<TransparencyPage />} />
        </Route>

        {/* Autenticação */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/registro" element={<RegisterPage />} />

        {/* Área da operação */}
        <Route
          path="/app"
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="rotas" element={<RoutesPage />} />
          <Route path="rota/:id" element={<RouteDetailPage />} />
          <Route path="coletas" element={<PickupsPage />} />
          <Route path="balanca" element={<ScalePage />} />
          <Route path="mtr" element={<MtrPage />} />
          <Route path="clientes" element={<ClientsPage />} />
          <Route path="materiais" element={<MaterialsAdminPage />} />
          <Route path="relatorios" element={<ReportsPage />} />
          <Route path="configuracoes" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
