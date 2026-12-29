'use server';

import { revalidatePath } from 'next/cache';
import { storagePathsFor, uploadOptimizedImage } from '@/lib/images/upload';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { eventSchema } from '@/lib/validations/event';
import { slugify } from '@/lib/slug';
import { normalizeShowtimes } from '@/lib/event-showtimes';
import { withGuatemalaOffset } from '@/lib/event-time';

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

function str(formData: FormData, key: string): string | undefined {
    const value = formData.get(key);
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
}

async function ensureUniqueSlug(
    supabase: SupabaseClient,
    base: string,
    excludeId?: string
): Promise<string> {
    let candidate = base;
    let suffix = 2;
    for (;;) {
        let query = supabase.from('events').select('id').eq('slug', candidate);
        if (excludeId) query = query.neq('id', excludeId);
        const { data } = await query.maybeSingle();
        if (!data) return candidate;
        candidate = `${base}-${suffix}`;
        suffix += 1;
    }
}

async function deleteEventImage(supabase: SupabaseClient, imageUrl: string | null) {
    if (!imageUrl) return;
    const paths = storagePathsFor(imageUrl);
    if (paths.length === 0) return;
    const { data, error } = await supabase.storage.from('images').remove(paths);
    if (error) {
        console.error('No se pudo borrar la imagen huérfana:', error.message);
    } else if (!data || data.length === 0) {
        // Supabase Storage no tira error si RLS filtra el archivo silenciosamente
        // (ej. falta política de SELECT) — sin este check, la imagen queda huérfana
        // sin ninguna señal de que algo salió mal.
        console.error(`No se pudo borrar la imagen huérfana (0 archivos removidos, ¿falta política RLS de SELECT?): ${paths.join(', ')}`);
    }
}

async function uploadEventImage(supabase: SupabaseClient, file: File, slug: string): Promise<string> {
    return uploadOptimizedImage(supabase, file, `events/${slug}-${Date.now()}`);
}

function parsePriceTiers(formData: FormData, field = 'price_tiers'): unknown {
    const raw = formData.get(field);
    if (typeof raw !== 'string') return [];
    try {
        return JSON.parse(raw);
    } catch {
        return [];
    }
}

function parseExtraDates(formData: FormData): unknown {
    const raw = formData.get('extra_dates');
    if (typeof raw !== 'string') return [];
    try {
        return JSON.parse(raw);
    } catch {
        return [];
    }
}

function parseEventForm(formData: FormData) {
    const priceRaw = str(formData, 'price');
    const tagsRaw = str(formData, 'tags');
    const isFree = formData.get('is_free') === 'on';

    const parsed = eventSchema.parse({
        title: str(formData, 'title') ?? '',
        slug: str(formData, 'slug'),
        description: str(formData, 'description'),
        category: str(formData, 'category'),
        zone: str(formData, 'zone') ?? '',
        venue_name: str(formData, 'venue_name'),
        place_id: str(formData, 'place_id'),
        date_start: str(formData, 'date_start') ?? '',
        date_end: str(formData, 'date_end'),
        extra_dates: parseExtraDates(formData),
        price: !isFree && priceRaw ? Math.round(parseFloat(priceRaw) * 100) / 100 : undefined,
        is_free: isFree,
        price_tiers: parsePriceTiers(formData),
        image_credit: str(formData, 'image_credit'),
        source_url: str(formData, 'source_url'),
        show_source: formData.get('show_source') === 'on',
        links: parsePriceTiers(formData, 'links'),
        sponsored: formData.get('sponsored') === 'on',
        featured: formData.get('featured') === 'on',
        tags: tagsRaw ? tagsRaw.split(',').filter(Boolean) : [],
        status: str(formData, 'status') ?? 'pending',
    });

    // Varias funciones: dedup + orden, y la más temprana queda como date_start.
    const showtimes = normalizeShowtimes(parsed.date_start, parsed.extra_dates);
    // Los inputs datetime-local son hora de Guatemala (sin zona) — se guardan con offset
    // explícito, sin importar la zona del navegador ni la del server (ver lib/event-time.ts).
    return {
        ...parsed,
        date_start: withGuatemalaOffset(showtimes.date_start),
        extra_dates: showtimes.extra_dates.map(withGuatemalaOffset),
        // date_end ("hora de fin") solo aplica a eventos de una función.
        date_end: showtimes.extra_dates.length > 0 || !parsed.date_end ? undefined : withGuatemalaOffset(parsed.date_end),
    };
}

function revalidateEventPaths(slug: string) {
    revalidatePath('/admin/events');
    revalidatePath('/');
    revalidatePath('/eventos/hoy');
    revalidatePath(`/evento/${slug}`);
}

// Conserva la fecha original si ya estaba publicado: sin esto, cada edición la pisaría y
// "publicado" sería igual a "editado".
function publishedAt(status: string, previous: string | null = null): string | null {
    return status === 'published' ? previous ?? new Date().toISOString() : null;
}

export async function createEvent(formData: FormData) {
    const supabase = await createClient();
    const parsed = parseEventForm(formData);

    const baseSlug = slugify(parsed.slug ?? parsed.title);
    const slug = await ensureUniqueSlug(supabase, baseSlug);

    let imageUrl: string | null = null;
    const imageFile = formData.get('image');
    if (imageFile instanceof File && imageFile.size > 0) {
        imageUrl = await uploadEventImage(supabase, imageFile, slug);
    }

    const { error } = await supabase.from('events').insert({
        ...parsed,
        slug,
        image_url: imageUrl,
        venue_name: parsed.venue_name ?? null,
        place_id: parsed.place_id ?? null,
        description: parsed.description ?? null,
        image_credit: parsed.image_credit ?? null,
        source_url: parsed.source_url ?? null,
        price: parsed.price ?? null,
        date_end: parsed.date_end ?? null,
        published_at: publishedAt(parsed.status),
    });

    if (error) throw new Error(error.message);

    revalidateEventPaths(slug);
    redirect('/admin/events');
}

export async function updateEvent(id: string, formData: FormData) {
    const supabase = await createClient();
    const parsed = parseEventForm(formData);

    const { data: existing } = await supabase
        .from('events')
        .select('image_url, published_at')
        .eq('id', id)
        .single();

    const baseSlug = slugify(parsed.slug ?? parsed.title);
    const slug = await ensureUniqueSlug(supabase, baseSlug, id);

    let imageUrl = existing?.image_url ?? null;
    const imageFile = formData.get('image');
    if (imageFile instanceof File && imageFile.size > 0) {
        imageUrl = await uploadEventImage(supabase, imageFile, slug);
        await deleteEventImage(supabase, existing?.image_url ?? null);
    } else if (str(formData, 'remove_image') === '1') {
        await deleteEventImage(supabase, existing?.image_url ?? null);
        imageUrl = null;
    }

    const { error } = await supabase
        .from('events')
        .update({
            ...parsed,
            slug,
            image_url: imageUrl,
            venue_name: parsed.venue_name ?? null,
            place_id: parsed.place_id ?? null,
            description: parsed.description ?? null,
            image_credit: parsed.image_credit ?? null,
            source_url: parsed.source_url ?? null,
            price: parsed.price ?? null,
            date_end: parsed.date_end ?? null,
            published_at: publishedAt(parsed.status, existing?.published_at),
            updated_at: new Date().toISOString(),
        })
        .eq('id', id);

    if (error) throw new Error(error.message);

    revalidateEventPaths(slug);
    redirect('/admin/events');
}

export async function deleteEvent(id: string) {
    const supabase = await createClient();
    const { data: existing } = await supabase
        .from('events')
        .select('image_url')
        .eq('id', id)
        .single();

    const { error } = await supabase.from('events').delete().eq('id', id);
    if (error) throw new Error(error.message);

    await deleteEventImage(supabase, existing?.image_url ?? null);

    revalidatePath('/admin/events');
    revalidatePath('/');
}
