// Links de eventos y actividades (columnas `links`, `source_url`, `show_source` —
// ver supabase/migrations/20261230_events_links.sql).
//
// - source_url: fuente interna (la noticia o página de donde salió el dato). Se ve en el
//   admin; en la web solo si show_source = true, y entonces cuenta como link "info".
// - links: links públicos opcionales, en el orden en que se muestran. type 'tickets' →
//   botón principal "Comprar entradas"; type 'info' → link secundario "Más información".
//   Solo se muestran los que tienen is_visible = true.

export type LinkType = 'tickets' | 'info';

export type ItemLink = {
    url: string;
    label: string | null;
    type: LinkType;
    is_visible: boolean;
};

export type Linkable = {
    links?: ItemLink[] | null;
    source_url?: string | null;
    show_source?: boolean | null;
};

export type PublicLinks = {
    tickets: ItemLink[];
    info: ItemLink[];
};

export function isHttpsUrl(value: string): boolean {
    try {
        return new URL(value).protocol === 'https:';
    } catch {
        return false;
    }
}

// Lo que la web pública puede mostrar. Filtra también URLs que no sean https: los links
// los cargan a mano tareas y scripts, y un dato malo no debe terminar en un <a href>.
export function publicLinks(item: Linkable): PublicLinks {
    const visible = (item.links ?? []).filter(l => l && l.is_visible && isHttpsUrl(l.url));
    const tickets = visible.filter(l => l.type === 'tickets');
    const info = visible.filter(l => l.type !== 'tickets');

    if (item.show_source && item.source_url && isHttpsUrl(item.source_url)) {
        const alreadyListed = visible.some(l => l.url === item.source_url);
        if (!alreadyListed) info.push({ url: item.source_url, label: null, type: 'info', is_visible: true });
    }

    return { tickets, info };
}

export function hasPublicLinks(links: PublicLinks): boolean {
    return links.tickets.length > 0 || links.info.length > 0;
}

export function ticketsLabel(link: ItemLink): string {
    return link.label?.trim() || 'Comprar entradas';
}

export function infoLabel(link: ItemLink): string {
    return link.label?.trim() || 'Más información';
}

// Para schema.org Offer.url: la primera URL de entradas visible, o nada.
export function offerUrl(item: Linkable): { url: string } | Record<string, never> {
    const first = publicLinks(item).tickets[0];
    return first ? { url: first.url } : {};
}
