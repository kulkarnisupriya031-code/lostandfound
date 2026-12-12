import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Download, FolderKanban, Mail, Plus, Shield, Trash2, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ErrorBanner } from '../components/FeedbackStates.tsx';
import { StatCard } from '../components/StatCard.tsx';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import {
  adminDeleteItem,
  AdminItemRow,
  adminModerateItem,
  adminUpdateUser,
  AdminUserRow,
  createCategory,
  deleteCategory,
  getAdminOverview,
  getAllAdminItems,
  getAllUsers,
  getAnalyticsData,
  updateCategory,
} from '../services/adminService.ts';
import { AdminActionRecord, ContactMessageRecord } from '../types.ts';
import { formatDateTime, friendlyErrorMessage } from '../utils/format.ts';
import { ClaimsPage } from './InteractionPages.tsx';

function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user || user.role_key !== 'administrator') {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-sm text-rose-800">
        Access restricted. Only authorized Administrators can access this management console.
      </div>
    );
  }
  return <>{children}</>;
}

export function AdminDashboardPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [data, setData] = useState<{
    kpis: {
      totalUsers: number;
      totalLost: number;
      totalFound: number;
      pendingClaims: number;
      recoveredItems: number;
      unclaimedItems: number;
    };
    recentActions: AdminActionRecord[];
    contactMessages: ContactMessageRecord[];
  } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getAdminOverview()
      .then(setData)
      .catch((err) => setError(friendlyErrorMessage(err)));
  }, []);

  return (
    <AdminGuard>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A]">Administrator Control Center</h1>
            <p className="text-sm text-slate-600 mt-1">
              Live database totals, user and listing governance, category control, claim resolution, and audit tracking.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/admin/analytics')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F172A] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <BarChart3 className="w-4 h-4" />
            <span>Open Reports &amp; Analytics</span>
          </button>
        </div>

        <ErrorBanner message={error} />

        {!data ? (
          <div className="h-40 bg-white border border-slate-200 rounded-xl animate-pulse" />
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
              <StatCard label="Registered Users" value={data.kpis.totalUsers} />
              <StatCard label="Lost Reports" value={data.kpis.totalLost} />
              <StatCard label="Found Reports" value={data.kpis.totalFound} />
              <StatCard label="Pending Claims" value={data.kpis.pendingClaims} />
              <StatCard label="Recovered Items" value={data.kpis.recoveredItems} accent />
              <StatCard label="Unclaimed Items" value={data.kpis.unclaimedItems} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { label: 'User Management', desc: 'Inspect roles, activate or suspend accounts', path: '/admin/users', icon: Users },
                { label: 'Item Management', desc: 'Moderate lost & found listings and statuses', path: '/admin/items', icon: Shield },
                { label: 'Claim Management', desc: 'Resolve conflicting ownership claims', path: '/admin/claims', icon: CheckCircle2 },
                { label: 'Manage Categories', desc: 'Configure categories & sensitive flags', path: '/admin/categories', icon: FolderKanban },
                { label: 'Reports & Analytics', desc: 'Category, location & monthly metrics', path: '/admin/analytics', icon: BarChart3 },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.path}
                    type="button"
                    onClick={() => onNavigate(card.path)}
                    className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors cursor-pointer"
                  >
                    <Icon className="w-5 h-5 text-[#0D9488] mb-3" />
                    <div className="font-display font-semibold text-sm text-[#0F172A]">{card.label}</div>
                    <div className="text-xs text-slate-500 mt-1">{card.desc}</div>
                  </button>
                );
              })}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">Administrative Audit Log</h2>
              {data.recentActions.length === 0 ? (
                <p className="text-sm text-slate-500">No administrative actions logged yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="py-2 pr-4 font-semibold">Timestamp</th>
                        <th className="py-2 pr-4 font-semibold">Administrator</th>
                        <th className="py-2 pr-4 font-semibold">Action</th>
                        <th className="py-2 font-semibold">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.recentActions.map((a) => (
                        <tr key={a.id}>
                          <td className="py-2.5 pr-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {formatDateTime(a.created_at)}
                          </td>
                          <td className="py-2.5 pr-4 text-xs font-medium text-slate-800">{a.admin_name}</td>
                          <td className="py-2.5 pr-4 font-mono text-xs text-[#0D9488]">{a.action_type}</td>
                          <td className="py-2.5 text-xs text-slate-700">{a.details}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                  Incoming Contact Inquiries ({data.contactMessages.length})
                </h2>
                <Mail className="w-4 h-4 text-slate-400" />
              </div>
              {data.contactMessages.length === 0 ? (
                <p className="text-sm text-slate-500">No contact inquiries submitted yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.contactMessages.map((msg) => (
                    <div key={msg.id} className="py-3.5 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-slate-900">{msg.subject}</div>
                        <span className="text-xs text-slate-400 tabular-nums">{formatDateTime(msg.created_at)}</span>
                      </div>
                      <div className="text-xs text-slate-600">
                        From <span className="font-medium text-slate-800">{msg.name}</span> ·{' '}
                        <a href={`mailto:${msg.email}`} className="text-[#0D9488] hover:underline">
                          {msg.email}
                        </a>
                      </div>
                      <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5 mt-1">
                        {msg.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AdminGuard>
  );
}

export function ManageUsersPage() {
  const { meta } = useAuth();
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadUsers = useCallback(async () => {
    try {
      const list = await getAllUsers();
      setUsers(list);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleUpdateUser = async (id: string, payload: { is_active?: boolean; role_id?: string }) => {
    setNotice('');
    setError('');
    try {
      await adminUpdateUser(id, payload);
      setNotice('User account updated and logged to audit trail.');
      void loadUsers();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  return (
    <AdminGuard>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">Manage Users</h1>
          <p className="text-sm text-slate-600 mt-1">Review registered accounts, assign roles, or toggle account access.</p>
        </div>

        {notice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{notice}</div>
        )}
        <ErrorBanner message={error} />

        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                <th className="py-3 px-4 font-semibold">User</th>
                <th className="py-3 px-4 font-semibold">Institution</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{u.full_name}</div>
                    <div className="text-xs text-slate-500">
                      {u.email} · {u.mobile}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">{u.institution_name}</td>
                  <td className="py-3 px-4">
                    <select
                      value={u.role_id}
                      onChange={(e) => handleUpdateUser(u.id, { role_id: e.target.value })}
                      className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      {meta.roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.role_name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <StatusIndicator status={u.is_active ? 'Active' : 'Closed'} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleUpdateUser(u.id, { is_active: !u.is_active })}
                      className="px-3 py-1 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminGuard>
  );
}

export function ManageItemsPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [items, setItems] = useState<AdminItemRow[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadItems = useCallback(async () => {
    try {
      const list = await getAllAdminItems();
      setItems(list);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const toggleApproval = async (type: 'lost' | 'found', id: string, next: boolean) => {
    setError('');
    try {
      await adminModerateItem(type, id, { is_approved: next });
      setNotice('Listing visibility updated.');
      void loadItems();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  const removeListing = async (type: 'lost' | 'found', id: string) => {
    setError('');
    try {
      await adminDeleteItem(type, id);
      setNotice('Inappropriate or duplicate listing removed.');
      void loadItems();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  return (
    <AdminGuard>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">Manage Items</h1>
          <p className="text-sm text-slate-600 mt-1">Approve, hide, or remove lost and found listings across the platform.</p>
        </div>

        {notice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{notice}</div>
        )}
        <ErrorBanner message={error} />

        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                <th className="py-3 px-4 font-semibold">Code</th>
                <th className="py-3 px-4 font-semibold">Item</th>
                <th className="py-3 px-4 font-semibold">Reporter</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Visibility</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((it) => (
                <tr key={`${it.item_type}-${it.id}`}>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600">{it.item_code}</td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/items/${it.item_type}/${it.id}`)}
                      className="font-medium text-slate-900 hover:text-[#0D9488] cursor-pointer"
                    >
                      {it.item_name}
                    </button>
                    <div className="text-xs text-slate-500">
                      {it.category_name} · {it.location} · {it.item_date}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">{it.reporter_name}</td>
                  <td className="py-3 px-4">
                    <StatusIndicator status={it.status} />
                  </td>
                  <td className="py-3 px-4 text-xs font-medium">{it.is_approved ? 'Approved' : 'Hidden'}</td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleApproval(it.item_type, it.id, !it.is_approved)}
                      className="px-2.5 py-1 text-xs font-semibold border border-slate-300 rounded-lg cursor-pointer"
                    >
                      {it.is_approved ? 'Hide' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeListing(it.item_type, it.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-rose-300 text-rose-700 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminGuard>
  );
}

export function ManageClaimsPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <AdminGuard>
      <ClaimsPage onNavigate={onNavigate} />
    </AdminGuard>
  );
}

export function ManageCategoriesPage() {
  const { meta, refreshMeta } = useAuth();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [iconName, setIconName] = useState('Package');
  const [isSensitive, setIsSensitive] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      await createCategory({ name, description, icon_name: iconName, is_sensitive: isSensitive });
      setName('');
      setDescription('');
      setIsSensitive(false);
      setNotice('Category created in Supabase.');
      await refreshMeta();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleSensitive = async (id: string, current: boolean) => {
    setError('');
    try {
      await updateCategory(id, { is_sensitive: !current });
      setNotice('Category privacy setting updated.');
      await refreshMeta();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    try {
      await deleteCategory(id);
      setNotice('Category removed.');
      await refreshMeta();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  return (
    <AdminGuard>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">Manage Item Categories</h1>
          <p className="text-sm text-slate-600 mt-1">
            Add or configure categories and control whether identifying notes are masked publicly.
          </p>
        </div>

        {notice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{notice}</div>
        )}
        <ErrorBanner message={error} />

        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#0F172A]">Add New Category</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Category name"
              className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description"
              className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <select
              value={iconName}
              onChange={(e) => setIconName(e.target.value)}
              className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {['Package', 'Smartphone', 'Wallet', 'IdCard', 'BookOpen', 'Briefcase', 'KeyRound', 'Watch', 'Laptop', 'Shirt', 'FileText', 'Gem'].map(
                (ic) => (
                  <option key={ic} value={ic}>
                    Icon: {ic}
                  </option>
                )
              )}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isSensitive}
                onChange={(e) => setIsSensitive(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Sensitive category (hide identifying details from public views)</span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0D9488] text-white text-xs font-semibold rounded-lg hover:bg-teal-700 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{submitting ? 'Saving...' : 'Add Category'}</span>
            </button>
          </div>
        </form>

        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold">Description</th>
                <th className="py-3 px-4 font-semibold">Privacy Mode</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {meta.categories.map((cat) => (
                <tr key={cat.id}>
                  <td className="py-3 px-4 font-medium text-slate-900">{cat.name}</td>
                  <td className="py-3 px-4 text-xs text-slate-600">{cat.description}</td>
                  <td className="py-3 px-4 text-xs">
                    {cat.is_sensitive ? (
                      <span className="font-semibold text-amber-700">Sensitive (Masked)</span>
                    ) : (
                      <span className="text-slate-600">Standard</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleToggleSensitive(cat.id, cat.is_sensitive)}
                      className="px-2.5 py-1 text-xs font-semibold border border-slate-300 rounded-lg cursor-pointer"
                    >
                      Toggle Privacy
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(cat.id)}
                      className="px-2.5 py-1 text-xs font-semibold border border-rose-300 text-rose-700 rounded-lg cursor-pointer"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminGuard>
  );
}

export function AnalyticsPage() {
  const [data, setData] = useState<{
    summary: {
      totalLost: number;
      totalFound: number;
      totalRecovered: number;
      pendingClaims: number;
      unclaimedItems: number;
      recoveryRate: number;
    };
    byCategory: Array<{ name: string; lost_count: number; found_count: number }>;
    byLocation: Array<{ location: string; report_count: number }>;
    monthlyTrend: Array<{ month: string; lost_count: number; found_count: number }>;
  } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getAnalyticsData()
      .then(setData)
      .catch((err) => setError(friendlyErrorMessage(err)));
  }, []);

  const exportCsv = () => {
    if (!data) return;
    const lines = [
      'Category,Lost Reports,Found Reports',
      ...data.byCategory.map((c) => `"${c.name}",${c.lost_count},${c.found_count}`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lost-and-found-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminGuard>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A]">Reports &amp; Analytics</h1>
            <p className="text-sm text-slate-600 mt-1">
              Live category-wise, location-wise, and monthly statistics computed directly from Supabase PostgreSQL.
            </p>
          </div>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!data}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F172A] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export Category CSV</span>
          </button>
        </div>

        <ErrorBanner message={error} />

        {!data ? (
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
              <StatCard label="Total Lost" value={data.summary.totalLost} />
              <StatCard label="Total Found" value={data.summary.totalFound} />
              <StatCard label="Total Recovered" value={data.summary.totalRecovered} accent />
              <StatCard label="Pending Claims" value={data.summary.pendingClaims} />
              <StatCard label="Unclaimed Items" value={data.summary.unclaimedItems} />
              <StatCard label="Recovery Rate" value={`${data.summary.recoveryRate}%`} accent />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-semibold text-[#0F172A]">Category-Wise Reports</h2>
                  <div className="flex items-center gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-[#0F172A] inline-block" /> Lost
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-[#0D9488] inline-block" /> Found
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  {data.byCategory.map((c) => {
                    const maxVal = Math.max(1, ...data.byCategory.map((x) => Math.max(x.lost_count, x.found_count)));
                    return (
                      <div key={c.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-800">{c.name}</span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {c.lost_count} lost · {c.found_count} found
                          </span>
                        </div>
                        <div className="space-y-1">
                          <div className="h-2 bg-slate-100 rounded overflow-hidden">
                            <div className="h-full bg-[#0F172A]" style={{ width: `${(c.lost_count / maxVal) * 100}%` }} />
                          </div>
                          <div className="h-2 bg-slate-100 rounded overflow-hidden">
                            <div className="h-full bg-[#0D9488]" style={{ width: `${(c.found_count / maxVal) * 100}%` }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="font-display text-base font-semibold text-[#0F172A]">
                    Frequently Reported Locations
                  </h2>
                  {data.byLocation.length === 0 ? (
                    <p className="text-xs text-slate-500">No location records yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {data.byLocation.map((loc) => {
                        const maxLoc = Math.max(1, ...data.byLocation.map((l) => l.report_count));
                        return (
                          <div key={loc.location} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-800 truncate">{loc.location}</span>
                              <span className="font-mono tabular-nums text-slate-600">{loc.report_count} reports</span>
                            </div>
                            <div className="h-2 bg-slate-100 rounded overflow-hidden">
                              <div
                                className="h-full bg-[#0D9488]"
                                style={{ width: `${(loc.report_count / maxLoc) * 100}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="font-display text-base font-semibold text-[#0F172A]">Monthly Report Volume</h2>
                  {data.monthlyTrend.length === 0 ? (
                    <p className="text-xs text-slate-500">No monthly activity logged yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {data.monthlyTrend.map((m) => (
                        <div key={m.month} className="flex items-center justify-between text-xs border-b border-slate-100 pb-2">
                          <span className="font-mono text-slate-700">{m.month}</span>
                          <span className="font-mono tabular-nums text-slate-600">
                            {m.lost_count} lost · {m.found_count} found
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AdminGuard>
  );
}
