import { NextResponse } from "next/server";
import { runLazyExpirationCheck } from "@/lib/expiration";

export async function GET() {
  try {
    const result = await runLazyExpirationCheck();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("Cron expire error:", error);
    return NextResponse.json({ error: "Cron expiration check failed" }, { status: 500 });
  }
}
