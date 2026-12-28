import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { SchemaMarkup } from '@/components/seo/schema-markup';
import { EventosFilters } from '@/components/eventos-hoy/eventos-filters';
import { focusWhen, toUpcomingEvents } from '@/lib/event-showtimes';
import { guatNow } from '@/lib/hours-utils';
import { guatemalaDbNow, withGuatemalaOffset } from '@/lib/event-time';
import { SITE_URL } from '@/lib/site-config';
import type { DbEvent } from '@/lib/types';

export const revalidate = 3600;

export const metadata = {
    title: 'Eventos hoy en Guatemala | GuateLive',
    description: 'Qué hacer hoy en Guatemala: conciertos, talleres, ferias y planes del día, actualizados a diario.',
    alternates: { canonical: `${SITE_URL}/eventos/hoy` },
    openGraph: { title: 'Eventos en Guatemala | GuateLive', description: 'Qué hacer hoy en Guatemala: conciertos, talleres, ferias y planes del día, actualizados a diario.', url: `${SITE_URL}/eventos/hoy`, images: [{ url: '/og-home.jpg', width: 1200, height: 630 }] },
};

export default async function EventosHoyPage() {
    const supabase = await createClient();
    const { data } = await supabase
        .from('events')
        .select(`
            id, title, slug, description, category, zone, venue_name,
            place_id, date_start, date_end, extra_dates, price, is_free, price_tiers, image_url, contact_link,
            sponsored, featured, tags, status
        `)
        .eq('status', 'published')
        .gte('date_last', guatemalaDbNow())
        .order('date_start', { ascending: true })
        .limit(60);

    const now = guatNow();
    const allEvents = toUpcomingEvents((data ?? []) as DbEvent[], now);
    // Con varias funciones, "hoy" matchea si cualquiera cae hoy (y la card muestra esa).
    const todayEvents = allEvents
        .map(e => focusWhen(e, 'today', now))
        .filter((e): e is DbEvent => e !== null);
    // El JSON-LD sigue describiendo "hoy" (o los próximos 12 si no hay nada hoy) —
    // es lo que promete la URL; los filtros del cliente no cambian el schema.
    const events = todayEvents.length > 0 ? todayEvents : allEvents.slice(0, 12);

    const itemListSchema = {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        itemListElement: events.map((event, i) => {
            const hasPriceTiers = event.price_tiers.length > 0;
            const priceUnknown = !event.is_free && event.price === null && !hasPriceTiers;
            return {
                '@type': 'ListItem',
                position: i + 1,
                item: {
                    '@type': 'Event',
                    name: event.title,
                    // Con offset explícito: schema.org/Google leen la hora sin zona como ambigua.
                    startDate: withGuatemalaOffset(event.date_start),
                    ...(event.date_end ? { endDate: withGuatemalaOffset(event.date_end) } : {}),
                    eventStatus: 'https://schema.org/EventScheduled',
                    location: {
                        '@type': 'Place',
                        name: event.venue_name || event.zone,
                        address: event.zone,
                    },
                    ...(event.image_url ? { image: event.image_url } : {}),
                    ...(event.description ? { description: event.description } : {}),
                    // Si no sabemos el precio, no inventamos un 0 — se omite offers.
                    // Con precios múltiples, un Offer por tier es más correcto que
                    // inventar un único precio "desde".
                    ...(priceUnknown ? {} : {
                        offers: hasPriceTiers
                            ? event.price_tiers.map(tier => ({
                                '@type': 'Offer',
                                name: tier.label,
                                price: tier.price,
                                priceCurrency: 'GTQ',
                                ...(event.contact_link ? { url: event.contact_link } : {}),
                            }))
                            : {
                                '@type': 'Offer',
                                price: event.is_free ? 0 : event.price,
                                priceCurrency: 'GTQ',
                                ...(event.contact_link ? { url: event.contact_link } : {}),
                            },
                    }),
                },
            };
        }),
    };

    return (
        <div className="mx-auto max-w-6xl px-6 py-10">
            <SchemaMarkup schema={itemListSchema} />

            <Link
                href="/"
                className="mb-4 inline-flex items-center gap-1 text-sm text-[#666666] hover:text-[#0A0A0A] transition-colors"
            >
                ← Volver a inicio
            </Link>

            <h1 className="font-serif text-3xl font-bold text-[#0A0A0A] mb-2">
                Eventos hoy en Guatemala
            </h1>
            <p className="text-sm text-[#666666] mb-8">
                Conciertos, festivales, talleres y planes en Guatemala, actualizados a diario.
            </p>

            {allEvents.length > 0 ? (
                <EventosFilters events={allEvents} nowIso={now.toISOString()} />
            ) : (
                <p className="text-center text-sm text-[#666666] py-12">
                    Todavía no hay eventos publicados. Volvé pronto.
                </p>
            )}
        </div>
    );
}
