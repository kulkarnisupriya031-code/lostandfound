import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  BookCheck,
  Briefcase,
  CheckSquare,
  FilePlus2,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Shield,
  Sparkles,
  Store,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { PublicLayout } from './PublicLayout.tsx';

export function DashboardLayout({
  currentPath,
  onNavigate,
  children,
}: {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}) {
  const { user, unreadNotifications, unreadMessages, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!user) {
    return (
      <PublicLayout currentPath={currentPath} onNavigate={onNavigate}>
        {children}
      </PublicLayout>
    );
  }

  const commonLinks = [
    { label: 'Report Lost Item', path: '/report-lost', icon: FilePlus2 },
    { label: 'Report Found Item', path: '/report-found', icon: FilePlus2 },
    { label: 'Browse Items', path: '/browse-found', icon: Search },
    { label: 'Possible Matches', path: '/matches', icon: Sparkles },
    { label: 'My Claims', path: '/claims', icon: CheckSquare },
    { label: 'Messages', path: '/messages', icon: MessageSquare, badge: unreadMessages },
    { label: 'Notifications', path: '/notifications', icon: Bell, badge: unreadNotifications },
    { label: 'Profile Settings', path: '/profile', icon: UserCircle },
  ];

  const rolePrimaryLink =
    user.role_key === 'administrator'
      ? { label: 'Admin Dashboard', path: '/admin', icon: Shield }
      : user.role_key === 'security_guard'
        ? { label: 'Security Dashboard', path: '/security', icon: Shield }
        : user.role_key === 'library_staff'
          ? { label: 'Library Dashboard', path: '/library', icon: BookCheck }
          : user.role_key === 'shopkeeper'
            ? { label: 'Shopkeeper Dashboard', path: '/shopkeeper', icon: Store }
            : { label: 'My Dashboard', path: '/dashboard', icon: LayoutDashboard };

  const adminLinks =
    user.role_key === 'administrator'
      ? [
          { label: 'Manage Users', path: '/admin/users', icon: Users },
          { label: 'Manage Items', path: '/admin/items', icon: Briefcase },
          { label: 'Manage Claims', path: '/admin/claims', icon: CheckSquare },
          { label: 'Manage Categories', path: '/admin/categories', icon: FolderKanban },
          { label: 'Reports & Analytics', path: '/admin/analytics', icon: BarChart3 },
        ]
      : [];

  const allLinks = [rolePrimaryLink, ...adminLinks, ...commonLinks];

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#0F172A] text-slate-200 border-r border-slate-800">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="font-display font-bold text-base text-white whitespace-nowrap cursor-pointer"
          >
            BEC Lost &amp; Found
          </button>
        </div>

        <div className="px-4 py-4 border-b border-slate-800/80">
          <div className="text-sm font-semibold text-white truncate">{user.full_name}</div>
          <div className="text-xs text-teal-400 mt-0.5">{user.role_name}</div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {allLinks.map((link) => {
            const Icon = link.icon;
            const active = currentPath === link.path;
            const badge = 'badge' in link ? link.badge : 0;
            return (
              <button
                key={link.path}
                type="button"
                onClick={() => onNavigate(link.path)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active ? 'bg-[#0D9488] text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{link.label}</span>
                </span>
                {typeof badge === 'number' && badge > 0 && (
                  <span className="font-mono tabular-nums text-xs font-semibold px-1.5 py-0.5 bg-white/15 text-white rounded">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800">
          <button
            type="button"
            onClick={async () => {
              await logout();
              onNavigate('/');
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Open workspace navigation"
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="text-sm text-slate-500 truncate">
              <button type="button" onClick={() => onNavigate('/')} className="hover:text-slate-900 cursor-pointer">
                Public Portal
              </button>
              <span className="mx-2">/</span>
              <span className="text-slate-900 font-medium">{user.role_name} Workspace</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/notifications')}
              className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-0.5 -right-0.5 font-mono tabular-nums text-[10px] font-bold bg-[#0D9488] text-white px-1 rounded">
                  {unreadNotifications}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              View Public Site
            </button>
          </div>
        </header>

        {sidebarOpen && (
          <div className="lg:hidden bg-[#0F172A] text-slate-200 p-4 space-y-1 border-b border-slate-800">
            {allLinks.map((link) => {
              const Icon = link.icon;
              return (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => {
                    onNavigate(link.path);
                    setSidebarOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-200 hover:bg-slate-800"
                >
                  <Icon className="w-4 h-4" />
                  <span>{link.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={async () => {
                await logout();
                setSidebarOpen(false);
                onNavigate('/');
              }}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-rose-300 hover:bg-slate-800"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
