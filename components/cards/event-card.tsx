import { ImageWithSkeleton } from '@/components/ui/image-with-skeleton';
import { FavoriteButton } from '@/components/favorites/favorite-button';
import { Star } from 'lucide-react';
import type { DbEvent } from '@/lib/types';
import { EVENT_CATEGORY_BADGE, EVENT_CATEGORY_ICON, type EventCategory } from '@/lib/event-categories';
import { eventLocation, priceDisplay } from '@/lib/event-display';
import { showtimesLabel } from '@/lib/event-showtimes';
import { formatDateRange } from '@/lib/format-event-date';
import { toGuatemalaWallClock } from '@/lib/event-time';

const BADGE_STYLE: React.CSSProperties = {
  position: 'absolute',
  fontFamily: 'var(--font-sans)',
  fontSize: 9,
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  padding: '4px 8px',
  borderRadius: 4,
  lineHeight: 1,
};

function formatDate(dateStr: string): string {
  const [datePart, timePart = ''] = toGuatemalaWallClock(dateStr).split('T');
  const parts = datePart.split('-');
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const [hourStr = '00', minStr = '00'] = timePart.split(':');
  const d = new Date(year, month, day);
  const weekdays = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${weekdays[d.getDay()]} ${day} ${months[month]} · ${hourStr.padStart(2, '0')}:${minStr.padStart(2, '0')}`;
}

// titleFont: 'display' lo usa el home v2 (Bricolage Grotesque, ver
// design_handoff_home_v2/README.md) — el resto de superficies que reusan esta
// card (/buscar, /eventos/hoy) se quedan con el serif por defecto.
export function EventCard({ event, titleFont = 'serif' }: { event: DbEvent; titleFont?: 'serif' | 'display' }) {
  const colors = EVENT_CATEGORY_BADGE[event.category as EventCategory] ?? EVENT_CATEGORY_BADGE['Otros'];
  const PlaceholderIcon = EVENT_CATEGORY_ICON[event.category as EventCategory] ?? Star;
  const price = priceDisplay(event);
  // date_start ya es la próxima función (ver lib/event-showtimes.ts); extra_dates, las que siguen.
  const extraCount = event.extra_dates?.length ?? 0;

  const rightBadge = event.sponsored
    ? { label: 'PATROCINADO', bg: '#E11D2E', fg: '#FFFFFF' }
    : event.is_free
      ? { label: 'GRATIS', bg: '#EFF4E8', fg: '#3B6D11' }
      : null;

  return (
    <div style={{ backgroundColor: '#1A1A1A', borderRadius: 8, overflow: 'hidden', width: '100%' }}>
      {/* Photo block */}
      <div style={{ position: 'relative', height: 160, backgroundColor: '#242424' }}>
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: colors.fg, zIndex: 3 }} />
        {event.image_url ? (
          <ImageWithSkeleton
            src={event.image_url}
            alt={event.title}
            fill
            sizes="(max-width: 640px) 85vw, 200px"
            variant="sm"
            className="object-cover"
          />
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
            <PlaceholderIcon style={{ width: 32, height: 32, color: 'rgba(255,255,255,0.15)' }} />
          </div>
        )}

        <span style={{ ...BADGE_STYLE, top: 8, left: 8, backgroundColor: colors.bg, color: colors.fg }}>
          {event.category}
        </span>

        {rightBadge && (
          <span style={{ ...BADGE_STYLE, top: 8, right: 8, backgroundColor: rightBadge.bg, color: rightBadge.fg }}>
            {rightBadge.label}
          </span>
        )}
        <FavoriteButton type="event" slug={event.slug} name={event.title} />
      </div>

      {/* Content */}
      <div style={{ padding: '14px 14px 16px' }}>
        <h3
          className="line-clamp-2"
          style={{
            fontFamily: titleFont === 'display' ? 'var(--font-display)' : 'var(--font-serif)',
            fontSize: 18,
            color: '#FFFFFF',
            lineHeight: 1.25,
            marginBottom: 8,
            fontWeight: titleFont === 'display' ? 800 : 700,
          }}
        >
          {event.title}
        </h3>

        {/* Price — prominent, decision-critical */}
        <div style={{ marginBottom: 8 }}>
          {price.kind === 'free' ? (
            <span style={{
              display: 'inline-block',
              fontFamily: 'var(--font-sans)',
              fontSize: 11,
              fontWeight: 700,
              color: '#6EC44A',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              padding: '3px 8px',
              borderRadius: 4,
              backgroundColor: 'rgba(110, 196, 74, 0.12)',
              border: '1px solid rgba(110, 196, 74, 0.28)',
            }}>
              Gratis
            </span>
          ) : price.kind === 'priced' ? (
            <span style={{
              fontFamily: 'var(--font-sans)',
              fontSize: 16,
              fontWeight: 700,
              color: '#FFFFFF',
              letterSpacing: '-0.01em',
            }}>
              {price.label}
            </span>
          ) : null}
        </div>

        <p style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: '#888888', lineHeight: 1.4 }}>
          {formatDateRange(event) ?? formatDate(event.date_start)}
          {extraCount > 0 && <span style={{ color: '#FFFFFF', fontWeight: 600 }}>{` · ${showtimesLabel(extraCount)}`}</span>}
          {eventLocation(event) ? ` · 📍 ${eventLocation(event)}` : ''}
        </p>
      </div>
    </div>
  );
}
