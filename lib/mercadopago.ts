// Somente servidor: usa chaves secretas. Não importe em componentes "use client".
import { createClient } from "@supabase/supabase-js";

export const supabaseAdmin = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });

export const configurado = () =>
  Boolean(
    process.env.MERCADOPAGO_ACCESS_TOKEN &&
      process.env.MERCADOPAGO_WEBHOOK_SECRET &&
      process.env.SUPABASE_SECRET_KEY &&
      process.env.NEXT_PUBLIC_SITE_URL,
  );

export function mp(caminho: string, init: RequestInit = {}) {
  return fetch(`https://api.mercadopago.com${caminho}`, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
}
