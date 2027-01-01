import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/mercadopago";
import { oauthConfigurado } from "@/lib/mercadopago-loja";

// Informa apenas se a loja está conectada; os tokens nunca saem do servidor.
export async function GET() {
  if (!oauthConfigurado()) return NextResponse.json({ configurado: false, conectado: false });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse(null, { status: 401 });
  const { data: loja } = await supabase.from("lojas").select("id").eq("dono_id", user.id).maybeSingle();
  if (!loja) return new NextResponse(null, { status: 404 });
  const { data, error } = await supabaseAdmin().from("mp_contas").select("loja_id").eq("loja_id", loja.id).maybeSingle();
  if (error) return new NextResponse(null, { status: 500 });
  return NextResponse.json({ configurado: true, conectado: Boolean(data) });
}
