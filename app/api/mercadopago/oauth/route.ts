import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/mercadopago";
import { oauthConfigurado, redirectUri } from "@/lib/mercadopago-loja";

async function minhaLoja() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("lojas").select("id").eq("dono_id", user.id).maybeSingle();
  return data?.id as string | undefined;
}

// Inicia a conexão: leva o lojista ao Mercado Pago (com state e PKCE).
export async function GET(request: Request) {
  if (!oauthConfigurado()) return NextResponse.redirect(new URL("/lojista?mp=indisponivel", request.url));
  if (!(await minhaLoja())) return NextResponse.redirect(new URL("/lojista", request.url));

  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const url = new URL("https://auth.mercadopago.com.br/authorization");
  url.search = new URLSearchParams({
    client_id: process.env.MERCADOPAGO_CLIENT_ID!,
    response_type: "code",
    platform_id: "mp",
    state,
    redirect_uri: redirectUri(),
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();

  const resposta = NextResponse.redirect(url);
  resposta.cookies.set("mp_oauth", `${state}.${verifier}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/mercadopago/oauth",
    maxAge: 600,
  });
  return resposta;
}

export async function DELETE() {
  const loja = await minhaLoja();
  if (!loja) return new NextResponse(null, { status: 401 });
  const { error } = await supabaseAdmin().from("mp_contas").delete().eq("loja_id", loja);
  return new NextResponse(null, { status: error ? 500 : 204 });
}
