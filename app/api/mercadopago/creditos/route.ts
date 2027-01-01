import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { configurado, mp, supabaseAdmin } from "@/lib/mercadopago";

const PACOTES = [10, 25, 50, 100];

export async function POST(request: Request) {
  if (!configurado()) return NextResponse.json({ erro: "Compra de créditos ainda não configurada." }, { status: 503 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return NextResponse.json({ erro: "Faça login." }, { status: 401 });

  const { quantidade } = await request.json().catch(() => ({}));
  if (!PACOTES.includes(quantidade)) return NextResponse.json({ erro: "Pacote inválido." }, { status: 400 });

  const { data: loja } = await supabase.from("lojas").select("id").eq("dono_id", user.id).eq("status", "ativa").maybeSingle();
  if (!loja) return NextResponse.json({ erro: "Sua loja precisa estar aprovada." }, { status: 403 });

  const admin = supabaseAdmin();
  const valor = quantidade * 2; // o preço é definido no servidor
  const { data: compra, error } = await admin
    .from("compras_creditos")
    .insert({ loja_id: loja.id, quantidade, valor })
    .select("id")
    .single();
  if (error) return NextResponse.json({ erro: "Não foi possível iniciar a compra." }, { status: 500 });

  const resposta = await mp("/v1/payments", {
    method: "POST",
    headers: { "X-Idempotency-Key": compra.id },
    body: JSON.stringify({
      transaction_amount: valor,
      payment_method_id: "pix",
      description: `OFFFOOD: ${quantidade} créditos`,
      payer: { email: user.email },
      external_reference: compra.id,
      notification_url: `${process.env.NEXT_PUBLIC_SITE_URL}/api/mercadopago/webhook`,
    }),
  });
  const pagamento = await resposta.json();
  const pix = pagamento.point_of_interaction?.transaction_data;
  if (!resposta.ok || !pix) return NextResponse.json({ erro: "O Mercado Pago recusou a cobrança." }, { status: 502 });

  await admin.from("compras_creditos").update({ mp_payment_id: String(pagamento.id) }).eq("id", compra.id);
  return NextResponse.json({ compra: compra.id, codigo: pix.qr_code, imagem: pix.qr_code_base64 });
}
