import { ClaimRecord } from '../types.ts';
import { requireSupabase } from './supabaseClient.ts';

export async function submitClaim(input: {
  itemType: 'lost' | 'found';
  itemId: string;
  verificationDetails: string;
  proofNotes?: string;
}): Promise<ClaimRecord> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('submit_claim', {
    p_item_type: input.itemType,
    p_item_id: input.itemId,
    p_verification_details: input.verificationDetails,
    p_proof_notes: input.proofNotes || null,
  });
  if (error) throw new Error(error.message);
  return data as ClaimRecord;
}

export async function getAuthorizedClaims(): Promise<ClaimRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_authorized_claims');
  if (error) throw new Error(error.message);
  return (data || []) as ClaimRecord[];
}

export async function reviewClaim(
  claimId: string,
  decision: 'Under Review' | 'Approved' | 'Rejected',
  reviewNotes?: string
): Promise<ClaimRecord> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('review_claim', {
    p_claim_id: claimId,
    p_decision: decision,
    p_review_notes: reviewNotes || null,
  });
  if (error) throw new Error(error.message);
  return data as ClaimRecord;
}

export async function completeRecovery(input: {
  itemType: 'lost' | 'found';
  itemId: string;
  claimId?: string | null;
  handoverNotes?: string;
}): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('complete_recovery', {
    p_item_type: input.itemType,
    p_item_id: input.itemId,
    p_claim_id: input.claimId || null,
    p_handover_notes: input.handoverNotes || null,
  });
  if (error) throw new Error(error.message);
}
