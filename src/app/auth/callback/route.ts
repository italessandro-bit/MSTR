import { NextResponse, type NextRequest } from "next/server";
import { creaClient } from "@/lib/supabase/server";

// Arrivo dal link di conferma email.
export async function GET(request: NextRequest) {
  const codice = request.nextUrl.searchParams.get("code");
  if (codice) {
    const supabase = await creaClient();
    await supabase.auth.exchangeCodeForSession(codice);
  }
  return NextResponse.redirect(new URL("/", request.url));
}
