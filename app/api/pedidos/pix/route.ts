import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { mp, supabaseAdmin } from "@/lib/mercadopago";
import { conciliarPedido, tokenDaLoja } from "@/lib/mercadopago-loja";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const erro = (mensagem: string, status: number) => NextResponse.json({ erro: mensagem }, { status });

// Cria o pedido e cobra (Pix ou cartão) na conta do próprio lojista, sem comissão.
export async function POST(request: Request) {
  if (!process.env.SUPABASE_SECRET_KEY || !process.env.NEXT_PUBLIC_SITE_URL) return erro("Pagamento online indisponível.", 503);
  const b = await request.json().catch(() => null);
  const cartao = b?.forma === "cartao";
  if (!b || !UUID.test(b.loja) || !Array.isArray(b.itens) || (!cartao && !/^\S+@\S+\.\S+$/.test(b.email ?? ""))) {
    return erro("Confira os dados do pedido.", 400);
  }

  const token = await tokenDaLoja(b.loja).catch(() => null);
  if (!token) return erro("Esta loja não está recebendo pagamento online agora.", 409);

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("criar_pedido_atomico", {
    p_loja: b.loja,
    p_itens: b.itens,
    p_nome: b.nome,
    p_whatsapp: b.whatsapp,
    p_endereco: b.endereco,
    p_pagamento: cartao ? "cartao" : "pix",
    p_observacao: typeof b.observacao === "string" ? b.observacao : null,
  });
  if (error) return erro(error.code === "P0001" ? error.message : "Não foi possível criar o pedido.", 400);

  const admin = supabaseAdmin();
  // Não cobra o cliente se a loja não tiver créditos para este pedido.
  const { data: pode } = await admin.rpc("pode_cobrar_pix", { p_pedido: id });
  if (!pode) return erro("Esta loja não pode receber este pedido agora.", 409);

  const { data: pedido } = await admin.from("pedidos").select("total").eq("id", id).single();
  if (!pedido) return erro("Não foi possível criar o pedido.", 500);

  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const aviso = `${site}/api/mercadopago/webhook/pedido?pedido=${id}`;
  const validade = new Date(Date.now() + 60 * 60_000).toISOString().replace("Z", "+00:00");
  const titulo = `OFFFOOD: pedido ${String(id).slice(0, 8)}`;

  if (cartao) {
    const volta = `${site}/pedido/${id}`;
    const r = await mp("/checkout/preferences", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        items: [{ title: titulo, quantity: 1, currency_id: "BRL", unit_price: Number(pedido.total) }],
        external_reference: id,
        notification_url: aviso,
        back_urls: { success: volta, pending: volta, failure: volta },
        auto_return: "approved",
        binary_mode: true, // aprovado ou recusado na hora
        payment_methods: {
          excluded_payment_types: ["ticket", "bank_transfer", "atm", "debit_card", "prepaid_card"].map((t) => ({ id: t })),
        },
        expires: true,
        expiration_date_to: validade,
      }),
    });
    const preferencia = await r.json();
    if (!r.ok || !preferencia.init_point) return erro("O Mercado Pago recusou a cobrança.", 502);
    return NextResponse.json({ pedido: id, url: preferencia.init_point });
  }

  const resposta = await mp("/v1/payments", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "X-Idempotency-Key": String(id) },
    body: JSON.stringify({
      transaction_amount: Number(pedido.total),
      payment_method_id: "pix",
      description: titulo,
      payer: { email: b.email },
      external_reference: id,
      date_of_expiration: validade,
      notification_url: aviso,
    }),
  });
  const pagamento = await resposta.json();
  const pix = pagamento.point_of_interaction?.transaction_data;
  if (!resposta.ok || !pix) return erro("O Mercado Pago recusou a cobrança.", 502);

  const { error: erroGravar } = await admin.from("pedidos").update({ mp_payment_id: String(pagamento.id) }).eq("id", id);
  if (erroGravar) return erro("Não foi possível gerar o Pix.", 500);
  return NextResponse.json({ pedido: id, codigo: pix.qr_code, imagem: pix.qr_code_base64 });
}

// O cliente (sem conta) acompanha o pagamento pelo código do pedido, difícil de adivinhar.
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("pedido") ?? "";
  if (!UUID.test(id)) return erro("Pedido inválido.", 400);
  try {
    const r = await conciliarPedido(id);
    return r ? NextResponse.json(r) : erro("Pedido não encontrado.", 404);
  } catch {
    return erro("Tente novamente.", 502);
  }
}
