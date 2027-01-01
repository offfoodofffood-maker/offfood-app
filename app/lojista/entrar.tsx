"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const campo = "w-full rounded-xl border border-neutral-200 bg-white px-4 py-3 outline-orange-500";

export default function Entrar({ indicacao }: { indicacao?: string }) {
  const router = useRouter();
  const [criar, setCriar] = useState(Boolean(indicacao));
  const [msg, setMsg] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Conclui o login quando o lojista volta pelo link de confirmação do e-mail.
  useEffect(() => {
    createClient().auth.getSession().then(({ data }) => {
      if (data.session) router.refresh();
    });
  }, [router]);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("senha"));
    setEnviando(true);
    setMsg("");
    const auth = createClient().auth;
    const { data, error } = criar
      ? await auth.signUp({
          email,
          password,
          options: { data: { ref: indicacao }, emailRedirectTo: `${window.location.origin}/lojista` },
        })
      : await auth.signInWithPassword({ email, password });
    setEnviando(false);
    if (error) return setMsg(criar ? "Não foi possível criar a conta. Tente novamente." : "E-mail ou senha inválidos, ou e-mail não confirmado.");
    if (!data.session) return setMsg("Enviamos um link de confirmação para o seu e-mail. Abra neste mesmo navegador.");
    router.refresh();
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <h2 className="text-xl font-bold">{criar ? "Criar conta" : "Entrar"}</h2>
      <input name="email" type="email" required placeholder="E-mail" aria-label="E-mail" className={campo} />
      <input name="senha" type="password" required minLength={6} placeholder="Senha (mínimo 6 caracteres)" aria-label="Senha" className={campo} />
      {msg && <p role="alert" className="text-sm text-orange-800">{msg}</p>}
      <button disabled={enviando} className="w-full rounded-full bg-orange-600 py-3 font-bold text-white disabled:opacity-60">
        {enviando ? "Aguarde..." : criar ? "Criar conta" : "Entrar"}
      </button>
      <button type="button" onClick={() => { setCriar(!criar); setMsg(""); }} className="w-full text-sm underline">
        {criar ? "Já tenho conta" : "Quero cadastrar minha loja"}
      </button>
    </form>
  );
}
