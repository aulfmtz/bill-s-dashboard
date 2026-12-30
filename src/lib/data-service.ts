import {
  DEMO_ACCOUNTS,
  INITIAL_ALBUM,
  INITIAL_HANGOUTS,
  INITIAL_SAVINGS_PAYMENTS,
  INITIAL_SAVINGS_PERIODS,
  INITIAL_VOTES,
  INITIAL_WISHLIST,
} from "./mock-data";
import { isSupabaseConfigured, supabase } from "./supabase";
import {
  AlbumEntry,
  AvailabilityVote,
  ChatMessage,
  ChatReadReceipt,
  Hangout,
  Member,
  SavingsPayment,
  SavingsPeriod,
  SessionUser,
  WishlistPlace,
} from "./types";

const STORAGE_KEYS = {
  members: "bg_demo_members_v1",
  hangouts: "bg_demo_hangouts_v3",
  wishlist: "bg_demo_wishlist_v2",
  votes: "bg_demo_votes_v1",
  periods: "bg_demo_periods_v1",
  payments: "bg_demo_payments_v1",
  album: "bg_demo_album_v2",
};

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error(
      "Penyimpanan browser penuh. Coba hapus beberapa foto lama atau hubungkan Supabase agar kapasitas foto jauh lebih besar."
    );
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// ============================================================================
// AUTH & MEMBERS
// ============================================================================
export async function loginMember(
  username: string,
  password: string
): Promise<SessionUser | null> {
  const cleanUser = username.trim().toLowerCase();

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc("login_member", {
      p_username: cleanUser,
      p_password: password,
    });
    if (error) {
      throw new Error(error.message);
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      username: row.username,
      role: row.role,
      accent_color: row.accent_color || "#B69121",
      avatar_url: row.avatar_url ?? null,
      bio: row.bio ?? null,
      hobby: row.hobby ?? null,
      birthday: row.birthday ?? null,
      domicile: row.domicile ?? null,
      instagram: row.instagram ?? null,
    };
  }

  const found = DEMO_ACCOUNTS.find(
    (acc) => acc.username.toLowerCase() === cleanUser && acc.password === password
  );
  if (!found) return null;
  const savedMembers = readLocal<Member[]>(
    STORAGE_KEYS.members,
    DEMO_ACCOUNTS.map(({ password: _pw, ...m }) => m)
  );
  const override = savedMembers.find((m) => m.id === found.id);
  if (override) return override;
  const { password: _pw, ...sessionUser } = found;
  return sessionUser;
}

export async function getMembers(): Promise<Member[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("members_public")
      .select("id, name, username, role, accent_color, avatar_url, bio, hobby, birthday, domicile, instagram")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as Member[];
  }
  return readLocal<Member[]>(
    STORAGE_KEYS.members,
    DEMO_ACCOUNTS.map(({ password: _pw, ...m }) => m)
  );
}

export async function updateMemberProfile(
  memberId: string,
  updates: {
    name?: string;
    bio?: string | null;
    hobby?: string | null;
    birthday?: string | null;
    domicile?: string | null;
    instagram?: string | null;
    accent_color?: string;
    avatar_url?: string | null;
  },
  avatarFile?: File | null
): Promise<Member> {
  let finalAvatarUrl = updates.avatar_url;

  if (avatarFile) {
    if (isSupabaseConfigured && supabase) {
      const ext = avatarFile.name.split(".").pop() || "jpg";
      const filePath = `avatars/${memberId}-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("album-photos")
        .upload(filePath, avatarFile, { cacheControl: "3600", upsert: false });
      if (uploadError) throw new Error(uploadError.message);

      const { data: pub } = supabase.storage
        .from("album-photos")
        .getPublicUrl(filePath);
      finalAvatarUrl = pub.publicUrl;
    } else {
      finalAvatarUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Gagal membaca file foto profil"));
        reader.readAsDataURL(avatarFile);
      });
    }
  }

  const patch = {
    ...(updates.name !== undefined ? { name: updates.name } : {}),
    ...(updates.bio !== undefined ? { bio: updates.bio } : {}),
    ...(updates.hobby !== undefined ? { hobby: updates.hobby } : {}),
    ...(updates.birthday !== undefined ? { birthday: updates.birthday } : {}),
    ...(updates.domicile !== undefined ? { domicile: updates.domicile } : {}),
    ...(updates.instagram !== undefined ? { instagram: updates.instagram } : {}),
    ...(updates.accent_color !== undefined ? { accent_color: updates.accent_color } : {}),
    ...(finalAvatarUrl !== undefined ? { avatar_url: finalAvatarUrl } : {}),
  };

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("members")
      .update(patch)
      .eq("id", memberId)
      .select("id, name, username, role, accent_color, avatar_url, bio, hobby, birthday, domicile, instagram")
      .single();
    if (error) throw new Error(error.message);
    return data as Member;
  }

  const list = readLocal<Member[]>(
    STORAGE_KEYS.members,
    DEMO_ACCOUNTS.map(({ password: _pw, ...m }) => m)
  );
  let updatedMember: Member | null = null;
  const next = list.map((m) => {
    if (m.id === memberId) {
      updatedMember = { ...m, ...patch };
      return updatedMember;
    }
    return m;
  });
  writeLocal(STORAGE_KEYS.members, next);
  if (!updatedMember) throw new Error("Member tidak ditemukan.");
  return updatedMember;
}

// ============================================================================
// HANGOUTS (DASHBOARD UTAMA — MENDUKUNG BANYAK JADWAL TERDEKAT)
// ============================================================================
export async function getHangouts(): Promise<Hangout[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("hangouts")
      .select("*")
      .order("event_date", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as Hangout[];
  }
  return readLocal<Hangout[]>(STORAGE_KEYS.hangouts, INITIAL_HANGOUTS);
}

export async function saveHangout(
  payload: Omit<Hangout, "id"> & { id?: string }
): Promise<Hangout> {
  if (isSupabaseConfigured && supabase) {
    if (payload.id) {
      const { data, error } = await supabase
        .from("hangouts")
        .update({
          title: payload.title,
          event_date: payload.event_date,
          event_time: payload.event_time,
          location: payload.location,
          maps_url: payload.maps_url || null,
          dresscode: payload.dresscode,
          dresscode_palette: payload.dresscode_palette,
          itinerary: payload.itinerary,
          notes: payload.notes || null,
          is_active: payload.is_active,
          updated_at: new Date().toISOString(),
        })
        .eq("id", payload.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as Hangout;
    }

    const { data, error } = await supabase
      .from("hangouts")
      .insert({
        title: payload.title,
        event_date: payload.event_date,
        event_time: payload.event_time,
        location: payload.location,
        maps_url: payload.maps_url || null,
        dresscode: payload.dresscode,
        dresscode_palette: payload.dresscode_palette,
        itinerary: payload.itinerary,
        notes: payload.notes || null,
        is_active: payload.is_active,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Hangout;
  }

  const list = readLocal<Hangout[]>(STORAGE_KEYS.hangouts, INITIAL_HANGOUTS);
  const saved: Hangout = {
    ...payload,
    id: payload.id || makeId("h"),
    updated_at: new Date().toISOString(),
  };
  const exists = list.some((h) => h.id === saved.id);
  const next = exists
    ? list.map((h) => (h.id === saved.id ? saved : h))
    : [...list, saved];
  next.sort((a, b) => a.event_date.localeCompare(b.event_date));
  writeLocal(STORAGE_KEYS.hangouts, next);
  return saved;
}

export async function setAllHangoutsActive(isActive: boolean): Promise<Hangout[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("hangouts")
      .update({ is_active: isActive, updated_at: new Date().toISOString() })
      .neq("id", "00000000-0000-0000-0000-000000000000")
      .select()
      .order("event_date", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as Hangout[];
  }
  const list = readLocal<Hangout[]>(STORAGE_KEYS.hangouts, INITIAL_HANGOUTS);
  const next = list.map((h) => ({
    ...h,
    is_active: isActive,
    updated_at: new Date().toISOString(),
  }));
  writeLocal(STORAGE_KEYS.hangouts, next);
  return next;
}

export async function deleteHangout(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from("hangouts").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  const list = readLocal<Hangout[]>(STORAGE_KEYS.hangouts, INITIAL_HANGOUTS);
  writeLocal(
    STORAGE_KEYS.hangouts,
    list.filter((h) => h.id !== id)
  );
}

// ============================================================================
// WISHLIST / BUCKET LIST
// ============================================================================
export async function getWishlistPlaces(): Promise<WishlistPlace[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("wishlist_places")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as WishlistPlace[];
  }
  return readLocal<WishlistPlace[]>(STORAGE_KEYS.wishlist, INITIAL_WISHLIST);
}

export async function addWishlistPlace(
  item: Omit<WishlistPlace, "id" | "visited" | "created_at">
): Promise<WishlistPlace> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("wishlist_places")
      .insert({ ...item, visited: false })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as WishlistPlace;
  }
  const list = readLocal<WishlistPlace[]>(STORAGE_KEYS.wishlist, INITIAL_WISHLIST);
  const created: WishlistPlace = {
    ...item,
    id: makeId("w"),
    visited: false,
    created_at: new Date().toISOString(),
  };
  writeLocal(STORAGE_KEYS.wishlist, [created, ...list]);
  return created;
}

export async function toggleWishlistVisited(id: string, visited: boolean): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from("wishlist_places")
      .update({ visited })
      .eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  const list = readLocal<WishlistPlace[]>(STORAGE_KEYS.wishlist, INITIAL_WISHLIST);
  writeLocal(
    STORAGE_KEYS.wishlist,
    list.map((w) => (w.id === id ? { ...w, visited } : w))
  );
}

export async function deleteWishlistPlace(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from("wishlist_places").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  const list = readLocal<WishlistPlace[]>(STORAGE_KEYS.wishlist, INITIAL_WISHLIST);
  writeLocal(
    STORAGE_KEYS.wishlist,
    list.filter((w) => w.id !== id)
  );
}

// ============================================================================
// AVAILABILITY VOTES (JADWAL)
// ============================================================================
export async function getAvailabilityVotes(): Promise<AvailabilityVote[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("availability_votes")
      .select("id, member_id, available_date, note")
      .order("available_date", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as AvailabilityVote[];
  }
  return readLocal<AvailabilityVote[]>(STORAGE_KEYS.votes, INITIAL_VOTES);
}

export async function toggleAvailabilityVote(
  memberId: string,
  dateStr: string
): Promise<{ added: boolean }> {
  if (isSupabaseConfigured && supabase) {
    const { data: existing } = await supabase
      .from("availability_votes")
      .select("id")
      .eq("member_id", memberId)
      .eq("available_date", dateStr)
      .maybeSingle();

    if (existing) {
      const { error } = await supabase
        .from("availability_votes")
        .delete()
        .eq("id", existing.id);
      if (error) throw new Error(error.message);
      return { added: false };
    }

    const { error } = await supabase.from("availability_votes").insert({
      member_id: memberId,
      available_date: dateStr,
    });
    if (error) throw new Error(error.message);
    return { added: true };
  }

  const votes = readLocal<AvailabilityVote[]>(STORAGE_KEYS.votes, INITIAL_VOTES);
  const existing = votes.find(
    (v) => v.member_id === memberId && v.available_date === dateStr
  );
  if (existing) {
    writeLocal(
      STORAGE_KEYS.votes,
      votes.filter((v) => v.id !== existing.id)
    );
    return { added: false };
  }
  const created: AvailabilityVote = {
    id: makeId("v"),
    member_id: memberId,
    available_date: dateStr,
  };
  writeLocal(STORAGE_KEYS.votes, [...votes, created]);
  return { added: true };
}

// ============================================================================
// SAVINGS / TABUNGAN KAS BULANAN
// ============================================================================
export async function getSavingsPeriods(): Promise<SavingsPeriod[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("savings_periods")
      .select("id, period_key, label, target_amount")
      .order("period_key", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as SavingsPeriod[];
  }
  return readLocal<SavingsPeriod[]>(STORAGE_KEYS.periods, INITIAL_SAVINGS_PERIODS);
}

export async function createSavingsPeriod(
  periodKey: string,
  label: string,
  targetAmount: number
): Promise<SavingsPeriod> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("savings_periods")
      .insert({ period_key: periodKey, label, target_amount: targetAmount })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as SavingsPeriod;
  }
  const list = readLocal<SavingsPeriod[]>(STORAGE_KEYS.periods, INITIAL_SAVINGS_PERIODS);
  const created: SavingsPeriod = {
    id: `p-${periodKey}`,
    period_key: periodKey,
    label,
    target_amount: targetAmount,
  };
  writeLocal(STORAGE_KEYS.periods, [created, ...list]);
  return created;
}

export async function updateSavingsPeriodTarget(
  periodId: string,
  targetAmount: number
): Promise<SavingsPeriod> {
  const safeTarget = Math.max(1000, Math.round(targetAmount));

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("savings_periods")
      .update({ target_amount: safeTarget })
      .eq("id", periodId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as SavingsPeriod;
  }

  const list = readLocal<SavingsPeriod[]>(
    STORAGE_KEYS.periods,
    INITIAL_SAVINGS_PERIODS
  );
  let updatedItem: SavingsPeriod | null = null;
  const next = list.map((p) => {
    if (p.id === periodId) {
      updatedItem = { ...p, target_amount: safeTarget };
      return updatedItem;
    }
    return p;
  });
  writeLocal(STORAGE_KEYS.periods, next);
  if (!updatedItem) throw new Error("Periode tidak ditemukan.");
  return updatedItem;
}

export async function createSavingsPeriodsBatch(
  items: { period_key: string; label: string; target_amount: number }[]
): Promise<SavingsPeriod[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("savings_periods")
      .upsert(items, { onConflict: "period_key" })
      .select("id, period_key, label, target_amount")
      .order("period_key", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as SavingsPeriod[];
  }

  const existing = readLocal<SavingsPeriod[]>(
    STORAGE_KEYS.periods,
    INITIAL_SAVINGS_PERIODS
  );
  const byKey = new Map<string, SavingsPeriod>();
  for (const p of existing) byKey.set(p.period_key, p);

  const createdList: SavingsPeriod[] = [];
  for (const item of items) {
    const prev = byKey.get(item.period_key);
    const nextItem: SavingsPeriod = {
      id: prev?.id ?? `p-${item.period_key}`,
      period_key: item.period_key,
      label: item.label,
      target_amount: item.target_amount,
    };
    byKey.set(item.period_key, nextItem);
    createdList.push(nextItem);
  }

  const merged = Array.from(byKey.values()).sort((a, b) =>
    b.period_key.localeCompare(a.period_key)
  );
  writeLocal(STORAGE_KEYS.periods, merged);
  return createdList;
}

export async function deleteSavingsPeriod(periodId: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from("savings_periods")
      .delete()
      .eq("id", periodId);
    if (error) throw new Error(error.message);
    return;
  }
  const existing = readLocal<SavingsPeriod[]>(
    STORAGE_KEYS.periods,
    INITIAL_SAVINGS_PERIODS
  );
  writeLocal(
    STORAGE_KEYS.periods,
    existing.filter((p) => p.id !== periodId)
  );
  const payments = readLocal<SavingsPayment[]>(
    STORAGE_KEYS.payments,
    INITIAL_SAVINGS_PAYMENTS
  );
  writeLocal(
    STORAGE_KEYS.payments,
    payments.filter((p) => p.period_id !== periodId)
  );
}

export async function getSavingsPayments(periodId?: string): Promise<SavingsPayment[]> {
  if (isSupabaseConfigured && supabase) {
    let query = supabase
      .from("savings_payments")
      .select("id, period_id, member_id, paid_amount, is_paid, paid_at, note");
    if (periodId) {
      query = query.eq("period_id", periodId);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []) as SavingsPayment[];
  }
  const all = readLocal<SavingsPayment[]>(
    STORAGE_KEYS.payments,
    INITIAL_SAVINGS_PAYMENTS
  );
  return periodId ? all.filter((p) => p.period_id === periodId) : all;
}

export async function upsertSavingsPayment(
  periodId: string,
  memberId: string,
  paidAmount: number,
  targetAmount: number,
  note?: string
): Promise<SavingsPayment> {
  const safeAmount = Math.max(0, Math.round(paidAmount));
  const isPaid = safeAmount >= targetAmount;
  const paidAt = isPaid ? new Date().toISOString() : null;

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("savings_payments")
      .upsert(
        {
          period_id: periodId,
          member_id: memberId,
          paid_amount: safeAmount,
          is_paid: isPaid,
          paid_at: paidAt,
          note: note ?? null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "period_id,member_id" }
      )
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as SavingsPayment;
  }

  const all = readLocal<SavingsPayment[]>(
    STORAGE_KEYS.payments,
    INITIAL_SAVINGS_PAYMENTS
  );
  const idx = all.findIndex(
    (p) => p.period_id === periodId && p.member_id === memberId
  );
  const record: SavingsPayment = {
    id: idx >= 0 ? all[idx].id : makeId("sp"),
    period_id: periodId,
    member_id: memberId,
    paid_amount: safeAmount,
    is_paid: isPaid,
    paid_at: paidAt,
    note: note ?? null,
  };
  const next =
    idx >= 0 ? all.map((p, i) => (i === idx ? record : p)) : [...all, record];
  writeLocal(STORAGE_KEYS.payments, next);
  return record;
}

// ============================================================================
// ALBUM FOTO / REKAP MAIN (MULTI-FOTO PER TEMPAT + LINK DRIVE)
// ============================================================================
async function compressImageToDataUrl(
  file: File,
  maxDimension = 1000,
  quality = 0.78
): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { naturalWidth: w, naturalHeight: h } = img;
        if (w > maxDimension || h > maxDimension) {
          const ratio = Math.min(maxDimension / w, maxDimension / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Gagal memproses gambar"));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL("image/jpeg", quality);
        URL.revokeObjectURL(objectUrl);
        resolve(compressed);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Gagal membaca file foto"));
    };
    img.src = objectUrl;
  });
}

async function uploadPhotoFile(file: File): Promise<string> {
  const isVideo = file.type.startsWith("video/");

  if (isSupabaseConfigured && supabase) {
    const ext = file.name.split(".").pop() || (isVideo ? "mp4" : "jpg");
    const folder = isVideo ? "videos/" : "";
    const filePath = `${folder}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("album-photos")
      .upload(filePath, file, { cacheControl: "3600", upsert: false });
    if (uploadError) throw new Error(uploadError.message);

    const { data: pub } = supabase.storage
      .from("album-photos")
      .getPublicUrl(filePath);
    return pub.publicUrl;
  }

  if (isVideo) {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Gagal membaca file video"));
      reader.readAsDataURL(file);
    });
  }

  return compressImageToDataUrl(file);
}

function normalizeAlbumEntry(raw: AlbumEntry): AlbumEntry {
  const photos =
    Array.isArray(raw.photos) && raw.photos.length > 0
      ? raw.photos
      : raw.image_url
      ? [raw.image_url]
      : [];
  const cover = raw.image_url || photos[0] || "";
  return {
    ...raw,
    image_url: cover,
    photos,
  };
}

function readLocalAlbums(): AlbumEntry[] {
  if (typeof window === "undefined") return INITIAL_ALBUM;
  const rawV2 = window.localStorage.getItem(STORAGE_KEYS.album);
  if (rawV2) {
    try {
      return (JSON.parse(rawV2) as AlbumEntry[]).map(normalizeAlbumEntry);
    } catch {
      return INITIAL_ALBUM;
    }
  }
  // Migrasi otomatis dari v1 jika user sudah pernah menambah album sebelumnya
  const rawV1 = window.localStorage.getItem("bg_demo_album_v1");
  if (rawV1) {
    try {
      const migrated = (JSON.parse(rawV1) as AlbumEntry[]).map(normalizeAlbumEntry);
      writeLocal(STORAGE_KEYS.album, migrated);
      return migrated;
    } catch {
      // fall through
    }
  }
  return INITIAL_ALBUM;
}

export async function getAlbumEntries(): Promise<AlbumEntry[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("album_entries")
      .select("*")
      .order("event_date", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return ((data ?? []) as AlbumEntry[]).map(normalizeAlbumEntry);
  }
  return readLocalAlbums();
}

export async function getAlbumEntryById(id: string): Promise<AlbumEntry | null> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("album_entries")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? normalizeAlbumEntry(data as AlbumEntry) : null;
  }
  const list = readLocalAlbums();
  return list.find((a) => a.id === id) ?? null;
}

export async function addAlbumEntry(
  payload: Omit<AlbumEntry, "id" | "image_url" | "photos" | "created_at"> & {
    imageUrls?: string[];
    files?: File[];
  }
): Promise<AlbumEntry> {
  const uploadedUrls: string[] = [];

  if (payload.files && payload.files.length > 0) {
    for (const f of payload.files) {
      const url = await uploadPhotoFile(f);
      uploadedUrls.push(url);
    }
  }

  const manualUrls = (payload.imageUrls ?? [])
    .map((u) => u.trim())
    .filter(Boolean);

  const allPhotos = [...uploadedUrls, ...manualUrls];

  if (allPhotos.length === 0) {
    throw new Error("Silakan unggah minimal 1 foto atau masukkan tautan gambar.");
  }

  const coverUrl = allPhotos[0];
  const driveUrl = payload.drive_url?.trim() || null;

  if (isSupabaseConfigured && supabase) {
    const isUuid =
      typeof payload.uploaded_by_id === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        payload.uploaded_by_id
      );
    const { data, error } = await supabase
      .from("album_entries")
      .insert({
        title: payload.title,
        caption: payload.caption || null,
        event_date: payload.event_date || null,
        location: payload.location || null,
        image_url: coverUrl,
        photos: allPhotos,
        drive_url: driveUrl,
        uploaded_by_name: payload.uploaded_by_name,
        uploaded_by_id: isUuid ? payload.uploaded_by_id : null,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return normalizeAlbumEntry(data as AlbumEntry);
  }

  const list = readLocal<AlbumEntry[]>(STORAGE_KEYS.album, INITIAL_ALBUM);
  const created: AlbumEntry = {
    id: makeId("a"),
    title: payload.title,
    caption: payload.caption,
    event_date: payload.event_date,
    location: payload.location,
    image_url: coverUrl,
    photos: allPhotos,
    drive_url: driveUrl,
    uploaded_by_name: payload.uploaded_by_name,
    uploaded_by_id: payload.uploaded_by_id,
    created_at: new Date().toISOString(),
  };
  writeLocal(STORAGE_KEYS.album, [created, ...list]);
  return created;
}

export async function appendAlbumPhotos(
  albumId: string,
  files: File[],
  imageUrls: string[],
  driveUrl?: string | null
): Promise<AlbumEntry> {
  const uploadedUrls: string[] = [];
  for (const f of files) {
    uploadedUrls.push(await uploadPhotoFile(f));
  }
  const extraUrls = imageUrls.map((u) => u.trim()).filter(Boolean);
  const additions = [...uploadedUrls, ...extraUrls];

  if (isSupabaseConfigured && supabase) {
    const { data: current, error: readErr } = await supabase
      .from("album_entries")
      .select("*")
      .eq("id", albumId)
      .single();
    if (readErr) throw new Error(readErr.message);

    const normalized = normalizeAlbumEntry(current as AlbumEntry);
    const nextPhotos = [...normalized.photos, ...additions];
    const nextDrive =
      driveUrl !== undefined ? driveUrl?.trim() || null : normalized.drive_url ?? null;

    const { data, error } = await supabase
      .from("album_entries")
      .update({
        photos: nextPhotos,
        image_url: normalized.image_url || nextPhotos[0],
        drive_url: nextDrive,
      })
      .eq("id", albumId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return normalizeAlbumEntry(data as AlbumEntry);
  }

  const list = readLocal<AlbumEntry[]>(STORAGE_KEYS.album, INITIAL_ALBUM).map(
    normalizeAlbumEntry
  );
  let updated: AlbumEntry | null = null;
  const next = list.map((item) => {
    if (item.id !== albumId) return item;
    const nextPhotos = [...item.photos, ...additions];
    const nextDrive =
      driveUrl !== undefined ? driveUrl?.trim() || null : item.drive_url ?? null;
    updated = {
      ...item,
      photos: nextPhotos,
      image_url: item.image_url || nextPhotos[0],
      drive_url: nextDrive,
    };
    return updated;
  });
  writeLocal(STORAGE_KEYS.album, next);
  if (!updated) throw new Error("Album tidak ditemukan.");
  return updated;
}

export async function updateAlbumEntry(
  albumId: string,
  updates: {
    title?: string;
    caption?: string | null;
    event_date?: string | null;
    location?: string | null;
    drive_url?: string | null;
    image_url?: string;
  },
  coverFile?: File | null
): Promise<AlbumEntry> {
  let uploadedCoverUrl: string | undefined;
  if (coverFile) {
    uploadedCoverUrl = await uploadPhotoFile(coverFile);
  }

  if (isSupabaseConfigured && supabase) {
    const { data: current, error: readErr } = await supabase
      .from("album_entries")
      .select("*")
      .eq("id", albumId)
      .single();
    if (readErr) throw new Error(readErr.message);
    const normalized = normalizeAlbumEntry(current as AlbumEntry);

    const nextCover = uploadedCoverUrl ?? updates.image_url ?? normalized.image_url;
    const nextPhotos =
      uploadedCoverUrl && !normalized.photos.includes(uploadedCoverUrl)
        ? [uploadedCoverUrl, ...normalized.photos]
        : normalized.photos;

    const { data, error } = await supabase
      .from("album_entries")
      .update({
        ...(updates.title !== undefined ? { title: updates.title } : {}),
        ...(updates.caption !== undefined ? { caption: updates.caption } : {}),
        ...(updates.event_date !== undefined ? { event_date: updates.event_date } : {}),
        ...(updates.location !== undefined ? { location: updates.location } : {}),
        ...(updates.drive_url !== undefined ? { drive_url: updates.drive_url } : {}),
        image_url: nextCover,
        photos: nextPhotos,
      })
      .eq("id", albumId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return normalizeAlbumEntry(data as AlbumEntry);
  }

  const list = readLocal<AlbumEntry[]>(STORAGE_KEYS.album, INITIAL_ALBUM).map(
    normalizeAlbumEntry
  );
  let updated: AlbumEntry | null = null;
  const next = list.map((item) => {
    if (item.id !== albumId) return item;
    const nextCover = uploadedCoverUrl ?? updates.image_url ?? item.image_url;
    const nextPhotos =
      uploadedCoverUrl && !item.photos.includes(uploadedCoverUrl)
        ? [uploadedCoverUrl, ...item.photos]
        : item.photos;
    updated = {
      ...item,
      ...(updates.title !== undefined ? { title: updates.title } : {}),
      ...(updates.caption !== undefined ? { caption: updates.caption ?? undefined } : {}),
      ...(updates.event_date !== undefined
        ? { event_date: updates.event_date ?? undefined }
        : {}),
      ...(updates.location !== undefined
        ? { location: updates.location ?? undefined }
        : {}),
      ...(updates.drive_url !== undefined ? { drive_url: updates.drive_url } : {}),
      image_url: nextCover,
      photos: nextPhotos,
    };
    return updated;
  });
  writeLocal(STORAGE_KEYS.album, next);
  if (!updated) throw new Error("Album tidak ditemukan.");
  return updated;
}

export async function removePhotoFromAlbum(
  albumId: string,
  photoIndex: number
): Promise<AlbumEntry> {
  if (isSupabaseConfigured && supabase) {
    const { data: current, error: readErr } = await supabase
      .from("album_entries")
      .select("*")
      .eq("id", albumId)
      .single();
    if (readErr) throw new Error(readErr.message);
    const normalized = normalizeAlbumEntry(current as AlbumEntry);
    const nextPhotos = normalized.photos.filter((_, i) => i !== photoIndex);
    if (nextPhotos.length === 0) {
      throw new Error("Album minimal harus memiliki 1 foto. Hapus album jika ingin menghapus semuanya.");
    }
    const { data, error } = await supabase
      .from("album_entries")
      .update({
        photos: nextPhotos,
        image_url: nextPhotos[0],
      })
      .eq("id", albumId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return normalizeAlbumEntry(data as AlbumEntry);
  }

  const list = readLocal<AlbumEntry[]>(STORAGE_KEYS.album, INITIAL_ALBUM).map(
    normalizeAlbumEntry
  );
  let updated: AlbumEntry | null = null;
  const next = list.map((item) => {
    if (item.id !== albumId) return item;
    const nextPhotos = item.photos.filter((_, i) => i !== photoIndex);
    if (nextPhotos.length === 0) {
      throw new Error("Album minimal harus memiliki 1 foto.");
    }
    updated = {
      ...item,
      photos: nextPhotos,
      image_url: nextPhotos[0],
    };
    return updated;
  });
  writeLocal(STORAGE_KEYS.album, next);
  if (!updated) throw new Error("Album tidak ditemukan.");
  return updated;
}

export async function deleteAlbumEntry(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from("album_entries").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  const list = readLocal<AlbumEntry[]>(STORAGE_KEYS.album, INITIAL_ALBUM);
  writeLocal(
    STORAGE_KEYS.album,
    list.filter((a) => a.id !== id)
  );
}

// ============================================================================
// SITE SETTINGS (FOTO BERSAMA ABOUT US & FOTO NEXT TRIP)
// ============================================================================
export async function getSitePhotoUrl(
  settingKey: "group_photo_url" | "next_trip_photo_url",
  fallbackUrl: string
): Promise<string> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", settingKey)
      .maybeSingle();
    if (!error && data?.value) {
      return data.value as string;
    }
    return fallbackUrl;
  }

  if (typeof window !== "undefined") {
    const saved = window.localStorage.getItem(`bg_site_${settingKey}_v1`);
    if (saved) return saved;
  }
  return fallbackUrl;
}

export async function uploadSitePhoto(
  settingKey: "group_photo_url" | "next_trip_photo_url",
  file: File
): Promise<string> {
  const url = await uploadPhotoFile(file);

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from("site_settings").upsert(
      {
        key: settingKey,
        value: url,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );
    if (error) throw new Error(error.message);
    return url;
  }

  writeLocal(`bg_site_${settingKey}_v1`, url);
  return url;
}

export const getGroupPhotoUrl = (fallbackUrl: string) =>
  getSitePhotoUrl("group_photo_url", fallbackUrl);

export const uploadGroupPhoto = (file: File) =>
  uploadSitePhoto("group_photo_url", file);

export const getNextTripPhotoUrl = (fallbackUrl: string) =>
  getSitePhotoUrl("next_trip_photo_url", fallbackUrl);

export const uploadNextTripPhoto = (file: File) =>
  uploadSitePhoto("next_trip_photo_url", file);

export interface PaymentInfo {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  note?: string;
}

export const DEFAULT_PAYMENT_INFO: PaymentInfo = {
  bankName: "Bank Jago",
  accountNumber: "508302551895",
  accountHolder: "Bendahara Billionaire Girls",
  note: "Sertakan nama di berita transfer atau kirim bukti transfer ke grup ya girls.",
};

export async function getPaymentInfo(): Promise<PaymentInfo> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "payment_info")
      .maybeSingle();
    if (!error && data?.value) {
      try {
        return {
          ...DEFAULT_PAYMENT_INFO,
          ...(JSON.parse(data.value) as Partial<PaymentInfo>),
        };
      } catch {
        return DEFAULT_PAYMENT_INFO;
      }
    }
    return DEFAULT_PAYMENT_INFO;
  }

  if (typeof window !== "undefined") {
    const raw = window.localStorage.getItem("bg_site_payment_info_v1");
    if (raw) {
      try {
        return {
          ...DEFAULT_PAYMENT_INFO,
          ...(JSON.parse(raw) as Partial<PaymentInfo>),
        };
      } catch {
        return DEFAULT_PAYMENT_INFO;
      }
    }
  }
  return DEFAULT_PAYMENT_INFO;
}

export async function savePaymentInfo(info: PaymentInfo): Promise<PaymentInfo> {
  const serialized = JSON.stringify(info);
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from("site_settings").upsert(
      {
        key: "payment_info",
        value: serialized,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );
    if (error) throw new Error(error.message);
    return info;
  }
  writeLocal("bg_site_payment_info_v1", info);
  return info;
}

// ============================================================================
// LIVE CHAT / LIFE UPDATE (PERMANEN + AUTO-KOMPRESI FOTO ~200KB)
// ============================================================================
const CHAT_LOCAL_KEY = "bg_demo_chat_v1";

async function compressChatImageToFile(
  file: File,
  maxDimension = 1200,
  quality = 0.8
): Promise<File> {
  return new Promise<File>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { naturalWidth: w, naturalHeight: h } = img;
        if (w > maxDimension || h > maxDimension) {
          const ratio = Math.min(maxDimension / w, maxDimension / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Gagal mengompresi foto chat"));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              reject(new Error("Gagal membuat file kompresi"));
              return;
            }
            resolve(
              new File([blob], `chat-${Date.now()}.jpg`, { type: "image/jpeg" })
            );
          },
          "image/jpeg",
          quality
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Gagal membaca file foto"));
    };
    img.src = objectUrl;
  });
}

export async function getChatMessages(
  limit = 40,
  beforeIso?: string
): Promise<{ messages: ChatMessage[]; hasMore: boolean }> {
  if (isSupabaseConfigured && supabase) {
    let query = supabase
      .from("chat_messages")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit + 1);

    if (beforeIso) {
      query = query.lt("created_at", beforeIso);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const rows = (data ?? []) as ChatMessage[];
    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    return {
      messages: sliced.reverse(),
      hasMore,
    };
  }

  const all = readLocal<ChatMessage[]>(CHAT_LOCAL_KEY, []);
  const filtered = beforeIso
    ? all.filter((m) => m.created_at < beforeIso)
    : all;
  const start = Math.max(0, filtered.length - limit);
  return {
    messages: filtered.slice(start),
    hasMore: start > 0,
  };
}

export async function sendChatMessage(payload: {
  sender: SessionUser;
  content?: string;
  imageFile?: File | null;
}): Promise<ChatMessage> {
  const cleanText = payload.content?.trim() || null;
  let imageUrl: string | null = null;

  if (payload.imageFile) {
    const compressed = await compressChatImageToFile(payload.imageFile, 1200, 0.8);
    if (isSupabaseConfigured && supabase) {
      const filePath = `chat/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
      const { error: uploadErr } = await supabase.storage
        .from("album-photos")
        .upload(filePath, compressed, { cacheControl: "31536000", upsert: false });
      if (uploadErr) throw new Error(uploadErr.message);
      const { data: pub } = supabase.storage
        .from("album-photos")
        .getPublicUrl(filePath);
      imageUrl = pub.publicUrl;
    } else {
      imageUrl = await compressImageToDataUrl(compressed, 1000, 0.78);
    }
  }

  if (!cleanText && !imageUrl) {
    throw new Error("Tulis pesan atau pilih foto terlebih dahulu.");
  }

  const isUuid =
    typeof payload.sender.id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      payload.sender.id
    );

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("chat_messages")
      .insert({
        sender_id: isUuid ? payload.sender.id : null,
        sender_name: payload.sender.name,
        sender_avatar: payload.sender.avatar_url ?? null,
        sender_accent: payload.sender.accent_color || "#6E5D4F",
        content: cleanText,
        image_url: imageUrl,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as ChatMessage;
  }

  const list = readLocal<ChatMessage[]>(CHAT_LOCAL_KEY, []);
  const created: ChatMessage = {
    id: makeId("msg"),
    sender_id: payload.sender.id,
    sender_name: payload.sender.name,
    sender_avatar: payload.sender.avatar_url ?? null,
    sender_accent: payload.sender.accent_color || "#6E5D4F",
    content: cleanText,
    image_url: imageUrl,
    created_at: new Date().toISOString(),
  };
  writeLocal(CHAT_LOCAL_KEY, [...list, created]);
  return created;
}

export async function deleteChatMessage(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from("chat_messages").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  const list = readLocal<ChatMessage[]>(CHAT_LOCAL_KEY, []);
  writeLocal(
    CHAT_LOCAL_KEY,
    list.filter((m) => m.id !== id)
  );
}

const CHAT_READS_LOCAL_KEY = "bg_demo_chat_reads_v1";

export async function getChatReads(): Promise<ChatReadReceipt[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.from("chat_reads").select("*");
    if (error) return [];
    return (data ?? []) as ChatReadReceipt[];
  }
  return readLocal<ChatReadReceipt[]>(CHAT_READS_LOCAL_KEY, []);
}

export async function markChatRead(user: SessionUser): Promise<ChatReadReceipt | null> {
  const nowIso = new Date().toISOString();
  const isUuid =
    typeof user.id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      user.id
    );

  if (isSupabaseConfigured && supabase) {
    if (!isUuid) return null;
    const { data, error } = await supabase
      .from("chat_reads")
      .upsert(
        {
          member_id: user.id,
          member_name: user.name,
          member_avatar: user.avatar_url ?? null,
          member_accent: user.accent_color || "#6E5D4F",
          last_read_at: nowIso,
        },
        { onConflict: "member_id" }
      )
      .select()
      .single();
    if (error) return null;
    return data as ChatReadReceipt;
  }

  const list = readLocal<ChatReadReceipt[]>(CHAT_READS_LOCAL_KEY, []);
  const record: ChatReadReceipt = {
    member_id: user.id,
    member_name: user.name,
    member_avatar: user.avatar_url ?? null,
    member_accent: user.accent_color || "#6E5D4F",
    last_read_at: nowIso,
  };
  const exists = list.some((r) => r.member_id === user.id);
  const next = exists
    ? list.map((r) => (r.member_id === user.id ? record : r))
    : [...list, record];
  writeLocal(CHAT_READS_LOCAL_KEY, next);
  return record;
}
