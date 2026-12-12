import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Bell, CheckCircle2, Clock, MessageSquare, Send, Sparkles, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ErrorBanner } from '../components/FeedbackStates.tsx';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { useRealtimeMessages, useRealtimeNotifications } from '../hooks/useRealtime.ts';
import { updateOwnProfile } from '../services/authService.ts';
import { completeRecovery, getAuthorizedClaims, reviewClaim } from '../services/claimsService.ts';
import { getMyMatchGroups } from '../services/matchingService.ts';
import { getConversationMessages, getConversations, sendConversationMessage } from '../services/messagingService.ts';
import { getNotifications, markNotificationRead } from '../services/notificationsService.ts';
import { AppNotification, ChatMessage, ClaimRecord, Conversation, MatchCandidate } from '../types.ts';
import { formatDateTime, friendlyErrorMessage } from '../utils/format.ts';

export function PossibleMatchesPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { user } = useAuth();
  const [groups, setGroups] = useState<
    Array<{
      source_type: 'lost' | 'found';
      source: { id: string; item_code: string; item_name: string; category_name: string; status: string };
      matches: MatchCandidate[];
    }>
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    getMyMatchGroups(user.id)
      .then(setGroups)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F172A]">Possible Matches</h1>
        <p className="text-sm text-slate-600 mt-1">
          Automatic match suggestions for your active lost and found reports. All matches require verification before handover.
        </p>
      </div>

      {loading ? (
        <div className="h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />
      ) : groups.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <Sparkles className="w-7 h-7 text-slate-400 mx-auto" />
          <div className="text-sm font-semibold text-slate-900">No active reports to match yet</div>
          <p className="text-xs text-slate-600">Submit a lost or found item report to see automatic match comparisons.</p>
          <button
            type="button"
            onClick={() => onNavigate('/report-lost')}
            className="px-4 py-2 bg-[#0F172A] text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            Report Lost Item
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <div key={`${g.source_type}-${g.source.id}`} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <div className="text-xs text-slate-500 font-mono">
                    Your {g.source_type.toUpperCase()} report · {g.source.item_code}
                  </div>
                  <h2 className="font-display text-lg font-semibold text-[#0F172A]">{g.source.item_name}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(`/items/${g.source_type}/${g.source.id}`)}
                  className="text-xs font-semibold text-[#0D9488] hover:underline cursor-pointer"
                >
                  Open Report
                </button>
              </div>

              {g.matches.length === 0 ? (
                <p className="text-xs text-slate-500">No matching opposite-type records detected yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {g.matches.map((m) => (
                    <div key={`${m.item_type}-${m.id}`} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{m.item_name}</div>
                        <div className="text-xs text-slate-500">
                          {m.item_code} · {m.location} · {m.date} · {m.reasons.join(', ')}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono tabular-nums text-xs font-semibold text-[#0D9488]">
                          {m.match_percentage}% indicator
                        </span>
                        <button
                          type="button"
                          onClick={() => onNavigate(`/items/${m.item_type}/${m.id}`)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          <span>Review</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ClaimsPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { user, refreshMe } = useAuth();
  const [submitted, setSubmitted] = useState<ClaimRecord[]>([]);
  const [reviewQueue, setReviewQueue] = useState<ClaimRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadClaims = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const allClaims = await getAuthorizedClaims();
      setSubmitted(allClaims.filter((c) => c.claimant_id === user.id));
      setReviewQueue(allClaims.filter((c) => c.claimant_id !== user.id || user.role_key === 'administrator'));
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadClaims();
  }, [loadClaims]);

  const handleReview = async (claimId: string, decision: 'Under Review' | 'Approved' | 'Rejected') => {
    setError('');
    setNotice('');
    try {
      const defaultNotes =
        decision === 'Approved'
          ? 'Ownership details verified.'
          : decision === 'Under Review'
            ? 'Verification details under staff review.'
            : 'Insufficient matching proof.';
      await reviewClaim(claimId, decision, defaultNotes);
      setNotice(`Claim updated to ${decision}.`);
      void refreshMe();
      void loadClaims();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  const handleHandover = async (claim: ClaimRecord) => {
    setError('');
    setNotice('');
    try {
      await completeRecovery({
        itemType: claim.item_type,
        itemId: claim.item_id,
        claimId: claim.id,
        handoverNotes: `Handed over to verified claimant ${claim.claimant_name || ''}.`,
      });
      setNotice(`Item ${claim.item_code} marked as returned/recovered and claim marked Completed.`);
      void refreshMe();
      void loadClaims();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  const filteredReviewQueue =
    statusFilter === 'All' ? reviewQueue : reviewQueue.filter((c) => c.status === statusFilter);
  const filteredSubmitted =
    statusFilter === 'All' ? submitted : submitted.filter((c) => c.status === statusFilter);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F172A]">Ownership Claims &amp; Verification</h1>
        <p className="text-sm text-slate-600 mt-1">
          Track claims you submitted and review incoming ownership requests on items in your custody.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {['All', 'Pending', 'Under Review', 'Approved', 'Rejected', 'Completed'].map((st) => {
          const active = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              {st}
            </button>
          );
        })}
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{notice}</div>
      )}
      <ErrorBanner message={error} />

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#0F172A]">
          Incoming Claims to Review ({filteredReviewQueue.length})
        </h2>

        {loading ? (
          <div className="h-24 bg-slate-50 rounded-lg animate-pulse" />
        ) : filteredReviewQueue.length === 0 ? (
          <p className="text-sm text-slate-500">
            {statusFilter === 'All'
              ? 'No incoming claims awaiting your review.'
              : `No incoming claims with status "${statusFilter}".`}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredReviewQueue.map((c) => (
              <div key={c.id} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-800">{c.claim_code}</span>
                    <span>·</span>
                    <span>{c.item_code}</span>
                    <span>·</span>
                    <StatusIndicator status={c.status} />
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/items/${c.item_type}/${c.item_id}`)}
                    className="font-semibold text-sm text-[#0F172A] hover:text-[#0D9488] cursor-pointer"
                  >
                    {c.item_name}
                  </button>
                  <div className="text-xs text-slate-600">
                    Claimant: <span className="font-medium">{c.claimant_name}</span> ({c.claimant_role})
                  </div>
                  <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5 mt-1">
                    Verification provided: {c.verification_details}
                    {c.proof_notes ? ` — Note: ${c.proof_notes}` : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {(c.status === 'Pending' || c.status === 'Under Review') && (
                    <>
                      {c.status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => handleReview(c.id, 'Under Review')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-amber-300 text-amber-800 text-xs font-semibold rounded-lg hover:bg-amber-50 cursor-pointer"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>Mark Under Review</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleReview(c.id, 'Approved')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0D9488] text-white text-xs font-semibold rounded-lg hover:bg-teal-700 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReview(c.id, 'Rejected')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-rose-300 text-rose-700 text-xs font-semibold rounded-lg hover:bg-rose-50 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}
                  {c.status === 'Approved' && c.item_status !== 'Returned' && c.item_status !== 'Recovered' && (
                    <button
                      type="button"
                      onClick={() => handleHandover(c)}
                      className="px-3.5 py-1.5 bg-[#0F172A] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
                    >
                      Complete Handover
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#0F172A]">
          My Submitted Claims ({filteredSubmitted.length})
        </h2>

        {filteredSubmitted.length === 0 ? (
          <p className="text-sm text-slate-500">
            {statusFilter === 'All'
              ? 'You have not submitted any ownership claims yet.'
              : `No submitted claims with status "${statusFilter}".`}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredSubmitted.map((c) => (
              <div key={c.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-800">{c.claim_code}</span>
                    <span>·</span>
                    <span>{c.item_code}</span>
                    <span>·</span>
                    <StatusIndicator status={c.status} />
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/items/${c.item_type}/${c.item_id}`)}
                    className="font-semibold text-sm text-[#0F172A] hover:text-[#0D9488] mt-1 cursor-pointer"
                  >
                    {c.item_name}
                  </button>
                  <div className="text-xs text-slate-600 mt-1">Submitted proof: {c.verification_details}</div>
                  {c.review_notes && <div className="text-xs text-slate-500 mt-0.5">Review note: {c.review_notes}</div>}
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(`/items/${c.item_type}/${c.item_id}`)}
                  className="text-xs font-semibold text-[#0F172A] hover:text-[#0D9488] shrink-0 cursor-pointer"
                >
                  View Item
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function MessagesPage() {
  const { user, refreshMe } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const loadConversations = useCallback(async () => {
    try {
      const list = await getConversations();
      setConversations(list);
      if (list.length > 0 && activeId === null) {
        setActiveId(list[0].id);
      }
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeId]);

  const loadMessages = useCallback(
    async (convId: string) => {
      try {
        const list = await getConversationMessages(convId);
        setMessages(list);
        void refreshMe();
      } catch (err) {
        setError(friendlyErrorMessage(err));
      }
    },
    [refreshMe]
  );

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (activeId !== null) {
      void loadMessages(activeId);
    }
  }, [activeId, loadMessages]);

  const handleRealtimeMessage = useCallback(() => {
    if (activeId) {
      void loadMessages(activeId);
      void loadConversations();
    }
  }, [activeId, loadMessages, loadConversations]);

  useRealtimeMessages(activeId, handleRealtimeMessage);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !reply.trim()) return;
    setSending(true);
    setError('');
    try {
      await sendConversationMessage(activeId, reply);
      setReply('');
      await loadMessages(activeId);
      await loadConversations();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const activeConv = conversations.find((c) => c.id === activeId);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F172A]">Messages</h1>
        <p className="text-sm text-slate-600 mt-1">
          Real-time platform messaging to coordinate verification and safe campus collection without exposing personal contact details.
        </p>
      </div>

      <ErrorBanner message={error} />

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[480px]">
        <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 divide-y divide-slate-100">
          {loading ? (
            <div className="p-4 text-xs text-slate-500">Loading conversations...</div>
          ) : conversations.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              <MessageSquare className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              No conversations yet. Open an item page and click &ldquo;Contact Poster Safely&rdquo; to start.
            </div>
          ) : (
            conversations.map((conv) => {
              const isSelected = conv.id === activeId;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setActiveId(conv.id)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">{conv.other_user_name}</span>
                    {conv.unread_count > 0 && (
                      <span className="font-mono tabular-nums text-xs font-bold text-[#0D9488]">
                        {conv.unread_count} new
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-medium text-slate-700 truncate mt-0.5">{conv.subject}</div>
                  {conv.last_message && <div className="text-xs text-slate-500 truncate mt-1">{conv.last_message}</div>}
                </button>
              );
            })
          )}
        </div>

        <div className="md:col-span-8 flex flex-col">
          {activeConv ? (
            <>
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
                <div className="text-sm font-semibold text-slate-900">{activeConv.subject}</div>
                <div className="text-xs text-slate-500">
                  With {activeConv.other_user_name} ({activeConv.other_user_role})
                </div>
              </div>

              <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[360px]">
                {messages.map((m) => {
                  const mine = m.sender_id === user?.id;
                  return (
                    <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-[80%] px-4 py-2.5 rounded-xl text-sm ${
                          mine ? 'bg-[#0F172A] text-white' : 'bg-slate-100 text-slate-900'
                        }`}
                      >
                        {m.body}
                      </div>
                      <span className="text-[11px] text-slate-400 mt-1 tabular-nums">
                        {m.sender_name} · {formatDateTime(m.created_at)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleSend} className="p-4 border-t border-slate-200 flex items-center gap-2">
                <input
                  type="text"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write a message to arrange safe pickup..."
                  className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  disabled={sending || !reply.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0D9488] text-white text-xs font-semibold rounded-lg hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
              Select a conversation to view message history.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function NotificationsPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { user, refreshMe } = useAuth();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const list = await getNotifications(user.id);
      setItems(list);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useRealtimeNotifications(user?.id, loadNotifications);

  const markRead = async (id?: string) => {
    if (!user) return;
    await markNotificationRead(user.id, id);
    await loadNotifications();
    void refreshMe();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">Notifications</h1>
          <p className="text-sm text-slate-600 mt-1">
            Real-time alerts for possible matches, new messages, claim reviews, and completed recoveries.
          </p>
        </div>
        {items.some((n) => !n.is_read) && (
          <button
            type="button"
            onClick={() => markRead()}
            className="px-3.5 py-2 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Mark All Read
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading notifications...</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            <Bell className="w-6 h-6 text-slate-400 mx-auto mb-2" />
            You have no notifications yet.
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                !n.is_read ? 'bg-teal-50/40' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                  {!n.is_read && <span className="text-xs font-semibold text-[#0D9488]">Unread</span>}
                </div>
                <p className="text-sm text-slate-600">{n.body}</p>
                <div className="text-xs text-slate-400 tabular-nums">{formatDateTime(n.created_at)}</div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {n.link_path && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!n.is_read) await markRead(n.id);
                      onNavigate(n.link_path!);
                    }}
                    className="px-3 py-1.5 bg-[#0F172A] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Open
                  </button>
                )}
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="px-3 py-1.5 border border-slate-300 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function ProfilePage() {
  const { user, refreshMe } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [institution, setInstitution] = useState(user?.institution_name || '');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    setError('');
    setSaving(true);
    try {
      await updateOwnProfile({
        fullName,
        mobile,
        institutionName: institution,
      });
      setNotice('Profile settings saved to Supabase.');
      await refreshMe();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[640px] space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F172A]">Profile Settings</h1>
        <p className="text-sm text-slate-600 mt-1">
          Role: <span className="font-semibold text-slate-900">{user?.role_name}</span> · Email:{' '}
          <span className="font-mono text-xs">{user?.email}</span>
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        {notice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{notice}</div>
        )}
        <ErrorBanner message={error} />

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mobile Number</label>
          <input
            type="tel"
            required
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Community / Institution Name</label>
          <input
            type="text"
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 bg-[#0F172A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}
