import { z } from 'zod';
import { isHttpsUrl } from '@/lib/item-links';

export const itemLinkSchema = z.object({
    url: z.string().trim().refine(isHttpsUrl, 'El link tiene que empezar con https://'),
    label: z
        .string()
        .trim()
        .max(60)
        .nullish()
        .transform(v => (v ? v : null)),
    type: z.enum(['tickets', 'info']),
    is_visible: z.boolean(),
});

export const itemLinksSchema = z.array(itemLinkSchema).max(10);
