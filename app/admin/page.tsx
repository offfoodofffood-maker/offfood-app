import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Admin from "./admin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Administração | OFFFOOD", robots: { index: false } };

export default async function PaginaAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <p>Área restrita. <Link href="/lojista" className="underline">Entre na sua conta</Link> e volte a /admin.</p>
      </main>
    );
  }
  // O banco também confere a permissão em cada ação (RLS e RPCs).
  const { data: admin } = await supabase.rpc("sou_admin");
  if (admin !== true) notFound();
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-offfood.png" alt="OffFood" className="mx-auto mt-4 h-16 w-auto" />
      <Admin />
    </>
  );
}
