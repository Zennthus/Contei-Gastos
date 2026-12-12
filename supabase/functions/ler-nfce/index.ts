// Edge Function "ler-nfce": recebe o link do QR Code de uma NFC-e, abre a página pública da SEFAZ
// e devolve os itens da nota em JSON. O navegador não consegue fazer isso sozinho (a SEFAZ bloqueia por CORS).
// Só funciona para quem está logado no Contei e só abre endereços .gov.br.
import { createClient } from "npm:@supabase/supabase-js@2";
import { enderecoPermitido, lerNota } from "./parser.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

function decodificarBytes(bytes: Uint8Array): string {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { return new TextDecoder("windows-1252").decode(bytes); }
}

async function buscar(inicial: string): Promise<string> {
  let url = new URL(inicial);
  const cookies = new Map<string, string>();
  for (let salto = 0; salto < 6; salto++) {
    if (!enderecoPermitido(url)) throw new Error("endereco_nao_permitido");
    url.protocol = "https:";
    const r = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(12000),
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "pt-BR,pt;q=0.9",
        ...(cookies.size ? { Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join("; ") } : {}),
      },
    });
    for (const c of r.headers.getSetCookie?.() ?? []) {
      const [par] = c.split(";");
      const i = par.indexOf("=");
      if (i > 0) cookies.set(par.slice(0, i).trim(), par.slice(i + 1).trim());
    }
    const destino = r.headers.get("location");
    if (r.status >= 300 && r.status < 400 && destino) { url = new URL(destino, url); continue; }
    if (!r.ok) throw new Error("http_" + r.status);
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length > 3_000_000) throw new Error("grande_demais");
    return decodificarBytes(bytes);
  }
  throw new Error("redirecionamentos");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, erro: "metodo" }, 405);

  // só quem está logado
  const auth = req.headers.get("Authorization") ?? "";
  const supa = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: usuario } = await supa.auth.getUser();
  if (!usuario?.user) return json({ ok: false, erro: "login" }, 401);

  let alvo: URL;
  try {
    const { url } = await req.json();
    alvo = new URL(String(url));
  } catch { return json({ ok: false, erro: "url" }, 400); }
  if (!enderecoPermitido(alvo)) return json({ ok: false, erro: "endereco" }, 400);

  try {
    const html = await buscar(alvo.toString());
    const nota = lerNota(html);
    if (!nota.itens.length) return json({ ok: false, erro: "layout" });
    return json({ ok: true, ...nota });
  } catch (e) {
    return json({ ok: false, erro: String((e as Error).message || e) });
  }
});
