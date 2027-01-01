"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import CamposLoja, { campo, lerLoja } from "./campos-loja";

const botao = "w-full rounded-full bg-orange-600 py-3 font-bold text-white disabled:opacity-60";

// Cria a loja com os dados guardados no cadastro. Se falhar, /lojista mostra o formulário da loja.
async function concluirCadastro(supabase: SupabaseClient, user: User) {
  const { loja, ref } = user.user_metadata;
  if (loja) await supabase.rpc("cadastrar_loja", { ...loja, p_ref: ref ?? null });
}

export default function Entrar({ indicacao }: { indicacao?: string }) {
  const router = useRouter();
  const [aba, setAba] = useState<"cadastro" | "entrar">("cadastro");
  const [email, setEmail] = useState("");
  const [verificando, setVerificando] = useState(false);
  const [msg, setMsg] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Quem confirmou pelo link do e-mail chega aqui já autenticado.
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      await concluirCadastro(supabase, data.session.user);
      router.refresh();
    });
  }, [router]);

  async function finalizar(supabase: SupabaseClient, user: User) {
    await concluirCadastro(supabase, user);
    router.refresh();
  }

  async function reenviar(destino: string) {
    const { error } = await createClient().auth.resend({ type: "signup", email: destino });
    setMsg(error ? "Aguarde um minuto antes de pedir outro e-mail." : "Enviamos um novo e-mail.");
  }

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const supabase = createClient();
    const endereco = String(f.get("email") ?? email).trim();
    const senha = String(f.get("senha") ?? "");
    setMsg("");
    if (!verificando && aba === "cadastro" && senha !== String(f.get("confirmar"))) {
      return setMsg("As senhas não são iguais.");
    }
    setEnviando(true);

    if (verificando) {
      const { data, error } = await supabase.auth.verifyOtp({ email, token: String(f.get("codigo")).trim(), type: "email" });
      if (error || !data.user) setMsg("Código inválido ou expirado.");
      else await finalizar(supabase, data.user);
    } else if (aba === "cadastro") {
      const { data, error } = await supabase.auth.signUp({
        email: endereco,
        password: senha,
        options: { data: { ref: indicacao, loja: lerLoja(f) }, emailRedirectTo: `${window.location.origin}/lojista` },
      });
      if (error) setMsg("Não foi possível cadastrar. Aguarde um pouco e tente novamente.");
      else if (data.session && data.user) await finalizar(supabase, data.user);
      else if (data.user?.identities?.length === 0) setMsg("Este e-mail já tem conta. Use a aba Entrar.");
      else {
        setEmail(endereco);
        setVerificando(true);
      }
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email: endereco, password: senha });
      if (error?.code === "email_not_confirmed") {
        setEmail(endereco);
        setVerificando(true);
        await reenviar(endereco);
      } else if (error) setMsg("E-mail ou senha inválidos.");
      else await finalizar(supabase, data.user);
    }
    setEnviando(false);
  }

  const aviso = msg && <p role="alert" className="text-sm text-orange-800">{msg}</p>;

  if (verificando) {
    return (
      <form key="codigo" onSubmit={enviar} className="space-y-3">
        <h2 className="text-xl font-bold">Confirme seu e-mail</h2>
        <p className="text-sm">Digite o código de 6 dígitos enviado para <strong>{email}</strong>. Se vier um link no lugar do código, abra-o neste navegador.</p>
        <input name="codigo" required inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} placeholder="000000" aria-label="Código de 6 dígitos" className={`${campo} text-center text-2xl tracking-[0.5em]`} />
        {aviso}
        <button disabled={enviando} className={botao}>{enviando ? "Aguarde..." : "Confirmar e concluir cadastro"}</button>
        <button type="button" onClick={() => reenviar(email)} className="w-full text-sm underline">Reenviar e-mail</button>
        <button type="button" onClick={() => { setVerificando(false); setMsg(""); }} className="w-full text-sm underline">Voltar</button>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {([["cadastro", "Cadastrar nova loja"], ["entrar", "Já tenho conta (Entrar)"]] as const).map(([id, rotulo]) => (
          <button key={id} type="button" aria-pressed={aba === id} onClick={() => { setAba(id); setMsg(""); }}
            className={`rounded-full border px-3 py-2 text-sm font-semibold ${aba === id ? "border-orange-600 bg-orange-600 text-white" : "bg-white"}`}>
            {rotulo}
          </button>
        ))}
      </div>
      <form key={aba} onSubmit={enviar} className="space-y-3">
        {aba === "cadastro" && (
          <>
            {indicacao && <p className="text-sm text-green-800">Você chegou por indicação ({indicacao}).</p>}
            <CamposLoja />
          </>
        )}
        <input name="email" type="email" required autoComplete="email" placeholder="E-mail de acesso" aria-label="E-mail de acesso" className={campo} />
        <input name="senha" type="password" required minLength={6} autoComplete={aba === "cadastro" ? "new-password" : "current-password"} placeholder={aba === "cadastro" ? "Criar senha (mínimo 6 caracteres)" : "Senha"} aria-label="Senha" className={campo} />
        {aba === "cadastro" && (
          <input name="confirmar" type="password" required minLength={6} autoComplete="new-password" placeholder="Confirmar senha" aria-label="Confirmar senha" className={campo} />
        )}
        {aviso}
        <button disabled={enviando} className={botao}>{enviando ? "Aguarde..." : aba === "cadastro" ? "Cadastrar loja" : "Entrar"}</button>
      </form>
    </div>
  );
}
