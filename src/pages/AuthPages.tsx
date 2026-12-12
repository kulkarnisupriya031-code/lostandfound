import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Mail, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ErrorBanner } from '../components/FeedbackStates.tsx';
import {
  checkAdminExists,
  claimFirstAdministrator,
  sendPasswordReset,
  signInWithEmail,
  signUpWithEmail,
  updatePassword,
} from '../services/authService.ts';
import { supabase } from '../services/supabaseClient.ts';
import { RoleKey } from '../types.ts';
import { friendlyErrorMessage } from '../utils/format.ts';
import { getLandingRouteForRole, SELF_REGISTER_ROLES } from '../utils/roles.ts';

export function LoginPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { user, isConfigured, refreshMe, refreshMeta } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // First-run Administrator Claim state
  const [adminExists, setAdminExists] = useState<boolean>(true);
  const [showClaimAdmin, setShowClaimAdmin] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminMobile, setAdminMobile] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [claimError, setClaimError] = useState('');
  const [claimNotice, setClaimNotice] = useState('');
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    if (!isConfigured) return;
    checkAdminExists()
      .then(setAdminExists)
      .catch(() => setAdminExists(true));
  }, [isConfigured]);

  useEffect(() => {
    if (user && !submitting && !claiming && !showClaimAdmin) {
      onNavigate(getLandingRouteForRole(user.role_key));
    }
  }, [user, submitting, claiming, showClaimAdmin, onNavigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const profile = await signInWithEmail(email, password);
      await refreshMe();
      void refreshMeta();
      onNavigate(getLandingRouteForRole(profile.role_key));
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimError('');
    setClaimNotice('');
    setClaiming(true);
    try {
      const res = await claimFirstAdministrator({
        fullName: adminName,
        email: adminEmail,
        mobile: adminMobile,
        password: adminPassword,
      });
      if (res.requiresEmailConfirmation) {
        setClaimNotice(
          'Verification email sent. Confirm your email address, sign in, and click Claim Administrator again to finalize setup.'
        );
      } else {
        await refreshMe();
        void refreshMeta();
        onNavigate('/admin');
      }
    } catch (err) {
      setClaimError(friendlyErrorMessage(err));
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="max-w-[520px] mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-[#0F172A] mb-1">Member Sign In</h1>
        <p className="text-sm text-slate-600 mb-6">
          Sign in with your registered email and password to report belongings, manage claims, and access your role dashboard.
        </p>

        <ErrorBanner message={error} />

        <form onSubmit={handleLogin} className="space-y-4 mt-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@becbgk.edu"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0D9488] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0D9488] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="w-full py-2.5 bg-[#0F172A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-5 mt-5 border-t border-slate-100">
          <button
            type="button"
            onClick={() => onNavigate('/forgot-password')}
            className="text-[#0D9488] hover:underline cursor-pointer"
          >
            Forgot password?
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/register')}
            className="font-semibold text-slate-700 hover:text-[#0F172A] cursor-pointer"
          >
            Create a new account
          </button>
        </div>
      </div>

      {/* First-Run Administrator Bootstrap (never shown once an administrator exists) */}
      {isConfigured && !adminExists && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Shield className="w-5 h-5 text-[#0D9488] mt-0.5 shrink-0" />
              <div>
                <h2 className="font-display text-sm font-semibold text-[#0F172A]">
                  First-Run Administrator Setup
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  No Administrator exists in Supabase yet. Register or sign in to claim the initial Administrator role.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowClaimAdmin(!showClaimAdmin)}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              {showClaimAdmin ? 'Hide' : 'Setup Admin'}
            </button>
          </div>

          {showClaimAdmin && (
            <form onSubmit={handleClaimAdmin} className="mt-5 pt-5 border-t border-slate-200 space-y-3">
              <ErrorBanner message={claimError} />
              {claimNotice && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                  {claimNotice}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Administrator Name</label>
                <input
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    required
                    value={adminMobile}
                    onChange={(e) => setAdminMobile(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password (min 6 characters)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <button
                type="submit"
                disabled={claiming}
                className="w-full py-2.5 bg-[#0D9488] text-white text-xs font-semibold rounded-lg hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
              >
                {claiming ? 'Activating Administrator...' : 'Claim Initial Administrator Role'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

export function RegisterPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { user, isConfigured, refreshMe, refreshMeta } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [roleKey, setRoleKey] = useState<Exclude<RoleKey, 'administrator'>>('student');
  const [institutionName, setInstitutionName] = useState('Basaveshwar Engineering College, Bagalkote');
  const [error, setError] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user && !submitting) {
      onNavigate(getLandingRouteForRole(user.role_key));
    }
  }, [user, submitting, onNavigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await signUpWithEmail({
        fullName,
        email,
        mobile,
        password,
        roleKey,
        institutionName,
      });

      if (res.requiresEmailConfirmation) {
        setVerificationSent(true);
      } else if (res.user) {
        await refreshMe();
        void refreshMeta();
        onNavigate(getLandingRouteForRole(res.user.role_key));
      } else {
        onNavigate('/login');
      }
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (verificationSent) {
    return (
      <div className="max-w-[540px] mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <div className="w-11 h-11 rounded-xl bg-teal-50 text-[#0D9488] flex items-center justify-center mx-auto">
            <Mail className="w-5 h-5" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">Verify Your Email Address</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            A verification link has been sent to <span className="font-semibold text-slate-900">{email}</span>.
            Confirm your email address using that link, then sign in to access your role dashboard.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="px-5 py-2.5 bg-[#0F172A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Go to Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[600px] mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-[#0F172A] mb-1">Create Community Account</h1>
        <p className="text-sm text-slate-600 mb-6">
          Register with your campus or community role to submit reports, verify ownership claims, and track recoveries.
        </p>

        <ErrorBanner message={error} />

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mobile Number *</label>
              <input
                type="tel"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@becbgk.edu"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password *</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Confirm Password *</label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">User Role *</label>
              <select
                value={roleKey}
                onChange={(e) => setRoleKey(e.target.value as Exclude<RoleKey, 'administrator'>)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {SELF_REGISTER_ROLES.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Community or Institution Name
              </label>
              <input
                type="text"
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="w-full py-2.5 bg-[#0F172A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between text-sm">
          <span className="text-slate-600">Already registered?</span>
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="font-semibold text-[#0D9488] hover:underline cursor-pointer"
          >
            Sign in instead
          </button>
        </div>
      </div>
    </div>
  );
}

export function ForgotPasswordPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { isConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(() =>
    window.location.search.includes('mode=reset') || window.location.hash.includes('type=recovery')
  );
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updated, setUpdated] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryMode(true);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleSendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await updatePassword(newPassword);
      setUpdated(true);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[500px] mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2 text-[#0D9488]">
          <KeyRound className="w-5 h-5" />
          <span className="text-xs font-semibold">Account Recovery</span>
        </div>

        <h1 className="font-display text-2xl font-bold text-[#0F172A]">
          {recoveryMode ? 'Set a New Password' : 'Forgot Password'}
        </h1>

        <ErrorBanner message={error} />

        {recoveryMode ? (
          updated ? (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Your password has been updated successfully.</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="px-5 py-2.5 bg-[#0F172A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                Return to Sign In
              </button>
            </div>
          ) : (
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Confirm New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 bg-[#0D9488] text-white text-sm font-semibold rounded-lg hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          )
        ) : sent ? (
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Password reset instructions have been sent to {email}.</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="px-5 py-2.5 bg-[#0F172A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              Return to Sign In
            </button>
          </div>
        ) : (
          <form onSubmit={handleSendReset} className="space-y-4">
            <p className="text-sm text-slate-600 leading-relaxed">
              Enter your registered email address and Supabase Auth will send you a secure link to reset your password.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@becbgk.edu"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={submitting || !isConfigured}
                className="px-5 py-2.5 bg-[#0F172A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Sending Reset Link...' : 'Send Reset Link'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="px-4 py-2.5 border border-slate-300 text-sm font-semibold text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Back to Sign In
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
