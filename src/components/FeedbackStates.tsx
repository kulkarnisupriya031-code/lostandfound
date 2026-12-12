import { AlertCircle, Database } from 'lucide-react';
import { isSupabaseConfigured } from '../services/supabaseClient.ts';

export function LoadingState({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
      ))}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-start gap-2.5">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  );
}

export function SupabaseSetupBanner() {
  if (isSupabaseConfigured) return null;
  return (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-950">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-start sm:items-center gap-2">
          <Database className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
          <span>
            <strong>Supabase connection pending:</strong> Add{' '}
            <code className="font-mono bg-amber-100 px-1 rounded">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-mono bg-amber-100 px-1 rounded">VITE_SUPABASE_ANON_KEY</code> in{' '}
            <code className="font-mono bg-amber-100 px-1 rounded">.env</code> and run the SQL migrations in{' '}
            <code className="font-mono bg-amber-100 px-1 rounded">supabase/migrations/</code>.
          </span>
        </div>
      </div>
    </div>
  );
}
