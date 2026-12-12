# Contei-Gastos

Site para controlar gastos, entradas, contas a vencer, notas fiscais e garantias.
Feito em HTML, CSS e JavaScript puros, com banco de dados e login no Supabase.

- Idiomas: português, inglês, espanhol, chinês, hindi, russo, árabe, francês e bengali
- Moedas (escolha independente do idioma, com conversão pela cotação do dia; tudo é guardado em reais): real, dólar, euro, libra, pesos, yuan, iene, rupia, taka, rublo, dirham, riyal, libra egípcia e outras
- Versão atual: v26
- Nota fiscal por QR Code (NFC-e): escaneia, lê os itens e lança cada um numa categoria, com revisão antes de salvar. Precisa da função `ler-nfce` (veja abaixo).
- As notas já lançadas ficam na tabela `notas_fiscais` (SQL em `supabase/migrations/v26_notas_fiscais.sql`), para avisar se a mesma nota for escaneada duas vezes.
- Os dados de cada pessoa ficam no Supabase, protegidos por login (RLS). Este repositório só tem o código do site.

Criado por Nathan S. Gusso.

## Função `ler-nfce` (leitura da nota fiscal)

O navegador não consegue abrir a página da SEFAZ sozinho (bloqueio de CORS), então a leitura dos itens roda numa Edge Function do Supabase.

```bash
supabase functions deploy ler-nfce --project-ref SEU_PROJECT_REF
```

- Fica em `supabase/functions/ler-nfce/` (`index.ts` e `parser.ts`).
- Só responde a quem está logado e só abre endereços `.gov.br`.
- Lê o layout padrão de consulta de NFC-e usado pela maioria dos estados. Se algum estado usar outro layout, o app avisa e deixa preencher à mão; ajuste o `parser.ts` para ele.
