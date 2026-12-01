import type { Element } from './types';
import { symbolElements, type SymbolKind } from './symbols';
// Vertical drafting conventions transcribed geometrically from d2.pdf.
// No customer information, signature or equipment ratings are copied from the reference.
export function technicalSymbol(kind: SymbolKind, x: number, y: number): Element[] {
    const el: Element[] = [], ink = '#171717';
    const line = (x1: number, y1: number, x2: number, y2: number) => el.push({ type: 'line', x1, y1, x2, y2, color: ink, width: .22 });
    const rect = (x: number, y: number, width: number, height: number) => el.push({ type: 'rect', x, y, width, height, color: ink, lineWidth: .18, fill: '#FFFFFF' });
    const circle = (x: number, y: number, radius: number) => el.push({ type: 'circle', x, y, radius, color: ink, lineWidth: .2, fill: '#FFFFFF' });
    const text = (text: string, x: number, y: number, size = 2.3, bold = false) => el.push({ type: 'text', text, x, y, size, color: ink, bold, font: 'sans', align: 'center' });
    if (kind === 'module') {
        rect(x - 3, y, 6, 10);
        line(x - 3, y, x, y + 3);
        line(x, y + 3, x + 3, y);
    }
    else if (kind === 'inverter') {
        rect(x - 30, y, 60, 14);
        line(x - 30, y + 14, x + 30, y);
        line(x - 25, y + 5, x - 16, y + 5);
        line(x - 25, y + 7, x - 16, y + 7);
        text('~', x + 19, y + 12, 8, true);
    }
    else if (kind === 'fuse' || kind === 'isolator') {
        line(x, y, x, y + 2);
        circle(x, y + 2, .5);
        line(x, y + 12, x, y + 14);
        circle(x, y + 12, .5);
        if (kind === 'fuse') {
            rect(x - 1.5, y + 4, 3, 6);
            line(x, y + 2, x, y + 4);
            line(x, y + 10, x, y + 12);
        }
        else
            line(x, y + 12, x - 3, y + 3);
    }
    else if (kind === 'breaker') {
        line(x, y, x, y + 2);
        circle(x, y + 2, .5);
        circle(x, y + 12, .5);
        line(x, y + 12, x, y + 14);
        line(x, y + 3, x - 2, y + 5);
        line(x - 2, y + 5, x - 2, y + 9);
        line(x - 2, y + 9, x, y + 11);
        line(x - 3, y + 7, x - 1, y + 7);
    }
    else if (kind === 'panel') {
        rect(x - 5, y, 10, 17);
        el.push({ type: 'polygon', x: x - 5, y, points: [{ x: x - 5, y }, { x: x + 5, y: y + 17 }, { x: x - 5, y: y + 17 }], color: ink, lineWidth: .2, fill: ink });
    }
    else if (kind === 'meter') {
        rect(x - 10, y, 20, 24);
        circle(x, y + 8, 6.5);
        text('kWh', x, y + 10, 3.3);
        line(x, y + 14.5, x, y + 17);
        circle(x, y + 17, .5);
        circle(x, y + 22, .5);
        line(x, y + 18, x - 1.5, y + 19);
        line(x - 1.5, y + 19, x - 1.5, y + 21);
        line(x - 1.5, y + 21, x, y + 21.5);
    }
    else if (kind === 'grid') {
        line(x, y, x, y + 8);
        line(x - 4, y, x + 4, y);
        line(x - 2, y + 2, x + 2, y + 2);
    }
    else
        el.push(...symbolElements(kind, x - 7, y));
    return el;
}
export function fitTechnicalSymbol(kind: SymbolKind, x: number, y: number, width: number, height: number): Element[] {
    const original = technicalSymbol(kind, 0, 0), xs: number[] = [], ys: number[] = [];
    for (const e of original) {
        if (e.type === 'line') {
            xs.push(e.x1, e.x2);
            ys.push(e.y1, e.y2);
        }
        else if (e.type === 'rect' || e.type === 'image') {
            xs.push(e.x, e.x + e.width);
            ys.push(e.y, e.y + e.height);
        }
        else if (e.type === 'circle') {
            xs.push(e.x - e.radius, e.x + e.radius);
            ys.push(e.y - e.radius, e.y + e.radius);
        }
        else if (e.type === 'polygon') {
            xs.push(...e.points.map(p => p.x));
            ys.push(...e.points.map(p => p.y));
        }
        else {
            xs.push(e.x - e.text.length * e.size * .3, e.x + e.text.length * e.size * .3);
            ys.push(e.y - e.size, e.y);
        }
    }
    const minX = Math.min(...xs), minY = Math.min(...ys), w = Math.max(...xs) - minX, h = Math.max(...ys) - minY, s = Math.min(width / w, height / h);
    const tx = (a: number) => x + (width - w * s) / 2 + (a - minX) * s, ty = (a: number) => y + (height - h * s) / 2 + (a - minY) * s;
    return original.map(e => {
        if (e.type === 'line')
            return { ...e, x1: tx(e.x1), y1: ty(e.y1), x2: tx(e.x2), y2: ty(e.y2), width: Math.max(.13, e.width * s) };
        if (e.type === 'rect' || e.type === 'image')
            return { ...e, x: tx(e.x), y: ty(e.y), width: e.width * s, height: e.height * s };
        if (e.type === 'circle')
            return { ...e, x: tx(e.x), y: ty(e.y), radius: e.radius * s };
        if (e.type === 'polygon')
            return { ...e, x: tx(e.x), y: ty(e.y), points: e.points.map(p => ({ x: tx(p.x), y: ty(p.y) })) };
        return { ...e, x: tx(e.x), y: ty(e.y), size: e.size * s };
    });
}
