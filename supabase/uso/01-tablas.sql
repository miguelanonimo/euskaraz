-- Medición ANÓNIMA de uso de la app (27/11/2026).
-- Objetivo: saber qué se usa y qué cuesta en conjunto, no qué hace cada persona.
--
-- Anonimato por diseño:
--   · La tabla NO tiene user_id ni email, ni nada que apunte a una cuenta.
--   · `sesion` es un número aleatorio que la app genera al abrir la pestaña y
--     no guarda en ningún sitio: al recargar cambia, así que no sirve para
--     seguir a nadie de un día a otro. Solo permite contar «visitas».
--   · Solo se guarda pantalla, unidad, modo y un porcentaje de acierto.
--     Nunca lo que la persona escribe ni qué palabra concreta falla.
--
-- Permisos: la app puede INSERTAR (usuarios con sesión) y nada más. Nadie con
-- las claves públicas puede leer; el informe se lee con la clave de servicio
-- (scripts/informe-uso.mjs).
create table if not exists public.euskaraz_uso (
  id bigint generated always as identity primary key,
  creado timestamptz not null default now(),
  sesion text not null check (char_length(sesion) between 6 and 40),
  tipo text not null check (tipo in ('pantalla', 'resultado')),
  pantalla text check (char_length(pantalla) <= 30),
  unidad text check (char_length(unidad) <= 40),
  modo text check (char_length(modo) <= 20),
  valor smallint check (valor between 0 and 100),
  dispositivo text check (dispositivo in ('movil', 'tablet', 'escritorio'))
);
create index if not exists euskaraz_uso_creado_idx on public.euskaraz_uso (creado desc);

alter table public.euskaraz_uso enable row level security;
revoke all on public.euskaraz_uso from anon, authenticated;
grant insert on public.euskaraz_uso to authenticated;

drop policy if exists "solo insertar" on public.euskaraz_uso;
create policy "solo insertar" on public.euskaraz_uso
  for insert to authenticated with check (true);
-- Sin política de select/update/delete: con RLS activo, nadie con las claves
-- públicas puede leer ni tocar lo ya guardado.
