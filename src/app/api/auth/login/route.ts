import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { DEMO_ACCOUNTS } from "@/lib/mock-data";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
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

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      username?: string;
      password?: string;
    };
    const cleanUser = (body.username ?? "").trim().toLowerCase();
    const password = body.password ?? "";

    if (!cleanUser || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const supabase = getServerSupabase();
    let user: SessionUser | null = null;

    if (supabase) {
      const { data, error } = await supabase.rpc("login_member", {
        p_username: cleanUser,
        p_password: password,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      const row = Array.isArray(data) ? data[0] : data;
      if (row) {
        user = {
          id: row.id,
          name: row.name,
          username: row.username,
          role: row.role,
          accent_color: row.accent_color || "#6E5D4F",
          avatar_url: row.avatar_url ?? null,
          bio: row.bio ?? null,
          hobby: row.hobby ?? null,
          birthday: row.birthday ?? null,
          domicile: row.domicile ?? null,
          instagram: row.instagram ?? null,
        };
      }
    } else {
      const found = DEMO_ACCOUNTS.find(
        (acc) =>
          acc.username.toLowerCase() === cleanUser && acc.password === password
      );
      if (found) {
        const { password: _pw, ...sessionUser } = found;
        user = sessionUser;
      }
    }

    if (!user) {
      return NextResponse.json(
        { error: "Username atau password tidak sesuai." },
        { status: 401 }
      );
    }

    const token = createSessionToken({
      id: user.id,
      username: user.username,
      role: user.role,
    });

    const response = NextResponse.json({ user }, { status: 200 });
    response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    return response;
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses permintaan login." },
      { status: 500 }
    );
  }
}
