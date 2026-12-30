import { AvailabilityVote, Member, TopDateRecommendation } from "./types";

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  })
    .format(amount)
    .replace("Rp\u00a0", "Rp")
    .replace("Rp ", "Rp");
}

export function formatDateLong(dateStr: string): string {
  if (!dateStr) return "-";
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return "-";
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function isVideoUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  if (url.startsWith("data:video/")) return true;
  const clean = url.split("?")[0].toLowerCase();
  return /\.(mp4|mov|webm|m4v|ogg)$/.test(clean);
}

/**
 * Menghitung Top 3 tanggal paling banyak available dari 7 member.
 */
export function computeTopDates(
  votes: AvailabilityVote[],
  members: Member[]
): TopDateRecommendation[] {
  const regularMembers = members.filter((m) => m.role === "member");
  const byDate = new Map<string, Set<string>>();

  for (const vote of votes) {
    if (!byDate.has(vote.available_date)) {
      byDate.set(vote.available_date, new Set());
    }
    byDate.get(vote.available_date)!.add(vote.member_id);
  }

  const ranked: TopDateRecommendation[] = Array.from(byDate.entries()).map(
    ([date, memberIds]) => {
      const availableMembers = regularMembers.filter((m) =>
        memberIds.has(m.id)
      );
      const unavailableMembers = regularMembers.filter(
        (m) => !memberIds.has(m.id)
      );
      const missingCount = unavailableMembers.length;
      const allAvailable = missingCount === 0 && regularMembers.length > 0;
      const statusLabel = allAvailable
        ? "Semua orang bisa ikut"
        : `${missingCount} orang gabisa ikut`;

      return {
        date,
        availableMembers,
        unavailableMembers,
        statusLabel,
        allAvailable,
      };
    }
  );

  ranked.sort((a, b) => {
    if (b.availableMembers.length !== a.availableMembers.length) {
      return b.availableMembers.length - a.availableMembers.length;
    }
    return a.date.localeCompare(b.date);
  });

  return ranked.slice(0, 3);
}
