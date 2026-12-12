import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { CategoryIcon, ItemCard } from '../components/ItemCard.tsx';
import { LoadingState } from '../components/FeedbackStates.tsx';
import { getRecentItems } from '../services/itemsService.ts';
import { ItemSummary } from '../types.ts';

export function HomePage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { meta, isConfigured } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchType, setSearchType] = useState<'found' | 'lost'>('found');
  const [recentLost, setRecentLost] = useState<ItemSummary[]>([]);
  const [recentFound, setRecentFound] = useState<ItemSummary[]>([]);
  const [loadingItems, setLoadingItems] = useState(true);

  useEffect(() => {
    let active = true;
    if (!isConfigured) {
      setLoadingItems(false);
      return;
    }

    Promise.all([getRecentItems('lost', 3), getRecentItems('found', 3)])
      .then(([lostRows, foundRows]) => {
        if (!active) return;
        setRecentLost(lostRows);
        setRecentFound(foundRows);
      })
      .catch(() => {
        // Handled cleanly via empty state
      })
      .finally(() => {
        if (active) setLoadingItems(false);
      });
    return () => {
      active = false;
    };
  }, [isConfigured]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const target = searchType === 'lost' ? '/browse-lost' : '/browse-found';
    const qs = searchQuery.trim() ? `?q=${encodeURIComponent(searchQuery.trim())}` : '';
    onNavigate(`${target}${qs}`);
  };

  const stats = meta?.stats;

  return (
    <div>
      {/* 1. Hero Section & 2. Search Bar */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs font-medium text-[#0D9488] mb-3">
                Basaveshwar Engineering College, Bagalkote · Community Recovery Portal
              </p>

              <h1
                className="font-display font-bold text-[#0F172A] tracking-tight leading-[1.12] mb-5 max-w-2xl"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.35rem)', textWrap: 'balance' }}
              >
                Lost Something? Let&apos;s Help You Find It.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl mb-7">
                Connect with your community, report lost belongings, discover found items and help return them to
                their rightful owners.
              </p>

              <div className="flex flex-wrap items-center gap-3 mb-8">
                <button
                  type="button"
                  onClick={() => onNavigate('/report-lost')}
                  className="px-6 py-3 rounded-lg bg-[#0F172A] text-white text-sm font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Report Lost Item
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/report-found')}
                  className="px-6 py-3 rounded-lg bg-[#0D9488] text-white text-sm font-semibold hover:bg-teal-700 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Report Found Item
                </button>
              </div>

              <form
                onSubmit={handleSearch}
                className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
              >
                <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSearchType('found')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      searchType === 'found' ? 'bg-[#0F172A] text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Found Items
                  </button>
                  <button
                    type="button"
                    onClick={() => setSearchType('lost')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      searchType === 'lost' ? 'bg-[#0F172A] text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Lost Items
                  </button>
                </div>

                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by item name, library, auditorium, keys, ID card..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#0F172A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Search Records
                </button>
              </form>
            </div>

            <div className="lg:col-span-5">
              <div className="relative h-full min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src="/src/assets/images/hero_campus_commons_1797013603116.jpg"
                  alt="Basaveshwar Engineering College campus courtyard and central library"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-6 text-white">
                  <p className="text-xs font-medium text-teal-300 mb-1">Campus &amp; Local Community Network</p>
                  <p className="text-sm text-slate-100 leading-relaxed">
                    Connecting students, faculty, security desks, library counters, and nearby shopkeepers on one verified register.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 7. Community Impact (Real Database Statistics Only) */}
          <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tabular-nums">
                {stats ? stats.totalLost : '—'}
              </div>
              <div className="text-sm text-slate-600 mt-1">Lost items recorded</div>
            </div>
            <div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tabular-nums">
                {stats ? stats.totalFound : '—'}
              </div>
              <div className="text-sm text-slate-600 mt-1">Found items logged</div>
            </div>
            <div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#0D9488] tabular-nums">
                {stats ? stats.totalRecovered : '—'}
              </div>
              <div className="text-sm text-slate-600 mt-1">Verified recoveries completed</div>
            </div>
            <div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tabular-nums">
                {stats ? stats.activeMembers : '—'}
              </div>
              <div className="text-sm text-slate-600 mt-1">Active community profiles</div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Recently Found Items */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#0F172A]">Recently Found Items</h2>
            <p className="text-sm text-slate-600 mt-1">
              Belongings turned in at campus security desks, library counters, and local shops.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/browse-found')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D9488] hover:text-teal-700 whitespace-nowrap cursor-pointer"
          >
            <span>Browse all found items</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loadingItems ? (
          <LoadingState count={3} />
        ) : recentFound.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            {isConfigured
              ? 'No found items have been logged in the database yet.'
              : 'Connect Supabase in .env to view live found item reports.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {recentFound.map((item) => (
              <ItemCard key={`found-${item.id}`} item={item} onNavigate={onNavigate} />
            ))}
          </div>
        )}
      </section>

      {/* 4. Recently Lost Items */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0F172A]">Recently Lost Items</h2>
              <p className="text-sm text-slate-600 mt-1">
                Check if you recognize or have come across any of these recently misplaced items.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/browse-lost')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D9488] hover:text-teal-700 whitespace-nowrap cursor-pointer"
            >
              <span>Browse all lost items</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {loadingItems ? (
            <LoadingState count={3} />
          ) : recentLost.length === 0 ? (
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
              {isConfigured
                ? 'No active lost reports in the database yet.'
                : 'Connect Supabase in .env to view live lost item reports.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {recentLost.map((item) => (
                <ItemCard key={`lost-${item.id}`} item={item} onNavigate={onNavigate} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Browse Categories */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14">
        <div className="mb-7">
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">Browse Categories</h2>
          <p className="text-sm text-slate-600 mt-1">
            Sensitive categories such as Mobile Phones, Wallets, ID Cards, Documents, and Jewellery hide private identifying notes.
          </p>
        </div>

        {meta.categoryStats.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            Categories load from Supabase once database migrations are applied.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {meta.categoryStats.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onNavigate(`/browse-found?category_id=${cat.id}`)}
                className="bg-white border border-slate-200 rounded-xl p-4 text-left hover:border-[#0D9488] transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="p-2 rounded-lg bg-slate-100 text-[#0F172A]">
                    <CategoryIcon name={cat.icon_name} className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {(cat.active_lost || 0) + (cat.active_found || 0)} active
                  </span>
                </div>
                <div className="font-display font-semibold text-sm text-slate-900">{cat.name}</div>
                <div className="text-xs text-slate-500 mt-1 line-clamp-1">{cat.description}</div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 6. How It Works */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0F172A]">How It Works</h2>
              <p className="text-sm text-slate-600 mt-1">
                Structured verification protects both rightful owners and good-faith finders.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/how-it-works')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D9488] hover:text-teal-700 cursor-pointer"
            >
              <span>Full workflow guide</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01. Report & Log',
                body: 'Submit a lost or found report with category, date, location, and optional photo. A unique tracking code is assigned automatically.',
              },
              {
                step: '02. Match Detection',
                body: 'The matching engine compares category, item title, keywords, location, and date proximity against opposite-type records.',
              },
              {
                step: '03. Verify Ownership',
                body: 'Claimants provide private identifying proof that only the rightful owner knows. Custodians review and approve without conflicting claims.',
              },
              {
                step: '04. Safe Handover',
                body: 'Coordinate collection through private platform messages at a campus security desk, library counter, or shop and record the handover.',
              },
            ].map((item) => (
              <div key={item.step} className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-6">
                <h3 className="font-display font-semibold text-base text-[#0F172A] mb-2">{item.step}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Why Choose Our Platform? */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14">
        <div className="mb-8">
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">Why Choose Our Platform?</h2>
          <p className="text-sm text-slate-600 mt-1">
            Built to replace scattered notice boards, paper registers, and unverified social media posts across campus.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: ShieldCheck,
              title: 'Multi-Role Custody Support',
              desc: 'Dedicated dashboards for students, teachers, campus security guards, library staff, shopkeepers, and administrators.',
            },
            {
              icon: Lock,
              title: 'Privacy-First Verification',
              desc: 'Personal phone numbers and emails stay private, while sensitive item details are masked behind Row Level Security.',
            },
            {
              icon: Sparkles,
              title: 'Automatic Match Alerts',
              desc: 'Instant similarity matching surfaces potential lost/found pairs by category, keywords, location, and date.',
            },
            {
              icon: CheckCircle2,
              title: 'Accountable Handover Trail',
              desc: 'Prevents duplicate approved claims and logs permanent recovery records when items return to their rightful owners.',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="bg-white border border-slate-200 rounded-xl p-6">
                <span className="inline-flex p-2.5 rounded-lg bg-slate-100 text-[#0D9488] mb-4">
                  <Icon className="w-5 h-5" />
                </span>
                <h3 className="font-display font-semibold text-base text-[#0F172A] mb-2">{feat.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
