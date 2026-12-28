This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Convención: fechas de eventos

`events.date_start`, `date_end` y `extra_dates` son `timestamptz` (desde la migración
`supabase/migrations/20261229_events_timestamptz.sql`): cada fecha es un instante real, y
la app la muestra y la edita siempre en hora de Guatemala (`America/Guatemala`, UTC-6, sin
horario de verano).

**Cualquier cosa que inserte o actualice eventos** (admin, `scripts/scrape-events.ts`,
scripts privados, inserts a mano por SQL o desde Claude) manda la hora **con zona
explícita**:

```sql
-- 8:00 PM del 29 de diciembre, hora de Guatemala
insert into events (..., date_start) values (..., '2026-12-29 20:00-06');
```

Nunca un valor sin zona (`'2026-12-29 20:00'`): la sesión de Supabase está en UTC y se
guardaría como 2:00 PM. Nunca convertir a mano a UTC sumando 6 h. En código TypeScript,
usar `withGuatemalaOffset()` para escribir y `toGuatemalaWallClock()` /
`normalizeEventDates()` para leer — todo en `lib/event-time.ts`.

## Convención: links de eventos y actividades

`events` y `activities` tienen dos tipos de link (ver `lib/item-links.ts`):

- **`source_url`**: la fuente interna, o sea la noticia o página de donde salió el dato. Se ve en el admin; en la web **no** se muestra, salvo que `show_source = true`.
- **`links`** (jsonb, opcional): links públicos, en orden. Cada uno es `{"url": "https://…", "label": "Entradas en Fanaticks" | null, "type": "tickets" | "info", "is_visible": true}`. En la web, los `tickets` salen como botón "Comprar entradas" (o con su etiqueta) y los `info` como "Más información". Sin links visibles no se muestra ningún botón.

Cualquier script, tarea o skill que inserte eventos o actividades escribe `source_url` (y `links` si hay un link público que valga la pena). Solo URLs `https://`. **`contact_link` es la columna vieja**: no se usa más y se borra con `supabase/migrations/20261231_drop_contact_link.sql`.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
