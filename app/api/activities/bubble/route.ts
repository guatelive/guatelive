import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { zonesWithin } from '@/lib/zone-hierarchy';

export async function GET(req: NextRequest) {
    const { searchParams } = req.nextUrl;
    const category = searchParams.get('category');
    const zone = searchParams.get('zone')?.slice(0, 100) ?? null;
    const all = searchParams.get('all') === 'true';

    const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    let query = supabase
        .from('activities')
        .select('id, title, slug, description, category, zone, venue_name, place_id, recurrence_text, extra_locations, extra_categories, price, is_free, price_tiers, image_url, source_url, show_source, links, sponsored, featured, tags')
        .eq('status', 'published');

    if (!all && category) {
        // `categories` incluye la principal y las adicionales.
        query = query.contains('categories', [category]);
    }

    if (zone) {
        // Exact match ("Zona 1" no matchea "Zona 10") + sub-zonas (Zona 16 incluye Cayalá).
        // `zones` incluye todas las sedes de la actividad.
        query = query.overlaps('zones', zonesWithin(zone));
    }

    query = query.order('featured', { ascending: false }).order('created_at', { ascending: false });

    const { data, error } = await query.limit(60);

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data ?? []);
}
