import { defaultEngineering, type EngineeringPreferences } from './engineering';
import type { ElectricalDesign } from './electrical';
export const SCENE_VERSION = 'document-scene-2.0.0';
export type DocumentKind = 'red' | 'zero' | 'location';
export type Role = 'admin' | 'reviewer' | 'signer';
export type Member = {
    id: string;
    email: string;
    name: string;
    role: Role;
    professionalId: string | null;
};
export type Professional = {
    id: string;
    name: string;
    title: string;
    college: string;
    position: string;
    active: boolean;
};
export type DocumentProfile = {
    engineering?: EngineeringPreferences;
    id: string;
    version: number;
    company: string;
    tagline: string;
    paper: 'letter' | 'a4' | 'a3';
    orientation: 'landscape' | 'portrait';
    font: 'technical' | 'ubuntu';
    frameColor: string;
    redColor: string;
    zeroColor: string;
    existingColor: string;
    lineWidth: number;
    dateFormat: 'short' | 'long';
    defaultProfessionalId: string | null;
    defaultDrafterId?: string | null;
    logoId: string | null;
    createdAt: string;
};
export const defaultProfile: DocumentProfile = { engineering: {...defaultEngineering}, id: '', version: 0, company: 'SEER solar', tagline: 'SERVICIOS DE ELECTRICIDAD\nY ENERGÍA RENOVABLE', paper: 'letter', orientation: 'landscape', font: 'technical', frameColor: '#051D97', redColor: '#D22D31', zeroColor: '#051D97', existingColor: '#F7C738', lineWidth: .18, dateFormat: 'short', defaultProfessionalId: null, logoId: null, createdAt: '' };
export type PrivateDetails = {
    owner: string;
    address: string;
    municipality: string;
    province: string;
    nic: string;
    meter: string;
    circuit: string;
    ct: string;
    pole: string;
    service: string;
    voltage: string;
    phases: string;
};
export const emptyDetails: PrivateDetails = { owner: '', address: '', municipality: '', province: '', nic: '', meter: '', circuit: '', ct: '', pole: '', service: '', voltage: '', phases: '' };
export type ProjectReference = {
    panels?: {
        label: string;
        model: string;
        watts: number;
        quantity: number;
    }[];
    id: string;
    name: string;
    lat: string;
    lon: string;
    panelCount: number;
    powerKW: number;
};
export type TechnicalDocument = {
    electrical?: ElectricalDesign;
    id: string;
    revision: number;
    profileId: string;
    kind: DocumentKind;
    title: string;
    description: string;
    lat: string;
    lon: string;
    distributor: 'EDENORTE' | 'EDESUR' | 'EDEESTE' | 'Otra';
    existingEdenorte: boolean;
    date: string;
    professionalId: string | null;
    drafterId?: string | null;
    source: ProjectReference | null;
    notes: string;
    updatedAt: string;
};
export function newDocument(profile: DocumentProfile, source: ProjectReference | null = null): TechnicalDocument { return { id: crypto.randomUUID(), revision: 0, profileId: profile.id, kind: 'red', title: source?.name ?? 'Nuevo documento técnico', description: 'Planta fotovoltaica', lat: source?.lat ?? '', lon: source?.lon ?? '', distributor: 'EDENORTE', existingEdenorte: false, date: new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' }), professionalId: profile.defaultProfessionalId, drafterId: profile.defaultDrafterId ?? null, source, notes: '', updatedAt: new Date().toISOString() }; }
export type Signature = {
    id: string;
    professionalId: string;
    version: number;
    sha256: string;
    createdAt: string;
};
export type Snapshot = {
    id: string;
    documentId: string;
    revision: number;
    profileId: string;
    createdAt: string;
    authorizedBy: string | null;
    signatureId: string | null;
    sha256: string;
    label: string;
};
export type Element = {
    type: 'circle';
    x: number;
    y: number;
    radius: number;
    color: string;
    lineWidth: number;
    fill?: string;
} | {
    type: 'polygon';
    points: {
        x: number;
        y: number;
    }[];
    x: number;
    y: number;
    color: string;
    lineWidth: number;
    fill?: string;
} | {
    type: 'line';
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    color: string;
    width: number;
    dash?: boolean;
} | {
    type: 'rect';
    x: number;
    y: number;
    width: number;
    height: number;
    color: string;
    lineWidth: number;
    fill?: string;
} | {
    type: 'text';
    x: number;
    y: number;
    text: string;
    size: number;
    color: string;
    font: 'sans' | 'serif';
    bold?: boolean;
    align?: 'left' | 'center' | 'right';
} | {
    type: 'image';
    x: number;
    y: number;
    width: number;
    height: number;
    data: string;
};
export type Scene = {
    notices?: string[];
    label?: string;
    version: string;
    width: number;
    height: number;
    elements: Element[];
    documentId: string;
    profileId: string;
    sheet: number;
    total: number;
    kind: DocumentKind;
    warnings?: string[];
};
export type Workspace = {
    profile: DocumentProfile;
    profiles: DocumentProfile[];
    professionals: Professional[];
    documents: TechnicalDocument[];
    member: Member | null;
    signatures: Signature[];
    local: boolean;
};
export const kindLabels: Record<DocumentKind, string> = { red: 'Unifilar · inyección a red', zero: 'Unifilar · inyección cero', location: 'Plano de ubicación' };
export function canManage(member: Member | null) { return member?.role === 'admin'; }
export function canUseSignature(member: Member | null, professionalId: string) { return member?.role === 'admin' || member?.role === 'signer' && member.professionalId === professionalId; }
