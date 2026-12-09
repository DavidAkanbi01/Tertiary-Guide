import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { checkRateLimit, createSession, hashPassword } from "@/lib/auth";

const registerSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
  name: z.string().trim().min(1, "Enter your name.").max(80).optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  if (!checkRateLimit(`register:${ip}`, 15, 60_000)) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again in a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const email = parsed.data.email.toLowerCase().trim();
    const existing = await db.queryOne<{ id: number }>(
      "SELECT id FROM users WHERE email = ?",
      [email]
    );
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Try signing in instead." },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    const name = parsed.data.name || email.split("@")[0];
    const info = await db.execute(
      "INSERT INTO users (email, password_hash, name, role, created_at) VALUES (?, ?, ?, 'student', ?)",
      [email, hashPassword(parsed.data.password), name, now]
    );

    const userId = info.lastInsertRowid;
    await createSession(userId);

    return NextResponse.json(
      { user: { id: userId, email, name, role: "student" } },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Could not create account." }, { status: 500 });
  }
}
