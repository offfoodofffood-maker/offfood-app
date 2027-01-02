"use client";

// Página do motoboy: transmite o GPS enquanto estiver aberta.
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Entrega = { loja: string; cliente: string; endereco: string };

export default function EntregaGps() {
  const { token } = useParams<{ token: string }>();
  const [entrega, setEntrega] = useState<Entrega | null>();
  const [transmitindo, setTransmitindo] = useState(false);
  const [msg, setMsg] = useState("");
  const vigia = useRef<number | null>(null);
  const ultimo = useRef(0);
  const tela = useRef<any>(null);

  useEffect(() => {
    createClient().rpc("entrega_por_token", { p_token: token }).then(({ data }) => setEntrega((data as Entrega | null) ?? null));
    return () => {
      if (vigia.current !== null) navigator.geolocation.clearWatch(vigia.current);
      tela.current?.release();
    };
  }, [token]);

  const enviar = (lat: number | null, lng: number | null) =>
    createClient().rpc("atualizar_local_entrega", { p_token: token, p_lat: lat, p_lng: lng });

  function soltar() {
    if (vigia.current !== null) navigator.geolocation.clearWatch(vigia.current);
    vigia.current = null;
    tela.current?.release();
    tela.current = null;
    setTransmitindo(false);
  }

  async function iniciar() {
    if (!navigator.geolocation) return setMsg("Este navegador não tem GPS.");
    setTransmitindo(true);
    setMsg("Procurando sinal de GPS...");
    ultimo.current = 0;
    vigia.current = navigator.geolocation.watchPosition(
      async ({ coords }) => {
        if (Date.now() - ultimo.current < 8000) return;
        ultimo.current = Date.now();
        const { data, error } = await enviar(coords.latitude, coords.longitude);
        if (vigia.current === null) return;
        if (error) return setMsg("Sem conexão. Tentando de novo...");
        if (!data) {
          soltar();
          return setMsg("Esta entrega foi encerrada.");
        }
        setMsg("Localização enviada. Deixe esta tela aberta.");
      },
      (e) => {
        if (e.code === e.PERMISSION_DENIED) {
          soltar();
          setMsg("Permita o acesso à localização para transmitir.");
        } else setMsg("Sinal de GPS fraco. Tentando de novo...");
      },
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    try {
      tela.current = await (navigator as any).wakeLock?.request("screen");
    } catch {
      // sem bloqueio de tela neste aparelho
    }
  }

  async function parar() {
    soltar();
    const { error } = await enviar(null, null);
    setMsg(error ? "Não foi possível avisar que parou." : "Transmissão encerrada.");
  }

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-8 text-center">
      <h1 className="text-2xl font-black">Entrega OFFFOOD</h1>
      {entrega === undefined && <p>Carregando...</p>}
      {entrega === null && <p>Link inválido ou entrega já encerrada.</p>}
      {entrega && (
        <>
          <p className="font-bold">{entrega.loja} → {entrega.cliente}</p>
          <p>{entrega.endereco}</p>
          <a className="block text-sm underline" target="_blank" rel="noreferrer"
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${entrega.endereco}, Porto Velho - RO`)}`}>
            Abrir endereço no mapa
          </a>
          <button type="button" onClick={transmitindo ? parar : iniciar}
            className={`w-full rounded-full py-4 font-bold text-white ${transmitindo ? "bg-neutral-700" : "bg-green-700"}`}>
            {transmitindo ? "Parar transmissão" : "Começar a transmitir localização"}
          </button>
          <p className="text-xs text-neutral-500">Se bloquear o celular ou trocar de aplicativo, o envio pode parar. Volte para esta tela.</p>
        </>
      )}
      {msg && <p role="status">{msg}</p>}
    </main>
  );
}
