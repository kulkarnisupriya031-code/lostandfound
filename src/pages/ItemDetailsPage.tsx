import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, MessageSquare, Package, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ErrorBanner } from '../components/FeedbackStates.tsx';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { completeRecovery, submitClaim } from '../services/claimsService.ts';
import { deleteOwnItem, getItemDetail, updateFoundItem, updateLostItem } from '../services/itemsService.ts';
import { startItemConversation } from '../services/messagingService.ts';
import { ItemDetail, ItemImageRecord, MatchCandidate, RecoveryRecord } from '../types.ts';
import { formatDateTime, friendlyErrorMessage } from '../utils/format.ts';

export function ItemDetailsPage({
  type,
  id,
  onNavigate,
}: {
  type: 'lost' | 'found';
  id: string;
  onNavigate: (path: string) => void;
}) {
  const { user, refreshMe } = useAuth();
  const [data, setData] = useState<{
    item: ItemDetail;
    images: ItemImageRecord[];
    matches: MatchCandidate[];
    claimsCount: number;
    myClaim: { id: string; claim_code: string; status: string; created_at: string } | null;
    recoveryRecord: RecoveryRecord | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showClaimForm, setShowClaimForm] = useState(false);
  const [verificationDetails, setVerificationDetails] = useState('');
  const [proofNotes, setProofNotes] = useState('');
  const [claimMsg, setClaimMsg] = useState('');
  const [claimErr, setClaimErr] = useState('');
  const [submittingClaim, setSubmittingClaim] = useState(false);

  const [showMsgForm, setShowMsgForm] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [msgErr, setMsgErr] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const [statusUpdate, setStatusUpdate] = useState('');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadItem = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getItemDetail(type, id, user);
      setData(res);
      setStatusUpdate(res.item.status);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [type, id, user]);

  useEffect(() => {
    void loadItem();
  }, [loadItem]);

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimErr('');
    setClaimMsg('');
    setSubmittingClaim(true);
    try {
      const claim = await submitClaim({
        itemType: type,
        itemId: id,
        verificationDetails,
        proofNotes,
      });
      setClaimMsg(`Claim ${claim.claim_code} submitted for verification.`);
      setShowClaimForm(false);
      void refreshMe();
      void loadItem();
    } catch (err) {
      setClaimErr(friendlyErrorMessage(err));
    } finally {
      setSubmittingClaim(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsgErr('');
    setSendingMsg(true);
    try {
      await startItemConversation(type, id, messageText);
      void refreshMe();
      onNavigate('/messages');
    } catch (err) {
      setMsgErr(friendlyErrorMessage(err));
    } finally {
      setSendingMsg(false);
    }
  };

  const handleUpdateStatus = async () => {
    setStatusNotice('');
    try {
      if (type === 'found') {
        await updateFoundItem(id, { status: statusUpdate });
      } else {
        await updateLostItem(id, { status: statusUpdate });
      }
      setStatusNotice(`Status updated to ${statusUpdate}.`);
      void loadItem();
    } catch (err) {
      setStatusNotice(friendlyErrorMessage(err));
    }
  };

  const handleCompleteRecovery = async () => {
    setStatusNotice('');
    try {
      await completeRecovery({
        itemType: type,
        itemId: id,
        handoverNotes: handoverNotes || 'Verified and handed over.',
      });
      setStatusNotice('Item marked recovered and handover record saved.');
      void loadItem();
    } catch (err) {
      setStatusNotice(friendlyErrorMessage(err));
    }
  };

  const handleDeleteListing = async () => {
    setDeleting(true);
    setStatusNotice('');
    try {
      await deleteOwnItem(type, id);
      onNavigate(type === 'lost' ? '/browse-lost' : '/browse-found');
    } catch (err) {
      setStatusNotice(friendlyErrorMessage(err));
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10">
        <div className="h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10">
        <ErrorBanner message={error || 'Item not found.'} />
      </div>
    );
  }

  const { item, images, matches, claimsCount, myClaim, recoveryRecord } = data;
  const isClosed = item.status === 'Recovered' || item.status === 'Returned' || item.status === 'Closed';

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <button
        type="button"
        onClick={() => onNavigate(type === 'lost' ? '/browse-lost' : '/browse-found')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0F172A] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to {type === 'lost' ? 'Lost Items' : 'Found Items'}</span>
      </button>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-5 bg-slate-100 border-b lg:border-b-0 lg:border-r border-slate-200">
          {images.length > 0 ? (
            <img
              src={images[0].public_url}
              alt={item.item_name}
              referrerPolicy="no-referrer"
              className="w-full h-full min-h-[280px] max-h-[420px] object-cover"
            />
          ) : (
            <div className="w-full h-full min-h-[280px] flex flex-col items-center justify-center p-8 text-slate-500">
              <Package className="w-10 h-10 mb-2 text-slate-400" />
              <span className="text-sm font-medium">{item.category_name}</span>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-mono font-semibold text-slate-700">{item.item_code}</span>
                <span aria-hidden="true">·</span>
                <span>{type === 'lost' ? 'Lost Report' : 'Found Report'}</span>
              </div>
              <StatusIndicator status={item.status} />
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] mb-3">{item.item_name}</h1>

            <div className="grid grid-cols-2 gap-y-3 gap-x-6 py-4 border-y border-slate-100 text-sm mb-4">
              <div>
                <div className="text-xs text-slate-500">Category</div>
                <div className="font-medium text-slate-900">{item.category_name}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{type === 'lost' ? 'Lost Date' : 'Found Date'}</div>
                <div className="font-medium text-slate-900 tabular-nums">{item.item_date}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{type === 'lost' ? 'Lost Location' : 'Found Location'}</div>
                <div className="font-medium text-slate-900">{item.item_location}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Reported By</div>
                <div className="font-medium text-slate-900">
                  {item.reporter_name} ({item.reporter_role})
                </div>
              </div>
              {type === 'found' && item.storage_location && (
                <div className="col-span-2">
                  <div className="text-xs text-slate-500">Current Storage / Custody Location</div>
                  <div className="font-medium text-[#0D9488]">{item.storage_location}</div>
                </div>
              )}
            </div>

            <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
              <p>{item.description}</p>
              {item.identifying_details && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Verification Details: </span>
                  {item.identifying_details}
                </div>
              )}
              {item.private_verification_notes && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Private Verification Notes: </span>
                  {item.private_verification_notes}
                </div>
              )}
              {item.additional_notes && <p className="text-xs text-slate-500">Note: {item.additional_notes}</p>}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            {claimMsg && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{claimMsg}</span>
              </div>
            )}

            {recoveryRecord && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                <div className="font-semibold">
                  Handover Completed ({formatDateTime(recoveryRecord.recovered_at)})
                </div>
                <div>
                  Handled by {recoveryRecord.handover_by_name}
                  {recoveryRecord.owner_name ? ` · Owner: ${recoveryRecord.owner_name}` : ''}
                </div>
                {recoveryRecord.handover_notes && <div className="mt-1">{recoveryRecord.handover_notes}</div>}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              {!isClosed && !item.is_owner && (
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      onNavigate('/login');
                      return;
                    }
                    setShowClaimForm(!showClaimForm);
                    setShowMsgForm(false);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0D9488] text-white text-xs font-semibold rounded-lg hover:bg-teal-700 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{myClaim ? `Claim ${myClaim.status} (${myClaim.claim_code})` : 'Submit Ownership Claim'}</span>
                </button>
              )}

              {!item.is_owner && (
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      onNavigate('/login');
                      return;
                    }
                    setShowMsgForm(!showMsgForm);
                    setShowClaimForm(false);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F172A] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Contact Poster Safely</span>
                </button>
              )}

              {user && (
                <span className="text-xs text-slate-500 tabular-nums">
                  {claimsCount} claim{claimsCount === 1 ? '' : 's'} submitted
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {showClaimForm && (
        <form onSubmit={handleClaimSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">Submit Ownership Verification Claim</h2>
          <p className="text-xs text-slate-600">
            Provide specific identifying details that only the rightful owner would know (stickers, exact contents,
            last 4 digits, USN, or unique marks). Claims are reviewed before handover.
          </p>
          <ErrorBanner message={claimErr} />

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Identifying Details *</label>
            <textarea
              rows={3}
              required
              value={verificationDetails}
              onChange={(e) => setVerificationDetails(e.target.value)}
              placeholder="Describe specific marks, contents, serial info, or exact time misplaced..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Proof / Collection Notes (Optional)</label>
            <input
              type="text"
              value={proofNotes}
              onChange={(e) => setProofNotes(e.target.value)}
              placeholder="e.g., I can show my College ID card or purchase receipt at pickup."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={submittingClaim}
              className="px-5 py-2.5 bg-[#0D9488] text-white text-xs font-semibold rounded-lg hover:bg-teal-700 cursor-pointer"
            >
              {submittingClaim ? 'Submitting...' : 'Submit Claim for Review'}
            </button>
            <button
              type="button"
              onClick={() => setShowClaimForm(false)}
              className="px-4 py-2.5 text-xs font-semibold text-slate-600 border border-slate-300 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {showMsgForm && (
        <form onSubmit={handleSendMessage} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">Send Secure Message</h2>
          <p className="text-xs text-slate-600">
            Messages are exchanged inside the platform without sharing personal phone numbers or emails.
          </p>
          <ErrorBanner message={msgErr} />

          <textarea
            rows={3}
            required
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="Write a message to ask about pickup counter or share verification details..."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
          />
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={sendingMsg}
              className="px-5 py-2.5 bg-[#0F172A] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              {sendingMsg ? 'Sending...' : 'Send Message'}
            </button>
            <button
              type="button"
              onClick={() => setShowMsgForm(false)}
              className="px-4 py-2.5 text-xs font-semibold text-slate-600 border border-slate-300 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {item.can_manage && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">Manage Listing Status &amp; Handover</h2>
          {statusNotice && (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800">
              {statusNotice}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700">Update Item Status</label>
              <div className="flex items-center gap-2">
                <select
                  value={statusUpdate}
                  onChange={(e) => setStatusUpdate(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {(type === 'found'
                    ? ['Available', 'Claim Pending', 'Verified', 'Returned', 'Unclaimed']
                    : ['Active', 'Possible Match', 'Recovered', 'Closed']
                  ).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleUpdateStatus}
                  className="px-4 py-2 bg-[#0F172A] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  Save Status
                </button>
              </div>
            </div>

            {!isClosed && (
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-slate-700">Record Completed Handover</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={handoverNotes}
                    onChange={(e) => setHandoverNotes(e.target.value)}
                    placeholder="Handover note (e.g. Verified student ID at desk)"
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={handleCompleteRecovery}
                    className="px-4 py-2 bg-[#0D9488] text-white text-xs font-semibold rounded-lg hover:bg-teal-700 whitespace-nowrap cursor-pointer"
                  >
                    Mark Recovered
                  </button>
                </div>
              </div>
            )}
          </div>

          {(item.is_owner || user?.role_key === 'administrator') && (
            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Posted by mistake or duplicate listing? Remove this report permanently.
              </span>
              {confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDeleteListing}
                    className="px-3.5 py-1.5 bg-rose-600 text-white text-xs font-semibold rounded-lg hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                  >
                    {deleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-1.5 border border-slate-300 text-xs font-semibold text-slate-600 rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-rose-300 text-rose-700 text-xs font-semibold rounded-lg hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Listing</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">Automatic Possible Matches</h2>
          <p className="text-xs text-slate-600 mt-1">
            Calculated from item name, category, description keywords, location, and date proximity. Match indicators
            are suggestions only and do not confirm ownership.
          </p>
        </div>

        {matches.length === 0 ? (
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-600">
            No active opposite-type matches detected yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {matches.map((m) => (
              <div key={`${m.item_type}-${m.id}`} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm text-slate-900">{m.item_name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    <span className="font-mono">{m.item_code}</span> · {m.category_name} · {m.location} · {m.date}
                  </div>
                  <div className="text-xs text-slate-600 mt-1">Matching signals: {m.reasons.join(' · ')}</div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#0D9488]">
                    {m.match_percentage}% indicator
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/items/${m.item_type}/${m.id}`)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    <span>Inspect Item</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
