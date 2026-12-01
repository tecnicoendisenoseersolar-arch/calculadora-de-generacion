import { SCENE_VERSION, type Scene, type Element, type DocumentProfile, type TechnicalDocument, type PrivateDetails, type Professional } from './types';
export function separateSheets(systems: {
    id: string;
    mode: 'red' | 'zero';
    existingEdenorte: boolean;
}[]) {
    const ids = new Set<string>();
    for (const s of systems) {
        if (!s.id || ids.has(s.id) || !['red', 'zero'].includes(s.mode))
            throw new Error('Sistema eléctrico inválido o duplicado.');
        ids.add(s.id);
    }
    return (['red', 'zero'] as const).map(mode => ({ mode, systems: systems.filter(s => s.mode === mode) })).filter(s => s.systems.length > 0).map((s, i, a) => ({ ...s, sheet: i + 1, total: a.length }));
}
export function buildTemplate(profile: DocumentProfile, doc: TechnicalDocument, details: PrivateDetails, professional: Professional | null, assets: {
    logo?: string;
    signature?: string;
    drafter?: Professional | null;
    drawing?: boolean;
} = {}, sheet = 1, total = 1): Scene {
    const dimensions = { letter: [215.9, 279.4], a4: [210, 297], a3: [297, 420] }[profile.paper];
    const [width, height] = profile.orientation === 'landscape' ? [dimensions[1], dimensions[0]] : dimensions;
    const elements: Element[] = [], warnings: string[] = [], navy = profile.frameColor, ink = '#171717', muted = '#626262', lw = profile.lineWidth;
    const line = (x1: number, y1: number, x2: number, y2: number, color = ink, w = lw, dash = false) => elements.push({ type: 'line', x1, y1, x2, y2, color, width: w, dash });
    const rect = (x: number, y: number, w: number, h: number, color = ink, fill?: string) => elements.push({ type: 'rect', x, y, width: w, height: h, color, lineWidth: lw, fill });
    const text = (s: string, x: number, y: number, size = 2.6, color = ink, bold = false, font: 'sans' | 'serif' = 'sans', align: 'left' | 'center' | 'right' = 'left') => elements.push({ type: 'text', x, y, text: s, size, color, bold, font: profile.font === 'ubuntu' ? 'sans' : font, align });
    const wrap = (s: string, n: number) => {
        const lines: string[] = [];
        for (const part of s.split('\n')) {
            let current = '';
            for (const word of part.split(' ').flatMap(word => word.length > n ? Array.from({ length: Math.ceil(word.length / n) }, (_, i) => word.slice(i * n, (i + 1) * n)) : [word])) {
                if ((current + ' ' + word).trim().length > n && current) {
                    lines.push(current);
                    current = word;
                }
                else
                    current = (current + ' ' + word).trim();
            }
            lines.push(current);
        }
        return lines;
    };
    rect(3, 3, width - 6, height - 6, navy);
    rect(5, 5, width - 10, height - 10, navy);
    for (let i = 1; i < 16; i++) {
        const x = 5 + (width - 10) * i / 16;
        line(x, 3, x, 5, navy, .1);
        line(x, height - 5, x, height - 3, navy, .1);
        text(String(i), x, height - 3.5, 1.5, navy, false, 'sans', 'center');
    }
    for (let i = 1; i < 9; i++) {
        const y = 5 + (height - 10) * i / 9;
        line(3, y, 5, y, navy, .1);
        line(width - 5, y, width - 3, y, navy, .1);
        text(String.fromCharCode(64 + i), 3.7, y, 1.6, navy);
    }
    const title = doc.kind === 'location' ? 'UBICACIÓN' : 'UNIFILAR';
    text(title, width * .40, 21, 10, ink, false, 'sans', 'center');
    line(width * .16, 24, width * .64, 24, ink, .3);
    if (!assets.drawing)
        text('BORRADOR / PLANTILLA DOCUMENTAL / FASE 1', width / 2, 31, 2.4, muted, false, 'sans', 'center');
    const rightW = Math.max(65, (width - 20) * .30), rightX = width - 10 - rightW, bottom = height - 10, boxY = height - 122, legendY = 43;
    const plotX = 10, plotY = 43, plotW = rightX - plotX - 6, plotH = bottom - plotY;
    rect(plotX, plotY, plotW, plotH, '#BBBBBB');
    if (!assets.drawing) {
        line(plotX + plotW / 2 - 4, plotY + plotH * .36, plotX + plotW / 2 + 4, plotY + plotH * .36, '#AAAAAA', .1);
        line(plotX + plotW / 2, plotY + plotH * .36 - 4, plotX + plotW / 2, plotY + plotH * .36 + 4, '#AAAAAA', .1);
        const mode = doc.kind === 'red' ? 'INYECCIÓN A RED' : doc.kind === 'zero' ? 'INYECCIÓN CERO' : 'PLANO DE UBICACIÓN';
        const modeColor = doc.kind === 'red' ? profile.redColor : doc.kind === 'zero' ? profile.zeroColor : navy;
        text(mode, plotX + plotW / 2, plotY + 10, 3.2, modeColor, true, 'sans', 'center');
        text('ÁREA RESERVADA AL DIBUJO TÉCNICO', plotX + plotW / 2, plotY + plotH * .36 + 12, 3, ink, false, 'sans', 'center');
        for (const [i, s] of ['No representa conexiones eléctricas ni infraestructura.', 'El generador de sistemas corresponde a la fase 2.'].entries())
            text(s, plotX + plotW / 2, plotY + plotH * .36 + 18 + i * 4, 2.2, muted, false, 'sans', 'center');
        if (doc.source) {
            text(`REFERENCIA: ${doc.source.panelCount} módulos / ${doc.source.powerKW.toFixed(3)} kWp`, plotX + 5, bottom - 28, 2.5);
            text('Datos del proyecto solar; topología eléctrica por definir.', plotX + 5, bottom - 23, 2.2, muted);
        }
        if (doc.existingEdenorte) {
            rect(plotX + 4, bottom - 18, plotW - 8, 10, profile.existingColor, '#FFFBE7');
            text('EXISTENTE REGISTRADO EN EDENORTE', plotX + plotW / 2, bottom - 12, 2.5, ink, true, 'sans', 'center');
        }
    }
    if (assets.drawing)
        text(doc.kind === 'red' ? 'INYECCIÓN A RED' : 'INYECCIÓN CERO', plotX + plotW / 2, plotY + 10, 3.2, doc.kind === 'red' ? profile.redColor : profile.zeroColor, true, 'sans', 'center');
    rect(rightX, legendY, rightW, boxY - legendY - 3);
    text('LEYENDA', rightX + rightW / 2, legendY + 6, 4, ink, false, 'sans', 'center');
    line(rightX, legendY + 9, rightX + rightW, legendY + 9);
    line(rightX + 3, legendY + 17, rightX + 12, legendY + 17, doc.kind === 'red' ? profile.redColor : doc.kind === 'zero' ? profile.zeroColor : navy, .4);
    text(doc.kind === 'red' ? 'INYECCIÓN A RED' : doc.kind === 'zero' ? 'INYECCIÓN CERO' : 'PLANO DE UBICACIÓN', rightX + 15, legendY + 18, 2.3, ink);
    if (doc.existingEdenorte) {
        rect(rightX + 3, legendY + 23, 8, 3, profile.existingColor, profile.existingColor);
        text('Existente EDENORTE', rightX + 15, legendY + 26, 2.2);
    }
    text('Solo referencias documentales.', rightX + 3, boxY - 12, 2.1, muted);
    text('Simbología eléctrica: próxima fase.', rightX + 3, boxY - 7, 2.1, muted);
    rect(rightX, boxY, rightW, 22);
    if (assets.logo)
        elements.push({ type: 'image', x: rightX + 1, y: boxY + 1, width: rightW * .46, height: 19, data: assets.logo });
    else {
        text(profile.company, rightX + 3, boxY + 9, 5, navy, true);
    }
    const company = wrap(profile.company, 22).slice(0, 3), tag = wrap(profile.tagline, 22).slice(0, 3);
    company.forEach((s, i) => text(s, rightX + rightW * .50, boxY + 3.5 + i * 3, 2.2, navy, true));
    tag.forEach((s, i) => text(s, rightX + rightW * .50, boxY + 3.5 + (i + company.length) * 3, 2.0));
    let y = boxY + 22;
    const cell = (label: string, value: string, h: number, font: 'sans' | 'serif' = 'sans') => {
        rect(rightX, y, rightW, h);
        text(label, rightX + 2, y + 3, 1.8, muted);
        const n = Math.max(20, Math.floor((rightW - 4) / 1.45)), lines = wrap(value || 'PENDIENTE', n);
        if (lines.length > 2 || lines.some(s => s.length > n))
            warnings.push(`Texto extenso en ${label}: abrevia el dato para esta plantilla.`);
        lines.slice(0, 2).forEach((s, i) => text(s, rightX + rightW / 2, y + 7 + i * 3, 2.5, ink, true, font, 'center'));
        y += h;
    };
    cell('PROYECTO', doc.title, 14, 'serif');
    cell('PROPIETARIO / DIRECCIÓN', [details.owner, details.address].filter(Boolean).join(' / '), 14, 'serif');
    cell('DESCRIPCIÓN', doc.description, 11, 'serif');
    rect(rightX, y, rightW, 10);
    text(`NIC: ${details.nic || 'PENDIENTE'}  /  MED: ${details.meter || 'PENDIENTE'}`, rightX + 2, y + 3.5, 2.1);
    text(`CIRCUITO: ${details.circuit || 'PENDIENTE'}  /  CT: ${details.ct || 'PENDIENTE'}`, rightX + 2, y + 7.5, 2.1);
    y += 10;
    rect(rightX, y, rightW, 22);
    line(rightX + rightW / 2, y, rightX + rightW / 2, y + 22);
    for (const [index, p] of [professional, assets.drafter ?? null].entries()) {
        const x = rightX + index * rightW / 2 + 2, n = Math.floor((rightW / 2 - 4) / 1.2);
        text(index === 0 ? 'INGENIERO RESPONSABLE' : 'DIBUJANTE', x, y + 3, 1.8, muted);
        const lines = wrap(p?.name || 'PENDIENTE', n);
        if (lines.length > 3 || lines.some(s => s.length > n))
            warnings.push('Nombre profesional extenso: abrevia para el cajetín.');
        lines.slice(0, 3).forEach((s, i) => text(s, x, y + 7 + i * 3, 2.1));
        const college = 'Col. ' + (p?.college || 'PENDIENTE');
        if (college.length > n + 6)
            warnings.push('Colegiatura extensa: revisa el cajetín.');
        text(college, x, y + 18, 1.9);
    }
    y += 22;
    rect(rightX, y, rightW, 10);
    text(assets.signature ? 'MUESTRA AUTORIZADA / NO EMITIDO' : 'SIN FIRMA / PENDIENTE DE REVISIÓN', rightX + 2, y + 3, 1.8, muted);
    if (assets.signature)
        elements.push({ type: 'image', x: rightX + 2, y: y + 3.5, width: 25, height: 6, data: assets.signature });
    y += 10;
    rect(rightX, y, rightW, bottom - y);
    const displayDate = new Date(doc.date + 'T12:00:00Z').toLocaleDateString('es-DO', { timeZone: 'America/Santo_Domingo', ...(profile.dateFormat === 'long' ? { day: 'numeric', month: 'long', year: 'numeric' } : {}) });
    text(displayDate, rightX + 2, y + 3.2, 1.9);
    text('SIN ESCALA', rightX + 2, bottom - 2, 2);
    text(`HOJA ${sheet}/${total}`, rightX + rightW - 2, bottom - 2, 2.5, ink, true, 'sans', 'right');
    text(`Plantilla v${profile.version} / ${doc.id.slice(0, 8)} / rev. ${doc.revision}`, 10, height - 1.5, 1.7, muted);
    if (warnings.length)
        text('DATOS EXTENSOS: revisa el cajetín antes de exportar.', plotX + 4, plotY + 20, 2.2, '#A12E28');
    return { version: SCENE_VERSION, width, height, elements, documentId: doc.id, profileId: profile.id, sheet, total, kind: doc.kind, warnings };
}
export function sceneProblems(scene: Scene) {
    return scene.elements.flatMap((e, i) => {
        const values = Object.values(e).filter(v => typeof v === 'number');
        if (values.some(v => !Number.isFinite(v)))
            return [`Elemento ${i}: valor no finito`];
        const x = e.type === 'line' ? Math.max(e.x1, e.x2) : e.x, y = e.type === 'line' ? Math.max(e.y1, e.y2) : e.y;
        if (x < 0 || x > scene.width || y < 0 || y > scene.height)
            return [`Elemento ${i}: fuera de la hoja`];
        if (e.type === 'rect' && (e.width < 0 || e.height < 0 || e.x + e.width > scene.width || e.y + e.height > scene.height))
            return [`Elemento ${i}: rectángulo inválido`];
        return [];
    });
}
