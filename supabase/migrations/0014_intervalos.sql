-- Alerta Roblox - intervalo de repeticao separado para o celular e para cada servidor do Discord
-- e som da notificacao do celular
-- Rode no Supabase: SQL Editor > New query > cole tudo > Run

-- Configuracao do celular de cada conta (o app edita)
create table if not exists public.config_usuario (
  user_id           uuid primary key references auth.users(id) on delete cascade,
  intervalo_celular integer not null default 360 check (intervalo_celular between 30 and 86400),
  som_celular       boolean not null default true,
  updated_at        timestamptz not null default now()
);
alter table public.config_usuario enable row level security;
create policy "ver minha config"     on public.config_usuario for select using (auth.uid() = user_id);
create policy "criar minha config"   on public.config_usuario for insert with check (auth.uid() = user_id);
create policy "mudar minha config"   on public.config_usuario for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update on public.config_usuario to authenticated;
grant all on public.config_usuario to service_role;

-- Intervalo de cada servidor do Discord (so administrador muda, pelo site)
alter table public.discord_servidores add column if not exists intervalo integer not null default 360
  check (intervalo between 30 and 86400);

-- Ultimo envio de cada frase para cada destino ('celular' ou o id do servidor do Discord)
create table if not exists public.ultimos_envios (
  user_id    uuid not null references auth.users(id) on delete cascade,
  destino    text not null,
  frase      text not null,
  enviado_em timestamptz not null default now(),
  primary key (user_id, destino, frase)
);
alter table public.ultimos_envios enable row level security;
grant all on public.ultimos_envios to service_role;
