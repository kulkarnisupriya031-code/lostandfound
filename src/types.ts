export type RoleKey =
  | 'general_user'
  | 'student'
  | 'teacher_staff'
  | 'security_guard'
  | 'library_staff'
  | 'shopkeeper'
  | 'administrator';

export interface UserRoleOption {
  id: string;
  role_key: RoleKey;
  role_name: string;
  description: string;
}

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  mobile: string;
  role_id: string;
  role_key: RoleKey;
  role_name: string;
  institution_name: string;
  is_active: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  is_sensitive: boolean;
  icon_name: string;
  description: string;
  active_lost?: number;
  active_found?: number;
}

export type LostItemStatus = 'Active' | 'Possible Match' | 'Recovered' | 'Closed';
export type FoundItemStatus = 'Available' | 'Claim Pending' | 'Verified' | 'Returned' | 'Unclaimed';
export type ClaimStatus = 'Pending' | 'Under Review' | 'Approved' | 'Rejected' | 'Completed';

export interface ItemSummary {
  id: string;
  item_type: 'lost' | 'found';
  item_code: string;
  user_id: string;
  reporter_name: string;
  reporter_role: string;
  reporter_institution?: string;
  category_id: string;
  category_name: string;
  is_sensitive: boolean;
  item_name: string;
  description: string;
  item_date: string;
  item_location: string;
  storage_location?: string | null;
  finder_name?: string | null;
  contact_preference: string;
  status: string;
  is_approved: boolean;
  photo_url: string | null;
  created_at: string;
}

export interface ItemDetail {
  id: string;
  item_type: 'lost' | 'found';
  item_code: string;
  user_id: string;
  reporter_name: string;
  reporter_role: string;
  reporter_institution: string;
  category_id: string;
  category_name: string;
  is_sensitive: boolean;
  item_name: string;
  description: string;
  item_date: string;
  item_location: string;
  storage_location?: string | null;
  finder_name?: string | null;
  identifying_details?: string | null;
  private_verification_notes?: string | null;
  additional_notes?: string | null;
  contact_preference: string;
  status: string;
  is_approved: boolean;
  created_at: string;
  can_manage: boolean;
  is_owner: boolean;
}

export interface ItemImageRecord {
  id: string;
  item_type: 'lost' | 'found';
  item_id: string;
  storage_path: string;
  public_url: string;
  created_at: string;
}

export interface MatchCandidate {
  item_type: 'lost' | 'found';
  id: string;
  item_code: string;
  item_name: string;
  category_id: string;
  category_name: string;
  location: string;
  date: string;
  status: string;
  photo_url: string | null;
  match_percentage: number;
  reasons: string[];
}

export interface ClaimRecord {
  id: string;
  claim_code: string;
  item_type: 'lost' | 'found';
  item_id: string;
  claimant_id: string;
  claimant_name?: string;
  claimant_role?: string;
  reviewer_name?: string | null;
  item_name: string;
  item_code: string;
  item_owner_id?: string;
  item_status?: string;
  item_location?: string;
  verification_details: string;
  proof_notes: string | null;
  status: ClaimStatus;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Conversation {
  id: string;
  item_type: 'lost' | 'found';
  item_id: string;
  subject: string;
  created_by: string;
  other_user_id: string;
  other_user_name: string;
  other_user_role: string;
  last_message: string | null;
  last_message_at: string | null;
  unread_count: number;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  link_path: string | null;
  is_read: boolean;
  created_at: string;
}

export interface RecoveryRecord {
  id: string;
  item_type: 'lost' | 'found';
  item_id: string;
  item_code?: string;
  item_name?: string;
  claim_id: string | null;
  owner_id: string | null;
  owner_name: string | null;
  handover_by: string;
  handover_by_name: string;
  handover_notes: string | null;
  recovered_at: string;
}

export interface AdminActionRecord {
  id: string;
  admin_id: string;
  admin_name: string;
  action_type: string;
  target_type: string;
  target_id: string;
  details: string;
  created_at: string;
}

export interface CommunityStats {
  totalLost: number;
  totalFound: number;
  totalRecovered: number;
  activeMembers: number;
  pendingClaims: number;
}

export interface ContactMessageRecord {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  created_at: string;
}
