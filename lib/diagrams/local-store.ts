// Local development adapter. Never imported by browser components or enabled on Vercel.
import { jsPDF } from 'jspdf';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { randomBytes, createHash, scryptSync, timingSafeEqual } from 'node:crypto';
import { defaultProfile, emptyDetails, canManage, canUseSignature, type Member, type Role, type Professional, type DocumentProfile, type Signature, type TechnicalDocument, type PrivateDetails, type Snapshot } from './types';
import { validateDocument, validateProfile, validateProfessional, validateDetails, isUUID } from './validation';
import { buildTemplate } from './scene';
import { buildDocumentScenes } from './unifilar';
export const localEnabled = () => process.env.DIAGRAMS_LOCAL_ONLY === '1' && process.env.NEXT_PUBLIC_LOCAL_WORKSPACE === '1' && !process.env.VERCEL;
export { DocumentError } from './errors';
import { DocumentError } from './errors';
const hash = (v: string | Buffer) => createHash('sha256').update(v).digest('hex');
// Runtime-only directories. Do not trace local accounts or signature files into a build.
const root = () => process.env.DIAGRAMS_TEST_DIRECTORY
    ? path.join(/* turbopackIgnore: true */ process.cwd(), 'work', 'diagrams-tests', process.env.DIAGRAMS_TEST_DIRECTORY)
    : path.join(/* turbopackIgnore: true */ process.cwd(), 'work', 'diagrams-local');
let database: DatabaseSync | undefined;
export function localDb() {
    if (!localEnabled())
        throw new DocumentError('Diagramas solo está habilitado en el entorno local.', 404);
    if (database)
        return database;
    mkdirSync(root(), { recursive: true });
    database = new DatabaseSync(path.join(root(), 'documents.sqlite'));
    database.exec(`PRAGMA foreign_keys=ON;PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS members(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('admin','reviewer','signer')),professional_id TEXT,salt TEXT NOT NULL,password_hash TEXT NOT NULL,failed INTEGER NOT NULL DEFAULT 0,locked_until INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,member_id TEXT NOT NULL REFERENCES members(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS profiles(id TEXT PRIMARY KEY,version INTEGER UNIQUE NOT NULL,payload TEXT NOT NULL,created_by TEXT);
 CREATE TABLE IF NOT EXISTS professionals(id TEXT PRIMARY KEY,payload TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS assets(id TEXT PRIMARY KEY,kind TEXT NOT NULL,professional_id TEXT,version INTEGER NOT NULL,sha256 TEXT NOT NULL,created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS documents(id TEXT PRIMARY KEY,revision INTEGER NOT NULL,payload TEXT NOT NULL,updated_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS private_data(document_id TEXT PRIMARY KEY REFERENCES documents(id),payload TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS versions(id TEXT PRIMARY KEY,document_id TEXT NOT NULL REFERENCES documents(id),payload TEXT NOT NULL,metadata TEXT NOT NULL);
 CREATE TRIGGER IF NOT EXISTS immutable_versions_update BEFORE UPDATE ON versions BEGIN SELECT RAISE(ABORT,'IMMUTABLE_VERSION');END;
 CREATE TRIGGER IF NOT EXISTS immutable_versions_delete BEFORE DELETE ON versions BEGIN SELECT RAISE(ABORT,'IMMUTABLE_VERSION');END;
 CREATE TRIGGER IF NOT EXISTS immutable_profiles_update BEFORE UPDATE ON profiles BEGIN SELECT RAISE(ABORT,'IMMUTABLE_PROFILE');END;`);
    if (!database.prepare('SELECT id FROM profiles LIMIT 1').get()) {
        const initial = { ...defaultProfile, id: crypto.randomUUID(), version: 1, createdAt: new Date().toISOString() };
        database.prepare('INSERT INTO profiles VALUES (?,?,?,NULL)').run(initial.id, 1, JSON.stringify(initial));
    }
    return database;
}
const parse = <T>(row: unknown): T => JSON.parse((row as {
    payload: string;
}).payload);
function requireManage(member: Member | null) {
    if (!canManage(member))
        throw new DocumentError('Solo un administrador documental puede cambiar esta configuración.', 403);
}
export function seedMember(email: string, name: string, role: Role, password: string, professionalId: string | null = null) {
    if (password.length < 12 || !['admin', 'reviewer', 'signer'].includes(role))
        throw new Error('Credenciales de prueba inválidas.');
    const db = localDb(), salt = randomBytes(16).toString('hex'), id = crypto.randomUUID();
    db.prepare('INSERT INTO members(id,email,name,role,professional_id,salt,password_hash) VALUES(?,?,?,?,?,?,?)').run(id, email.toLowerCase(), name, role, professionalId, salt, scryptSync(password, salt, 32).toString('hex'));
    return id;
}
export function login(email: string, password: string) {
    const db = localDb(), row = db.prepare('SELECT * FROM members WHERE email=?').get(email.toLowerCase()) as Record<string, string | number> | undefined;
    const salt = String(row?.salt ?? 'missing-account-salt'), actual = scryptSync(password, salt, 32);
    if (!row || Number(row.locked_until) > Date.now() || !timingSafeEqual(actual, Buffer.from(String(row.password_hash), 'hex'))) {
        if (row)
            db.prepare('UPDATE members SET failed=failed+1,locked_until=CASE WHEN failed>=4 THEN ? ELSE locked_until END WHERE id=?').run(Date.now() + 300000, row.id);
        throw new DocumentError('No se pudo entrar. Revisa las credenciales o espera unos minutos.', 401);
    }
    db.prepare('UPDATE members SET failed=0,locked_until=0 WHERE id=?').run(row.id);
    const token = randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token), row.id, Date.now() + 8 * 60 * 60 * 1000);
    return token;
}
export function memberFor(token: string | undefined): Member | null {
    if (!token)
        return null;
    const r = localDb().prepare('SELECT m.* FROM sessions s JOIN members m ON m.id=s.member_id WHERE s.token_hash=? AND s.expires>?').get(hash(token), Date.now()) as Record<string, string> | undefined;
    return r ? { id: r.id, email: r.email, name: r.name, role: r.role as Role, professionalId: r.professional_id || null } : null;
}
export function logout(token: string | undefined) {
    if (token)
        localDb().prepare('DELETE FROM sessions WHERE token_hash=?').run(hash(token));
}
export function profiles() { return localDb().prepare('SELECT payload FROM profiles ORDER BY version DESC').all().map(r => parse<DocumentProfile>(r)); }
export function professionals() { return localDb().prepare('SELECT payload FROM professionals ORDER BY id').all().map(r => parse<Professional>(r)); }
function profileFor(id: string) {
    const row = localDb().prepare('SELECT payload FROM profiles WHERE id=?').get(id);
    if (!row)
        throw new DocumentError('La versión de plantilla no existe.', 404);
    return parse<DocumentProfile>(row);
}
export function signatures(member: Member | null) { return localDb().prepare("SELECT * FROM assets WHERE kind='signature' ORDER BY version DESC").all().filter(r => canUseSignature(member, String(r.professional_id))).map(r => ({ id: r.id, professionalId: r.professional_id, version: r.version, sha256: r.sha256, createdAt: r.created_at })) as Signature[]; }
export function workspace(member: Member | null) { const ps = profiles(); return { profile: ps[0], profiles: ps, professionals: professionals(), documents: localDb().prepare('SELECT payload FROM documents ORDER BY updated_at DESC LIMIT 100').all().map(r => parse<TechnicalDocument>(r)), member, signatures: signatures(member), local: true as const }; }
export function saveProfile(value: unknown, expectedVersion: number, member: Member | null) {
    requireManage(member);
    const next = validateProfile(value), db = localDb();
    db.exec('BEGIN IMMEDIATE');
    try {
        const current = profiles()[0];
        if (expectedVersion !== current.version)
            throw new DocumentError('La configuración cambió en otro equipo. Recarga antes de guardar.', 409);
        if (next.defaultProfessionalId && !professionals().some(p => p.id === next.defaultProfessionalId && p.active))
            throw new Error('Selecciona un profesional activo.');
        if (next.defaultDrafterId && !professionals().some(p => p.id === next.defaultDrafterId && p.active))
            throw new Error('Selecciona un dibujante activo.');
        if (next.logoId) {
            const asset = db.prepare("SELECT id FROM assets WHERE id=? AND kind='logo'").get(next.logoId);
            if (!asset)
                throw new Error('Logo inválido.');
        }
        const row = { ...next, id: crypto.randomUUID(), version: current.version + 1, createdAt: new Date().toISOString() };
        db.prepare('INSERT INTO profiles VALUES(?,?,?,?)').run(row.id, row.version, JSON.stringify(row), member!.id);
        db.exec('COMMIT');
        return row;
    }
    catch (e) {
        db.exec('ROLLBACK');
        throw e;
    }
}
export function saveProfessional(value: unknown, member: Member | null) { requireManage(member); const row = validateProfessional(value); localDb().prepare('INSERT INTO professionals VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload').run(row.id, JSON.stringify(row)); return row; }
export function readDocument(id: string, member: Member | null) {
    const row = localDb().prepare('SELECT payload FROM documents WHERE id=?').get(id);
    if (!row)
        throw new DocumentError('Documento no encontrado.', 404);
    const privateRow = member ? localDb().prepare('SELECT payload FROM private_data WHERE document_id=?').get(id) : null;
    return { document: parse<TechnicalDocument>(row), details: privateRow ? parse<PrivateDetails>(privateRow) : { ...emptyDetails }, privateAvailable: !!member, history: history(id, member) };
}
export function saveDocument(value: unknown, details: unknown, member: Member | null) {
    const doc = validateDocument(value);
    profileFor(doc.profileId);
    if (doc.professionalId && !professionals().some(p => p.id === doc.professionalId && p.active))
        throw new Error('El profesional no está activo.');
    if (doc.drafterId && !professionals().some(p => p.id === doc.drafterId && p.active))
        throw new Error('El dibujante no está activo.');
    let clean: PrivateDetails | null = null;
    if (details !== undefined) {
        if (!member)
            throw new DocumentError('Los datos reservados requieren acceso autorizado.', 403);
        clean = validateDetails(details);
    }
    const db = localDb();
    db.exec('BEGIN IMMEDIATE');
    try {
        const old = db.prepare('SELECT revision FROM documents WHERE id=?').get(doc.id) as {
            revision: number;
        } | undefined;
        if ((old?.revision ?? 0) !== doc.revision)
            throw new DocumentError('Otro equipo modificó este documento. Recarga para conservar ambas revisiones.', 409);
        const next = { ...doc, revision: doc.revision + 1, updatedAt: new Date().toISOString() };
        db.prepare('INSERT INTO documents VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,payload=excluded.payload,updated_at=excluded.updated_at').run(next.id, next.revision, JSON.stringify(next), next.updatedAt);
        if (clean)
            db.prepare('INSERT INTO private_data VALUES(?,?) ON CONFLICT(document_id) DO UPDATE SET payload=excluded.payload').run(next.id, JSON.stringify(clean));
        db.exec('COMMIT');
        return next;
    }
    catch (e) {
        db.exec('ROLLBACK');
        throw e;
    }
}
export function putAsset(kind: 'logo' | 'signature', professionalId: string | null, base64: string, member: Member | null) {
    if (kind === 'logo')
        requireManage(member);
    else if (!professionalId || !canUseSignature(member, professionalId))
        throw new DocumentError('No puedes administrar la firma de este profesional.', 403);
    if (kind === 'signature' && !professionals().some(p => p.id === professionalId && p.active))
        throw new Error('Profesional no válido.');
    if (typeof base64 !== 'string' || base64.length > 2800000 || !/^[a-z0-9+/]+={0,2}$/i.test(base64))
        throw new Error('Adjunta un PNG de hasta 2 MB.');
    const bytes = Buffer.from(base64, 'base64');
    if (bytes.length > 2 * 1024 * 1024 || bytes.length < 33 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || bytes.toString('ascii', 12, 16) !== 'IHDR' || bytes.readUInt32BE(16) < 1 || bytes.readUInt32BE(20) < 1 || bytes.readUInt32BE(16) > 2048 || bytes.readUInt32BE(20) > 2048)
        throw new Error('El PNG no es válido o supera 2048 píxeles.');
    try {
        new jsPDF().getImageProperties(new Uint8Array(bytes));
    }
    catch {
        throw new Error('No se pudo decodificar el PNG.');
    }
    const db = localDb(), id = crypto.randomUUID(), version = Number((db.prepare('SELECT max(version) AS v FROM assets WHERE kind=? AND professional_id IS ?').get(kind, professionalId) as {
        v: number | null;
    }).v ?? 0) + 1, sha256 = hash(bytes), createdAt = new Date().toISOString();
    writeFileSync(path.join(root(), id + '.png'), bytes, { flag: 'wx' });
    db.prepare('INSERT INTO assets VALUES(?,?,?,?,?,?)').run(id, kind, professionalId, version, sha256, createdAt);
    return { id, professionalId, version, sha256, createdAt };
}
export function assetData(id: string, member: Member | null) {
    if (!isUUID(id))
        throw new DocumentError('Archivo inválido.', 404);
    const row = localDb().prepare('SELECT * FROM assets WHERE id=?').get(id) as Record<string, string> | undefined;
    if (!row)
        throw new DocumentError('Archivo no encontrado.', 404);
    if (row.kind === 'signature' && !canUseSignature(member, row.professional_id))
        throw new DocumentError('La firma es privada.', 403);
    const bytes = readFileSync(path.join(root(), id + '.png'));
    if (hash(bytes) !== row.sha256)
        throw new Error('El archivo no coincide con su versión registrada.');
    return 'data:image/png;base64,' + bytes.toString('base64');
}
function builtinLogo() { return 'data:image/png;base64,' + readFileSync(path.join(process.cwd(), 'public/diagrams-logo.png')).toString('base64'); }
export function documentScenes(id: string, member: Member | null) { const { document, details } = readDocument(id, member), profile = profileFor(document.profileId), professional = professionals().find(p => p.id === document.professionalId) ?? null; return buildDocumentScenes(profile, document, details, professional, { logo: profile.logoId ? assetData(profile.logoId, member) : builtinLogo(), drafter: professionals().find(p => p.id === document.drafterId) ?? null }); }
export function documentScene(id: string, member: Member | null) { return documentScenes(id, member)[0]; }
export function saveSnapshot(id: string, revision: number, signatureId: string | null, consent: boolean, member: Member | null) {
    if (!member)
        throw new DocumentError('Un responsable autorizado debe conservar la versión de revisión.', 403);
    const { document, details } = readDocument(id, member);
    if (document.revision !== revision)
        throw new DocumentError('La revisión cambió. Guarda y revisa antes de autorizar.', 409);
    const profile = profileFor(document.profileId), professional = professionals().find(p => p.id === document.professionalId) ?? null;
    let signature: string | undefined;
    if (signatureId) {
        if (!professional?.active || !canUseSignature(member, professional.id) || !consent)
            throw new DocumentError('La firma requiere autorización expresa del responsable.', 403);
        const s = signatures(member).find(s => s.id === signatureId && s.professionalId === professional.id);
        if (!s)
            throw new DocumentError('La firma no pertenece al responsable seleccionado.', 403);
        signature = assetData(signatureId, member);
    }
    const scenes = buildDocumentScenes(profile, document, details, professional, { logo: profile.logoId ? assetData(profile.logoId, member) : builtinLogo(), signature, drafter: professionals().find(p => p.id === document.drafterId) ?? null });
    const scene = scenes[0];
    if (scenes.some(s => s.warnings?.length))
        throw new Error(scenes.flatMap(s => s.warnings ?? []).join(' '));
    const payload = { document, details: member ? details : emptyDetails, profile, professional, drafter: professionals().find(p => p.id === document.drafterId) ?? null, scene, scenes, publicScenes: signatureId ? null : buildDocumentScenes(profile, document, emptyDetails, professional, { logo: profile.logoId ? assetData(profile.logoId, member) : builtinLogo(), drafter: professionals().find(p => p.id === document.drafterId) ?? null }), signatureId, authorizedBy: signatureId ? member!.id : null };
    const meta: Snapshot = { id: crypto.randomUUID(), documentId: id, revision, profileId: profile.id, createdAt: new Date().toISOString(), authorizedBy: signatureId ? member!.id : null, signatureId, sha256: hash(JSON.stringify(payload)), label: signatureId ? 'Muestra con firma autorizada / no emitida' : 'Plantilla sin firma' };
    localDb().prepare('INSERT INTO versions VALUES(?,?,?,?)').run(meta.id, id, JSON.stringify(payload), JSON.stringify(meta));
    return meta;
}
export function history(id: string, member: Member | null) { return localDb().prepare('SELECT metadata FROM versions WHERE document_id=? ORDER BY rowid DESC LIMIT 30').all(id).map(r => JSON.parse(String(r.metadata)) as Snapshot).filter(r => member || !r.signatureId).map(r => ({ ...r, authorizedBy: member ? r.authorizedBy : null })); }
export function snapshotScenes(id: string, member: Member | null) {
    const row = localDb().prepare('SELECT payload,metadata FROM versions WHERE id=?').get(id) as {
        payload: string;
        metadata: string;
    } | undefined;
    if (!row)
        throw new DocumentError('Versión no encontrada.', 404);
    const meta = JSON.parse(row.metadata) as Snapshot, payload = JSON.parse(row.payload);
    if (meta.signatureId && !member)
        throw new DocumentError('Esta versión requiere acceso autorizado.', 403);
    if (meta.sha256 !== hash(row.payload))
        throw new Error('La instantánea no coincide con su huella.');
    if (!member) {
        if (payload.publicScenes)
            return payload.publicScenes as ReturnType<typeof buildDocumentScenes>;
        return buildDocumentScenes(payload.profile, payload.document, emptyDetails, payload.professional, { drafter: payload.drafter ?? null, logo: payload.scene.elements.find((e: {
                type: string;
                data?: string;
            }) => e.type === 'image')?.data });
    }
    return (payload.scenes ?? [payload.scene]) as ReturnType<typeof buildDocumentScenes>;
}
export function snapshotScene(id: string, member: Member | null) { return snapshotScenes(id, member)[0]; }
