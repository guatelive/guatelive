'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { Analytics } from '@vercel/analytics/next';
import { GoogleAnalytics } from '@next/third-parties/google';

// ID de medición de la propiedad "GuateLive" en Google Analytics 4 (flujo "GuateLive Web").
// Es público (va en el HTML de todas formas); se puede sobreescribir con NEXT_PUBLIC_GA_ID.
const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? 'G-5VR00MG79T';

// GA solo en el build de producción: `npm run dev` no manda nada. (Vercel Analytics en dev
// ya no envía datos por su cuenta: solo los muestra en la consola en modo debug.)
const IS_PROD = process.env.NODE_ENV === 'production';

// Marca de "dispositivo de Fredy" en localStorage: los dispositivos marcados no se cuentan
// en ningún analytics, ni siquiera en las páginas públicas. Se marca solo al entrar a /admin
// o a cualquier URL con ?no-contar; se desmarca con ?contar.
const OPT_OUT_KEY = 'guatelive:no-analytics';
const OPT_OUT_PARAM = 'no-contar';
const OPT_IN_PARAM = 'contar';

const OPT_OUT_EVENT = 'guatelive:analytics-opt-out';

const isAdmin = (pathname: string) => pathname.startsWith('/admin');

function isOptedOut(): boolean {
    try {
        return localStorage.getItem(OPT_OUT_KEY) === '1';
    } catch {
        return false; // localStorage bloqueado (modo privado estricto, etc.)
    }
}

// Estado efectivo: la URL actual manda sobre lo guardado, así la misma visita con ?no-contar
// ya no carga gtag (antes de que el efecto alcance a guardar la marca).
function isExcluded(): boolean {
    const params = new URLSearchParams(window.location.search);
    if (params.has(OPT_IN_PARAM)) return false;
    return params.has(OPT_OUT_PARAM) || isOptedOut();
}

function updateOptOut(pathname: string): boolean {
    const params = new URLSearchParams(window.location.search);
    try {
        if (params.has(OPT_IN_PARAM)) localStorage.removeItem(OPT_OUT_KEY);
        else if (isAdmin(pathname) || params.has(OPT_OUT_PARAM)) localStorage.setItem(OPT_OUT_KEY, '1');
    } catch {
        // Sin localStorage no se puede recordar el dispositivo; /admin igual queda excluido.
    }
    window.dispatchEvent(new Event(OPT_OUT_EVENT));
    return isExcluded();
}

function subscribeOptOut(onChange: () => void) {
    window.addEventListener(OPT_OUT_EVENT, onChange);
    window.addEventListener('storage', onChange); // cambios desde otra pestaña
    return () => {
        window.removeEventListener(OPT_OUT_EVENT, onChange);
        window.removeEventListener('storage', onChange);
    };
}

// Vercel Web Analytics (sin cookies) + Google Analytics 4. No se cuentan las visitas a /admin
// ni las de dispositivos marcados como de Fredy, para no inflar los números con su uso.
// Es client component porque `beforeSend` es una función y no se puede pasar desde el
// layout (server component), y porque necesitamos la ruta actual y localStorage.
export function SiteAnalytics() {
    const pathname = usePathname();
    // null en el servidor: ahí no hay localStorage, así que gtag no va en el HTML inicial.
    const excluded = useSyncExternalStore<boolean | null>(subscribeOptOut, isExcluded, () => null);

    useEffect(() => {
        const optedOut = updateOptOut(pathname);
        // GA4 registra navegaciones del lado del cliente (cambios de historial) aunque el
        // componente se desmonte; con este flag gtag deja de enviar hits.
        (window as unknown as Record<string, boolean>)[`ga-disable-${GA_ID}`] =
            optedOut || isAdmin(pathname);
    }, [pathname]);

    return (
        <>
            <Analytics
                beforeSend={event => {
                    const url = new URL(event.url);
                    const skip =
                        isAdmin(url.pathname) || url.searchParams.has(OPT_OUT_PARAM) || isOptedOut();
                    return skip ? null : event;
                }}
            />
            {/* gtag solo se carga en producción, fuera de /admin y en dispositivos no marcados. */}
            {IS_PROD && excluded === false && !isAdmin(pathname) && <GoogleAnalytics gaId={GA_ID} />}
        </>
    );
}
