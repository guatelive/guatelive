'use client';

import { useState } from 'react';
import type { ItemLink } from '@/lib/item-links';

interface Props {
    name: string;
    defaultValue?: ItemLink[];
}

type Row = { url: string; label: string; tickets: boolean; visible: boolean };

function toRows(links: ItemLink[]): Row[] {
    return links.map(l => ({ url: l.url, label: l.label ?? '', tickets: l.type === 'tickets', visible: l.is_visible }));
}

// Filas sin URL no se serializan, así una fila recién agregada y vacía no rompe el guardado.
function serialize(rows: Row[]): ItemLink[] {
    return rows
        .filter(r => r.url.trim() !== '')
        .map(r => ({
            url: r.url.trim(),
            label: r.label.trim() || null,
            type: r.tickets ? 'tickets' : 'info',
            is_visible: r.visible,
        }));
}

const INPUT = 'h-9 rounded-md border border-[#E5E5E5] px-3 text-sm outline-none focus:border-[#0A0A0A]';

export function LinksInput({ name, defaultValue = [] }: Props) {
    const [rows, setRows] = useState<Row[]>(toRows(defaultValue));

    function updateRow<K extends keyof Row>(i: number, field: K, value: Row[K]) {
        setRows(prev => prev.map((r, idx) => (idx === i ? { ...r, [field]: value } : r)));
    }

    function move(i: number, delta: -1 | 1) {
        setRows(prev => {
            const j = i + delta;
            if (j < 0 || j >= prev.length) return prev;
            const next = [...prev];
            [next[i], next[j]] = [next[j], next[i]];
            return next;
        });
    }

    return (
        <div>
            <input type="hidden" name={name} value={JSON.stringify(serialize(rows))} />

            {rows.length > 0 && (
                <div className="mb-2 space-y-3">
                    {rows.map((row, i) => (
                        <div key={i} className="rounded-md border border-[#E5E5E5] p-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <input
                                    type="url"
                                    value={row.url}
                                    onChange={e => updateRow(i, 'url', e.target.value)}
                                    placeholder="https://…"
                                    pattern="https://.*"
                                    title="El link tiene que empezar con https://"
                                    className={`${INPUT} min-w-[220px] flex-[2]`}
                                />
                                <input
                                    type="text"
                                    value={row.label}
                                    onChange={e => updateRow(i, 'label', e.target.value)}
                                    placeholder="Etiqueta (opcional, ej. Entradas en Fanaticks)"
                                    maxLength={60}
                                    className={`${INPUT} min-w-[180px] flex-1`}
                                />
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-[#0A0A0A]">
                                <label className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={row.tickets}
                                        onChange={e => updateRow(i, 'tickets', e.target.checked)}
                                    />
                                    Es para comprar entradas
                                </label>
                                <label className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={row.visible}
                                        onChange={e => updateRow(i, 'visible', e.target.checked)}
                                    />
                                    Mostrar en la web
                                </label>
                                <div className="ml-auto flex items-center gap-3 text-[#999999]">
                                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="hover:text-[#0A0A0A] disabled:opacity-30" aria-label="Subir">↑</button>
                                    <button type="button" onClick={() => move(i, 1)} disabled={i === rows.length - 1} className="hover:text-[#0A0A0A] disabled:opacity-30" aria-label="Bajar">↓</button>
                                    <button type="button" onClick={() => setRows(prev => prev.filter((_, idx) => idx !== i))} className="hover:text-[#E11D2E]" aria-label="Quitar link">×</button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <button
                type="button"
                onClick={() => setRows(prev => [...prev, { url: '', label: '', tickets: false, visible: true }])}
                className="rounded-md border border-[#E5E5E5] px-3 py-1.5 text-xs text-[#0A0A0A] transition-colors hover:border-[#0A0A0A]"
            >
                + Agregar link
            </button>
        </div>
    );
}
