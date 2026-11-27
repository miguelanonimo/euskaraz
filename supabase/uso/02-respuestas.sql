-- Medición anónima, parte 2 (27/11/2026): una fila por respuesta, para saber
-- qué TIPO de ejercicio y qué GRUPO se falla más en conjunto.
-- Sigue sin user_id ni email, y sin guardar lo que la persona escribe o elige.
alter table public.euskaraz_uso
  add column if not exists ejercicio text check (char_length(ejercicio) <= 20),
  add column if not exists acierto boolean,
  add column if not exists grupo text check (char_length(grupo) <= 40);

alter table public.euskaraz_uso drop constraint if exists euskaraz_uso_tipo_check;
alter table public.euskaraz_uso
  add constraint euskaraz_uso_tipo_check check (tipo in ('pantalla', 'resultado', 'respuesta'));
