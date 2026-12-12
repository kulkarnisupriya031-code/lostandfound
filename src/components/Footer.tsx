export function Footer({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <footer className="bg-[#0F172A] text-slate-300 border-t border-slate-800">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2 space-y-3">
          <h2 className="font-display text-lg font-semibold text-white">
            Community Lost and Found Information System
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed max-w-md">
            An academic community project developed by Computer Science and Engineering students of Basaveshwar
            Engineering College, Bagalkote to help students, faculty, security guards, library staff, shopkeepers,
            and visitors reunite with misplaced belongings.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-3">Platform</h3>
          <ul className="space-y-2 text-sm">
            <li>
              <button type="button" onClick={() => onNavigate('/browse-lost')} className="hover:text-white cursor-pointer">
                Browse Lost Items
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('/browse-found')} className="hover:text-white cursor-pointer">
                Browse Found Items
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('/report-lost')} className="hover:text-white cursor-pointer">
                Report Lost Item
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('/report-found')} className="hover:text-white cursor-pointer">
                Report Found Item
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('/how-it-works')} className="hover:text-white cursor-pointer">
                How It Works
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-3">Institution &amp; Trust</h3>
          <ul className="space-y-2 text-sm">
            <li>
              <button type="button" onClick={() => onNavigate('/about')} className="hover:text-white cursor-pointer">
                About Us
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('/contact')} className="hover:text-white cursor-pointer">
                Contact Us
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('/privacy')} className="hover:text-white cursor-pointer">
                Privacy Policy
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('/register')} className="hover:text-white cursor-pointer">
                Register Account
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('/login')} className="hover:text-white cursor-pointer">
                Member Login
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800/80">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <span>Basaveshwar Engineering College, Bagalkote · Department of Computer Science &amp; Engineering</span>
          <span>Powered by Supabase PostgreSQL, Auth, Storage &amp; Realtime</span>
        </div>
      </div>
    </footer>
  );
}
