export function StatCard({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string | number;
  accent?: boolean;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
      <div className="text-xs text-slate-500">{label}</div>
      <div
        className={`font-display text-2xl font-bold tabular-nums mt-1 ${
          accent ? 'text-[#0D9488]' : 'text-[#0F172A]'
        }`}
      >
        {value}
      </div>
    </div>
  );
}
