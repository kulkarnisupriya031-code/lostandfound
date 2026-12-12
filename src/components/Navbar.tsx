import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { getLandingRouteForRole } from '../utils/roles.ts';

export function Navbar({
  currentPath,
  onNavigate,
}: {
  currentPath: string;
  onNavigate: (path: string) => void;
}) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: 'Home', path: '/' },
    { label: 'Browse Items', path: '/browse-found' },
    { label: 'Report Lost', path: '/report-lost' },
    { label: 'Report Found', path: '/report-found' },
    { label: 'How It Works', path: '/how-it-works' },
    { label: 'About Us', path: '/about' },
  ];

  const dashboardPath = getLandingRouteForRole(user?.role_key);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
        >
          BEC Lost &amp; Found
        </button>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
          {navItems.map((item) => {
            const active =
              currentPath === item.path ||
              (item.path === '/browse-found' &&
                (currentPath === '/browse-lost' || currentPath === '/browse-found'));
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => onNavigate(item.path)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#0D9488] text-[#0F172A] font-semibold'
                    : 'border-transparent hover:text-[#0F172A] hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => onNavigate(dashboardPath)}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Dashboard
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {[
            ...navItems,
            { label: 'Browse Lost', path: '/browse-lost' },
            { label: 'Contact Us', path: '/contact' },
            { label: 'Privacy Policy', path: '/privacy' },
            ...(user
              ? [{ label: 'My Dashboard', path: dashboardPath }]
              : [
                  { label: 'Login', path: '/login' },
                  { label: 'Register', path: '/register' },
                ]),
          ].map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                onNavigate(item.path);
                setMobileOpen(false);
              }}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              {item.label}
            </button>
          ))}
          {user && (
            <button
              type="button"
              onClick={async () => {
                await logout();
                setMobileOpen(false);
                onNavigate('/');
              }}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-rose-700 hover:bg-rose-50"
            >
              Sign Out
            </button>
          )}
        </div>
      )}
    </header>
  );
}
