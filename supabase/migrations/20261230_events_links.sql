-- Migración: links de eventos y actividades.
-- Correr en Supabase Dashboard → SQL Editor ANTES de desplegar la rama
-- fredyvelasquezgt/eventos-links. Solo agrega columnas: el código en producción sigue
-- funcionando con contact_link mientras tanto.
--
-- Separa dos conceptos que vivían mezclados en contact_link:
--   source_url   → fuente interna (la noticia o página de donde salió el evento). Se ve
--                  en el admin; en la web solo si show_source = true.
--   links        → links públicos, opcionales, en orden:
--                  [{"url": "https://…", "label": "Entradas en Fanaticks" | null,
--                    "type": "tickets" | "info", "is_visible": true}]
--
-- contact_link queda como alias de transición: un trigger mantiene contact_link y
-- source_url iguales, para que las tareas de Cowork y cualquier script viejo que
-- todavía escriban contact_link no pierdan la fuente. Se borra en una migración
-- posterior (20261231_drop_contact_link.sql), cuando ya nada lo use.

begin;

alter table events
  add column source_url text,
  add column show_source boolean not null default false,
  add column links jsonb not null default '[]'::jsonb
    constraint events_links_is_array check (jsonb_typeof(links) = 'array');

alter table activities
  add column source_url text,
  add column show_source boolean not null default false,
  add column links jsonb not null default '[]'::jsonb
    constraint activities_links_is_array check (jsonb_typeof(links) = 'array');

-- Sin perder nada: el link actual pasa a ser la fuente, sin mostrarse en la web.
update events set source_url = contact_link where contact_link is not null;
update activities set source_url = contact_link where contact_link is not null;

-- Mantiene contact_link ↔ source_url sincronizados durante la transición.
create or replace function public._sync_source_url()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.source_url := coalesce(new.source_url, new.contact_link);
    new.contact_link := new.source_url;
  elsif new.source_url is distinct from old.source_url then
    new.contact_link := new.source_url;
  elsif new.contact_link is distinct from old.contact_link then
    new.source_url := new.contact_link;
  end if;
  return new;
end;
$$;

create trigger events_sync_source_url
  before insert or update on events
  for each row execute function public._sync_source_url();

create trigger activities_sync_source_url
  before insert or update on activities
  for each row execute function public._sync_source_url();

commit;
