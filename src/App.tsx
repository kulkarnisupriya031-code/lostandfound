import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { DashboardLayout } from './layouts/DashboardLayout.tsx';
import { PublicLayout } from './layouts/PublicLayout.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { AboutPage, ContactPage, HowItWorksPage, PrivacyPage } from './pages/StaticPages.tsx';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages.tsx';
import { ReportFoundPage, ReportLostPage } from './pages/ReportPages.tsx';
import { BrowsePage } from './pages/BrowsePage.tsx';
import { ItemDetailsPage } from './pages/ItemDetailsPage.tsx';
import {
  ClaimsPage,
  MessagesPage,
  NotificationsPage,
  PossibleMatchesPage,
  ProfilePage,
} from './pages/InteractionPages.tsx';
import {
  LibraryDashboardPage,
  SecurityDashboardPage,
  ShopkeeperDashboardPage,
  UserDashboardPage,
} from './pages/RoleDashboards.tsx';
import {
  AdminDashboardPage,
  AnalyticsPage,
  ManageCategoriesPage,
  ManageClaimsPage,
  ManageItemsPage,
  ManageUsersPage,
} from './pages/AdminPages.tsx';

function RouterContent() {
  const { user, loading } = useAuth();
  const [locationPath, setLocationPath] = useState(
    () => `${window.location.pathname}${window.location.search}` || '/'
  );

  const navigate = useCallback((to: string) => {
    window.history.pushState({}, '', to);
    setLocationPath(to);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setLocationPath(`${window.location.pathname}${window.location.search}` || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [pathname, searchStr] = locationPath.split('?');
  const search = searchStr ? `?${searchStr}` : '';

  const isDashboardRoute =
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/security') ||
    pathname.startsWith('/library') ||
    pathname.startsWith('/shopkeeper') ||
    pathname.startsWith('/admin') ||
    pathname === '/matches' ||
    pathname === '/claims' ||
    pathname === '/messages' ||
    pathname === '/notifications' ||
    pathname === '/profile';

  const requireLoginRedirect = (component: React.ReactNode) => {
    if (loading) {
      return <div className="max-w-[900px] mx-auto px-4 py-12 text-sm text-slate-500">Checking session...</div>;
    }
    if (!user) {
      return <LoginPage onNavigate={navigate} />;
    }
    return component;
  };

  let page: React.ReactNode;

  if (pathname === '/' || pathname === '') {
    page = <HomePage onNavigate={navigate} />;
  } else if (pathname === '/about') {
    page = <AboutPage onNavigate={navigate} />;
  } else if (pathname === '/how-it-works') {
    page = <HowItWorksPage onNavigate={navigate} />;
  } else if (pathname === '/contact') {
    page = <ContactPage />;
  } else if (pathname === '/privacy') {
    page = <PrivacyPage />;
  } else if (pathname === '/login') {
    page = <LoginPage onNavigate={navigate} />;
  } else if (pathname === '/register') {
    page = <RegisterPage onNavigate={navigate} />;
  } else if (pathname === '/forgot-password') {
    page = <ForgotPasswordPage onNavigate={navigate} />;
  } else if (pathname === '/report-lost') {
    page = <ReportLostPage onNavigate={navigate} />;
  } else if (pathname === '/report-found') {
    page = <ReportFoundPage onNavigate={navigate} />;
  } else if (pathname === '/browse-lost') {
    page = <BrowsePage defaultType="lost" initialSearch={search} onNavigate={navigate} />;
  } else if (pathname === '/browse-found') {
    page = <BrowsePage defaultType="found" initialSearch={search} onNavigate={navigate} />;
  } else if (pathname.startsWith('/items/')) {
    const parts = pathname.split('/').filter(Boolean);
    const itemType = parts[1] === 'found' ? 'found' : 'lost';
    const itemId = parts[2] || '';
    page = <ItemDetailsPage type={itemType} id={itemId} onNavigate={navigate} />;
  } else if (pathname === '/dashboard') {
    page = requireLoginRedirect(<UserDashboardPage onNavigate={navigate} />);
  } else if (pathname === '/security') {
    page = requireLoginRedirect(
      user?.role_key === 'security_guard' || user?.role_key === 'administrator' ? (
        <SecurityDashboardPage onNavigate={navigate} />
      ) : (
        <UserDashboardPage onNavigate={navigate} />
      )
    );
  } else if (pathname === '/library') {
    page = requireLoginRedirect(
      user?.role_key === 'library_staff' || user?.role_key === 'administrator' ? (
        <LibraryDashboardPage onNavigate={navigate} />
      ) : (
        <UserDashboardPage onNavigate={navigate} />
      )
    );
  } else if (pathname === '/shopkeeper') {
    page = requireLoginRedirect(
      user?.role_key === 'shopkeeper' || user?.role_key === 'administrator' ? (
        <ShopkeeperDashboardPage onNavigate={navigate} />
      ) : (
        <UserDashboardPage onNavigate={navigate} />
      )
    );
  } else if (pathname === '/matches') {
    page = requireLoginRedirect(<PossibleMatchesPage onNavigate={navigate} />);
  } else if (pathname === '/claims') {
    page = requireLoginRedirect(<ClaimsPage onNavigate={navigate} />);
  } else if (pathname === '/messages') {
    page = requireLoginRedirect(<MessagesPage />);
  } else if (pathname === '/notifications') {
    page = requireLoginRedirect(<NotificationsPage onNavigate={navigate} />);
  } else if (pathname === '/profile') {
    page = requireLoginRedirect(<ProfilePage />);
  } else if (pathname === '/admin') {
    page = requireLoginRedirect(<AdminDashboardPage onNavigate={navigate} />);
  } else if (pathname === '/admin/users') {
    page = requireLoginRedirect(<ManageUsersPage />);
  } else if (pathname === '/admin/items') {
    page = requireLoginRedirect(<ManageItemsPage onNavigate={navigate} />);
  } else if (pathname === '/admin/claims') {
    page = requireLoginRedirect(<ManageClaimsPage onNavigate={navigate} />);
  } else if (pathname === '/admin/categories') {
    page = requireLoginRedirect(<ManageCategoriesPage />);
  } else if (pathname === '/admin/analytics') {
    page = requireLoginRedirect(<AnalyticsPage />);
  } else {
    page = <HomePage onNavigate={navigate} />;
  }

  if (isDashboardRoute && user) {
    return (
      <DashboardLayout currentPath={pathname} onNavigate={navigate}>
        {page}
      </DashboardLayout>
    );
  }

  return (
    <PublicLayout currentPath={pathname} onNavigate={navigate}>
      {page}
    </PublicLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <RouterContent />
    </AuthProvider>
  );
}
