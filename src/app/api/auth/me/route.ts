import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { DEMO_ACCOUNTS } from "@/lib/mock-data";
import {
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/session";
import { SessionUser } from "@/lib/types";

function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (
    !url ||
    !key ||
    url.includes("your-project-id") ||
    key.includes("your-anon-public-key")
  ) {
    return null;
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);

  if (!payload) {
    return NextResponse.json({ user: null }, { status: 200 });
  }

  const supabase = getServerSupabase();
  let user: SessionUser | null = null;

  if (supabase) {
    const { data, error } = await supabase
      .from("members_public")
      .select(
        "id, name, username, role, accent_color, avatar_url, bio, hobby, birthday, domicile, instagram"
      )
      .eq("id", payload.id)
      .maybeSingle();

    if (!error && data) {
      user = data as SessionUser;
    }
  } else {
    const found = DEMO_ACCOUNTS.find((a) => a.id === payload.id);
    if (found) {
      const { password: _pw, ...sessionUser } = found;
      user = sessionUser;
    }
  }

  if (!user) {
    const res = NextResponse.json({ user: null }, { status: 200 });
    res.cookies.set(SESSION_COOKIE_NAME, "", getSessionCookieOptions(0));
    return res;
  }

  return NextResponse.json({ user }, { status: 200 });
}
