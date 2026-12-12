import { ItemSummary, MatchCandidate } from '../types.ts';

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'near',
  'from',
  'that',
  'this',
  'lost',
  'found',
  'item',
  'my',
  'in',
  'on',
  'at',
  'to',
  'of',
  'a',
  'an',
  'is',
  'was',
]);

function tokenize(text?: string | null): string[] {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

export interface MatchSource {
  item_type: 'lost' | 'found';
  category_id: string;
  item_name: string;
  description: string;
  item_location: string;
  item_date: string;
}

export function computeMatches(source: MatchSource, candidates: ItemSummary[]): MatchCandidate[] {
  const srcNameTokens = new Set(tokenize(source.item_name));
  const srcDescTokens = new Set(tokenize(`${source.item_name} ${source.description}`));
  const srcLocTokens = new Set(tokenize(source.item_location));
  const srcDate = new Date(source.item_date).getTime();

  const results: MatchCandidate[] = [];

  for (const cand of candidates) {
    let score = 0;
    const reasons: string[] = [];

    if (cand.category_id === source.category_id) {
      score += 35;
      reasons.push('Same category');
    }

    const candNameTokens = tokenize(cand.item_name);
    const nameHits = candNameTokens.filter((t) => srcNameTokens.has(t));
    if (nameHits.length > 0) {
      score += Math.min(30, nameHits.length * 12);
      reasons.push(`Title match (${nameHits.slice(0, 2).join(', ')})`);
    }

    const candDescTokens = new Set(tokenize(`${cand.item_name} ${cand.description}`));
    let keywordHits = 0;
    for (const token of srcDescTokens) {
      if (candDescTokens.has(token)) keywordHits++;
    }
    if (keywordHits > 0) {
      score += Math.min(20, keywordHits * 5);
      reasons.push(`${keywordHits} shared keyword${keywordHits > 1 ? 's' : ''}`);
    }

    const candLocTokens = tokenize(cand.item_location);
    const locHits = candLocTokens.filter((t) => srcLocTokens.has(t));
    if (locHits.length > 0) {
      score += Math.min(15, locHits.length * 8);
      reasons.push('Similar location');
    }

    const candDate = new Date(cand.item_date).getTime();
    if (!Number.isNaN(srcDate) && !Number.isNaN(candDate)) {
      const diffDays = Math.abs(srcDate - candDate) / (1000 * 60 * 60 * 24);
      if (diffDays <= 2) {
        score += 10;
        reasons.push('Within 2 days');
      } else if (diffDays <= 7) {
        score += 5;
        reasons.push('Within 7 days');
      }
    }

    const capped = Math.min(98, score);
    if (capped >= 35 && reasons.length >= 1) {
      results.push({
        item_type: cand.item_type,
        id: cand.id,
        item_code: cand.item_code,
        item_name: cand.item_name,
        category_id: cand.category_id,
        category_name: cand.category_name,
        location: cand.item_location,
        date: cand.item_date,
        status: cand.status,
        photo_url: cand.photo_url,
        match_percentage: capped,
        reasons,
      });
    }
  }

  return results.sort((a, b) => b.match_percentage - a.match_percentage).slice(0, 6);
}
