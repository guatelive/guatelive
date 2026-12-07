'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Analytics } from '@vercel/analytics/next';
import { GoogleAnalytics } from '@next/third-parties/google';

// ID de medición de la propiedad "GuateLive" en Google Analytics 4 (flujo "GuateLive Web").
// Es público (va en el HTML de todas formas); se puede sobreescribir con NEXT_PUBLIC_GA_ID.
const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? 'G-5VR00MG79T';

const isAdmin = (pathname: string) => pathname.startsWith('/admin');

// Vercel Web Analytics (sin cookies) + Google Analytics 4. Las visitas al CMS (/admin)
// no se cuentan en ninguno de los dos para no inflar los números con el trabajo de Fredy.
// Es client component porque `beforeSend` es una función y no se puede pasar desde el
// layout (server component), y porque necesitamos la ruta actual.
export function SiteAnalytics() {
    const pathname = usePathname();

    // GA4 registra solo las navegaciones del lado del cliente (medición mejorada →
    // cambios de historial). Con este flag gtag deja de enviar hits mientras se está
    // en /admin, aunque se haya entrado navegando desde una página pública.
    useEffect(() => {
        (window as unknown as Record<string, boolean>)[`ga-disable-${GA_ID}`] = isAdmin(pathname);
    }, [pathname]);

    return (
        <>
            <Analytics
                beforeSend={event => (isAdmin(new URL(event.url).pathname) ? null : event)}
            />
            {/* Si se entra directo a /admin, gtag ni siquiera se carga. */}
            {!isAdmin(pathname) && <GoogleAnalytics gaId={GA_ID} />}
        </>
    );
}
