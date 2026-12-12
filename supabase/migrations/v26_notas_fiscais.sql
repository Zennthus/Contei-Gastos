-- v26: guarda cada nota fiscal (NFC-e) lançada, para avisar quando a mesma nota for escaneada de novo.
-- Já aplicado no projeto do Contei. Rode só se for recriar o banco.
create table if not exists public.notas_fiscais (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chave text not null check (chave ~ '^[0-9]{44}$'),
  loja text,
  data_compra date,
  total numeric,
  itens integer,
  created_at timestamptz not null default now(),
  unique (user_id, chave)
);

alter table public.notas_fiscais enable row level security;

drop policy if exists "dono acessa suas notas" on public.notas_fiscais;
create policy "dono acessa suas notas" on public.notas_fiscais
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
