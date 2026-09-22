import { useState, useMemo, useEffect, useCallback } from 'react';
import { useReservationStore } from './hooks/useReservationStore';
import { PublicViewPage } from './pages/PublicViewPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { InitialSetupWizardModal } from './components/InitialSetupWizardModal';
import { Toast } from './components/Toast';
import { apiCheckAuth, apiLogout, onAuthChange } from './services/api';
import { exportReservationsToExcel } from './utils/reservationExcelExporter';

function getInitialPage(): 'public' | 'admin' {
  if (typeof window !== 'undefined') {
    const path = window.location.pathname.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    if (path.startsWith('/admin') || hash.startsWith('#admin')) {
      return 'admin';
    }
  }
  return 'public';
}

export default function App() {
  const store = useReservationStore();
  const {
    rooms,
    reservations,
    regularClasses,
    activeSemester,
    toast,
    dismissToast,
    refreshData,
    systemConfig,
  } = store;

  // Page routing state ('public' | 'admin')
  const [currentPage, setCurrentPage] = useState<'public' | 'admin'>(getInitialPage);

  // Authentication & Security State
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [isDefaultPassword, setIsDefaultPassword] = useState<boolean>(false);
  const [isSetupWizardOpen, setIsSetupWizardOpen] = useState<boolean>(false);

  // Handle URL history navigation
  const navigateTo = useCallback((targetPage: 'public' | 'admin') => {
    setCurrentPage(targetPage);
    if (typeof window !== 'undefined') {
      const search = window.location.search;
      const targetUrl = (targetPage === 'admin' ? '/admin' : '/') + search;
      if (window.location.pathname + window.location.search !== targetUrl) {
        window.history.pushState({ page: targetPage }, '', targetUrl);
      }
    }
  }, []);

  // Listen to browser popstate (back / forward buttons)
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      if (path.startsWith('/admin') || hash.startsWith('#admin')) {
        setCurrentPage('admin');
      } else {
        setCurrentPage('public');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Check auth status on startup
  useEffect(() => {
    apiCheckAuth().then(res => {
      setIsAdmin(res.authenticated);
      if (res.requiresSetup || res.isDefaultPassword || res.isSetupCompleted === false) {
        setIsSetupWizardOpen(true);
        setIsDefaultPassword(true);
      } else {
        setIsDefaultPassword(false);
      }
      setIsAuthChecking(false);
    });

    const unsubscribe = onAuthChange(authStatus => {
      setIsAdmin(authStatus);
      refreshData();
    });

    return () => {
      unsubscribe();
    };
  }, [refreshData]);

  const handleLogout = async () => {
    await apiLogout();
    setIsAdmin(false);
    refreshData();
  };

  // Export reservations to Excel
  const handleExportReservationsExcel = useCallback(() => {
    exportReservationsToExcel({
      reservations,
      rooms,
      activeSemester,
      regularClasses,
    });
  }, [reservations, rooms, activeSemester, regularClasses]);

  // Derived floor list
  const availableFloors = useMemo(
    () => Array.from(new Set(rooms.map(r => r.floor))).sort((a, b) => a - b),
    [rooms]
  );

  // Hidden rooms count
  const hiddenRoomsCount = useMemo(
    () => rooms.filter(r => r.isVisible === false).length,
    [rooms]
  );

  return (
    <div className="h-full w-full overflow-hidden bg-[#F5F5F7] flex flex-col">
      {/* Toast Notification Container */}
      <Toast toast={toast} onDismiss={dismissToast} />

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden">
        {/* Page Routing */}
        {currentPage === 'public' ? (
          <PublicViewPage
            store={store}
            availableFloors={availableFloors}
            hiddenRoomsCount={hiddenRoomsCount}
            onNavigateToAdmin={() => navigateTo('admin')}
          />
        ) : (
          /* Admin Page Route (/admin) */
          isAuthChecking ? (
            <div className="flex flex-col items-center justify-center h-full w-full bg-[#F5F5F7]">
              <div className="w-8 h-8 border-2 border-[#0071E3]/20 border-t-[#0071E3] rounded-full animate-spin" />
              <span className="text-[13px] text-[#86868B] font-medium mt-3">관리자 세션 확인 중...</span>
            </div>
          ) : !isAdmin ? (
            <AdminLoginPage
              systemConfig={systemConfig}
              onLoginSuccess={isDef => {
                setIsAdmin(true);
                if (isDef !== undefined) {
                  setIsDefaultPassword(isDef);
                  if (isDef) setIsSetupWizardOpen(true);
                }
                refreshData();
              }}
              onNavigateToPublic={() => navigateTo('public')}
            />
          ) : (
            <AdminDashboardPage
              store={store}
              availableFloors={availableFloors}
              hiddenRoomsCount={hiddenRoomsCount}
              isDefaultPassword={isDefaultPassword}
              onNavigateToPublic={() => navigateTo('public')}
              onLogout={handleLogout}
              onExportReservationsExcel={handleExportReservationsExcel}
              onOpenSetupWizard={() => setIsSetupWizardOpen(true)}
              onPasswordChanged={() => {
                apiCheckAuth().then(res => {
                  if (res.isDefaultPassword !== undefined) {
                    setIsDefaultPassword(res.isDefaultPassword);
                  } else {
                    setIsDefaultPassword(false);
                  }
                });
                refreshData();
              }}
            />
          )
        )}
      </div>

      {/* 설치 직후 최초 실행 시 무조건 뜨는 설정 마법사 */}
      <InitialSetupWizardModal
        isOpen={isSetupWizardOpen}
        onClose={() => setIsSetupWizardOpen(false)}
        systemConfig={systemConfig}
        onSaveConfig={store.updateSystemConfig}
        serverInfo={store.serverInfo}
        onCompleted={() => {
          setIsSetupWizardOpen(false);
          apiCheckAuth().then(res => {
            setIsDefaultPassword(res.isDefaultPassword ?? false);
            if (res.authenticated) setIsAdmin(true);
          });
          navigateTo('admin');
        }}
        onPasswordChanged={() => {
          apiCheckAuth().then(res => {
            setIsDefaultPassword(res.isDefaultPassword ?? false);
            if (res.authenticated) setIsAdmin(true);
          });
          refreshData();
        }}
      />
    </div>
  );
}
