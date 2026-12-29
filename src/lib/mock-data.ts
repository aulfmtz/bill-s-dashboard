import {
  AlbumEntry,
  AvailabilityVote,
  Hangout,
  Member,
  SavingsPayment,
  SavingsPeriod,
  WishlistPlace,
} from "./types";

export const DEMO_ACCOUNTS: (Member & { password: string })[] = [
  { id: "m-dira", name: "Dira", username: "dira", password: "dira-bills-123", role: "member", accent_color: "#B69121", bio: "Always ready for brunch & aesthetic cafés.", domicile: "Jakarta" },
  { id: "m-rajwa", name: "Rajwa", username: "rajwa", password: "rajwa-bills-123", role: "member", accent_color: "#9D6B53", bio: "Bogor host & weekend planner.", domicile: "Bogor" },
  { id: "m-rasyida", name: "Rasyida", username: "rasyida", password: "rasyida-bills-123", role: "member", accent_color: "#7B6D8D", bio: "Warm heart, soft glam lover.", domicile: "Bogor" },
  { id: "m-namira", name: "Namira", username: "namira", password: "namira-bills-123", role: "member", accent_color: "#6B8E78", bio: "Matcha enthusiast & travel dreamer.", domicile: "Jakarta" },
  { id: "m-napp", name: "Napp", username: "napp", password: "napp-bills-123", role: "member", accent_color: "#A85C68", bio: "Spontaneous trips & sweet treats.", domicile: "Depok" },
  { id: "m-adhwa", name: "Adhwa", username: "adhwa", password: "adhwa-bills-123", role: "member", accent_color: "#8C7A5B", bio: "Chic palettes & good conversations.", domicile: "Jakarta" },
  { id: "m-aul", name: "Aul", username: "aul", password: "aul-bills-123", role: "member", accent_color: "#5D737E", bio: "Keeping the circle connected.", domicile: "Jakarta" },
  { id: "m-admin", name: "Admin", username: "admin", password: "admin-bills-123", role: "admin", accent_color: "#191614", bio: "Pengelola jadwal, itinerary, dan kas Billionaire Girls." },
];

export const INITIAL_HANGOUTS: Hangout[] = [
  {
    id: "h-bogor-26",
    title: "The Girls' Weekend — Kebun Raya & Bogor Tour",
    event_date: "2026-12-26",
    event_time: "06.00 – 18.00 WIB",
    location: "Kebun Raya Bogor & Rajwa's House",
    maps_url: "https://maps.google.com/?q=Kebun+Raya+Bogor",
    dresscode:
      "Sporty Chic & Comfy Casual — outfit nyaman untuk light workout pagi di Kebun Raya, lalu rapi santai saat berkunjung ke Mahad Aisyah.",
    dresscode_palette: ["#FAF8F4", "#D8E2DC", "#C5A880", "#4A5759"],
    itinerary: [
      {
        time: "Fri · Flex",
        activity: "Arrived at Rajwa's House",
        note: "Check-in & kumpul awal The Girls' Weekend (Bogor Edition)",
      },
      {
        time: "06.00",
        activity: "Get Ready for Kebun Raya",
      },
      {
        time: "06.30",
        activity: "Head to Kebun Raya",
      },
      {
        time: "07.00 – 09.00",
        activity: "Light Workout at Kebun Raya",
      },
      {
        time: "09.00 – 10.30",
        activity: "Grab Breakfast in Bogor Kota",
      },
      {
        time: "10.45 / 11.00",
        activity: "Head Back to Rajwa's House",
      },
      {
        time: "13.00",
        activity: "Visit Mahad Aisyah (Rasy)",
      },
      {
        time: "17.00 / 18.00",
        activity: "Go Back to Rajwa's House",
      },
    ],
    notes:
      "If there are any additional activities or time adjustments, let's discuss!",
    is_active: true,
  },
  {
    id: "h-deflore-27",
    title: "A Little Fancy Brunch — De Flore, Bogor",
    event_date: "2026-12-27",
    event_time: "09.00 AM WIB",
    location: "De Flore, Bogor",
    maps_url: "https://share.google/LqSH0EY3sdpXCYU5S",
    dresscode:
      "MODEST CHIC — A little extra, a lot of elegance. Beautiful outer abayas, flowy silhouettes, elegant fabrics, pretty hijab styling, and chic accessories. Soft glam makeup is a MUST!",
    dresscode_palette: ["#FAF8F4", "#EAD5D8", "#C5A880", "#6E2335"],
    itinerary: [
      {
        time: "06.00",
        activity: "Shower, Do Makeup, Get Dressed Up",
        note: "Beauty prep: soft glam makeup, get all dolled up & look our absolute best",
      },
      {
        time: "08.00",
        activity: "Head to Brunch",
      },
      {
        time: "08.45",
        activity: "Arrive at the Venue",
        note: "Arriving before opening time to secure our table and avoid the waiting list",
      },
      {
        time: "09.00",
        activity: "A Little Fancy Brunch",
        note: "Spend a lovely morning together at De Flore, Bogor",
      },
      {
        time: "11.00",
        activity: "Finished Brunch",
      },
    ],
    notes:
      "We'll be arriving before opening time to secure our table and avoid the waiting list, so please make sure to be on time, ladies! Can't wait to see all my pretty ladies.",
    is_active: true,
  },
];

export const INITIAL_WISHLIST: WishlistPlace[] = [
  {
    id: "w-1",
    name: "Makkah (Umroh insyaaAllah)",
    category: "Spiritual Trip",
    location: "Makkah & Madinah, Arab Saudi",
    estimated_budget: "Tabungan Bersama & Niat Baik",
    notes: "Impian terbesar Billionaire Girls untuk berangkat ibadah Umroh bersama-sama, insyaaAllah.",
    suggested_by: "Billionaire Girls",
    visited: false,
  },
  {
    id: "w-2",
    name: "Dubai",
    category: "International Trip",
    location: "Dubai, Uni Emirat Arab",
    estimated_budget: "Dream Trip",
    notes: "Desert safari, fine dining, dan jalan-jalan cantik di Downtown Dubai.",
    suggested_by: "Billionaire Girls",
    visited: false,
  },
  {
    id: "w-3",
    name: "Singapore",
    category: "International Trip",
    location: "Singapura",
    estimated_budget: "Short Getaway",
    notes: "City stroll, café hopping, shopping di Orchard & Marina Bay.",
    suggested_by: "Billionaire Girls",
    visited: false,
  },
  {
    id: "w-4",
    name: "Malaysia",
    category: "International Trip",
    location: "Kuala Lumpur, Malaysia",
    estimated_budget: "Weekend Escape",
    notes: "Kulineran, modest fashion shopping, dan staycation bareng di KL.",
    suggested_by: "Billionaire Girls",
    visited: false,
  },
];

export const INITIAL_VOTES: AvailabilityVote[] = [
  // 2027-01-10: Semua 7 orang bisa ikut
  { id: "v-1", member_id: "m-dira", available_date: "2027-01-10" },
  { id: "v-2", member_id: "m-rajwa", available_date: "2027-01-10" },
  { id: "v-3", member_id: "m-rasyida", available_date: "2027-01-10" },
  { id: "v-4", member_id: "m-namira", available_date: "2027-01-10" },
  { id: "v-5", member_id: "m-napp", available_date: "2027-01-10" },
  { id: "v-6", member_id: "m-adhwa", available_date: "2027-01-10" },
  { id: "v-7", member_id: "m-aul", available_date: "2027-01-10" },

  // 2027-01-17: 6 orang bisa (1 orang gabisa: Adhwa)
  { id: "v-8", member_id: "m-dira", available_date: "2027-01-17" },
  { id: "v-9", member_id: "m-rajwa", available_date: "2027-01-17" },
  { id: "v-10", member_id: "m-rasyida", available_date: "2027-01-17" },
  { id: "v-11", member_id: "m-namira", available_date: "2027-01-17" },
  { id: "v-12", member_id: "m-napp", available_date: "2027-01-17" },
  { id: "v-13", member_id: "m-aul", available_date: "2027-01-17" },

  // 2027-01-24: 5 orang bisa (2 orang gabisa: Rasyida, Napp)
  { id: "v-14", member_id: "m-dira", available_date: "2027-01-24" },
  { id: "v-15", member_id: "m-rajwa", available_date: "2027-01-24" },
  { id: "v-16", member_id: "m-namira", available_date: "2027-01-24" },
  { id: "v-17", member_id: "m-adhwa", available_date: "2027-01-24" },
  { id: "v-18", member_id: "m-aul", available_date: "2027-01-24" },
];

export const INITIAL_SAVINGS_PERIODS: SavingsPeriod[] = [
  { id: "p-2026-12", period_key: "2026-12", label: "Desember 2026", target_amount: 35000 },
  { id: "p-2027-01", period_key: "2027-01", label: "Januari 2027", target_amount: 35000 },
];

export const INITIAL_SAVINGS_PAYMENTS: SavingsPayment[] = [
  { id: "sp-1", period_id: "p-2026-12", member_id: "m-dira", paid_amount: 35000, is_paid: true, paid_at: "2026-12-05T09:00:00Z" },
  { id: "sp-2", period_id: "p-2026-12", member_id: "m-rajwa", paid_amount: 35000, is_paid: true, paid_at: "2026-12-06T11:30:00Z" },
  { id: "sp-3", period_id: "p-2026-12", member_id: "m-rasyida", paid_amount: 35000, is_paid: true, paid_at: "2026-12-07T14:20:00Z" },
  { id: "sp-4", period_id: "p-2026-12", member_id: "m-namira", paid_amount: 20000, is_paid: false, note: "Sudah transfer sebagian, sisa menyusul" },
  { id: "sp-5", period_id: "p-2026-12", member_id: "m-napp", paid_amount: 35000, is_paid: true, paid_at: "2026-12-10T08:15:00Z" },
  { id: "sp-6", period_id: "p-2026-12", member_id: "m-adhwa", paid_amount: 0, is_paid: false },
  { id: "sp-7", period_id: "p-2026-12", member_id: "m-aul", paid_amount: 35000, is_paid: true, paid_at: "2026-12-04T16:45:00Z" },

  { id: "sp-8", period_id: "p-2027-01", member_id: "m-dira", paid_amount: 35000, is_paid: true, paid_at: "2026-12-28T10:00:00Z" },
  { id: "sp-9", period_id: "p-2027-01", member_id: "m-aul", paid_amount: 35000, is_paid: true, paid_at: "2026-12-29T09:15:00Z" },
];

export const INITIAL_ALBUM: AlbumEntry[] = [
  {
    id: "a-1",
    title: "Golden Hour Brunch",
    caption: "Sore santai sambil menyusun rencana liburan tahun depan. Semua kompak pakai tone earth & ivory.",
    event_date: "2026-11-22",
    location: "Kopi & Patisserie, Kemang",
    image_url: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80",
    photos: [
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1200&q=80",
    ],
    drive_url: "https://drive.google.com",
    uploaded_by_name: "Dira",
    uploaded_by_id: "m-dira",
  },
  {
    id: "a-2",
    title: "Afternoon Matcha Catch-up",
    caption: "Sesi foto spontan setelah hujan reda, akhirnya bisa kumpul lengkap lagi.",
    event_date: "2026-10-18",
    location: "Senopati, Jakarta",
    image_url: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1200&q=80",
    photos: [
      "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=1200&q=80",
    ],
    drive_url: null,
    uploaded_by_name: "Aul",
    uploaded_by_id: "m-aul",
  },
  {
    id: "a-3",
    title: "Evening Dinner Celebration",
    caption: "Merayakan pencapaian baru bareng-bareng di penghujung bulan.",
    event_date: "2026-09-28",
    location: "SCBD, Jakarta",
    image_url: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=80",
    photos: [
      "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c?auto=format&fit=crop&w=1200&q=80",
    ],
    drive_url: null,
    uploaded_by_name: "Rajwa",
    uploaded_by_id: "m-rajwa",
  },
];
