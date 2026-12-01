import { validateInverter, type InverterSpec } from './inverters';
// Phase 2 describes confirmed topology. It does not size or approve electrical equipment.
export type Injection = 'red' | 'zero';
export type StringCircuit = {
    id: string;
    name: string;
    modules: number | null;
    parallel: number;
    mppt: string;
    connected: boolean;
    conductor: string;
    fuse: string;
    isolator: string;
};
export type ElectricalSystem = {
    id: string;
    name: string;
    mode: Injection;
    existingEdenorte: boolean;
    panelModel: string;
    panelWatts: number | null;
    panelSource: string;
    inverterSpec?: InverterSpec;
    outputMode?: 'auto' | 'manual';
    manualReason?: string;
    inverterModel: string;
    inverterKW: number | null;
    voltage: string;
    phases: string;
    acBreaker: string;
    acConductor: string;
    strings: StringCircuit[];
};
export const deviceLabels = {
    panel: 'Panel de distribución', meter: 'Medidor bidireccional', grid: 'Red eléctrica',
    breaker: 'Interruptor AC', isolator: 'Seccionador AC', transformer: 'Transformador',
    controller: 'Control de exportación', ct: 'Sensor CT', earth: 'Puesta a tierra',
} as const;
export type DeviceKind = keyof typeof deviceLabels;
export type ElectricalDevice = {
    id: string;
    kind: DeviceKind;
    label: string;
    mode: Injection;
    specification: string;
    measurementPointId?: string | null;
};
export type Connection = {
    id: string;
    from: string;
    to: string;
    kind: 'power' | 'control' | 'earth';
    label: string;
};
export type ElectricalDesign = {
    version: 2;
    systems: ElectricalSystem[];
    devices: ElectricalDevice[];
    connections: Connection[];
};
export const emptyElectrical = (): ElectricalDesign => ({ version: 2, systems: [], devices: [], connections: [] });
export const newString = (n = 1): StringCircuit => ({ id: crypto.randomUUID(), name: `String ${n}`, modules: null, parallel: 1, mppt: '', connected: false, conductor: '', fuse: '', isolator: '' });
export const newSystem = (n = 1, mode: Injection = 'red'): ElectricalSystem => ({ id: crypto.randomUUID(), name: `Sistema ${n}`, mode, existingEdenorte: false, panelModel: '', panelWatts: null, panelSource: '', outputMode: 'auto', inverterModel: '', inverterKW: null, voltage: '', phases: '', acBreaker: '', acConductor: '', strings: [] });
export function systemTotals(s: ElectricalSystem) {
    const modules = s.strings.reduce((n, b) => n + (b.modules ?? 0) * b.parallel, 0);
    return { modules, powerKW: s.panelWatts === null || s.strings.some(b => b.modules === null) ? null : modules * s.panelWatts / 1000 };
}
export function electricalNodes(d: ElectricalDesign) {
    return [...d.systems.map(s => ({ id: s.id, label: s.name, kind: 'inverter' as const, mode: s.mode })), ...d.devices];
}
export function connectionProblem(d: ElectricalDesign, c: Connection): string | null {
    const nodes = electricalNodes(d), a = nodes.find(n => n.id === c.from), b = nodes.find(n => n.id === c.to);
    if (!a || !b || a.id === b.id)
        return 'Selecciona dos equipos distintos y existentes.';
    if (c.kind === 'control') {
        if (!((a.kind === 'ct' && b.kind === 'controller') || (a.kind === 'controller' && b.kind === 'inverter')))
            return 'Control: conecta CT a controlador, o controlador a inversor.';
    }
    else if (c.kind === 'earth') {
        if (a.kind === 'earth' || b.kind !== 'earth')
            return 'Tierra: selecciona un equipo y después su puesta a tierra.';
    }
    else {
        if (['ct', 'controller', 'earth', 'grid'].includes(a.kind) || ['ct', 'controller', 'earth', 'inverter'].includes(b.kind))
            return 'Revisa el origen y el destino del circuito de potencia.';
    }
    return null;
}
export function electricalNotices(d: ElectricalDesign, source?: {
    panelCount: number;
    powerKW: number;
} | null): string[] {
    const notices: string[] = ['Dimensionamiento y validación eléctrica pendientes de ingeniería.'];
    if (!d.systems.length)
        notices.push('Añade un sistema para generar el unifilar.');
    for (const s of d.systems) {
        if (!s.panelModel || s.panelWatts === null)
            notices.push(`${s.name}: completa modelo y potencia del panel.`);
        if (s.outputMode !== 'auto' && (!s.voltage || !s.phases))
            notices.push(`${s.name}: completa voltaje y fases AC.`);
        if (!s.inverterModel || s.inverterKW === null)
            notices.push(`${s.name}: faltan datos del inversor.`);
        if (!s.strings.length)
            notices.push(`${s.name}: sin strings definidos.`);
        if (s.strings.some(b => b.modules === null || !b.mppt || !b.connected))
            notices.push(`${s.name}: hay strings incompletos o sin conexión confirmada.`);
        if (!d.connections.some(c => c.kind === 'power' && c.from === s.id))
            notices.push(`${s.name}: salida AC sin interconexión definida.`);
        if (s.mode === 'zero') {
            const controls = d.connections.filter(c => c.kind === 'control' && c.to === s.id);
            const measured = controls.some(c => d.connections.some(m => m.kind === 'control' && m.to === c.from && d.devices.some(n => n.id === m.from && n.kind === 'ct' && n.measurementPointId)));
            if (!measured)
                notices.push(`${s.name}: medición CT y control de exportación pendientes; no se garantiza inyección cero.`);
        }
    }
    const used = new Set(d.connections.flatMap(c => [c.from, c.to]));
    for (const n of d.devices) {
        if (!used.has(n.id))
            notices.push(`${n.label}: equipo sin conexión definida.`);
        if (n.kind === 'ct' && !n.measurementPointId)
            notices.push(`${n.label}: falta indicar dónde mide el sensor.`);
    }
    if (source && d.systems.length) {
        const totals = d.systems.map(systemTotals), count = totals.reduce((n, t) => n + t.modules, 0);
        if (count !== source.panelCount)
            notices.push(`Revisa cantidades: proyecto solar ${source.panelCount} módulos; unifilar ${count}.`);
        if (totals.every(t => t.powerKW !== null) && Math.abs(totals.reduce((n, t) => n + t.powerKW!, 0) - source.powerKW) > .001)
            notices.push('La potencia del unifilar difiere del proyecto solar de origen.');
    }
    return [...new Set(notices)];
}
export function validateElectrical(value: unknown): ElectricalDesign {
    const obj = (v: unknown): Record<string, unknown> => { if (!v || typeof v !== 'object' || Array.isArray(v))
        throw new Error('Configuración eléctrica inválida.'); return v as Record<string, unknown>; };
    const text = (v: unknown, max = 40) => { if (typeof v !== 'string' || v.length > max || /[\x00-\x1f]/.test(v))
        throw new Error('Revisa las etiquetas eléctricas.'); return v.trim(); };
    const ids = new Set<string>();
    const id = (v: unknown) => { if (typeof v !== 'string' || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v) || ids.has(v))
        throw new Error('Identificador eléctrico inválido o duplicado.'); ids.add(v); return v; };
    const mode = (v: unknown): Injection => { if (v !== 'red' && v !== 'zero')
        throw new Error('Selecciona el tipo de inyección.'); return v; };
    const number = (v: unknown, max: number, integer = false): number | null => { if (v === null)
        return null; if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0 || v > max || integer && !Number.isInteger(v))
        throw new Error('Revisa cantidades y potencias eléctricas.'); return v; };
    const list = (v: unknown, max: number): unknown[] => { if (!Array.isArray(v) || v.length > max)
        throw new Error(`Se admiten hasta ${max} elementos en esta sección.`); return v; };
    const v = obj(value);
    if (v.version !== 2)
        throw new Error('Versión eléctrica no soportada.');
    const systems = list(v.systems, 12).map(raw => {
        const s = obj(raw);
        if (typeof s.existingEdenorte !== 'boolean')
            throw new Error('Confirma el estado del sistema.');
        if(s.outputMode !== undefined && s.outputMode !== 'auto' && s.outputMode !== 'manual') throw new Error('Modo AC inválido.');
        return { ...(s.outputMode === undefined ? {} : {outputMode:s.outputMode as 'auto'|'manual'}), ...(s.inverterSpec === undefined ? {} : {inverterSpec:validateInverter(s.inverterSpec)}), ...(s.manualReason === undefined ? {} : {manualReason:text(s.manualReason,200)}), id: id(s.id), name: text(s.name), mode: mode(s.mode), existingEdenorte: s.existingEdenorte,
            panelModel: text(s.panelModel, 60), panelWatts: number(s.panelWatts, 2000), panelSource: text(s.panelSource, 200), inverterModel: text(s.inverterModel, 60), inverterKW: number(s.inverterKW, 10000),
            voltage: text(s.voltage, 20), phases: text(s.phases, 20), acBreaker: text(s.acBreaker, 38), acConductor: text(s.acConductor, 38),
            strings: list(s.strings, 12).map(raw => { const b = obj(raw); if (typeof b.connected !== 'boolean')
                throw new Error('Confirma las conexiones de strings.'); return { id: id(b.id), name: text(b.name, 24), modules: number(b.modules, 1000, true), parallel: (() => { const count = number(b.parallel, 50, true); if (count === null)
                    throw new Error('Completa la cantidad de strings en paralelo.'); return count; })(), mppt: text(b.mppt, 16), connected: b.connected, conductor: text(b.conductor, 38), fuse: text(b.fuse, 30), isolator: text(b.isolator, 30) }; }) } satisfies ElectricalSystem;
    });
    const devices = list(v.devices, 16).map(raw => { const n = obj(raw); if (typeof n.kind !== 'string' || !Object.hasOwn(deviceLabels, n.kind))
        throw new Error('Equipo no soportado.'); return { id: id(n.id), kind: n.kind as DeviceKind, label: text(n.label), mode: mode(n.mode), specification: text(n.specification, 60) }; });
    const connections = list(v.connections, 48).map(raw => { const c = obj(raw); if (!['power', 'control', 'earth'].includes(String(c.kind)))
        throw new Error('Tipo de conexión inválido.'); return { id: id(c.id), from: text(c.from), to: text(c.to), kind: c.kind as Connection['kind'], label: text(c.label, 38) }; });
    for (const [i, raw] of (v.devices as unknown[]).entries()) {
        const n = obj(raw);
        if (n.measurementPointId != null) {
            const target = [...systems.map(s => ({ id: s.id, kind: 'inverter' })), ...devices].find(d => d.id === n.measurementPointId);
            if (devices[i].kind !== 'ct' || !target || ['ct', 'controller', 'earth'].includes(target.kind))
                throw new Error('Selecciona el equipo donde mide el CT.');
            (devices[i] as ElectricalDevice).measurementPointId = text(n.measurementPointId);
        }
    }
    const design: ElectricalDesign = { version: 2, systems, devices, connections };
    const seen = new Set<string>();
    for (const c of connections) {
        const problem = connectionProblem(design, c);
        if (problem)
            throw new Error(problem);
        const key = `${c.from}/${c.to}/${c.kind}`;
        if (seen.has(key))
            throw new Error('La conexión ya existe.');
        seen.add(key);
    }
    // A simple directed single-line topology cannot contain a power loop.
    const visited = new Map<string, number>();
    const walk = (node: string) => { if (visited.get(node) === 1)
        throw new Error('La topología contiene un circuito de potencia cerrado. Revisa las conexiones.'); if (visited.get(node) === 2)
        return; visited.set(node, 1); for (const c of connections.filter(c => c.kind === 'power' && c.from === node))
        walk(c.to); visited.set(node, 2); };
    for (const system of systems) {
        for (const kind of ['power', 'control', 'earth']) {
            const side = kind === 'control' ? 'to' : 'from';
            if (connections.filter(c => c.kind === kind && c[side] === system.id).length > 1)
                throw new Error('Define una salida AC, una entrada de control y una puesta a tierra por inversor.');
        }
    }
    for (const n of electricalNodes(design)) {
        if (connections.filter(c => c.from === n.id).length > 6 || connections.filter(c => c.to === n.id).length > 6)
            throw new Error('Máximo seis conexiones por lado de un equipo para conservar la legibilidad.');
        walk(n.id);
    }
    return design;
}
