// Lê o HTML público da consulta de NFC-e (o mesmo que abre ao escanear o QR Code da nota).
// A maioria das SEFAZ usa este layout padrão (tabela #tabResult com as classes txtTit, Rqtd, RUN, RvlUnit e valor).

export type ItemNota = { nome: string; qtd: number | null; un: string; valorUnit: number | null; valor: number | null };
export type NotaLida = {
  loja: string; cnpj: string; data: string | null;
  itens: ItemNota[]; total: number | null; desconto: number | null; pagar: number | null;
};

const NOMEADAS: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  aacute: "á", agrave: "à", acirc: "â", atilde: "ã", ccedil: "ç", eacute: "é", ecirc: "ê", iacute: "í",
  oacute: "ó", ocirc: "ô", otilde: "õ", uacute: "ú", uuml: "ü",
  Aacute: "Á", Agrave: "À", Acirc: "Â", Atilde: "Ã", Ccedil: "Ç", Eacute: "É", Ecirc: "Ê", Iacute: "Í",
  Oacute: "Ó", Ocirc: "Ô", Otilde: "Õ", Uacute: "Ú",
};

function decodificar(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-zA-Z]+);/g, (m, n) => NOMEADAS[n] ?? m);
}

export function limpar(html: string): string {
  return decodificar(html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ").trim();
}

// "1.234,56" -> 1234.56
export function numero(s: string): number | null {
  const t = (s || "").replace(/[^\d,.-]/g, "");
  if (!/\d/.test(t)) return null;
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) ? n : null;
}

function porClasse(trecho: string, classe: string): string {
  const re = new RegExp(`<(span|td|div|label)\\b[^>]*class=["'][^"']*\\b${classe}\\b[^"']*["'][^>]*>([\\s\\S]*?)</\\1>`, "i");
  const m = trecho.match(re);
  return m ? limpar(m[2]) : "";
}

export function lerNota(html: string): NotaLida {
  const itens: ItemNota[] = [];
  const linhas = html.match(/<tr\b[\s\S]*?<\/tr>/gi) ?? [];
  for (const tr of linhas) {
    if (!/class=["'][^"']*\btxtTit\b/i.test(tr) || !/class=["'][^"']*\bvalor\b/i.test(tr)) continue;
    const nome = porClasse(tr, "txtTit");
    if (!nome) continue;
    const valor = numero(porClasse(tr, "valor"));
    itens.push({
      nome,
      qtd: numero(porClasse(tr, "Rqtd").replace(/^[^:]*:/, "")),
      un: porClasse(tr, "RUN").replace(/^[^:]*:\s*/, ""),
      valorUnit: numero(porClasse(tr, "RvlUnit").replace(/^[^:]*:/, "")),
      valor,
    });
  }

  const texto = limpar(html);
  const loja = limpar((html.match(/<[^>]*\bid=["']u20["'][^>]*>([\s\S]*?)<\/(?:div|span|h\d)>/i) ?? [])[1] ?? "") ||
    porClasse(html, "txtTopo");
  const cnpj = (texto.match(/CNPJ:?\s*(\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2})/i) ?? [])[1] ?? "";
  const d = texto.match(/Emiss[ãa]o:?\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  const data = d ? `${d[3]}-${d[2]}-${d[1]}` : null;
  const pega = (re: RegExp) => { const m = texto.match(re); return m ? numero(m[1]) : null; };

  return {
    loja, cnpj, data, itens,
    total: pega(/Valor total R\$:?\s*([\d.,]+)/i),
    desconto: pega(/Descontos?\s*R\$:?\s*([\d.,]+)/i),
    pagar: pega(/Valor a pagar R\$:?\s*([\d.,]+)/i),
  };
}

// Só aceita endereços de órgãos do governo (.gov.br): evita que a função seja usada para abrir qualquer site
export function enderecoPermitido(u: URL): boolean {
  return (u.protocol === "https:" || u.protocol === "http:") && /(^|\.)gov\.br$/i.test(u.hostname) && !u.username && !u.password;
}
