-- Migración: date_last también considera date_end.
-- Correr en Supabase Dashboard → SQL Editor.
--
-- Antes date_last = greatest(date_start, última de extra_dates) e ignoraba date_end, así
-- que un evento de varios días (pista de hielo, feria, exposición) desaparecía de la web
-- y del admin ("Próximos") apenas pasaba su primer día, aunque siguiera abierto.
--
-- greatest() ignora NULL: los eventos sin date_end quedan igual que antes.
-- date_end es `timestamp` sin zona igual que date_start/date_last (hora de pared de
-- Guatemala), y la app compara date_last contra wallClockNow(guatNow()), así que es
-- consistente. Algunas filas importadas (source = 'claude') traen date_end corrido +6h
-- (UTC guardado como hora de pared, ej. 04:00 en vez de 22:00): eso solo alarga unas
-- horas la visibilidad del evento, no lo esconde antes de tiempo.
--
-- Postgres 17: SET EXPRESSION recalcula la columna en todas las filas y reconstruye
-- idx_events_status_date_last sin tener que borrarla y volver a crearla.
alter table events
  alter column date_last set expression as (
    greatest(date_start, extra_dates[array_upper(extra_dates, 1)], date_end)
  );
