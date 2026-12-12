import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  FileText,
  Gem,
  IdCard,
  KeyRound,
  Laptop,
  Package,
  Shirt,
  Smartphone,
  Wallet,
  Watch,
} from 'lucide-react';
import { ItemSummary } from '../types.ts';
import { StatusIndicator } from './StatusIndicator.tsx';

export { StatusIndicator };

export function CategoryIcon({ name, className = 'w-5 h-5' }: { name?: string; className?: string }) {
  switch (name) {
    case 'Smartphone':
      return <Smartphone className={className} />;
    case 'Wallet':
      return <Wallet className={className} />;
    case 'IdCard':
      return <IdCard className={className} />;
    case 'BookOpen':
      return <BookOpen className={className} />;
    case 'Briefcase':
      return <Briefcase className={className} />;
    case 'KeyRound':
      return <KeyRound className={className} />;
    case 'Watch':
      return <Watch className={className} />;
    case 'Laptop':
      return <Laptop className={className} />;
    case 'Shirt':
      return <Shirt className={className} />;
    case 'FileText':
      return <FileText className={className} />;
    case 'Gem':
      return <Gem className={className} />;
    default:
      return <Package className={className} />;
  }
}

export function ItemCard({
  item,
  onNavigate,
}: {
  item: ItemSummary;
  onNavigate: (path: string) => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-colors hover:border-slate-300">
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden border-b border-slate-100">
        {item.photo_url && !imgFailed ? (
          <img
            src={item.photo_url}
            alt={item.item_name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-slate-100 to-slate-200/70 text-slate-500">
            <Package className="w-8 h-8 mb-2 text-slate-400" />
            <span className="text-xs font-medium text-center text-slate-600 line-clamp-2">{item.category_name}</span>
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between gap-3 text-xs text-slate-500 mb-2">
            <span className="font-mono tabular-nums text-slate-600">{item.item_code}</span>
            <StatusIndicator status={item.status} />
          </div>

          <h3 className="font-display font-semibold text-base text-slate-900 leading-snug mb-1.5 line-clamp-1">
            {item.item_name}
          </h3>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mb-3">
            <span>{item.item_type === 'lost' ? 'Lost Item' : 'Found Item'}</span>
            <span aria-hidden="true">·</span>
            <span>{item.category_name}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{item.item_date}</span>
          </div>

          <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">{item.description}</p>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500 truncate">{item.item_location}</span>
          <button
            type="button"
            onClick={() => onNavigate(`/items/${item.item_type}/${item.id}`)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] hover:text-[#0D9488] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>View Details</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
