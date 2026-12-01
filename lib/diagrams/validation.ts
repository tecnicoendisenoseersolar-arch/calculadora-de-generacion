import { validateEngineering } from './engineering';
import { defaultProfile, emptyDetails, type DocumentProfile, type PrivateDetails, type Professional, type ProjectReference, type TechnicalDocument } from './types';
import { validateElectrical } from './electrical';
export const isUUID = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
function object(v: unknown) {
    if (!v || typeof v !== 'object' || Array.isArray(v))
        throw new Error('Datos inválidos.');
    return v as Record<string, unknown>;
}
function txt(v: unknown, label: string, max = 200, required = false) {
    if (typeof v !== 'string' || v.length > max || required && !v.trim() || /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v))
        throw new Error(`Revisa ${label}.`);
    return v.trim();
}
function option<T extends string>(v: unknown, values: readonly T[], label: string): T {
    if (!values.includes(v as T))
        throw new Error(`Revisa ${label}.`);
    return v as T;
}
function reference(v: unknown): string | null {
    if (v === null)
        return null;
    if (!isUUID(v))
        throw new Error('Referencia no válida.');
    return v;
}
function coordinate(v: unknown, lat: boolean) {
    const text = txt(v, 'coordenadas', 40);
    if (text !== '' && (!Number.isFinite(Number(text)) || Math.abs(Number(text)) > (lat ? 90 : 180)))
        throw new Error('Coordenadas fuera de rango.');
    return text;
}
export function validateSource(value: unknown): ProjectReference | null {
    if (value === null)
        return null;
    const v = object(value);
    if (!isUUID(v.id) || typeof v.panelCount !== 'number' || !Number.isInteger(v.panelCount) || v.panelCount < 0 || v.panelCount > 1000000 || typeof v.powerKW !== 'number' || !Number.isFinite(v.powerKW) || v.powerKW < 0 || v.powerKW > 1e6)
        throw new Error('Proyecto de origen inválido.');
    const panels = v.panels === undefined ? undefined : (() => { if (!Array.isArray(v.panels) || v.panels.length > 4)
        throw new Error('Paneles de origen inválidos.'); return v.panels.map(raw => { const p = object(raw); if (typeof p.watts !== 'number' || !Number.isFinite(p.watts) || p.watts <= 0 || p.watts > 2000 || typeof p.quantity !== 'number' || !Number.isInteger(p.quantity) || p.quantity <= 0 || p.quantity > 1000000)
        throw new Error('Paneles de origen inválidos.'); return { label: txt(p.label, 'plano de origen', 60), model: txt(p.model, 'panel de origen', 60), watts: p.watts, quantity: p.quantity }; }); })();
    return { ...(panels ? { panels } : {}), id: v.id, name: txt(v.name, 'nombre del proyecto', 100, true), lat: coordinate(v.lat, true), lon: coordinate(v.lon, false), panelCount: v.panelCount, powerKW: v.powerKW };
}
export function validateProfile(value: unknown): DocumentProfile {
    const v = object(value), color = (key: string) => {
        if (typeof v[key] !== 'string' || !/^#[a-f0-9]{6}$/i.test(v[key] as string))
            throw new Error('Usa colores hexadecimales de seis dígitos.');
        return v[key] as string;
    };
    if (typeof v.lineWidth !== 'number' || !Number.isFinite(v.lineWidth) || v.lineWidth < .1 || v.lineWidth > .5)
        throw new Error('El grosor debe estar entre 0.1 y 0.5 mm.');
    return { ...defaultProfile, ...(v.engineering === undefined ? {engineering:undefined} : {engineering:validateEngineering(v.engineering)}), company: txt(v.company, 'empresa', 60, true), tagline: txt(v.tagline, 'descripción corporativa', 140), paper: option(v.paper, ['letter', 'a4', 'a3'], 'papel'), orientation: option(v.orientation, ['landscape', 'portrait'], 'orientación'), font: option(v.font, ['technical', 'ubuntu'], 'tipografía'), frameColor: color('frameColor'), redColor: color('redColor'), zeroColor: color('zeroColor'), existingColor: color('existingColor'), lineWidth: v.lineWidth, dateFormat: option(v.dateFormat, ['short', 'long'], 'fecha'), defaultProfessionalId: reference(v.defaultProfessionalId), defaultDrafterId: reference(v.defaultDrafterId ?? null), logoId: reference(v.logoId) };
}
export function validateProfessional(value: unknown): Professional {
    const v = object(value);
    if (typeof v.active !== 'boolean')
        throw new Error('Estado profesional inválido.');
    return { id: reference(v.id) ?? crypto.randomUUID(), name: txt(v.name, 'nombre', 100, true), title: txt(v.title, 'título profesional', 80, true), college: txt(v.college, 'colegiatura', 40), position: txt(v.position, 'cargo', 80), active: v.active };
}
export function validateDetails(value: unknown): PrivateDetails { const v = object(value); return Object.fromEntries(Object.keys(emptyDetails).map(k => [k, txt(v[k], k, k === 'address' ? 240 : 120)])) as PrivateDetails; }
export function validateDocument(value: unknown): TechnicalDocument {
    const v = object(value);
    if (!isUUID(v.id) || !isUUID(v.profileId) || typeof v.revision !== 'number' || !Number.isInteger(v.revision) || v.revision < 0 || typeof v.existingEdenorte !== 'boolean')
        throw new Error('Documento o revisión inválidos.');
    const date = txt(v.date, 'fecha', 10, true);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date + 'T12:00:00Z')) || new Date(date + 'T12:00:00Z').toISOString().slice(0, 10) !== date)
        throw new Error('Fecha inválida.');
    const lat = coordinate(v.lat, true), lon = coordinate(v.lon, false);
    if (Boolean(lat) !== Boolean(lon))
        throw new Error('Completa ambas coordenadas.');
    return { ...(v.electrical === undefined ? {} : { electrical: validateElectrical(v.electrical) }), id: v.id, revision: v.revision, profileId: v.profileId, kind: option(v.kind, ['red', 'zero', 'location'], 'tipo de documento'), title: txt(v.title, 'nombre del documento', 100, true), description: txt(v.description, 'descripción', 160), lat, lon, distributor: option(v.distributor, ['EDENORTE', 'EDESUR', 'EDEESTE', 'Otra'], 'distribuidora'), existingEdenorte: v.existingEdenorte, date, professionalId: reference(v.professionalId), drafterId: reference(v.drafterId ?? null), source: validateSource(v.source), notes: txt(v.notes, 'observaciones', 600), updatedAt: new Date().toISOString() };
}
