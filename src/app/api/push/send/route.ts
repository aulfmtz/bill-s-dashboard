import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import * as webpush from "web-push";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    return NextResponse.json({ skipped: true }, { status: 200 });
  }

  const supabase = getServerSupabase();
  if (!supabase) {
    return NextResponse.json({ skipped: true }, { status: 200 });
  }

  try {
    webpush.setVapidDetails(
      "mailto:hello@bills-diaries.vercel.app",
      publicKey,
      privateKey
    );

    const body = (await request.json()) as {
      senderName?: string;
      content?: string | null;
      hasImage?: boolean;
    };

    const senderName = body.senderName || session.username;
    const trimmed = (body.content ?? "").trim();
    const previewBody = trimmed
      ? trimmed.length > 90
        ? `${trimmed.slice(0, 87)}...`
        : trimmed
      : body.hasImage
      ? "Mengirim foto baru"
      : "Mengirim pesan baru";

    const { data: subs, error } = await supabase
      .from("push_subscriptions")
      .select("id, member_id, endpoint, p256dh, auth")
      .neq("member_id", session.id);

    if (error || !subs || subs.length === 0) {
      return NextResponse.json({ sent: 0 }, { status: 200 });
    }

    const notificationPayload = JSON.stringify({
      title: `Life Update · ${senderName}`,
      body: previewBody,
      url: "/?chat=open",
      icon: "/apple-icon",
      badge: "/apple-icon",
    });

    const staleEndpoints: string[] = [];

    await Promise.allSettled(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            notificationPayload
          );
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            staleEndpoints.push(sub.endpoint);
          }
        }
      })
    );

    if (staleEndpoints.length > 0) {
      await supabase
        .from("push_subscriptions")
        .delete()
        .in("endpoint", staleEndpoints);
    }

    return NextResponse.json({ sent: subs.length - staleEndpoints.length }, { status: 200 });
  } catch {
    return NextResponse.json({ error: "Gagal mengirim push notification." }, { status: 500 });
  }
}
