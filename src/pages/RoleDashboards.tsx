import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, FilePlus2, Search, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ErrorBanner } from '../components/FeedbackStates.tsx';
import { StatCard } from '../components/StatCard.tsx';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { reviewClaim } from '../services/claimsService.ts';
import { DashboardSummaryData, getDashboardSummary, updateFoundItem, updateLostItem } from '../services/itemsService.ts';
import { formatDateTime, friendlyErrorMessage } from '../utils/format.ts';

export function UserDashboardPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { user, unreadNotifications, unreadMessages } = useAuth();
  const [data, setData] = useState<DashboardSummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingLostId, setEditingLostId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const res = await getDashboardSummary(user);
      setData(res);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCloseLost = async (id: string, status: 'Closed' | 'Recovered') => {
    setError('');
    try {
      await updateLostItem(id, { status });
      setNotice(`Lost report marked as ${status}.`);
      void loadData();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  const handleSaveEdit = async (id: string) => {
    setError('');
    try {
      await updateLostItem(id, { item_name: editTitle, lost_location: editLocation });
      setEditingLostId(null);
      setNotice('Lost item report updated.');
      void loadData();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  const handleFoundStatusUpdate = async (id: string, status: string) => {
    setError('');
    try {
      await updateFoundItem(id, { status });
      setNotice(`Found item status updated to ${status}.`);
      void loadData();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  if (loading || !data) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">Welcome, {user?.full_name}</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {user?.role_name} · {user?.institution_name}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/report-lost')}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F172A] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>Report Lost</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/report-found')}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0D9488] text-white text-xs font-semibold rounded-lg hover:bg-teal-700 cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>Report Found</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{notice}</div>
      )}
      <ErrorBanner message={error} />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label="My Lost Reports" value={data.myLost.length} />
        <StatCard label="My Found Reports" value={data.myFound.length} />
        <StatCard label="My Claims" value={data.myClaims.length} />
        <StatCard label="Unread Messages" value={unreadMessages} accent />
        <StatCard label="Unread Alerts" value={unreadNotifications} accent />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">My Lost Reports</h2>
          <button
            type="button"
            onClick={() => onNavigate('/matches')}
            className="text-xs font-semibold text-[#0D9488] hover:underline cursor-pointer"
          >
            View Possible Matches
          </button>
        </div>

        {data.myLost.length === 0 ? (
          <p className="text-sm text-slate-500">You have not reported any lost items yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.myLost.map((item) => (
              <div key={item.id} className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {editingLostId === item.id ? (
                  <div className="flex-1 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={editLocation}
                      onChange={(e) => setEditLocation(e.target.value)}
                      className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(item.id)}
                      className="px-3 py-1.5 bg-[#0D9488] text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingLostId(null)}
                      className="px-3 py-1.5 border border-slate-300 text-xs rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-700">{item.item_code}</span>
                      <span>·</span>
                      <span>{item.category_name}</span>
                      <span>·</span>
                      <span className="tabular-nums">{item.lost_date}</span>
                      <span>·</span>
                      <StatusIndicator status={item.status} />
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/items/lost/${item.id}`)}
                      className="font-semibold text-sm text-[#0F172A] hover:text-[#0D9488] mt-1 cursor-pointer"
                    >
                      {item.item_name}
                    </button>
                    <div className="text-xs text-slate-500">{item.lost_location}</div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/items/lost/${item.id}`)}
                    className="px-3 py-1.5 border border-slate-300 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Details
                  </button>
                  {item.status !== 'Recovered' && item.status !== 'Closed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLostId(item.id);
                          setEditTitle(item.item_name);
                          setEditLocation(item.lost_location);
                        }}
                        className="px-3 py-1.5 border border-slate-300 text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCloseLost(item.id, 'Recovered')}
                        className="px-3 py-1.5 bg-[#0D9488] text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Mark Recovered
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCloseLost(item.id, 'Closed')}
                        className="px-3 py-1.5 border border-slate-300 text-slate-600 text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Close
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">My Found Reports</h2>
          {data.myFound.length === 0 ? (
            <p className="text-sm text-slate-500">You have not logged any found items yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.myFound.map((f) => (
                <div key={f.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-slate-500">{f.item_code}</div>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/items/found/${f.id}`)}
                      className="text-sm font-semibold text-slate-900 hover:text-[#0D9488] cursor-pointer"
                    >
                      {f.item_name}
                    </button>
                    <div className="text-xs text-slate-500">{f.storage_location}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusIndicator status={f.status} />
                    <select
                      aria-label={`Update status for ${f.item_name}`}
                      value={f.status}
                      onChange={(e) => handleFoundStatusUpdate(f.id, e.target.value)}
                      className="px-2 py-1 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      {['Available', 'Claim Pending', 'Verified', 'Returned', 'Unclaimed'].map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">Recovered Items History</h2>
          {data.myRecoveries.length === 0 ? (
            <p className="text-sm text-slate-500">Completed item recoveries will appear here.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.myRecoveries.map((r) => (
                <div key={r.id} className="py-3">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono uppercase">
                      {r.item_code ? `${r.item_code} · ${r.item_type}` : r.item_type}
                    </span>
                    <span className="tabular-nums">{formatDateTime(r.recovered_at)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/items/${r.item_type}/${r.item_id}`)}
                    className="text-sm font-semibold text-slate-900 hover:text-[#0D9488] mt-0.5 cursor-pointer"
                  >
                    {r.item_name || 'Open Recovery Record'}
                  </button>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Handled by {r.handover_by_name}
                    {r.owner_name ? ` · Owner: ${r.owner_name}` : ''}
                  </div>
                  {r.handover_notes && <div className="text-xs text-slate-600 mt-0.5">{r.handover_notes}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CustodianWorkspace({
  title,
  subtitle,
  reportButtonLabel,
  showSearchFilter,
  onNavigate,
}: {
  title: string;
  subtitle: string;
  reportButtonLabel: string;
  showSearchFilter?: boolean;
  onNavigate: (path: string) => void;
}) {
  const { user, refreshMe } = useAuth();
  const [data, setData] = useState<DashboardSummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const res = await getDashboardSummary(user);
      setData(res);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleStatusChange = async (id: string, status: string) => {
    setError('');
    try {
      await updateFoundItem(id, { status });
      setNotice(`Updated found item status to ${status}.`);
      void loadData();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  const handleReviewClaim = async (claimId: string, decision: 'Approved' | 'Rejected') => {
    setError('');
    try {
      await reviewClaim(
        claimId,
        decision,
        decision === 'Approved' ? 'Verified at custodian desk.' : 'Verification details did not match.'
      );
      setNotice(`Claim ${decision.toLowerCase()}.`);
      void refreshMe();
      void loadData();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  if (loading || !data) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  const managed = data.roleQueue.managedFound.filter((item) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      item.item_name.toLowerCase().includes(q) ||
      item.item_code.toLowerCase().includes(q) ||
      item.found_location.toLowerCase().includes(q) ||
      item.storage_location.toLowerCase().includes(q)
    );
  });
  const pendingClaims = data.roleQueue.pendingClaims;
  const handovers = data.roleQueue.handovers;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">{title}</h1>
          <p className="text-sm text-slate-600 mt-1">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/report-found')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0D9488] text-white text-xs font-semibold rounded-lg hover:bg-teal-700 whitespace-nowrap cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>{reportButtonLabel}</span>
        </button>
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{notice}</div>
      )}
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Found Items Managed" value={managed.length} />
        <StatCard label="Pending Claim Requests" value={pendingClaims.length} />
        <StatCard label="Recorded Handovers" value={handovers.length} accent />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#0F172A]">Verify Claim Requests</h2>
        {pendingClaims.length === 0 ? (
          <p className="text-sm text-slate-500">No pending claims requiring verification.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingClaims.map((c) => (
              <div key={c.id} className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-slate-500">
                    {c.claim_code} · {c.item_code}
                  </div>
                  <div className="font-semibold text-sm text-slate-900">{c.item_name}</div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Claimant: {c.claimant_name} · Proof: {c.verification_details}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleReviewClaim(c.id, 'Approved')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0D9488] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewClaim(c.id, 'Rejected')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-rose-300 text-rose-700 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">Manage Found Items</h2>
          {showSearchFilter && (
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search records by name, code, desk..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Item ID</th>
                <th className="py-2.5 pr-4 font-semibold">Item Name</th>
                <th className="py-2.5 pr-4 font-semibold">Storage Location</th>
                <th className="py-2.5 pr-4 font-semibold">Date</th>
                <th className="py-2.5 pr-4 font-semibold">Status</th>
                <th className="py-2.5 font-semibold text-right">Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {managed.map((f) => (
                <tr key={f.id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-4 font-mono text-xs text-slate-600">{f.item_code}</td>
                  <td className="py-3 pr-4">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/items/found/${f.id}`)}
                      className="font-medium text-slate-900 hover:text-[#0D9488] cursor-pointer"
                    >
                      {f.item_name}
                    </button>
                    <div className="text-xs text-slate-500">{f.category_name}</div>
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-600">{f.storage_location}</td>
                  <td className="py-3 pr-4 text-xs text-slate-500 tabular-nums">{f.found_date}</td>
                  <td className="py-3 pr-4">
                    <StatusIndicator status={f.status} />
                  </td>
                  <td className="py-3 text-right">
                    <select
                      value={f.status}
                      onChange={(e) => handleStatusChange(f.id, e.target.value)}
                      className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      {['Available', 'Claim Pending', 'Verified', 'Returned', 'Unclaimed'].map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#0F172A]">Handover Records</h2>
        {handovers.length === 0 ? (
          <p className="text-sm text-slate-500">No handover records logged yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {handovers.map((h) => (
              <div key={h.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                <div>
                  <div className="text-xs font-mono text-slate-500">
                    {h.item_code ? `${h.item_code} · ` : ''}
                    {h.item_type.toUpperCase()}
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/items/${h.item_type}/${h.item_id}`)}
                    className="font-semibold text-slate-900 hover:text-[#0D9488] cursor-pointer"
                  >
                    {h.item_name || `${h.item_type.toUpperCase()} Handover Record`}
                  </button>
                  <div className="text-xs text-slate-600">
                    Handled by {h.handover_by_name}
                    {h.owner_name ? ` · Owner: ${h.owner_name}` : ''}
                    {h.handover_notes ? ` — ${h.handover_notes}` : ''}
                  </div>
                </div>
                <span className="text-xs text-slate-500 tabular-nums">{formatDateTime(h.recovered_at)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function SecurityDashboardPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <CustodianWorkspace
      title="Security Guard Dashboard"
      subtitle="Manage campus security desk custody, verify ownership claims, update item statuses, and review handover logs."
      reportButtonLabel="Report Found Item"
      showSearchFilter
      onNavigate={onNavigate}
    />
  );
}

export function LibraryDashboardPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <CustodianWorkspace
      title="Library Staff Dashboard"
      subtitle="Log found textbooks, ID cards, and study area belongings; search library records and verify student collections."
      reportButtonLabel="Report Found Books & Items"
      showSearchFilter
      onNavigate={onNavigate}
    />
  );
}

export function ShopkeeperDashboardPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <CustodianWorkspace
      title="Shopkeeper Dashboard"
      subtitle="Log belongings left behind at campus shops or counters, review ownership claims, and update return status."
      reportButtonLabel="Report Item Left Behind"
      onNavigate={onNavigate}
    />
  );
}
