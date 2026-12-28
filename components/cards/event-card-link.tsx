'use client';

import Link from 'next/link';
import { useIsMobile } from '@/hooks/use-is-mobile';
import { EventCard } from './event-card';
import type { DbEvent } from '@/lib/types';
import { publicLinks } from '@/lib/item-links';
import { CardLinkFooter } from './card-link-footer';

interface Props {
    event: DbEvent;
    onOpenExplorer: () => void;
    className?: string;
    titleFont?: 'serif' | 'display';
}

const LINK_CLASS = 'block text-left hover:opacity-90 transition-opacity';

// Siempre un <Link> real a /evento/[slug] (crawleable, funciona sin JS, "abrir en
// pestaña nueva" gratis). En mobile, el click se intercepta para abrir el explorer
// swipe en su lugar — en desktop navega normal a la página de detalle.
export function EventCardLink({ event, onOpenExplorer, className, titleFont }: Props) {
    const isMobile = useIsMobile();

    const { tickets, info } = publicLinks(event);
    const hasLinks = tickets.length > 0 || info.length > 0;

    const card = (
        <Link
            href={`/evento/${event.slug}`}
            onClick={e => {
                if (isMobile) {
                    e.preventDefault();
                    onOpenExplorer();
                }
            }}
            className={hasLinks ? LINK_CLASS : className ?? LINK_CLASS}
        >
            <EventCard event={event} titleFont={titleFont} />
        </Link>
    );

    if (!hasLinks) return card;

    // Los links van fuera del <Link> de la tarjeta (un <a> no puede ir dentro de otro);
    // el className de tamaño (carrusel) pasa al contenedor.
    return (
        <div className={className}>
            {card}
            <CardLinkFooter tickets={tickets} info={info} />
        </div>
    );
}
