// Convención de fechas de eventos (events.date_start, date_end, extra_dates, date_last):
//
//   EN LA DB    `timestamptz`: un instante real. Todo lo que inserta o actualiza eventos
//               (admin, scraper, scripts, inserts a mano por SQL/MCP) manda la hora con
//               zona EXPLÍCITA, ej. '2026-12-29T20:00:00-06:00' — nunca sin offset: la
//               sesión de Supabase está en UTC y un valor sin zona se guardaría como UTC.
//   EN LA APP   hora de pared de Guatemala (America/Guatemala, UTC-6 sin horario de
//               verano) como string "YYYY-MM-DDTHH:MM:SS" sin offset. Es lo que usan el
//               filtro ¿Cuándo?, el orden, el formateo de tarjetas/ficha y los inputs
//               datetime-local del admin (ver lib/event-when.ts, lib/event-showtimes.ts).
//
// Las funciones de acá son la única frontera entre ambas. Aceptan también un valor SIN
// offset y lo tratan como hora de Guatemala (así funcionaban las columnas `timestamp`
// antes de la migración 20261229_events_timestamptz.sql), para que el código funcione
// igual antes y después de correrla.
export const GUATEMALA_TZ = 'America/Guatemala';
// Guatemala no tiene horario de verano: el offset es fijo.
export const GUATEMALA_OFFSET = '-06:00';

// Exige la hora antes del offset: así el "-29" de una fecha sola no cuenta como zona.
const HAS_OFFSET = /\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}(?::?\d{2})?)$/i;

let wallClockFormatter: Intl.DateTimeFormat | null = null;
function formatter(): Intl.DateTimeFormat {
    wallClockFormatter ??= new Intl.DateTimeFormat('en-CA', {
        timeZone: GUATEMALA_TZ,
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
        hourCycle: 'h23',
    });
    return wallClockFormatter;
}

// "2026-10-12T20:00" (datetime-local), "2026-10-12 20:00:00" (SQL) → "2026-10-12T20:00:00".
function padWallClock(value: string): string {
    const base = value.trim().replace(' ', 'T').slice(0, 19);
    return base.length === 16 ? `${base}:00` : base;
}

// Cualquier valor de fecha de evento → hora de pared de Guatemala "YYYY-MM-DDTHH:MM:SS".
//   '2026-12-30T02:00:00+00:00' (timestamptz desde Supabase) → '2026-12-29T20:00:00'
//   '2026-12-29T20:00:00'       (sin offset = ya es hora de Guatemala) → igual
export function toGuatemalaWallClock(value: string): string {
    const trimmed = value.trim();
    if (!HAS_OFFSET.test(trimmed)) return padWallClock(trimmed);
    const date = new Date(trimmed.replace(' ', 'T'));
    if (Number.isNaN(date.getTime())) return padWallClock(trimmed);
    const p = Object.fromEntries(formatter().formatToParts(date).map(x => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
}

// Hora de pared de Guatemala (input datetime-local del admin, scraper) → valor con zona
// explícita para escribir en la DB. Un valor que ya trae offset se respeta tal cual.
export function withGuatemalaOffset(value: string): string {
    const trimmed = value.trim();
    if (HAS_OFFSET.test(trimmed)) return trimmed;
    return `${padWallClock(trimmed)}${GUATEMALA_OFFSET}`;
}

// Para inputs datetime-local ("YYYY-MM-DDTHH:MM"), siempre en hora de Guatemala sin
// importar la zona del navegador.
export function toGuatemalaInputValue(value: string): string {
    return toGuatemalaWallClock(value).slice(0, 16);
}

// Ahora, para filtrar en queries (.gte('date_last', guatemalaDbNow())): hora de
// Guatemala con offset explícito. Contra timestamptz es el instante correcto; contra
// el `timestamp` viejo Postgres ignora el offset y compara la hora de pared — correcto
// en los dos casos (a diferencia de guatNow().toISOString(), que solo sirve para el viejo).
export function guatemalaDbNow(now: Date = new Date()): string {
    return withGuatemalaOffset(toGuatemalaWallClock(now.toISOString()));
}

type EventDates = {
    date_start: string;
    date_end?: string | null;
    extra_dates?: string[] | null;
    date_last?: string | null;
};

// Normaliza las fechas de una fila de events a hora de pared de Guatemala. Los fetchers
// lo aplican a lo que leen de Supabase antes de pasarlo a componentes o devolverlo como
// JSON, así todo el resto de la app ve un solo formato.
export function normalizeEventDates<T extends EventDates>(row: T): T {
    return {
        ...row,
        date_start: toGuatemalaWallClock(row.date_start),
        ...(row.date_end !== undefined ? { date_end: row.date_end ? toGuatemalaWallClock(row.date_end) : null } : {}),
        ...(row.extra_dates ? { extra_dates: row.extra_dates.map(toGuatemalaWallClock) } : {}),
        ...(row.date_last ? { date_last: toGuatemalaWallClock(row.date_last) } : {}),
    };
}
