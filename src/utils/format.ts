export function formatDisplayDate(value?: string | null): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function friendlyErrorMessage(err: unknown, fallback = 'Operation could not be completed.'): string {
  if (!err) return fallback;
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('Invalid login credentials')) {
    return 'Incorrect email or password. Please verify your credentials and try again.';
  }
  if (msg.includes('Email not confirmed')) {
    return 'Please confirm your email address using the verification link sent to your inbox before signing in.';
  }
  if (msg.includes('User already registered')) {
    return 'An account with this email address already exists. Sign in or reset your password instead.';
  }
  return msg || fallback;
}
