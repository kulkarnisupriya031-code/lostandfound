import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ErrorBanner } from '../components/FeedbackStates.tsx';
import { createFoundItem, createLostItem } from '../services/itemsService.ts';
import { MatchCandidate } from '../types.ts';
import { friendlyErrorMessage } from '../utils/format.ts';

function AuthGate({ title, onNavigate }: { title: string; onNavigate: (path: string) => void }) {
  return (
    <div className="max-w-[640px] mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
        <div className="w-11 h-11 rounded-xl bg-slate-100 text-[#0F172A] flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <h1 className="font-display text-2xl font-bold text-[#0F172A]">{title}</h1>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Please sign in or register an account first so your report receives a tracked ID, match alerts,
          and secure ownership messages.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="px-5 py-2.5 bg-[#0F172A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/register')}
            className="px-5 py-2.5 bg-[#0D9488] text-white text-sm font-semibold rounded-lg hover:bg-teal-700 cursor-pointer"
          >
            Register Account
          </button>
        </div>
      </div>
    </div>
  );
}

export function ReportLostPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { user, meta, refreshMeta } = useAuth();
  const [itemName, setItemName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [lostDate, setLostDate] = useState(new Date().toISOString().slice(0, 10));
  const [lostLocation, setLostLocation] = useState('');
  const [identifyingDetails, setIdentifyingDetails] = useState('');
  const [contactPreference, setContactPreference] = useState('Platform Messages');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<{ id: string; item_code: string; matches: MatchCandidate[] } | null>(
    null
  );

  useEffect(() => {
    if (!categoryId && meta.categories.length > 0) {
      setCategoryId(meta.categories[0].id);
    }
  }, [meta.categories, categoryId]);

  if (!user) {
    return <AuthGate title="Sign in to Report a Lost Item" onNavigate={onNavigate} />;
  }

  const handlePhotoChange = (file: File | null) => {
    setPhoto(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId) {
      setError('Please select a category.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await createLostItem(
        user.id,
        {
          item_name: itemName,
          category_id: categoryId,
          description,
          lost_date: lostDate,
          lost_location: lostLocation,
          identifying_details: identifyingDetails,
          contact_preference: contactPreference,
          additional_notes: additionalNotes,
        },
        photo
      );
      setSubmitted(res);
      void refreshMeta();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-[760px] mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
          <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span>Lost Item Report Recorded in Supabase</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">
            Tracking ID: <span className="font-mono">{submitted.item_code}</span>
          </h1>
          <p className="text-sm text-slate-600">
            Your report is now active in the Browse Lost Items directory and linked to your dashboard.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate(`/items/lost/${submitted.id}`)}
              className="px-4 py-2.5 bg-[#0F172A] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              View Item Page
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/browse-lost')}
              className="px-4 py-2.5 border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Browse Lost Items
            </button>
          </div>
        </div>

        {submitted.matches.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                Automatic Possible Found Matches
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                These active found records share similar details. Matches require verification before handover.
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {submitted.matches.map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{m.item_name}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {m.item_code} · {m.location} · {m.date} · {m.reasons.join(', ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#0D9488]">
                      {m.match_percentage}% match
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/items/${m.item_type}/${m.id}`)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F172A] hover:text-[#0D9488] cursor-pointer"
                    >
                      <span>Review</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-[780px] mx-auto px-4 sm:px-6 py-10">
      <div className="mb-6">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">Report a Lost Item</h1>
        <p className="text-sm text-slate-600 mt-1">
          Provide accurate details so finders, security guards, and automatic matching can identify your belonging.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        <ErrorBanner message={error} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Item Name *</label>
            <input
              type="text"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g., Black Casio Scientific Calculator"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Item Category *</label>
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {meta.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Detailed Description *</label>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe color, brand, size, and general appearance..."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Lost Date *</label>
            <input
              type="date"
              required
              value={lostDate}
              onChange={(e) => setLostDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Approximate Lost Location *</label>
            <input
              type="text"
              required
              value={lostLocation}
              onChange={(e) => setLostLocation(e.target.value)}
              placeholder="e.g., Central Library 2nd Floor, CSE Block"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Additional Identifying Details (kept private for sensitive categories)
          </label>
          <textarea
            rows={2}
            value={identifyingDetails}
            onChange={(e) => setIdentifyingDetails(e.target.value)}
            placeholder="Unique scratches, stickers, lockscreen image, engraved initials, or contents..."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Contact Preference</label>
            <select
              value={contactPreference}
              onChange={(e) => setContactPreference(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Platform Messages">Platform Messages (Recommended)</option>
              <option value="Security Desk Handover">Campus Security Desk Handover</option>
              <option value="Library Desk Handover">Central Library Desk Handover</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Item Photograph (JPG/PNG/WebP, max 5MB)
            </label>
            <label className="flex items-center gap-2 px-3.5 py-2.5 text-sm border border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-[#0D9488]">
              <Upload className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="truncate text-slate-600">{photo ? photo.name : 'Choose image file...'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => handlePhotoChange(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {previewUrl && (
          <div className="w-48 aspect-[4/3] rounded-lg overflow-hidden border border-slate-200">
            <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Additional Notes</label>
          <input
            type="text"
            value={additionalNotes}
            onChange={(e) => setAdditionalNotes(e.target.value)}
            placeholder="Any helpful time window or class schedule note..."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/browse-lost')}
            className="px-4 py-2.5 text-sm font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 bg-[#0F172A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Submitting Report...' : 'Submit Lost Item Report'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function ReportFoundPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { user, meta, refreshMeta } = useAuth();
  const [itemName, setItemName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [foundDate, setFoundDate] = useState(new Date().toISOString().slice(0, 10));
  const [foundLocation, setFoundLocation] = useState('');
  const [storageLocation, setStorageLocation] = useState('');
  const [finderName, setFinderName] = useState(user?.full_name || '');
  const [contactPreference, setContactPreference] = useState('Platform Messages');
  const [privateNotes, setPrivateNotes] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<{ id: string; item_code: string; matches: MatchCandidate[] } | null>(
    null
  );

  useEffect(() => {
    if (!categoryId && meta.categories.length > 0) {
      setCategoryId(meta.categories[0].id);
    }
  }, [meta.categories, categoryId]);

  useEffect(() => {
    if (user?.full_name && !finderName) {
      setFinderName(user.full_name);
    }
  }, [user?.full_name, finderName]);

  if (!user) {
    return <AuthGate title="Sign in to Report a Found Item" onNavigate={onNavigate} />;
  }

  const handlePhotoChange = (file: File | null) => {
    setPhoto(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId) {
      setError('Please select a category.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await createFoundItem(
        user.id,
        {
          item_name: itemName,
          category_id: categoryId,
          description,
          found_date: foundDate,
          found_location: foundLocation,
          storage_location: storageLocation,
          finder_name: finderName,
          contact_preference: contactPreference,
          private_verification_notes: privateNotes,
        },
        photo
      );
      setSubmitted(res);
      void refreshMeta();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-[760px] mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
          <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span>Found Item Logged in Supabase</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">
            Found Item ID: <span className="font-mono">{submitted.item_code}</span>
          </h1>
          <p className="text-sm text-slate-600">
            Thank you for helping return a lost belonging. The listing is live in Browse Found Items.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate(`/items/found/${submitted.id}`)}
              className="px-4 py-2.5 bg-[#0F172A] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              View Found Listing
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/browse-found')}
              className="px-4 py-2.5 border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Browse Found Items
            </button>
          </div>
        </div>

        {submitted.matches.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                Possible Matching Lost Reports
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                These active lost item reports match your submission criteria. Verify ownership before handing over the item.
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {submitted.matches.map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{m.item_name}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {m.item_code} · {m.location} · {m.date} · {m.reasons.join(', ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#0D9488]">
                      {m.match_percentage}% match
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/items/${m.item_type}/${m.id}`)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F172A] hover:text-[#0D9488] cursor-pointer"
                    >
                      <span>Review</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-[780px] mx-auto px-4 sm:px-6 py-10">
      <div className="mb-6">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">Report a Found Item</h1>
        <p className="text-sm text-slate-600 mt-1">
          For sensitive items such as ID cards, wallets, and mobile phones, keep confidential numbers in private verification notes rather than the public description.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        <ErrorBanner message={error} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Item Name *</label>
            <input
              type="text"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g., Brown Leather Wallet"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Item Category *</label>
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {meta.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Public Item Description *</label>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="General outward appearance without exposing private card numbers or serials..."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Found Date *</label>
            <input
              type="date"
              required
              value={foundDate}
              onChange={(e) => setFoundDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Found Location *</label>
            <input
              type="text"
              required
              value={foundLocation}
              onChange={(e) => setFoundLocation(e.target.value)}
              placeholder="e.g., Main Auditorium Courtyard"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Current Storage Location *</label>
            <input
              type="text"
              required
              value={storageLocation}
              onChange={(e) => setStorageLocation(e.target.value)}
              placeholder="e.g., Main Gate Security Office, Locker 02"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Finder Name / Desk *</label>
            <input
              type="text"
              required
              value={finderName}
              onChange={(e) => setFinderName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Private Verification Notes (hidden from public listings)
          </label>
          <textarea
            rows={2}
            value={privateNotes}
            onChange={(e) => setPrivateNotes(e.target.value)}
            placeholder="Name on ID card, sticker inside wallet, wallpaper detail for verifying claims..."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Contact Preference</label>
            <select
              value={contactPreference}
              onChange={(e) => setContactPreference(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Platform Messages">Platform Messages</option>
              <option value="Security Desk Verification">Security Desk Verification</option>
              <option value="Library Desk Verification">Library Desk Verification</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Item Photograph (JPG/PNG/WebP, max 5MB)
            </label>
            <label className="flex items-center gap-2 px-3.5 py-2.5 text-sm border border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-[#0D9488]">
              <Upload className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="truncate text-slate-600">{photo ? photo.name : 'Choose image file...'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => handlePhotoChange(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {previewUrl && (
          <div className="w-48 aspect-[4/3] rounded-lg overflow-hidden border border-slate-200">
            <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
          </div>
        )}

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/browse-found')}
            className="px-4 py-2.5 text-sm font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 bg-[#0D9488] text-white text-sm font-semibold rounded-lg hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Submitting Report...' : 'Submit Found Item Report'}
          </button>
        </div>
      </form>
    </div>
  );
}
