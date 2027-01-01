import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { oauthConfigurado, redirectUri, salvarTokens } from "@/lib/mercadopago-loja";

export async function GET(request: NextRequest) {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? request.url;
  const voltar = (resultado: string) => {
    const r = NextResponse.redirect(new URL(`/lojista?mp=${resultado}`, base));
    r.cookies.set("mp_oauth", "", { path: "/api/mercadopago/oauth", maxAge: 0 });
    return r;
  };
  if (!oauthConfigurado()) return voltar("indisponivel");

  const code = request.nextUrl.searchParams.get("code");
  const [state, verifier] = (request.cookies.get("mp_oauth")?.value ?? "").split(".");
  if (!code || !state || !verifier || request.nextUrl.searchParams.get("state") !== state) return voltar("erro");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return voltar("erro");
  const { data: loja } = await supabase.from("lojas").select("id").eq("dono_id", user.id).maybeSingle();
  if (!loja) return voltar("erro");

  try {
    await salvarTokens(loja.id, {
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri(),
      code_verifier: verifier,
    });
  } catch {
    return voltar("erro");
  }
  return voltar("ok");
}
