"use client";

import { ChangeEvent, FormEvent, KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Download,
  ImagePlus,
  Loader2,
  Maximize2,
  MessageCircle,
  Minimize2,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  deleteChatMessage,
  getChatMessages,
  getChatReads,
  markChatRead,
  sendChatMessage,
} from "@/lib/data-service";
import { getInitials } from "@/lib/format";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { ChatMessage, ChatReadReceipt } from "@/lib/types";
import { HoldToConfirmButton } from "@/components/ui/HoldToConfirmButton";

function formatTime(iso: string): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function formatDayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(d, now)) return "Hari Ini";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return "Kemarin";

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

async function downloadChatPhoto(url: string) {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error("fetch failed");
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = `life-update-${Date.now()}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function LiveChatSidebar() {
  const { user, isAdmin, isMember } = useAuth();
  const [open, setOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [readReceipts, setReadReceipts] = useState<ChatReadReceipt[]>([]);
  const [expandedReadMsgId, setExpandedReadMsgId] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Composer state
  const [text, setText] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  // Lightbox image preview
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Push Notification & In-App Toast state
  const [pushSupported, setPushSupported] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushHint, setPushHint] = useState<string | null>(null);
  const [incomingToast, setIncomingToast] = useState<{
    senderName: string;
    preview: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Realtime typing indicator (Supabase Broadcast, zero database writes)
  const [typingUsers, setTypingUsers] = useState<
    Record<string, { name: string; expiresAt: number }>
  >({});
  const channelRef = useRef<ReturnType<NonNullable<typeof supabase>["channel"]> | null>(
    null
  );
  const lastTypingSentRef = useRef<number>(0);
  const stopTypingTimerRef = useRef<number | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);
  const openRef = useRef(open);
  openRef.current = open;

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    window.setTimeout(() => {
      const el = listRef.current;
      if (el) el.scrollTo({ top: el.scrollHeight, behavior });
    }, 40);
  }, []);

  const syncReadReceipt = useCallback(async () => {
    if (!user) return;
    const saved = await markChatRead(user);
    if (saved) {
      setReadReceipts((prev) => {
        const exists = prev.some((r) => r.member_id === saved.member_id);
        return exists
          ? prev.map((r) => (r.member_id === saved.member_id ? saved : r))
          : [...prev, saved];
      });
    }
  }, [user]);

  const fetchLatestMessages = useCallback(
    async (scrollAfter = false) => {
      try {
        const [res, reads] = await Promise.all([
          getChatMessages(40),
          getChatReads(),
        ]);
        setMessages((prev) => {
          // Pertahankan pesan lama yang sudah di-load jika ada, lalu gabungkan terbaru
          const map = new Map<string, ChatMessage>();
          for (const m of prev) map.set(m.id, m);
          for (const m of res.messages) map.set(m.id, m);
          return Array.from(map.values()).sort((a, b) =>
            a.created_at.localeCompare(b.created_at)
          );
        });
        setReadReceipts(reads);
        setHasMore((prev) => prev || res.hasMore);
        if (scrollAfter) scrollToBottom("smooth");
      } catch {
        // ignore transient fetch errors
      }
    },
    [scrollToBottom]
  );

  const handleManualRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const [res, reads] = await Promise.all([
        getChatMessages(40),
        getChatReads(),
      ]);
      setMessages(res.messages);
      setReadReceipts(reads);
      setHasMore(res.hasMore);
      if (openRef.current) syncReadReceipt();
      scrollToBottom("smooth");
    } finally {
      setRefreshing(false);
    }
  };

  // Load initial messages & read receipts when logged in
  useEffect(() => {
    if (!isMember) {
      setMessages([]);
      setReadReceipts([]);
      setOpen(false);
      setFullscreen(false);
      return;
    }

    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const [res, reads] = await Promise.all([
          getChatMessages(40),
          getChatReads(),
        ]);
        if (!cancelled) {
          setMessages(res.messages);
          setReadReceipts(reads);
          setHasMore(res.hasMore);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();

    // Otomatis sinkronkan ulang pesan & read receipts saat kembali membuka aplikasi/tab
    const onResume = () => {
      if (document.visibilityState === "visible") {
        fetchLatestMessages(openRef.current);
        if (openRef.current) syncReadReceipt();
      }
    };
    document.addEventListener("visibilitychange", onResume);
    window.addEventListener("focus", onResume);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onResume);
      window.removeEventListener("focus", onResume);
    };
  }, [isMember, fetchLatestMessages, syncReadReceipt]);

  // Subscribe to Supabase Realtime for live incoming/deleted messages & typing indicator
  useEffect(() => {
    if (!isMember || !isSupabaseConfigured || !supabase) return;

    const channel = supabase
      .channel("bg-life-update-chat", {
        config: { broadcast: { self: false } },
      })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages" },
        (payload) => {
          const incoming = payload.new as ChatMessage;
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });
          if (incoming.sender_id) {
            setTypingUsers((prev) => {
              if (!prev[incoming.sender_id!]) return prev;
              const next = { ...prev };
              delete next[incoming.sender_id!];
              return next;
            });
          }
          if (openRef.current) {
            scrollToBottom("smooth");
            syncReadReceipt();
          } else if (incoming.sender_id !== user?.id) {
            setUnreadCount((c) => c + 1);
            const preview = incoming.content?.trim()
              ? incoming.content.trim().slice(0, 80)
              : incoming.image_url
              ? "Mengirim foto baru"
              : "Mengirim pesan baru";
            setIncomingToast({ senderName: incoming.sender_name, preview });
            if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
            toastTimerRef.current = window.setTimeout(
              () => setIncomingToast(null),
              5000
            );
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "chat_messages" },
        (payload) => {
          const deletedId = (payload.old as { id?: string })?.id;
          if (deletedId) {
            setMessages((prev) => prev.filter((m) => m.id !== deletedId));
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_reads" },
        (payload) => {
          const row = payload.new as ChatReadReceipt | undefined;
          if (!row?.member_id) return;
          setReadReceipts((prev) => {
            const exists = prev.some((r) => r.member_id === row.member_id);
            return exists
              ? prev.map((r) => (r.member_id === row.member_id ? row : r))
              : [...prev, row];
          });
        }
      )
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const data = payload as {
          userId?: string;
          name?: string;
          isTyping?: boolean;
        };
        if (!data?.userId || !data?.name || data.userId === user?.id) return;
        setTypingUsers((prev) => {
          if (!data.isTyping) {
            if (!prev[data.userId!]) return prev;
            const next = { ...prev };
            delete next[data.userId!];
            return next;
          }
          return {
            ...prev,
            [data.userId!]: {
              name: data.name!,
              expiresAt: Date.now() + 3200,
            },
          };
        });
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      supabase?.removeChannel(channel);
    };
  }, [isMember, user?.id, scrollToBottom]);

  // Auto-expire stale typing indicators
  useEffect(() => {
    if (Object.keys(typingUsers).length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setTypingUsers((prev) => {
        let changed = false;
        const next: Record<string, { name: string; expiresAt: number }> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (v.expiresAt > now) next[k] = v;
          else changed = true;
        }
        return changed ? next : prev;
      });
    }, 900);
    return () => window.clearInterval(timer);
  }, [typingUsers]);

  const broadcastTyping = useCallback(
    (isTyping: boolean) => {
      if (!channelRef.current || !user) return;
      channelRef.current.send({
        type: "broadcast",
        event: "typing",
        payload: { userId: user.id, name: user.name, isTyping },
      });
    },
    [user]
  );

  const handleTextChange = (value: string) => {
    setText(value);
    if (!value.trim()) {
      if (stopTypingTimerRef.current) {
        window.clearTimeout(stopTypingTimerRef.current);
        stopTypingTimerRef.current = null;
      }
      broadcastTyping(false);
      return;
    }

    const now = Date.now();
    if (now - lastTypingSentRef.current > 1200) {
      lastTypingSentRef.current = now;
      broadcastTyping(true);
    }

    if (stopTypingTimerRef.current) {
      window.clearTimeout(stopTypingTimerRef.current);
    }
    stopTypingTimerRef.current = window.setTimeout(() => {
      broadcastTyping(false);
      stopTypingTimerRef.current = null;
    }, 2400);
  };

  // Register Service Worker, check push status, and handle notification click open
  useEffect(() => {
    if (!isMember || typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    if (params.get("chat") === "open") {
      setOpen(true);
      params.delete("chat");
      const nextUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState(null, "", nextUrl);
    }

    if (!("serviceWorker" in navigator)) return;

    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === "BG_OPEN_CHAT") {
        setOpen(true);
      }
    };
    navigator.serviceWorker.addEventListener("message", onSwMessage);

    const initPush = async () => {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        const canPush = "PushManager" in window && "Notification" in window;
        setPushSupported(canPush);
        if (canPush) {
          const existing = await reg.pushManager.getSubscription();
          setPushEnabled(Boolean(existing));
        }
      } catch {
        setPushSupported(false);
      }
    };
    initPush();

    return () => {
      navigator.serviceWorker.removeEventListener("message", onSwMessage);
    };
  }, [isMember]);

  const handleTogglePush = async () => {
    if (pushBusy) return;
    setPushHint(null);

    if (!pushSupported) {
      setPushHint(
        "Di iPhone, pasang web ke Home Screen dulu (Share → Add to Home Screen) agar notifikasi layar kunci aktif."
      );
      return;
    }

    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidKey) {
      setPushHint("Kunci notifikasi belum dikonfigurasi.");
      return;
    }

    setPushBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();

      if (existing) {
        const endpoint = existing.endpoint;
        await existing.unsubscribe();
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ endpoint }),
        });
        setPushEnabled(false);
        setPushHint("Notifikasi dimatikan untuk perangkat ini.");
      } else {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          setPushHint("Izin notifikasi ditolak di pengaturan browser/HP.");
          return;
        }
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey) as BufferSource,
        });
        const res = await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(sub.toJSON()),
        });
        if (!res.ok) throw new Error("Gagal menyimpan langganan notifikasi.");
        setPushEnabled(true);
        setPushHint("Notifikasi aktif! Pesan baru akan masuk ke layar HP-mu.");
      }
    } catch (err) {
      setPushHint(
        err instanceof Error ? err.message : "Gagal mengatur notifikasi."
      );
    } finally {
      setPushBusy(false);
    }
  };

  // Beri tahu Service Worker apakah user sedang berada di dalam room chat Life Update
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    const notifySw = () => {
      const isViewingChat = open && document.visibilityState === "visible";
      navigator.serviceWorker.controller?.postMessage({
        type: "BG_CHAT_STATE",
        open: isViewingChat,
      });
    };
    notifySw();
    document.addEventListener("visibilitychange", notifySw);
    return () => {
      document.removeEventListener("visibilitychange", notifySw);
      navigator.serviceWorker.controller?.postMessage({
        type: "BG_CHAT_STATE",
        open: false,
      });
    };
  }, [open]);

  // Scroll to bottom, resync & mark messages read when opening drawer
  useEffect(() => {
    if (open) {
      setUnreadCount(0);
      setIncomingToast(null);
      fetchLatestMessages(true);
      syncReadReceipt();
    }
  }, [open, fetchLatestMessages, syncReadReceipt]);

  // Escape closes lightbox or drawer
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        if (lightboxImage) setLightboxImage(null);
        else setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, lightboxImage]);

  if (!isMember || !user) return null;

  const handleLoadOlder = async () => {
    if (!messages.length || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const oldest = messages[0].created_at;
      const res = await getChatMessages(40, oldest);
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const uniqueOlder = res.messages.filter((m) => !existingIds.has(m.id));
        return [...uniqueOlder, ...prev];
      });
      setHasMore(res.hasMore);
    } finally {
      setLoadingOlder(false);
    }
  };

  const handlePickPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    if (!f) return;
    setImageFile(f);
    setImagePreview(URL.createObjectURL(f));
    setSendError(null);
    e.target.value = "";
  };

  const clearPickedPhoto = () => {
    setImageFile(null);
    setImagePreview(null);
  };

  const handleSend = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (sending) return;
    if (!text.trim() && !imageFile) return;

    if (stopTypingTimerRef.current) {
      window.clearTimeout(stopTypingTimerRef.current);
      stopTypingTimerRef.current = null;
    }
    broadcastTyping(false);

    setSendError(null);
    setSending(true);
    try {
      const created = await sendChatMessage({
        sender: user,
        content: text,
        imageFile,
      });
      const sentText = text;
      const hadImage = Boolean(imageFile);
      setMessages((prev) =>
        prev.some((m) => m.id === created.id) ? prev : [...prev, created]
      );
      setText("");
      clearPickedPhoto();
      scrollToBottom("smooth");

      // Fire-and-forget Web Push notification to other subscribed members
      fetch("/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          senderName: user.name,
          content: sentText,
          hasImage: hadImage,
        }),
      }).catch(() => {});
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : "Gagal mengirim pesan."
      );
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleDelete = async (id: string) => {
    await deleteChatMessage(id);
    setMessages((prev) => prev.filter((m) => m.id !== id));
  };

  const typingNames = Object.values(typingUsers).map((t) => t.name);
  const typingLabel =
    typingNames.length === 1
      ? `${typingNames[0]} sedang mengetik...`
      : typingNames.length === 2
      ? `${typingNames[0]} dan ${typingNames[1]} sedang mengetik...`
      : typingNames.length > 2
      ? `${typingNames[0]}, ${typingNames[1]}, dan ${typingNames.length - 2} lainnya sedang mengetik...`
      : null;

  return (
    <>
      {/* In-App Preview Toast when new message arrives while sidebar is closed */}
      {incomingToast && !open && (
        <button
          type="button"
          onClick={() => {
            setIncomingToast(null);
            setOpen(true);
          }}
          className="fixed left-1/2 top-20 z-50 -translate-x-1/2 flex max-w-sm items-center gap-3 rounded-[10px] border border-[var(--border-gold)] bg-[var(--surface)] px-4 py-3 text-left shadow-xl transition-transform hover:scale-[1.01] cursor-pointer"
        >
          <MessageCircle
            className="h-4 w-4 shrink-0 text-[var(--accent)]"
            strokeWidth={1.75}
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--ink)]">
              Life Update · {incomingToast.senderName}
            </p>
            <p className="truncate text-xs text-[var(--ink-muted)]">
              {incomingToast.preview}
            </p>
          </div>
        </button>
      )}

      {/* Floating Trigger Button (only for logged-in Members & Admin) */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Buka Life Update Live Chat"
          className="fixed bottom-20 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-[var(--ink)] px-4 py-3 text-xs font-medium text-[#F6F5F2] shadow-lg transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] md:bottom-6 md:right-6 cursor-pointer"
        >
          <MessageCircle className="h-4 w-4" strokeWidth={1.75} />
          <span>Life Update</span>
          {unreadCount > 0 && (
            <span className="ml-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#B69121] px-1.5 text-[10px] font-semibold text-white tabular-nums">
              {unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Backdrop when sidebar open (non-fullscreen) */}
      {open && !fullscreen && (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-40 bg-[#231E1B]/25 transition-opacity"
        />
      )}

      {/* Sidebar / Fullscreen Chat Drawer */}
      {open && (
        <aside
          aria-label="Life Update Live Chat"
          className={`fixed z-50 flex flex-col bg-[var(--canvas)] shadow-2xl transition-all duration-200 ${
            fullscreen
              ? "inset-0 h-[100dvh] w-screen"
              : "inset-y-0 right-0 h-[100dvh] w-full sm:w-[430px] border-l border-[var(--border)]"
          }`}
        >
          {/* Chat Header */}
          <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-serif-display text-2xl leading-none text-[var(--ink)]">
                  Life Update
                </h2>
                <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#1D5C36] bg-[#EBF4EE] rounded-full px-2 py-0.5">
                  Live
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-[var(--ink-muted)] truncate">
                Ruang cerita &amp; foto khusus Billionaire Girls
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={refreshing}
                aria-label="Muat ulang pesan chat"
                title="Refresh pesan"
                className="rounded-full p-2 text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)] cursor-pointer"
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                  strokeWidth={1.75}
                />
              </button>
              <button
                type="button"
                onClick={handleTogglePush}
                disabled={pushBusy}
                aria-label={
                  pushEnabled
                    ? "Matikan notifikasi pesan baru"
                    : "Aktifkan notifikasi pesan baru"
                }
                title={
                  pushEnabled
                    ? "Notifikasi aktif (klik untuk matikan)"
                    : "Aktifkan notifikasi ke HP/browser"
                }
                className={`rounded-full p-2 transition-colors cursor-pointer ${
                  pushEnabled
                    ? "bg-[#EBF4EE] text-[#1D5C36] hover:bg-[#DCECE1]"
                    : "text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)]"
                }`}
              >
                {pushEnabled ? (
                  <Bell className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <BellOff className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>
              <button
                type="button"
                onClick={() => setFullscreen((f) => !f)}
                aria-label={fullscreen ? "Kecilkan ke sidebar" : "Perbesar layar penuh"}
                title={fullscreen ? "Mode Sidebar" : "Mode Fullscreen"}
                className="rounded-full p-2 text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)] cursor-pointer"
              >
                {fullscreen ? (
                  <Minimize2 className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <Maximize2 className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup chat"
                className="rounded-full p-2 text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* Push Notification Status Hint Banner */}
          {pushHint && (
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-elevated)]/70 px-5 py-2 text-[11px] text-[var(--ink)]">
              <span>{pushHint}</span>
              <button
                type="button"
                onClick={() => setPushHint(null)}
                aria-label="Tutup info notifikasi"
                className="p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="h-3 w-3" strokeWidth={2} />
              </button>
            </div>
          )}

          {/* Messages Feed */}
          <div
            ref={listRef}
            className="flex-1 overflow-y-auto px-4 py-5 sm:px-6"
          >
            <div className={`mx-auto space-y-4 ${fullscreen ? "max-w-3xl" : ""}`}>
              {hasMore && (
                <div className="flex justify-center pb-2">
                  <button
                    type="button"
                    onClick={handleLoadOlder}
                    disabled={loadingOlder}
                    className="luxe-btn-ghost py-1.5 px-4 text-xs"
                  >
                    {loadingOlder ? "Memuat..." : "Muat pesan sebelumnya"}
                  </button>
                </div>
              )}

              {loading ? (
                <div className="flex items-center justify-center py-12 text-xs text-[var(--ink-muted)] gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Memuat percakapan...</span>
                </div>
              ) : messages.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <p className="font-serif-display text-2xl text-[var(--ink)]">
                    Belum ada life update
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Jadilah yang pertama berbagi cerita atau foto hari ini!
                  </p>
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const isMine =
                    msg.sender_id === user.id ||
                    (!msg.sender_id && msg.sender_name === user.name);
                  const canDelete = isMine || isAdmin;
                  const dayLabel = formatDayLabel(msg.created_at);
                  const prevDayLabel =
                    idx > 0 ? formatDayLabel(messages[idx - 1].created_at) : null;
                  const showDayDivider = dayLabel !== prevDayLabel;
                  const isLastMessage = idx === messages.length - 1;

                  // Daftar member lain yang sudah membaca pesan ini (last_read_at >= created_at)
                  const readersForMsg = readReceipts.filter(
                    (r) =>
                      r.member_id !== msg.sender_id &&
                      r.member_id !== user.id &&
                      new Date(r.last_read_at).getTime() >=
                        new Date(msg.created_at).getTime() - 2000
                  );
                  const isExpandedRead = expandedReadMsgId === msg.id;

                  return (
                    <div key={msg.id} className="space-y-3">
                      {showDayDivider && (
                        <div className="flex justify-center py-1">
                          <span className="rounded-full bg-[var(--surface-elevated)] px-3 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                            {dayLabel}
                          </span>
                        </div>
                      )}

                      <div
                        className={`flex items-end gap-2.5 ${
                          isMine ? "justify-end" : "justify-start"
                        }`}
                      >
                        {!isMine && (
                          <div className="shrink-0 mb-1">
                            {msg.sender_avatar ? (
                              <img
                                src={msg.sender_avatar}
                                alt={msg.sender_name}
                                className="h-8 w-8 rounded-full object-cover"
                              />
                            ) : (
                              <span
                                className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                                style={{
                                  backgroundColor: msg.sender_accent || "#6E5D4F",
                                }}
                              >
                                {getInitials(msg.sender_name)}
                              </span>
                            )}
                          </div>
                        )}

                        <div
                          className={`group max-w-[80%] sm:max-w-[75%] space-y-1 ${
                            isMine ? "items-end text-right" : "items-start text-left"
                          }`}
                        >
                          {!isMine && (
                            <p className="px-1 text-[11px] font-medium text-[var(--ink-muted)]">
                              {msg.sender_name}
                            </p>
                          )}

                          <div
                            className={`inline-block rounded-[10px] px-3.5 py-2.5 text-left text-sm leading-relaxed ${
                              isMine
                                ? "bg-[var(--ink)] text-[#F6F5F2]"
                                : "bg-[var(--surface)] text-[var(--ink)]"
                            }`}
                          >
                            {msg.image_url && (
                              <button
                                type="button"
                                onClick={() => setLightboxImage(msg.image_url!)}
                                className={`block overflow-hidden rounded-[6px] cursor-pointer ${
                                  msg.content ? "mb-2" : ""
                                }`}
                              >
                                <img
                                  src={msg.image_url}
                                  alt={`Foto dari ${msg.sender_name}`}
                                  loading="lazy"
                                  className="max-h-72 w-auto max-w-full object-cover"
                                />
                              </button>
                            )}
                            {msg.content && (
                              <p className="whitespace-pre-wrap break-words">
                                {msg.content}
                              </p>
                            )}
                          </div>

                          <div
                            className={`flex flex-wrap items-center gap-2 px-1 text-[10px] text-[var(--ink-muted)] tabular-nums ${
                              isMine ? "justify-end" : "justify-start"
                            }`}
                          >
                            <span>{formatTime(msg.created_at)}</span>

                            {/* Read receipt indicator (tap to see full list of readers) */}
                            {(isMine || isLastMessage) && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedReadMsgId((curr) =>
                                    curr === msg.id ? null : msg.id
                                  )
                                }
                                title={
                                  readersForMsg.length > 0
                                    ? `Dibaca oleh ${readersForMsg
                                        .map((r) => r.member_name)
                                        .join(", ")}`
                                    : "Belum dibaca member lain"
                                }
                                className="inline-flex items-center gap-1 text-[10px] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                              >
                                {readersForMsg.length > 0 ? (
                                  <>
                                    <CheckCheck
                                      className="h-3 w-3 text-[#1D5C36]"
                                      strokeWidth={2}
                                    />
                                    <span className="flex -space-x-1">
                                      {readersForMsg.slice(0, 4).map((r) =>
                                        r.member_avatar ? (
                                          <img
                                            key={r.member_id}
                                            src={r.member_avatar}
                                            alt={r.member_name}
                                            className="h-3.5 w-3.5 rounded-full object-cover ring-1 ring-[var(--canvas)]"
                                          />
                                        ) : (
                                          <span
                                            key={r.member_id}
                                            className="flex h-3.5 w-3.5 items-center justify-center rounded-full text-[7px] font-bold text-white ring-1 ring-[var(--canvas)]"
                                            style={{
                                              backgroundColor:
                                                r.member_accent || "#6E5D4F",
                                            }}
                                          >
                                            {getInitials(r.member_name)}
                                          </span>
                                        )
                                      )}
                                    </span>
                                    <span>
                                      {isLastMessage
                                        ? `Dibaca ${readersForMsg.length}`
                                        : readersForMsg.length}
                                    </span>
                                  </>
                                ) : isMine ? (
                                  <Check className="h-3 w-3 opacity-60" strokeWidth={2} />
                                ) : null}
                              </button>
                            )}

                            {canDelete && (
                              <HoldToConfirmButton
                                onConfirm={() => handleDelete(msg.id)}
                                label="Hapus"
                                confirmTitle="Hapus pesan ini?"
                                confirmDescription="Pesan dan foto di dalamnya akan dihapus permanen untuk semua member. Tahan tombol merah di bawah untuk mengonfirmasi."
                                className="border-none px-1.5 py-0.5 text-[10px] opacity-60 hover:opacity-100"
                              />
                            )}
                          </div>

                          {/* Expanded reader names when tapped */}
                          {isExpandedRead && (
                            <p
                              className={`px-1 text-[10px] text-[var(--ink-muted)] ${
                                isMine ? "text-right" : "text-left"
                              }`}
                            >
                              {readersForMsg.length > 0
                                ? `Dibaca oleh ${readersForMsg
                                    .map((r) => r.member_name)
                                    .join(", ")}`
                                : "Belum dibaca oleh member lain"}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Composer Footer */}
          <form
            onSubmit={handleSend}
            className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6"
          >
            <div className={`mx-auto space-y-2.5 ${fullscreen ? "max-w-3xl" : ""}`}>
              {typingLabel && (
                <p
                  aria-live="polite"
                  className="px-1 text-[11px] italic text-[var(--ink-muted)]"
                >
                  {typingLabel}
                </p>
              )}

              {imagePreview && (
                <div className="relative inline-block">
                  <img
                    src={imagePreview}
                    alt="Pratinjau foto chat"
                    className="h-20 w-20 rounded-[6px] object-cover border border-[var(--border)]"
                  />
                  <button
                    type="button"
                    onClick={clearPickedPhoto}
                    aria-label="Hapus lampiran foto"
                    className="absolute -right-2 -top-2 rounded-full bg-[var(--ink)] p-1 text-white cursor-pointer"
                  >
                    <X className="h-3 w-3" strokeWidth={2} />
                  </button>
                </div>
              )}

              {sendError && (
                <p className="text-xs font-medium text-[#8F2D2D]">{sendError}</p>
              )}

              <div className="flex items-end gap-2">
                <label
                  title="Kirim foto (otomatis dikompresi halus)"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <ImagePlus className="h-4 w-4" strokeWidth={1.75} />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePickPhoto}
                    className="hidden"
                  />
                </label>

                <textarea
                  rows={1}
                  inputMode="text"
                  enterKeyHint="send"
                  value={text}
                  onChange={(e) => handleTextChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Tulis life update hari ini..."
                  className="luxe-input min-h-[44px] max-h-28 resize-none py-2.5"
                />

                <button
                  type="submit"
                  disabled={sending || (!text.trim() && !imageFile)}
                  aria-label="Kirim pesan"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-[#F6F5F2] transition-opacity disabled:opacity-40 cursor-pointer"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>
          </form>
        </aside>
      )}

      {/* Full-Size Photo Preview Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1B1816]/85 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-4xl max-h-[90vh] flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxImage}
              alt="Foto penuh life update"
              className="max-h-[78vh] w-auto rounded-[4px] object-contain"
            />
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => downloadChatPhoto(lightboxImage)}
                className="luxe-btn-primary text-xs py-2 px-4"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Download Foto</span>
              </button>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="rounded-full bg-white/15 px-4 py-2 text-xs font-medium text-white hover:bg-white/25 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
