// Somente servidor: conta Mercado Pago de cada lojista (OAuth) e Pix dos pedidos.
import { mp, supabaseAdmin } from "@/lib/mercadopago";

export const oauthConfigurado = () =>
  Boolean(
    process.env.MERCADOPAGO_CLIENT_ID &&
      process.env.MERCADOPAGO_CLIENT_SECRET &&
      process.env.SUPABASE_SECRET_KEY &&
      process.env.NEXT_PUBLIC_SITE_URL,
  );

export const redirectUri = () => `${process.env.NEXT_PUBLIC_SITE_URL}/api/mercadopago/oauth/callback`;

// Troca um código (ou refresh token) por tokens e guarda na loja.
export async function salvarTokens(lojaId: string, dados: Record<string, string>) {
  const r = await fetch("https://api.mercadopago.com/oauth/token", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.MERCADOPAGO_CLIENT_ID,
      client_secret: process.env.MERCADOPAGO_CLIENT_SECRET,
      ...dados,
    }),
  });
  const t = await r.json();
  if (!r.ok || !t.access_token) throw new Error("Mercado Pago recusou a autorização.");
  const { error } = await supabaseAdmin().from("mp_contas").upsert({
    loja_id: lojaId,
    mp_user_id: String(t.user_id),
    access_token: t.access_token,
    refresh_token: t.refresh_token ?? null,
    expira_em: new Date(Date.now() + t.expires_in * 1000).toISOString(),
    atualizado_em: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  return t.access_token as string;
}

export async function tokenDaLoja(lojaId: string) {
  const { data, error } = await supabaseAdmin()
    .from("mp_contas")
    .select("access_token, refresh_token, expira_em")
    .eq("loja_id", lojaId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const falta = new Date(data.expira_em).getTime() - Date.now();
  if (falta > 7 * 86400_000 || !data.refresh_token || !oauthConfigurado()) return data.access_token as string;
  try {
    return await salvarTokens(lojaId, { grant_type: "refresh_token", refresh_token: data.refresh_token });
  } catch {
    return falta > 0 ? (data.access_token as string) : null;
  }
}

// Consulta o pagamento na API do Mercado Pago e confirma o pedido se estiver pago.
// Pode ser chamada várias vezes: o débito de créditos só acontece uma vez.
export async function conciliarPedido(pedidoId: string, pagamentoId?: string) {
  const admin = supabaseAdmin();
  const { data: pedido, error } = await admin
    .from("pedidos")
    .select("id, loja_id, total, status, pagamento, pago_em, mp_payment_id")
    .eq("id", pedidoId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!pedido || pedido.pagamento === "entrega") return null;

  let pago = Boolean(pedido.pago_em);
  let id = pedido.mp_payment_id ?? pagamentoId;
  // No cartão o pagamento só existe depois do checkout: sem a notificação, busca pelo pedido.
  if (!pago && (id || pedido.pagamento === "cartao")) {
    const token = await tokenDaLoja(pedido.loja_id);
    if (!token) throw new Error("Loja sem conta conectada.");
    const auth = { headers: { Authorization: `Bearer ${token}` } };
    let p = null;
    if (id) {
      const r = await mp(`/v1/payments/${id}`, auth);
      if (!r.ok && r.status !== 404) throw new Error("Falha ao consultar o pagamento.");
      p = r.ok ? await r.json() : null;
    } else {
      const r = await mp(`/v1/payments/search?external_reference=${pedido.id}&status=approved`, auth);
      if (!r.ok) throw new Error("Falha ao consultar o pagamento.");
      p = (await r.json()).results?.[0] ?? null;
      id = p?.id;
    }
    pago = p?.status === "approved" && p.external_reference === pedido.id && Number(p.transaction_amount) >= Number(pedido.total);
    if (pago) {
      const { error: erro } = await admin
        .from("pedidos")
        .update({ pago_em: new Date().toISOString(), mp_payment_id: String(id) })
        .eq("id", pedido.id);
      if (erro) throw new Error(erro.message);
    }
  }

  let status = pedido.status as string;
  if (pago && status === "pendente") {
    const { error: erro } = await admin.rpc("confirmar_pedido", { p_pedido: pedido.id });
    // P0001 = sem créditos: o pedido fica "pago" e o lojista aceita depois de recarregar.
    if (!erro) status = "confirmado";
    else if (erro.code !== "P0001") throw new Error(erro.message);
  }
  return { pago, status };
}
