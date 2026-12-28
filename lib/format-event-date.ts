import { eventEndDate } from '@/lib/event-when';
import { toGuatemalaWallClock } from '@/lib/event-time';
import { isMultiDay } from '@/lib/event-showtimes';

const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTHS = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

function formatTime(timePart: string): string {
    const [h = '00', m = '00'] = timePart.split(':');
    return `${h.padStart(2, '0')}:${m.padStart(2, '0')}`;
}

// dateStr/endStr se tratan como hora de pared de Guatemala (sin conversión de zona),
// igual que el resto del feature de eventos — ver lib/event-when.ts.
// Fecha y hora por separado, para layouts que las muestran en filas distintas
// (ficha de /evento/[slug]); formatDateLong las une en una sola línea.
export function formatDateParts(dateStr: string, endStr?: string | null): { date: string; time: string } {
    const [datePart, timePart = ''] = toGuatemalaWallClock(dateStr).split('T');
    const parts = datePart.split('-');
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const d = new Date(year, month, day);
    const date = `${DAYS[d.getDay()]} ${day} de ${MONTHS[month]}`;

    const start = formatTime(timePart);
    if (!endStr) return { date, time: start };
    const [, endTimePart = ''] = toGuatemalaWallClock(endStr).split('T');
    return { date, time: `${start}–${formatTime(endTimePart)}` };
}

export function formatDateLong(dateStr: string, endStr?: string | null): string {
    const { date, time } = formatDateParts(dateStr, endStr);
    return `${date} · ${time}`;
}

const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function dayMonth(datePart: string, style: 'short' | 'long'): { day: number; month: string } {
    const [, m, d] = toGuatemalaWallClock(datePart).slice(0, 10).split('-').map(Number);
    return { day: d, month: style === 'short' ? MONTHS_SHORT[m - 1] : `de ${MONTHS[m - 1]}` };
}

// Rango de fechas de un evento de varios días (ver isMultiDay en lib/event-showtimes.ts),
// o null si es de un solo día — el caller cae a su formato de fecha de siempre.
//   en curso:       "Hasta el 5 ene"        / "Hasta el 5 de enero"
//   todavía no:     "28 dic – 5 ene"        / "28 de diciembre – 5 de enero"
//   mismo mes:      "6 – 20 dic"            / "6 – 20 de diciembre"
// El día de fin sale de eventEndDate (una hora de fin de madrugada cuenta como la noche
// anterior). Sin años: los rangos de la web nunca pasan de unos meses.
export function formatDateRange(
    event: { date_start: string; date_end: string | null; extra_dates?: string[] | null; ongoing?: boolean },
    style: 'short' | 'long' = 'short',
): string | null {
    if (!isMultiDay(event)) return null;
    const end = dayMonth(eventEndDate(event.date_start, event.date_end), style);
    if (event.ongoing) return `Hasta el ${end.day} ${end.month}`;
    const start = dayMonth(event.date_start, style);
    if (start.month === end.month) return `${start.day} – ${end.day} ${end.month}`;
    return `${start.day} ${start.month} – ${end.day} ${end.month}`;
}
