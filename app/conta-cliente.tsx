"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { cpfValido } from "@/lib/cpf";

export type Cliente = { nome: string; whatsapp: string; cpf_final: string; bloqueado: boolean };
type Dados = { nome: string; cpf: string; whatsapp: string };

const campo = "w-full rounded-xl border border-neutral-200 bg-white px-4 py-3";
const botao = "w-full rounded-full bg-marca py-3 font-bold text-white disabled:opacity-60";

const salvarCadastro = (d: Dados) =>
  createClient().rpc("cadastrar_cliente", { p_nome: d.nome, p_cpf: d.cpf, p_whatsapp: d.whatsapp });

// undefined = carregando; null = sem conta de cliente.
export function useCliente() {
  const [cliente, setCliente] = useState<Cliente | null>();
  const [logado, setLogado] = useState(false);

  const recarregar = useCallback(async () => {
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    setLogado(Boolean(session));
    if (!session) return setCliente(null);
    let { data } = await supabase.rpc("meu_cadastro");
    // Conclui o cadastro de quem confirmou o e-mail pelo link.
    const pendente = session.user.user_metadata.cliente as Dados | undefined;
    if (!data && pendente) {
      await salvarCadastro(pendente);
      ({ data } = await supabase.rpc("meu_cadastro"));
    }
    setCliente((data as Cliente | null) ?? null);
  }, []);

  useEffect(() => { recarregar(); }, [recarregar]);
  return { cliente, logado, recarregar };
}

export default function ContaCliente({ logado, aoEntrar }: { logado: boolean; aoEntrar: () => unknown }) {
  const [aba, setAba] = useState<"entrar" | "cadastro">("cadastro");
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState(false);
  const [msg, setMsg] = useState("");
  const [enviando, setEnviando] = useState(false);
  const comDados = logado || aba === "cadastro";

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const texto = (k: string) => String(f.get(k) ?? "").trim();
    const dados = { nome: texto("nome"), cpf: texto("cpf").replace(/\D/g, ""), whatsapp: texto("whatsapp").replace(/\D/g, "") };
    if (!codigo && comDados) {
      if (!cpfValido(dados.cpf)) return setMsg("CPF inválido. Confira os números.");
      if (!/^\d{10,13}$/.test(dados.whatsapp)) return setMsg("Informe o WhatsApp com DDD.");
    }
    setEnviando(true);
    setMsg("");
    const supabase = createClient();
    const senha = String(f.get("senha") ?? "");

    if (codigo) {
      const { error } = await supabase.auth.verifyOtp({ email, token: texto("codigo"), type: "email" });
      if (error) setMsg("Código inválido ou expirado.");
      else await aoEntrar();
    } else if (logado) {
      const { error } = await salvarCadastro(dados);
      if (error) setMsg(error.code === "P0001" ? error.message : "Não foi possível salvar.");
      else await aoEntrar();
    } else if (aba === "cadastro") {
      const { data, error } = await supabase.auth.signUp({
        email: texto("email"),
        password: senha,
        options: { data: { cliente: dados }, emailRedirectTo: `${window.location.origin}/pedidos` },
      });
      if (error) setMsg("Não foi possível cadastrar. Aguarde um pouco e tente novamente.");
      else if (data.session) await aoEntrar();
      else if (data.user?.identities?.length === 0) setMsg("Este e-mail já tem conta. Use Entrar.");
      else {
        setEmail(texto("email"));
        setCodigo(true);
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: texto("email"), password: senha });
      if (error?.code === "email_not_confirmed") {
        setEmail(texto("email"));
        setCodigo(true);
        await supabase.auth.resend({ type: "signup", email: texto("email") });
      } else if (error) setMsg("E-mail ou senha inválidos.");
      else await aoEntrar();
    }
    setEnviando(false);
  }

  return (
    <div className="space-y-3">
      {!logado && !codigo && (
        <div className="grid grid-cols-2 gap-2">
          {([["cadastro", "Criar conta"], ["entrar", "Entrar"]] as const).map(([id, rotulo]) => (
            <button key={id} type="button" aria-pressed={aba === id} onClick={() => { setAba(id); setMsg(""); }}
              className={`rounded-full border py-2 text-sm font-semibold ${aba === id ? "border-marca bg-marca text-white" : "bg-white"}`}>
              {rotulo}
            </button>
          ))}
        </div>
      )}
      <form key={codigo ? "codigo" : aba} onSubmit={enviar} className="space-y-3">
        {codigo ? (
          <>
            <p className="text-sm">Digite o código de 6 dígitos enviado para <strong>{email}</strong>.</p>
            <input name="codigo" required inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} aria-label="Código de 6 dígitos" placeholder="000000" className={`${campo} text-center text-2xl`} />
          </>
        ) : (
          <>
            {logado && <p className="text-sm">Complete seu cadastro de cliente.</p>}
            {comDados && (
              <>
                <input name="nome" required minLength={2} autoComplete="name" placeholder="Nome completo" aria-label="Nome completo" className={campo} />
                <input name="cpf" required inputMode="numeric" maxLength={14} placeholder="CPF" aria-label="CPF" className={campo} />
                <input name="whatsapp" required type="tel" autoComplete="tel" placeholder="WhatsApp com DDD" aria-label="WhatsApp com DDD" className={campo} />
              </>
            )}
            {!logado && (
              <>
                <input name="email" type="email" required autoComplete="email" placeholder="E-mail" aria-label="E-mail" className={campo} />
                <input name="senha" type="password" required minLength={6} autoComplete={aba === "cadastro" ? "new-password" : "current-password"} placeholder="Senha (mínimo 6 caracteres)" aria-label="Senha" className={campo} />
              </>
            )}
            {comDados && <p className="text-xs text-neutral-500">Usamos o CPF para evitar pedidos falsos. A loja não vê seu CPF.</p>}
          </>
        )}
        {msg && <p role="alert" className="text-sm text-red-700">{msg}</p>}
        <button disabled={enviando} className={botao}>
          {enviando ? "Aguarde..." : codigo ? "Confirmar código" : logado ? "Salvar cadastro" : aba === "cadastro" ? "Criar conta" : "Entrar"}
        </button>
      </form>
    </div>
  );
}
