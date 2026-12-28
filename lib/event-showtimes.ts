// Eventos con varias funciones (ej. obra de teatro con 4 fechas) — ver ADR-026 en
// docs/decisions.md. En DB, date_start es la PRIMERA función y extra_dates las demás.
//
// Los listados públicos no muestran la primera función sino la PRÓXIMA: los fetchers
// pasan cada evento por toUpcomingEvents()/focusWhen() antes de entregarlo a los
// componentes, que reescriben date_start = próxima función y extra_dates = las que
// quedan después. Así EventCard/EventsGrid/EventHeroPanel/EventExplorer muestran la
// fecha correcta sin tocar su formateo, y extra_dates.length es el "+N funciones".
//
// Fechas como hora de pared de Guatemala, comparadas como string "YYYY-MM-DDTHH:MM:SS"
// (igual que lib/event-when.ts) — nunca con new Date(), que en el browser aplicaría la
// zona local a un string sin offset. En la DB son timestamptz: toWallClock() convierte
// (ver la convención en lib/event-time.ts), y todo lo que sale de upcomingFrom() ya
// viene normalizado.
//
// Eventos de varios días (pista de hielo, feria, exposición): UNA sola función con
// date_end en otro día. Siguen vigentes mientras date_end no haya pasado (igual que
// date_last en DB, que incluye date_end) aunque date_start ya sea pasado — en ese caso
// upcomingFrom() los marca `ongoing` y se muestran como "Hasta el 5 ene".
import { eventMatchesWhen, rangeMatchesWhen, spansMultipleDays } from '@/lib/event-when';
import { normalizeEventDates, toGuatemalaWallClock } from '@/lib/event-time';

type WithShowtimes = {
    date_start: string;
    date_end: string | null;
    extra_dates?: string[] | null;
    // Lo pone upcomingFrom(): ya empezó y sigue abierto (date_start pasado, date_end no).
    ongoing?: boolean;
};

// "2026-10-12T20:00" (datetime-local), "2026-10-12T20:00:00" y "2026-10-13T02:00:00+00:00"
// (timestamptz de la DB) → hora de Guatemala "2026-10-12T20:00:00".
export function toWallClock(iso: string): string {
    return toGuatemalaWallClock(iso);
}

// guatNow() devuelve un Date "corrido" -6h; su ISO UTC ya es la hora de pared.
export function wallClockNow(now: Date): string {
    return now.toISOString().slice(0, 19);
}

export function getShowtimes(event: WithShowtimes): string[] {
    return [event.date_start, ...(event.extra_dates ?? [])];
}

// Una función con date_end en otro día de calendario. Con varias funciones date_end
// es ambiguo (ver refocus), así que no cuenta.
export function isMultiDay(event: WithShowtimes): event is WithShowtimes & { date_end: string } {
    return (event.extra_dates ?? []).length === 0
        && event.date_end !== null
        && spansMultipleDays(event.date_start, event.date_end);
}

function refocus<T extends WithShowtimes>(event: T, showtimes: string[]): T {
    const hasMany = (event.extra_dates ?? []).length > 0;
    return {
        ...event,
        date_start: showtimes[0],
        extra_dates: showtimes.slice(1),
        // date_end solo aplica a eventos de una función — con varias es ambiguo.
        date_end: hasMany ? null : event.date_end,
    };
}

// null si ya no le queda ninguna función ni está en curso (no debería pasar: los
// fetchers ya filtran date_last >= ahora en la query).
export function upcomingFrom<T extends WithShowtimes>(raw: T, now: Date): T | null {
    const event = normalizeEventDates(raw);
    const nowWall = wallClockNow(now);
    const upcoming = getShowtimes(event).filter(s => toWallClock(s) >= nowWall);
    if (upcoming.length > 0) return { ...refocus(event, upcoming), ongoing: false };
    // Una sola función que ya empezó pero cuyo date_end no ha pasado (pista de hielo
    // abierta hasta el 5 ene, o un concierto que empezó hace una hora).
    const hasMany = (event.extra_dates ?? []).length > 0;
    if (!hasMany && event.date_end && toWallClock(event.date_end) >= nowWall) {
        return { ...event, ongoing: true };
    }
    return null;
}

// Filtro "¿Cuándo?" (hoy/esta noche/mañana/finde): el evento matchea si CUALQUIER
// función próxima cae en la ventana, y se enfoca en la primera que matchea — así
// "finde" muestra la función del sábado aunque la próxima sea el jueves.
export function focusWhen<T extends WithShowtimes>(event: T, selection: string, now: Date): T | null {
    const upcoming = upcomingFrom(event, now);
    if (!upcoming) return null;
    if (isMultiDay(upcoming)) {
        return rangeMatchesWhen(upcoming.date_start, upcoming.date_end, selection, now) ? upcoming : null;
    }
    const showtimes = getShowtimes(upcoming);
    const firstMatch = showtimes.findIndex(s => eventMatchesWhen(s, selection, now));
    return firstMatch === -1 ? null : refocus(upcoming, showtimes.slice(firstMatch));
}

// Clave de orden: la próxima función. Un evento en curso se ordena como si su función
// fuera hoy a su hora de apertura — si no, una exposición de tres meses quedaría
// siempre primera (su date_start es el más viejo) por delante de lo de esta noche.
function sortKey(event: WithShowtimes, now: Date): string {
    const start = toWallClock(event.date_start);
    return event.ongoing ? `${wallClockNow(now).slice(0, 10)}${start.slice(10)}` : start;
}

// Orden de los listados: próxima función asc, con featured primero si se pide.
export function sortByNextShowtime<T extends WithShowtimes & { featured?: boolean }>(
    events: T[],
    now: Date,
    featuredFirst = false,
): T[] {
    return [...events].sort((a, b) => {
        if (featuredFirst && a.featured !== b.featured) return a.featured ? -1 : 1;
        return sortKey(a, now).localeCompare(sortKey(b, now));
    });
}

export function toUpcomingEvents<T extends WithShowtimes & { featured?: boolean }>(
    events: T[],
    now: Date,
    featuredFirst = false,
): T[] {
    const upcoming = events.map(e => upcomingFrom(e, now)).filter((e): e is T => e !== null);
    return sortByNextShowtime(upcoming, now, featuredFirst);
}

// Normaliza lo que manda el CMS: dedup, orden asc, y la más temprana pasa a ser
// date_start (si el admin agrega una función anterior a la "principal", no se rechaza).
export function normalizeShowtimes(dateStart: string, extraDates: string[]): { date_start: string; extra_dates: string[] } {
    const all = [...new Set([dateStart, ...extraDates].filter(Boolean).map(toWallClock))].sort();
    return { date_start: all[0], extra_dates: all.slice(1) };
}

export function showtimesLabel(count: number): string {
    return count === 1 ? '+1 función' : `+${count} funciones`;
}
