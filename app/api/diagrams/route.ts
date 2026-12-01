import { cloudDocumentStore } from '../../../lib/diagrams/cloud-store';
import { cloudDocumentsEnabled } from '../../../lib/diagrams/environment';
import { cookies } from 'next/headers';
import * as store from '../../../lib/diagrams/local-store';
import { sceneToSvg } from '../../../lib/diagrams/svg';
import { scenesToPdf } from '../../../lib/diagrams/pdf';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const cookieName = 'seersolar-local-documents';
function guard(request: Request) {
    const url = new URL(request.url), host = request.headers.get('host') ?? url.host, hostUrl = new URL(url.protocol + '//' + host);
    if (!store.localEnabled() && !cloudDocumentsEnabled() || store.localEnabled() && !['127.0.0.1', 'localhost', '[::1]'].includes(hostUrl.hostname))
        throw new store.DocumentError('El módulo documental no está configurado.', 404);
    const origin = request.headers.get('origin');
    if (origin && origin !== hostUrl.origin)
        throw new store.DocumentError('Origen no autorizado.', 403);
}
const noCache = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Vary': 'Cookie, Authorization' };
const fail = (e: unknown) => Response.json({ error: e instanceof Error ? e.message : 'No se pudo completar la operación.' }, { status: e instanceof store.DocumentError ? e.status : 400, headers: noCache });
export async function GET(request: Request) {
    try {
        guard(request);
        const cloud=store.localEnabled()?null:await cloudDocumentStore(request);
        const token = (await cookies()).get(cookieName)?.value, member = cloud ? cloud.member : store.memberFor(token), url = new URL(request.url), view = url.searchParams.get('view') ?? 'workspace', id = url.searchParams.get('id') ?? '';
        if (view === 'workspace')
            return Response.json(cloud?await cloud.workspace():store.workspace(member), { headers: noCache });
        if (view === 'document')
            return Response.json(cloud?await cloud.readDocument(id):store.readDocument(id, member), { headers: noCache });
        if (view === 'asset')
            return Response.json({ data: cloud?await cloud.assetData(id):store.assetData(id, member) }, { headers: noCache });
        if (['preview', 'export', 'snapshot', 'sheets'].includes(view)) {
            const scenes = view === 'snapshot' ? (cloud?await cloud.snapshotScenes(id):store.snapshotScenes(id, member)) : (cloud?await cloud.documentScenes(id):store.documentScenes(id, member));
            if (view === 'sheets')
                return Response.json({ sheets: scenes.map(s => ({ sheet: s.sheet, kind: s.kind, label: s.label ?? `Hoja ${s.sheet}`, warnings: s.warnings ?? [] })), notices: [...new Set(scenes.flatMap(s => s.notices ?? []))] }, { headers: noCache });
            const requested = url.searchParams.get('sheet') ?? '1';
            if (!/^\d+$/.test(requested) || Number(requested) < 1 || Number(requested) > scenes.length)
                throw new store.DocumentError('Hoja no encontrada.', 404);
            const scene = scenes[Number(requested) - 1];
            if (url.searchParams.get('format') === 'pdf') {
                const pdf = scenesToPdf(scenes);
                return new Response(pdf.output('arraybuffer'), { headers: { ...noCache, 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="SEERSOLAR-plantilla-${scene.kind}.pdf"` } });
            }
            if (view !== 'preview' && scene.warnings?.length)
                throw new Error(scene.warnings.join(' '));
            const svg = sceneToSvg(scene);
            return new Response(svg, { headers: { ...noCache, 'Content-Type': 'image/svg+xml; charset=utf-8', ...(view === 'preview' ? {} : { 'Content-Disposition': `attachment; filename="SEERSOLAR-${scene.label ? 'unifilar' : 'plantilla'}-${scene.kind}-hoja-${scene.sheet}.svg"` }), 'Content-Security-Policy': "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox" } });
        }
        throw new store.DocumentError('Recurso no encontrado.', 404);
    }
    catch (e) {
        return fail(e);
    }
}
export async function POST(request: Request) {
    try {
        guard(request);
        if (!request.headers.get('content-type')?.startsWith('application/json'))
            throw new Error('Formato de solicitud inválido.');
        const text = await request.text();
        if (text.length > 3000000)
            throw new Error('La solicitud es demasiado grande.');
        const cloud=store.localEnabled()?null:await cloudDocumentStore(request);
        const body = JSON.parse(text), jar = await cookies(), token = jar.get(cookieName)?.value, member = cloud ? cloud.member : store.memberFor(token);
        let result: unknown;
        switch (body.action) {
            case 'login': {
                if(cloud)throw new store.DocumentError('Usa el acceso de Supabase.',400);
                if (typeof body.email !== 'string' || typeof body.password !== 'string' || body.email.length > 200 || body.password.length > 200)
                    throw new Error('Credenciales inválidas.');
                const newToken = store.login(body.email, body.password);
                const response = Response.json({ member: store.memberFor(newToken) }, { headers: noCache });
                response.headers.set('Set-Cookie', `${cookieName}=${newToken}; HttpOnly; SameSite=Strict; Path=/api/diagrams; Max-Age=28800`);
                return response;
            }
            case 'logout': {
                if(cloud)return Response.json({ok:true},{headers:noCache});
                store.logout(token);
                const response = Response.json({ ok: true }, { headers: noCache });
                response.headers.set('Set-Cookie', `${cookieName}=; HttpOnly; SameSite=Strict; Path=/api/diagrams; Max-Age=0`);
                return response;
            }
            case 'profile':
                result = cloud?await cloud.saveProfile(body.profile,body.expectedVersion):store.saveProfile(body.profile, body.expectedVersion, member);
                break;
            case 'professional':
                result = cloud?await cloud.saveProfessional(body.professional):store.saveProfessional(body.professional, member);
                break;
            case 'document':
                result = cloud?await cloud.saveDocument(body.document,body.details):store.saveDocument(body.document, body.details, member);
                break;
            case 'asset':
                if (!['logo', 'signature'].includes(body.kind))
                    throw new Error('Tipo de archivo inválido.');
                result = cloud?await cloud.putAsset(body.kind,body.professionalId??null,body.base64):store.putAsset(body.kind, body.professionalId ?? null, body.base64, member);
                break;
            case 'snapshot':
                result = cloud?await cloud.saveSnapshot(body.id,body.revision,body.signatureId??null,body.consent===true):store.saveSnapshot(body.id, body.revision, body.signatureId ?? null, body.consent === true, member);
                break;
            case 'issue': throw new store.DocumentError('La emisión definitiva no está incluida en las fases 1 y 2.', 409);
            default: throw new Error('Operación no válida.');
        }
        return Response.json(result, { headers: noCache });
    }
    catch (e) {
        return fail(e);
    }
}
