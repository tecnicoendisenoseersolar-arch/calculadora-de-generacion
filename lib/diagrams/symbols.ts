import type { Element } from './types';
export type SymbolKind = 'module' | 'inverter' | 'mppt' | 'fuse' | 'breaker' | 'isolator' | 'surge' | 'panel' | 'meter' | 'earth' | 'transformer' | 'grid' | 'battery' | 'controller' | 'ct';
export const symbolNames: Record<SymbolKind, string> = { module: 'Módulo FV', inverter: 'Inversor', mppt: 'MPPT', fuse: 'Fusible', breaker: 'Interruptor', isolator: 'Seccionador', surge: 'Sobretensiones', panel: 'Distribución', meter: 'Medidor', earth: 'Tierra', transformer: 'Transformador', grid: 'Red', battery: 'Batería', controller: 'Control de exportación', ct: 'CT' };
export const symbolPorts = { input: { x: 0, y: 5 }, output: { x: 14, y: 5 } };
// Deterministic vector primitives in a 14 x 10 mm coordinate system, with named ports.
// These are drafting conventions derived from the supplied references, not certified IEC symbols.
export function symbolElements(kind: SymbolKind, x: number, y: number, color = '#171717', scale = 1): Element[] {
    const e: Element[] = [];
    const line = (a: number, b: number, c: number, d: number) => e.push({ type: 'line', x1: x + a * scale, y1: y + b * scale, x2: x + c * scale, y2: y + d * scale, color, width: .22 });
    const rect = (a: number, b: number, w: number, h: number) => e.push({ type: 'rect', x: x + a * scale, y: y + b * scale, width: w * scale, height: h * scale, color, lineWidth: .22, fill: '#FFFFFF' });
    const text = (t: string, a: number, b: number) => e.push({ type: 'text', x: x + a * scale, y: y + b * scale, text: t, size: 2.2 * scale, color, font: 'sans', align: 'center' });
    line(0, 5, 2, 5);
    line(12, 5, 14, 5);
    if (kind === 'fuse') {
        rect(2, 3.5, 10, 3);
        line(2, 5, 12, 5);
    }
    else if (kind === 'breaker' || kind === 'isolator') {
        line(2, 5, 5, 5);
        line(5, 5, 10, 1);
        line(10, 5, 12, 5);
        if (kind === 'breaker') {
            line(5, 6, 5, 8);
            line(3, 8, 7, 8);
        }
    }
    else if (kind === 'earth') {
        line(2, 5, 7, 5);
        line(7, 5, 7, 7);
        line(3, 7, 11, 7);
        line(4.5, 8.5, 9.5, 8.5);
        line(6, 10, 8, 10);
    }
    else if (kind === 'transformer' || kind === 'ct') {
        for (const [cx, cy, radius] of kind === 'ct' ? [[7, 5, 3]] : [[5, 5, 3], [9, 5, 3]]) {
            for (let i = 0; i < 20; i++) {
                const a = i * Math.PI / 10, b = (i + 1) * Math.PI / 10;
                line(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, cx + Math.cos(b) * radius, cy + Math.sin(b) * radius);
            }
        }
        if (kind === 'ct')
            line(7, 2, 7, 8);
    }
    else if (kind === 'grid') {
        line(2, 5, 7, 5);
        line(7, 5, 7, 1);
        line(4, 3, 10, 3);
        line(5, 1, 9, 1);
        line(5, 9, 7, 1);
        line(9, 9, 7, 1);
    }
    else if (kind === 'battery') {
        line(4, 1, 4, 9);
        line(6, 3, 6, 7);
        line(8, 1, 8, 9);
        line(10, 3, 10, 7);
        line(2, 5, 4, 5);
        line(10, 5, 12, 5);
    }
    else {
        rect(2, 0, 10, 10);
        if (kind === 'module') {
            line(2, 3.3, 12, 3.3);
            line(2, 6.6, 12, 6.6);
            line(5.3, 0, 5.3, 10);
            line(8.6, 0, 8.6, 10);
        }
        else if (kind === 'inverter') {
            line(2, 10, 12, 0);
            text('=', 4.5, 3.5);
            text('~', 9.5, 8);
        }
        else if (kind === 'panel') {
            line(4, 2, 4, 8);
            line(4, 3, 10, 3);
            line(4, 7, 10, 7);
        }
        else
            text(({ meter: 'kWh', controller: 'CTRL', mppt: 'MPPT', surge: 'SPD' } as Record<string, string>)[kind] ?? '', 7, 6);
    }
    return e;
}
