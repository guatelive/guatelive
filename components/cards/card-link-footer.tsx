import { ExternalLink, Ticket } from 'lucide-react';
import { infoLabel, ticketsLabel, type ItemLink } from '@/lib/item-links';

// Pie de la tarjeta con el link de entradas y/o "Más información" (el primero de cada
// tipo: la tarjeta no es lugar para una lista). Los demás links se ven en la ficha.
export function CardLinkFooter({ tickets, info }: { tickets: ItemLink[]; info: ItemLink[] }) {
    const ticket = tickets[0];
    const more = info[0];

    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
            {ticket && (
                <a
                    href={ticket.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                        display: 'inline-flex', alignItems: 'center', gap: 6,
                        fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 600,
                        color: '#fff', backgroundColor: '#E11D2E',
                        padding: '7px 12px', borderRadius: 6, textDecoration: 'none',
                    }}
                >
                    <Ticket style={{ width: 13, height: 13 }} /> {ticketsLabel(ticket)}
                </a>
            )}
            {more && (
                <a
                    href={more.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                        display: 'inline-flex', alignItems: 'center', gap: 4,
                        fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 600,
                        color: 'inherit', opacity: 0.75, textDecoration: 'underline',
                    }}
                >
                    {infoLabel(more)} <ExternalLink style={{ width: 11, height: 11 }} />
                </a>
            )}
        </div>
    );
}
