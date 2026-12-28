import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getEventTagGroupsWithCustom } from '@/lib/custom-event-tags';
import { EventForm } from '@/components/admin/event-form';
import { updateEvent } from '../../actions';
import type { DbEvent } from '@/lib/types';
import { normalizeEventDates } from '@/lib/event-time';

export const metadata = { title: 'Editar evento — Admin' };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const supabase = await createClient();
    const { data } = await supabase
        .from('events')
        .select('*, places(name)')
        .eq('id', id)
        .single();

    if (!data) notFound();

    const tagGroups = await getEventTagGroupsWithCustom();

    const { places: relatedPlace, ...event } = data;

    return (
        <div>
            <h1 className="mb-6 font-serif text-2xl text-[#0A0A0A]">Editar evento</h1>
            <EventForm
                mode="edit"
                // Hora de Guatemala para los inputs datetime-local (la DB guarda timestamptz).
                event={normalizeEventDates(event as DbEvent)}
                initialPlaceName={relatedPlace?.name}
                tagGroups={tagGroups}
                action={updateEvent.bind(null, id)}
            />
        </div>
    );
}
