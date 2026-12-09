import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { checkRateLimit, createSession, verifyPassword } from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  if (!checkRateLimit(`login:${ip}`, 25, 60_000)) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const email = parsed.data.email.toLowerCase().trim();
    const user = await db.queryOne<{
      id: number;
      email: string;
      name: string;
      role: "student" | "admin";
      password_hash: string;
    }>("SELECT id, email, name, role, password_hash FROM users WHERE email = ?", [email]);

    if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
      return NextResponse.json(
        { error: "Incorrect email or password." },
        { status: 401 }
      );
    }

    await createSession(Number(user.id));
    return NextResponse.json({
      user: { id: Number(user.id), email: user.email, name: user.name, role: user.role },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Sign-in failed." }, { status: 500 });
  }
}
