import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { submitContactInquiry } from '../services/contactService.ts';
import { friendlyErrorMessage } from '../utils/format.ts';

export function AboutPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="bg-white border border-slate-200 rounded-xl p-8">
        <p className="text-xs font-medium text-[#0D9488] mb-2">About the Initiative</p>
        <h1 className="font-display text-3xl font-bold text-[#0F172A] mb-4">
          Community Lost and Found Information System
        </h1>
        <p className="text-base text-slate-600 leading-relaxed mb-4">
          Developed as an academic community project by Computer Science and Engineering students of
          Basaveshwar Engineering College, Bagalkote, this platform replaces fragmented notice boards,
          manual notebooks, and separate messaging groups with one structured, accountable recovery system.
        </p>
        <p className="text-base text-slate-600 leading-relaxed">
          Every report receives a unique tracking ID, automatic match comparisons, privacy-protected
          verification for sensitive belongings, and a permanent handover audit trail backed by Supabase PostgreSQL.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-[#0F172A] mb-3">Who the Platform Serves</h2>
          <ul className="space-y-2 text-sm text-slate-600">
            <li>· College students and faculty members reporting misplaced study materials or devices</li>
            <li>· Campus security guards managing gate custody and verified handovers</li>
            <li>· Library staff cataloging items left in reading halls and reference sections</li>
            <li>· Local shopkeepers and canteen operators holding items left behind by visitors</li>
            <li>· General community members and campus visitors</li>
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-[#0F172A] mb-3">Core Design Principles</h2>
          <ul className="space-y-2 text-sm text-slate-600">
            <li>· Never expose personal mobile numbers or email addresses in public listings</li>
            <li>· Mask sensitive identifiers on ID cards, wallets, documents, and mobile phones</li>
            <li>· Require explicit ownership verification before approving any claim</li>
            <li>· Enforce permissions in PostgreSQL Row Level Security and log administrative actions</li>
          </ul>
          <button
            type="button"
            onClick={() => onNavigate('/register')}
            className="mt-5 px-4 py-2 bg-[#0F172A] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Join the Community Platform
          </button>
        </div>
      </div>
    </div>
  );
}

export function HowItWorksPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const steps = [
    {
      title: '01. Create Your Role-Based Account',
      desc: 'Register as a Student, Teacher/Staff, Security Guard, Library Staff, Shopkeeper, or General User. Your dashboard automatically adapts to your responsibilities.',
    },
    {
      title: '02. Report Lost or Found Belongings',
      desc: 'Provide item name, category, description, date, location, optional photograph stored in Supabase Storage, and private identifying details. A unique code (LST- or FND-) is assigned immediately.',
    },
    {
      title: '03. Review Automatic Possible Matches',
      desc: 'Whenever a report is filed, the matching engine compares it against opposite-type active listings using name, category, description keywords, location, and date proximity.',
    },
    {
      title: '04. Submit Ownership Verification Claim',
      desc: 'If you recognize a found item, submit an ownership claim with private proof that only the real owner knows. The database prevents conflicting approved claims on the same item.',
    },
    {
      title: '05. Coordinate Safely & Complete Handover',
      desc: 'Communicate via real-time built-in platform messages without sharing private phone numbers publicly. Once verified, the custodian records the handover and marks the item Recovered or Returned.',
    },
  ];

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-[#0F172A] mb-3">How It Works</h1>
        <p className="text-base text-slate-600 max-w-2xl">
          From initial reporting to verified handover, every step is designed to return belongings safely to their rightful owners.
        </p>
      </div>

      <div className="space-y-4">
        {steps.map((s) => (
          <div key={s.title} className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-lg font-semibold text-[#0F172A] mb-2">{s.title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{s.desc}</p>
          </div>
        ))}
      </div>

      <div className="bg-[#0F172A] text-white rounded-xl p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-xl font-semibold mb-1">Ready to file or search a report?</h3>
          <p className="text-sm text-slate-300">Browse active campus listings or submit a new report right away.</p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('/browse-found')}
            className="px-4 py-2.5 bg-white text-[#0F172A] text-xs font-semibold rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            Browse Found Items
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/report-lost')}
            className="px-4 py-2.5 bg-[#0D9488] text-white text-xs font-semibold rounded-lg hover:bg-teal-700 cursor-pointer"
          >
            Report Lost Item
          </button>
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await submitContactInquiry({ name, email, subject, message });
      setSuccess('Your inquiry has been recorded. Our campus support team will review it.');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
      <div className="md:col-span-5 space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#0F172A] mb-3">Contact Us</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Reach the campus Lost and Found coordination desk or the CSE project team at Basaveshwar Engineering College, Bagalkote.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-sm text-slate-700">
          <div className="flex items-start gap-3">
            <MapPin className="w-4 h-4 text-[#0D9488] mt-1 shrink-0" />
            <div>
              <div className="font-semibold text-slate-900">Campus Security &amp; Coordination Desk</div>
              <div className="text-slate-600">Basaveshwar Engineering College, Vidyanagar, Bagalkote, Karnataka 587102</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="w-4 h-4 text-[#0D9488] mt-1 shrink-0" />
            <div>
              <div className="font-semibold text-slate-900">Academic Project Support</div>
              <div className="text-slate-600">Department of Computer Science and Engineering</div>
            </div>
          </div>
        </div>
      </div>

      <div className="md:col-span-7">
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">Send an Inquiry</h2>

          {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">{error}</div>}
          {success && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0D9488] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0D9488] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Subject</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0D9488] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Message</label>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0D9488] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 bg-[#0F172A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Sending...' : 'Submit Inquiry'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div className="flex items-center gap-2 text-[#0D9488] text-sm font-semibold">
          <ShieldCheck className="w-5 h-5" />
          <span>Data Protection &amp; Ownership Privacy</span>
        </div>
        <h1 className="font-display text-3xl font-bold text-[#0F172A]">Privacy Policy</h1>

        <div className="space-y-4 text-sm text-slate-600 leading-relaxed">
          <section>
            <h2 className="font-display text-base font-semibold text-[#0F172A] mb-1">
              1. Protection of Personal Contact Information
            </h2>
            <p>
              Registered email addresses and mobile numbers are stored in protected user profile tables under
              PostgreSQL Row Level Security and are never published on public item cards or detail pages.
              Communication occurs through authenticated platform message threads until authorized handover.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-[#0F172A] mb-1">
              2. Sensitive Item Redaction
            </h2>
            <p>
              Listings in sensitive categories—including Mobile Phones, Wallets, ID Cards, Documents, and
              Jewellery—automatically withhold private identifying marks and verification notes from public views. Only
              the reporter, authorized custodians, and administrators can review verification details.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-[#0F172A] mb-1">
              3. Account Security &amp; Audit Records
            </h2>
            <p>
              Authentication is managed by Supabase Auth, all tables enforce Row Level Security policies on the server,
              and administrative moderation actions are recorded in the audit ledger for institutional accountability.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
