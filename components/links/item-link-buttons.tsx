import { ExternalLink, Ticket } from 'lucide-react';
import { infoLabel, publicLinks, ticketsLabel, type Linkable } from '@/lib/item-links';

// Botones de links públicos para la ficha de evento/actividad (ver lib/item-links.ts).
// Entradas → botón principal rojo; info → botón secundario con borde. Sin links
// visibles no renderiza nada.
export function DetailLinkButtons({ item }: { item: Linkable }) {
    const { tickets, info } = publicLinks(item);
    return (
        <>
            {tickets.map(link => (
                <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E11D2E] px-6 py-3 text-sm font-semibold text-white hover:bg-[#c91827]"
                >
                    <Ticket className="h-4 w-4" /> {ticketsLabel(link)}
                </a>
            ))}
            {info.map(link => (
                <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#E5E5E5] px-6 py-3 text-sm font-semibold text-[#0A0A0A] hover:bg-[#FAFAFA]"
                >
                    {infoLabel(link)} <ExternalLink className="h-3.5 w-3.5" />
                </a>
            ))}
        </>
    );
}

