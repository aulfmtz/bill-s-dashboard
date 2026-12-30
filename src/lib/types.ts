export type UserRole = "member" | "admin";

export interface Member {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  accent_color: string;
  avatar_url?: string | null;
  bio?: string | null;
  hobby?: string | null;
  birthday?: string | null;
  domicile?: string | null;
  instagram?: string | null;
}

export interface SessionUser extends Member {}

export interface ItineraryItem {
  time: string;
  activity: string;
  note?: string;
}

export interface Hangout {
  id: string;
  title: string;
  event_date: string; // YYYY-MM-DD
  event_time: string;
  location: string;
  maps_url?: string;
  dresscode: string;
  dresscode_palette: string[];
  itinerary: ItineraryItem[];
  notes?: string;
  is_active: boolean;
  updated_at?: string;
}

export interface WishlistPlace {
  id: string;
  name: string;
  category: string;
  location: string;
  estimated_budget: string;
  notes?: string;
  suggested_by: string;
  visited: boolean;
  created_at?: string;
}

export interface AvailabilityVote {
  id: string;
  member_id: string;
  available_date: string; // YYYY-MM-DD
  note?: string;
}

export interface TopDateRecommendation {
  date: string;
  availableMembers: Member[];
  unavailableMembers: Member[];
  statusLabel: string;
  allAvailable: boolean;
}

export interface SavingsPeriod {
  id: string;
  period_key: string; // YYYY-MM
  label: string;
  target_amount: number;
}

export interface SavingsPayment {
  id: string;
  period_id: string;
  member_id: string;
  paid_amount: number;
  is_paid: boolean;
  paid_at?: string | null;
  note?: string | null;
}

export interface AlbumEntry {
  id: string;
  title: string;
  caption?: string;
  event_date?: string;
  location?: string;
  image_url: string;
  photos: string[];
  drive_url?: string | null;
  uploaded_by_name: string;
  uploaded_by_id?: string | null;
  created_at?: string;
}

export interface ChatMessage {
  id: string;
  sender_id?: string | null;
  sender_name: string;
  sender_avatar?: string | null;
  sender_accent?: string | null;
  content?: string | null;
  image_url?: string | null;
  created_at: string;
}

export interface ChatReadReceipt {
  member_id: string;
  member_name: string;
  member_avatar?: string | null;
  member_accent?: string | null;
  last_read_at: string;
}
