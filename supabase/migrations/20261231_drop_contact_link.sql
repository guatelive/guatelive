-- Migración: borra contact_link (reemplazado por source_url, ver 20261230_events_links.sql).
-- Correr SOLO cuando ya nada escriba contact_link: código desplegado, tareas de Cowork
-- y skills actualizadas a source_url / links.

begin;

drop trigger if exists events_sync_source_url on events;
drop trigger if exists activities_sync_source_url on activities;
drop function if exists public._sync_source_url();

alter table events drop column contact_link;
alter table activities drop column contact_link;

commit;
