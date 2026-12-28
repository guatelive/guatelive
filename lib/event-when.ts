import { toGuatemalaWallClock } from '@/lib/event-time';

// Filtro de "¿Cuándo?" para eventos — a diferencia de los lugares (horario semanal
// recurrente, ver hours-utils.ts), un evento tiene una fecha puntual (date_start).
// Igual que formatDate en event-card.tsx, se parsean los componentes Y-M-D/H:M
// directo del string ISO en vez de construir un Date y leer campos UTC — date_start
// se trata como hora de pared de Guatemala, no como un instante UTC a convertir.

// Acepta también timestamptz con offset (lo convierte a hora de Guatemala).
function parseDateParts(iso: string): { year: number; month: number; day: number; hour: number } {
    const [datePart, timePart = ''] = toGuatemalaWallClock(iso).split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hour = 0] = timePart.split(':').map(Number);
    return { year, month: month - 1, day, hour };
}

function dayNumber(year: number, month: number, day: number): number {
    return Date.UTC(year, month, day) / 86_400_000;
}

function todayDayNumber(now: Date): number {
    return dayNumber(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

// Viernes–domingo del finde "actual": si hoy es domingo, ya cuenta el próximo
// (comportamiento existente del filtro).
function weekendRange(now: Date): [number, number] {
    const todayDay = todayDayNumber(now);
    const dow = new Date(todayDay * 86_400_000).getUTCDay(); // 0=domingo … 6=sábado
    const daysUntilFriday = dow <= 5 ? 5 - dow : 0;
    const fridayDay = todayDay + daysUntilFriday;
    return [fridayDay, fridayDay + 2];
}

export function eventMatchesWhen(dateStartIso: string, selection: string, now: Date): boolean {
    if (selection === 'anytime') return true;

    const event = parseDateParts(dateStartIso);
    const eventDay = dayNumber(event.year, event.month, event.day);
    const todayDay = todayDayNumber(now);

    switch (selection) {
        case 'today':
            return eventDay === todayDay;
        case 'tonight':
            return eventDay === todayDay && event.hour >= 18;
        case 'tomorrow':
            return eventDay === todayDay + 1;
        case 'weekend': {
            const [fridayDay, sundayDay] = weekendRange(now);
            return eventDay >= fridayDay && eventDay <= sundayDay;
        }
        default:
            return true;
    }
}

// Una hora de fin antes de las 06:00 pertenece a la noche anterior: una fiesta de
// 19:00 a 01:00 es de un solo día, y una pista de hielo "hasta el 6 ene 04:00" cierra
// en realidad la noche del 5 (varias filas importadas traen date_end en UTC, +6h).
const NIGHT_ROLLOVER_HOUR = 6;

// Día de pared (número de día, ver dayNumber) en que termina un evento; nunca antes
// de su día de inicio.
function endDayNumber(dateStartIso: string, dateEndIso: string): number {
    const start = parseDateParts(dateStartIso);
    const end = parseDateParts(dateEndIso);
    const startDay = dayNumber(start.year, start.month, start.day);
    const endDay = dayNumber(end.year, end.month, end.day) - (end.hour < NIGHT_ROLLOVER_HOUR ? 1 : 0);
    return Math.max(startDay, endDay);
}

// "YYYY-MM-DD" del día en que termina (ver endDayNumber) — para mostrar "Hasta el 5 ene".
export function eventEndDate(dateStartIso: string, dateEndIso: string): string {
    return new Date(endDayNumber(dateStartIso, dateEndIso) * 86_400_000).toISOString().slice(0, 10);
}

// ¿El evento ocupa más de un día de calendario? (fiesta que cruza medianoche: no)
export function spansMultipleDays(dateStartIso: string, dateEndIso: string): boolean {
    const start = parseDateParts(dateStartIso);
    return endDayNumber(dateStartIso, dateEndIso) > dayNumber(start.year, start.month, start.day);
}

// Igual que eventMatchesWhen, pero para un evento de varios días (date_start → date_end):
// matchea si la ventana elegida se cruza con CUALQUIER día del rango. "Esta noche" pide
// además que cierre de noche (hora de fin ≥ 18:00 o pasada la medianoche) — una
// exposición que cierra a las 16:00 no es plan de esta noche.
export function rangeMatchesWhen(dateStartIso: string, dateEndIso: string, selection: string, now: Date): boolean {
    if (selection === 'anytime') return true;

    const start = parseDateParts(dateStartIso);
    const startDay = dayNumber(start.year, start.month, start.day);
    const endDay = endDayNumber(dateStartIso, dateEndIso);
    const todayDay = todayDayNumber(now);
    const covers = (from: number, to: number) => startDay <= to && endDay >= from;

    switch (selection) {
        case 'today':
            return covers(todayDay, todayDay);
        case 'tonight': {
            const endHour = parseDateParts(dateEndIso).hour;
            return covers(todayDay, todayDay) && (endHour >= 18 || endHour < NIGHT_ROLLOVER_HOUR);
        }
        case 'tomorrow':
            return covers(todayDay + 1, todayDay + 1);
        case 'weekend':
            return covers(...weekendRange(now));
        default:
            return true;
    }
}
