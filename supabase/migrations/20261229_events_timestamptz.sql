-- Migración: events.date_start / date_end / extra_dates / date_last → timestamptz.
-- Correr en Supabase Dashboard → SQL Editor, DESPUÉS de desplegar el código de la rama
-- fredyvelasquezgt/eventos-timestamptz (ese código funciona con las columnas viejas y
-- con las nuevas; el código viejo NO funciona con las nuevas).
--
-- Convención nueva (ver lib/event-time.ts): en la DB cada fecha es un instante real
-- (timestamptz). Todo lo que inserta eventos manda la zona explícita, ej.
-- '2026-12-29 20:00-06'. La app siempre muestra y edita en America/Guatemala.
--
-- Hasta ahora las columnas eran `timestamp` sin zona y se guardaron con dos convenciones
-- mezcladas: hora de Guatemala o UTC. NO se convierte a ciegas:
--   1. scripts/report-event-timezones.ts listó los eventos que no han terminado; cada
--      uno se comparó con la hora de su página oficial.
--   2. Los que estaban en UTC se corrigen en el PASO 1.
--   3. El PASO 2 convierte todo lo demás asumiendo hora de Guatemala.
-- Los eventos pasados no se revisan: se convierten como hora de Guatemala.

begin;

-- PASO 1 — correcciones de datos (todavía `timestamp`, hora de pared).
-- Revisado 2026-12-28 contra las páginas oficiales de cada evento. Solo eventos que
-- no han terminado; los pasados no importan.

-- 1a. Filas guardadas en UTC (+6 h): se les restan 6 horas a las tres columnas.
update events set
  date_start  = date_start - interval '6 hours',
  date_end    = date_end - interval '6 hours',
  extra_dates = array(select d - interval '6 hours' from unnest(extra_dates) d order by 1)
where id in (
  '2098be7a-c146-45f7-a4c4-287ca8b34df0', -- El Nacimiento 2026 (oficial 9:00–21:00)
  '7b87b632-9b6a-4c31-a3d9-d48ac5400661', -- Sendero de luz y tradiciones
  '6fed57d8-9389-4bb6-b871-5550d7811905', -- Pista de hielo gratuita en Mixco (oficial 8:00–22:00)
  '3a7c5d0a-57cf-4060-ab3c-c3abc79905db', -- Navi-Kart 2026 (oficial 10:00–19:00)
  '0d6434f6-e151-460d-95ff-4e8577f3a55b', -- Exposición Enrique Cay (oficial 10:00–22:00)
  '96c47c56-1bb2-4652-9e17-38dbb971f10f', -- 30 años Acuerdos de Paz (oficial desde 8:00)
  'e8eb4ea9-fd3c-49c8-af80-9d400b5acf2b', -- Noche de Rock Nacional
  'a0b21310-26a5-4509-a096-ed52b66e15ec', -- Salsa al Sol y Cumbia a la Luna
  'db012040-0747-4b56-a5f4-ebc3f8559969', -- Cena 27 Adentro (oficial 17:00 y 20:00)
  '753b1be2-926c-4525-be00-96917080034a', -- New Year City, Adra Hostel (oficial 19:00 y 22:00)
  '23786061-2c9f-4a1a-90bf-683dff39c656', -- Fiesta con Grupo Rana (oficial 19:00)
  'dc67abd8-07af-498b-96c7-b673c93025e6', -- Caoba Social NYE (oficial 19:30)
  'e83e108d-ce47-4370-95aa-b0270ad88b11', -- Gala Gold and Black (oficial 20:00)
  '6d2708d8-6c48-46bf-b293-ca3670de8d77', -- Las Intocables (oficial 16:00 y 20:00)
  '3473b794-64e0-4150-b339-a08186ae980a', -- Katseye tributo (oficial 12:00)
  '980ba260-52fe-4610-a7c9-68534c942026', -- Apocalyptica
  '66f69dbd-88c4-4604-8c7e-16825951d2be', -- Shakira (1)
  'ac211dbf-30f5-42be-a98e-926b3466a1f3', -- Shakira (2)
  'cb5930cf-7df4-49e4-89dd-8112c151dd9c', -- Dominic Miller
  '121a8672-a898-4cf1-9b41-3d9b837ca722', -- Karina
  '5f15368e-5e6f-4e55-b9b8-febe051ba4d7', -- Antigua Fest 2027 (oficial 11:00–23:00)
  '84519005-fce6-4ae7-985a-8c6b40013ac1', -- Sin Bandera
  'cd0f7ec5-2b07-41c6-ab0d-3b8abe557ccc', -- Ha*Ash
  '98e7bef4-abc5-44cd-9b25-acb5b42fb80a', -- Mägo de Oz
  '53dc11fd-dee2-4d2a-a916-958bca80f2dd'  -- Fuerza Regida
);

-- 1b. Cena buffet en Barceló: tenía fecha y hora equivocadas (24 dic 16:00 + 31 dic).
-- Oficial: 31 de diciembre, 18:00 a 23:00.
update events set
  date_start  = '2026-12-31 18:00',
  date_end    = '2026-12-31 23:00',
  extra_dates = '{}'
where id = 'c0cb971f-f5b1-4cf9-8c7d-b1a9dcf59a7e';

-- Todo lo demás ya estaba en hora de Guatemala (incluye White Party 19:00–01:00 y
-- Fridas 00:00–04:00 del 1 ene, verificados).

-- PASO 2 — cambio de tipo. date_last es generada a partir de las otras tres, y Postgres
-- no deja cambiar el tipo de una columna que usa una generada: se borra y se vuelve a
-- crear (con su índice). No hay vistas, funciones, políticas ni triggers que la usen.
drop index if exists idx_events_status_date_last;
alter table events drop column date_last;

-- ALTER ... USING no admite subconsultas: la conversión del array va en una función
-- auxiliar que se borra al final.
create function public._events_guat_ts_array(timestamp[]) returns timestamptz[]
  language sql immutable
  as $$ select coalesce(array_agg(d at time zone 'America/Guatemala' order by d), '{}') from unnest($1) d $$;

alter table events alter column extra_dates drop default;
alter table events
  alter column date_start  type timestamptz   using date_start at time zone 'America/Guatemala',
  alter column date_end    type timestamptz   using date_end   at time zone 'America/Guatemala',
  alter column extra_dates type timestamptz[] using public._events_guat_ts_array(extra_dates);
alter table events alter column extra_dates set default '{}';

drop function public._events_guat_ts_array(timestamp[]);

-- Misma definición que 20261228_events_date_last_date_end.sql, ahora sobre timestamptz.
alter table events
  add column date_last timestamptz
  generated always as (greatest(date_start, extra_dates[array_upper(extra_dates, 1)], date_end)) stored;

create index idx_events_status_date_last on events (status, date_last);

commit;
