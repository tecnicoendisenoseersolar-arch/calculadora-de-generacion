import { automaticAC } from './engineering';
import { technicalSymbol, fitTechnicalSymbol } from './technical-symbols';
import { buildTemplate } from './scene';
import { electricalNodes, electricalNotices, systemTotals, type ElectricalDesign, type ElectricalSystem, type ElectricalDevice } from './electrical';
import { symbolNames, type SymbolKind } from './symbols';
import type { DocumentProfile, TechnicalDocument, PrivateDetails, Professional, Scene } from './types';
type Assets = {
    logo?: string;
    signature?: string;
    drafter?: Professional | null;
};
export type SheetPlan = {
    id: string;
    mode: 'red' | 'zero';
    branchStart: number;
    system?: ElectricalSystem;
    devices: ElectricalDevice[];
};
export function planUnifilar(d: ElectricalDesign): SheetPlan[] {
    const sheets: SheetPlan[] = [];
    for (const mode of ['red', 'zero'] as const) {
        const start = sheets.length;
        for (const system of d.systems.filter(s => s.mode === mode)) {
            for (let b = 0; b < Math.max(1, system.strings.length); b += 3)
                sheets.push({ id: system.id, mode, branchStart: b, system, devices: [] });
        }
        const embedded = sheets.length > start ? d.devices.filter(n => n.mode === mode && ['panel', 'meter', 'grid'].includes(n.kind)).slice(0, 3) : [];
        if (embedded.length)
            sheets[start].devices = embedded;
        for (const device of d.devices.filter(n => n.mode === mode && !embedded.some(e => e.id === n.id)))
            sheets.push({ id: device.id, mode, branchStart: 0, devices: [device] });
    }
    return sheets;
}
export function buildDocumentScenes(profile: DocumentProfile, doc: TechnicalDocument, details: PrivateDetails, professional: Professional | null, assets: Assets = {}): Scene[] {
    const design = doc.electrical && {
        ...doc.electrical,
        systems: doc.electrical.systems.map(system => {
            const {voltage, phases, acBreaker, acConductor} = automaticAC(system, profile.engineering);
            return {...system, voltage, phases, acBreaker, acConductor};
        }),
    };
    if (!design || doc.kind === 'location')
        return [buildTemplate(profile, doc, details, professional, assets)];
    if (!design.systems.length && !design.devices.length) {
        const empty = buildTemplate(profile, doc, details, professional, assets);
        empty.warnings = [...empty.warnings ?? [], 'Añade un sistema o un equipo; no se exportan hojas eléctricas vacías.'];
        return [empty];
    }
    const plans = planUnifilar(design), nodes = electricalNodes(design), notices = electricalNotices(design, doc.source);
    const home = (id: string) => plans.findIndex(p => p.id === id || p.devices.some(n => n.id === id)) + 1;
    const name = (id: string) => nodes.find(n => n.id === id)?.label || 'Equipo';
    const ref = (id: string) => `H${home(id)} / ${nodes.find(n => n.id === id)?.mode === 'red' ? 'RED' : 'CERO'}`;
    return plans.map((plan, index) => {
        const scene = buildTemplate(profile, { ...doc, kind: plan.mode, existingEdenorte: false }, details, professional, { ...assets, drawing: true }, index + 1, plans.length);
        scene.notices = [...notices,...(plan.system ? automaticAC(plan.system,profile.engineering).issues : [])];
        scene.label = `${index + 1}. ${name(plan.id)}${plan.branchStart ? ' (continuación)' : ''} / ${plan.mode === 'red' ? 'Red' : 'Cero'}`;
        const rightW = Math.max(65, (scene.width - 20) * .30), rightX = scene.width - 10 - rightW, bottom = scene.height - 10, boxY = scene.height - 105;
        const plotW = rightX - 16, ink = '#171717', grey = '#626262', modeColor = plan.mode === 'red' ? profile.redColor : profile.zeroColor;
        scene.elements = scene.elements.filter(e => { const x = e.type === 'line' ? Math.min(e.x1, e.x2) : e.x, y = e.type === 'line' ? Math.min(e.y1, e.y2) : e.y; return !(x >= rightX - .01 && y >= 43 && y <= bottom) && !(e.type === 'text' && e.text === 'UNIFILAR'); });
        const el = scene.elements;
        const line = (x1: number, y1: number, x2: number, y2: number, color = ink, dash = false) => el.push({ type: 'line', x1, y1, x2, y2, color, width: .22, dash });
        const rect = (x: number, y: number, width: number, height: number, color = ink, fill?: string) => el.push({ type: 'rect', x, y, width, height, color, lineWidth: .18, fill });
        const text = (text: string, x: number, y: number, size = 2.3, bold = false, color = ink, align: 'left' | 'center' | 'right' = 'left', font: 'sans' | 'serif' = 'sans') => el.push({ type: 'text', text, x, y, size, color, bold, font: profile.font === 'ubuntu' ? 'sans' : font, align });
        const wrap = (value: string, max: number) => { const result: string[] = []; let row = ''; for (const word of (value || 'PENDIENTE').split(/\s+/).flatMap(w => w.length > max ? w.match(new RegExp(`.{1,${max}}`, 'g'))! : [w])) {
            if (row && (row + ' ' + word).length > max) {
                result.push(row);
                row = word;
            }
            else
                row = (row + ' ' + word).trim();
        } if (row)
            result.push(row); return result; };
        const block = (value: string, x: number, y: number, max = 27, size = 2.2, align: 'left' | 'center' | 'right' = 'left', maxRows = 3) => { const rows = wrap(value, max); if (rows.length > maxRows)
            scene.warnings!.push('Abrevia una etiqueta eléctrica para conservar su legibilidad.'); rows.slice(0, maxRows).forEach((t, i) => text(t, x, y + i * 3, size, false, ink, align)); };
        const used = new Set<SymbolKind>();
        const symbol = (kind: SymbolKind, x: number, y: number, _vertical = false) => { used.add(kind); el.push(...technicalSymbol(kind, x, y)); };
        text('UNIFILAR FOTOVOLTAICO', scene.width * .4, 21, 7, false, ink, 'center');
        text('BORRADOR TÉCNICO / SIN APROBACIÓN / FASE 2', scene.width / 2, 31, 2.4, false, grey, 'center');
        if (plotW < 155)
            scene.warnings!.push('El unifilar requiere una plantilla horizontal Carta, A4 o A3.');
        const positions = new Map<string, {
            x: number;
            y: number;
            top: number;
            bottom: number;
        }>(), sys = plan.system;
        if (sys) {
            const totals = systemTotals(sys), cx = 54;
            text(sys.name || 'Sistema', cx, 61, 2.7, true, ink, 'center');
            if (sys.existingEdenorte) {
                rect(14, 63, 82, 5, profile.existingColor, '#FFFBE7');
                text('EXISTENTE EDENORTE', cx, 66.6, 2.2, true, ink, 'center');
            }
            text(`${totals.modules} MÓDULOS / ${totals.powerKW?.toFixed(3) ?? '?'} kWp`, cx, 72, 2.4, true, ink, 'center');
            block(`${sys.panelModel || 'Panel pendiente'} / ${sys.panelWatts ?? '?'} W`, cx, 76, 75, 1.9, 'center', 1);
            rect(13, 79, 83, 83, modeColor);
            const branches = sys.strings.slice(plan.branchStart, plan.branchStart + 3), slots = branches.length || 1;
            for (const [i, b] of branches.entries()) {
                const x = 22 + (i + .5) * 64 / slots;
                symbol('module', x, 88, true);
                if (b.modules !== 1) {
                    symbol('module', x, 105, true);
                    line(x, 98, x, 105);
                }
                else
                    line(x, 98, x, 115);
                text(b.name || 'String', x, 84, 2, false, ink, 'center');
                text('1', x - 5, 91, 1.8, false, ink, 'right');
                if (b.modules !== 1)
                    text(String(b.modules ?? '?'), x - 5, 109, 1.8, false, ink, 'right');
                if (b.parallel > 1)
                    text(`${b.parallel} en paralelo`, x, 118, 1.8, false, ink, 'center');
                let y = 115;
                if (b.fuse) {
                    symbol('fuse', x, y, true);
                    block(b.fuse, x + 3, y + 5, 15, 1.6, 'left', 2);
                    y += 14;
                }
                if (b.isolator) {
                    symbol('isolator', x, y, true);
                    block(b.isolator, x + 3, y + 5, 15, 1.6, 'left', 2);
                    y += 14;
                }
                if (y > 143)
                    scene.warnings!.push('La rama DC necesita más espacio para sus protecciones.');
                if (b.connected)
                    line(x, y, x, 147);
                else {
                    line(x, y, x, y + 2);
                    text('Sin conectar', x, 140, 1.8, false, grey, 'center');
                }
                text(`MPPT ${b.mppt || '?'}`, x - 2, 145, 1.6, false, ink, 'right');
                if (b.conductor)
                    block(b.conductor, x + 3, 100, 18, 1.7, 'left', 2);
            }
            if (!branches.length)
                text('Strings pendientes', cx, 106, 2.4, false, grey, 'center');
            if (plan.branchStart === 0) {
                symbol('inverter', cx, 147, true);
                block(sys.inverterModel || 'Inversor pendiente', cx + 10, 166, 32, 1.9, 'left', 2);
                block([sys.voltage, sys.phases].filter(Boolean).join(' / ') || 'AC pendiente', 15, 166, 25, 1.8, 'left', 2);
                text(`${sys.inverterKW ?? '?'} kW AC`, cx, 159, 1.9, false, ink, 'center');
                const outgoing = design.connections.find(c => c.kind === 'power' && c.from === sys.id);
                if (sys.acBreaker) {
                    rect(cx - 8, 172, 16, 16);
                    symbol('breaker', cx, 173, true);
                    block(sys.acBreaker, cx + 10, 177, 24, 1.8, 'left', 2);
                    line(cx, 161, cx, 173);
                    line(cx, 187, cx, 188);
                }
                const portY = sys.acBreaker ? 188 : 161;
                positions.set(sys.id, { x: cx, y: 154, top: 147, bottom: portY });
                if (!outgoing)
                    text('Interconexión AC pendiente', 15, 193, 2.1, false, grey);
                if (sys.acConductor)
                    block(sys.acConductor, cx + 8, 193, 27, 1.8, 'left', 2);
                const control = design.connections.find(c => c.kind === 'control' && c.to === sys.id);
                if (control) {
                    line(84, 155, 104, 155, profile.zeroColor, true);
                    text(`CONTROL ${ref(control.from)}`, 102, 151, 1.9, true, profile.zeroColor);
                }
                const earth = design.connections.find(c => c.kind === 'earth' && c.from === sys.id);
                if (earth) {
                    line(24, 154, 16, 154);
                    line(16, 154, 16, 178);
                    text(`TIERRA: ${ref(earth.to)}`, 15, 182, 1.9);
                }
                if (sys.mode === 'zero' && notices.some(t => t.startsWith(sys.name + ': medición')))
                    text('CONTROL DE EXPORTACIÓN PENDIENTE', 15, 57, 1.6, true, grey);
            }
            else {
                rect(24, 143, 60, 14);
                text(`MISMO INVERSOR / ${ref(sys.id)}`, 54, 151, 2.1, true, ink, 'center');
                text('Continuación de entradas MPPT', 15, 174, 2.2);
            }
        }
        const devices = plan.devices;
        if (sys) {
            const x = 10 + plotW - 27, ys = devices.length === 1 ? [136] : devices.length === 2 ? [152, 89] : [159, 112, 64];
            devices.forEach((device, i) => { const y = ys[i], height = device.kind === 'meter' ? 24 : device.kind === 'panel' ? 17 : 8; symbol(device.kind, x, y, true); positions.set(device.id, { x, y: y + height / 2, top: y, bottom: y + height }); block(device.label, x + (device.kind === 'meter' ? 12 : 8), y + 5, 16, 1.9, 'left', 3); if (device.specification)
                block(device.specification, x + 3, y + height + 5, 23, 1.8, 'left', 3); });
        }
        else {
            const device = devices[0], x = 10 + plotW / 2;
            text(device.label || 'Equipo', 15, 65, 3, true);
            symbol(device.kind, x, 105, ['panel', 'meter', 'grid', 'breaker', 'isolator'].includes(device.kind));
            positions.set(device.id, { x, y: 112, top: 105, bottom: device.kind === 'meter' ? 129 : 122 });
            block(device.specification, x, 141, 35, 2.2, 'center');
            if (device.kind === 'ct') {
                text(device.measurementPointId ? 'LECTURA: ' + ref(device.measurementPointId) : 'PUNTO DE MEDICIÓN PENDIENTE', 15, 162, 2.1, true);
                if (device.measurementPointId)
                    block(name(device.measurementPointId), 15, 167, 40, 2.1);
            }
        }
        let route = 0;
        for (const c of design.connections.filter(c => c.kind === 'power')) {
            const a = positions.get(c.from), b = positions.get(c.to);
            if (a && b) {
                if (a.x === b.x)
                    line(a.x, a.top > b.top ? a.top : a.bottom, b.x, a.top > b.top ? b.bottom : b.top);
                else {
                    const y = 190 + route++ * 3;
                    line(a.x, a.bottom, a.x, y);
                    line(a.x, y, b.x, y);
                    line(b.x, y, b.x, b.bottom);
                }
                if (c.label)
                    block(c.label, Math.min(a.x, b.x) + 4, 188, 35, 1.8, 'left', 2);
            }
            else if (a || b) {
                const p = a ?? b!, other = a ? c.to : c.from, side = a ? 'HACIA' : 'DESDE', y = 190 + route++ * 3;
                const isSystem = sys?.id === (a ? c.from : c.to);
                const endX = isSystem ? Math.min(p.x + 60, 10 + plotW - 30) : Math.min(p.x + 15, 10 + plotW - 4);
                const labelX = isSystem ? endX + 1 : p.x + 1;
                line(p.x, p.bottom, p.x, y);
                line(p.x, y, endX, y);
                text(`${side} ${ref(other)}`, labelX, y - 2, 1.9, true, modeColor);
                block(name(other), labelX, y + 4, 24, 1.8, 'left', 1);
            }
        }
        if (route > 2)
            scene.warnings!.push('Demasiadas referencias AC en esta hoja; divide el sistema para conservar la legibilidad.');
        if (!sys) {
            const device = devices[0], links = design.connections.filter(c => c.kind !== 'power' && (c.from === device.id || c.to === device.id));
            links.forEach((c, i) => { const incoming = c.to === device.id, other = incoming ? c.from : c.to, x = incoming ? 15 : 10 + plotW - 60, y = 81 + i * 17; text(`${incoming ? 'DESDE' : 'HACIA'} ${ref(other)}`, x, y - 2, 2, true); block(name(other), x, y + 4, 28, 2, 'left', 2); if (c.label)
                block(c.label, x, y + 11, 28, 1.8, 'left', 2); const center = positions.get(device.id)!; line(center.x + (incoming ? -7 : 7), 110, center.x + (incoming ? -20 : 20), 110, profile.zeroColor, c.kind === 'control'); line(center.x + (incoming ? -20 : 20), 112, center.x + (incoming ? -20 : 20), y, profile.zeroColor, c.kind === 'control'); line(center.x + (incoming ? -20 : 20), y, incoming ? 15 : 10 + plotW - 5, y, profile.zeroColor, c.kind === 'control'); });
            if (links.length > 6)
                scene.warnings!.push('Demasiadas conexiones de control en una hoja.');
        }
        rect(rightX, 43, rightW, boxY - 46);
        text('LEYENDA', rightX + rightW / 2, 49, 4, false, ink, 'center');
        line(rightX, 52, rightX + rightW, 52);
        text('SÍMBOLO', rightX + 2, 56, 1.8);
        text('DESCRIPCIÓN', rightX + 22, 56, 1.8);
        const legend = [...used];
        if (legend.length > 8)
            scene.warnings!.push('La leyenda excede el área disponible.');
        legend.forEach((kind, i) => { const y = 59 + i * 5.5; el.push(...fitTechnicalSymbol(kind, rightX + 2, y, 14, 4.5)); text(symbolNames[kind], rightX + 22, y + 3.4, 2); });
        let y = boxY;
        rect(rightX, y, rightW, 17);
        if (assets.logo)
            el.push({ type: 'image', x: rightX + 1, y: y + 1, width: rightW * .48, height: 15, data: assets.logo });
        else
            text(profile.company, rightX + 2, y + 9, 4, true, profile.frameColor);
        const companyRows = wrap(profile.company, 24);
        if (companyRows.length > 2) scene.warnings!.push('Abrevia el nombre corporativo para este cajetín.');
        companyRows.slice(0, 2).forEach((name, i) => text(name, rightX + rightW * .52, y + 3 + i * 3, 2, true, profile.frameColor));
        block(profile.tagline, rightX + rightW * .52, y + 3 + Math.min(2, companyRows.length) * 3, 24, 1.8, 'left', 5 - Math.min(2, companyRows.length));
        y += 17;
        const cell = (label: string, value: string, height: number, max = 48) => { rect(rightX, y, rightW, height); text(label, rightX + 2, y + 2.5, 1.5, false, grey); const rows = wrap(value || 'PENDIENTE', max); if (rows.length > 2)
            scene.warnings!.push(`Abrevia ${label} para el cajetín.`); rows.slice(0, 2).forEach((t, i) => text(t, rightX + rightW / 2, y + 5.6 + i * 2.6, 2.05, true, ink, 'center', 'serif')); y += height; };
        cell('PROYECTO', doc.title, 9);
        cell('DIRECCIÓN', details.address, 11);
        cell('PROPIETARIO', details.owner, 9);
        cell('DESCRIPCIÓN', doc.description, 9);
        rect(rightX, y, rightW, 8);
        text(`NIC: ${details.nic || 'PENDIENTE'} / MED: ${details.meter || 'PENDIENTE'}`, rightX + 2, y + 3, 1.8);
        text(`CIRCUITO: ${details.circuit || 'PENDIENTE'} / CT: ${details.ct || 'PENDIENTE'}`, rightX + 2, y + 6.5, 1.8);
        y += 8;
        rect(rightX, y, rightW, 19);
        line(rightX + rightW / 2, y, rightX + rightW / 2, y + 19);
        [professional, assets.drafter].forEach((p, i) => { const x = rightX + i * rightW / 2 + 1.5; text(i ? 'DIBUJANTE' : 'INGENIERO RESPONSABLE', x, y + 2.5, 1.5, false, grey); block(p?.name || 'PENDIENTE', x, y + 5.5, 27, 1.7, 'left', 2); block(p?.title || 'PENDIENTE', x, y + 12, 27, 1.5, 'left', 2); text(`Col. ${p?.college || 'PENDIENTE'}`, x, y + 17, 1.5); });
        y += 19;
        rect(rightX, y, rightW, 7);
        text(assets.signature ? 'MUESTRA AUTORIZADA / NO EMITIDA' : 'SIN FIRMA / PENDIENTE DE REVISIÓN', rightX + 1.5, y + 2.5, 1.5, false, grey);
        if (assets.signature)
            el.push({ type: 'image', x: rightX + 2, y: y + 3, width: 25, height: 3.5, data: assets.signature });
        y += 7;
        rect(rightX, y, rightW, bottom - y);
        text(new Date(doc.date + 'T12:00:00Z').toLocaleDateString('es-DO', { timeZone: 'America/Santo_Domingo', ...(profile.dateFormat === 'long' ? { day: 'numeric', month: 'long', year: 'numeric' } : {}) }), rightX + 2, y + 3, 1.6);
        text('SIN ESCALA', rightX + 2, bottom - 1.5, 1.6);
        text(`HOJA ${index + 1}/${plans.length}`, rightX + rightW - 2, bottom - 1.5, 2, true, ink, 'right');
        text(plan.system?.outputMode==='auto'?'PROPUESTA AUTOMÁTICA AC / PENDIENTE DE REVISIÓN':'DATOS MANUALES / CALIBRES Y PROTECCIONES SIN VALIDAR', 15, bottom - 1.5, 1.7, false, grey);
        return scene;
    });
}
