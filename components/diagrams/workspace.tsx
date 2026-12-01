'use client';
import { useEffect, useRef, useState } from 'react';
import { Plus, DraftingCompass, Download, ArrowLeft } from 'lucide-react';
import { DocumentFrame, SvgPreview, downloadDocument, useDocumentSession } from './shared';
import { documentApi, projectReference, readDocumentApi, documentRequest } from '../../lib/diagrams/client';
import { newDocument, emptyDetails, kindLabels, canUseSignature, type TechnicalDocument, type PrivateDetails, type Snapshot } from '../../lib/diagrams/types';
import ElectricalEditor from './electrical-editor';
import { emptyElectrical, electricalNotices } from '../../lib/diagrams/electrical';
import { parseCoordinates } from '../../lib/location';
const serialize = (d: TechnicalDocument, p: PrivateDetails, privateAccess: boolean) => JSON.stringify({ ...d, revision: 0, updatedAt: '', details: privateAccess ? p : undefined });
export default function DiagramWorkspace() {
    const session = useDocumentSession(), ws = session.data;
    const [doc, setDoc] = useState<TechnicalDocument | null>(null), [details, setDetails] = useState<PrivateDetails>({ ...emptyDetails }), [step, setStep] = useState(0), [status, setStatus] = useState(''), [error, setError] = useState(''), [svg, setSvg] = useState(''), [previewReady, setPreviewReady] = useState(false), [history, setHistory] = useState<Snapshot[]>([]), [busy, setBusy] = useState(false), [signatureId, setSignatureId] = useState(''), [consent, setConsent] = useState(false), [coordinates, setCoordinates] = useState('');
    const [sheets, setSheets] = useState<{
        sheet: number;
        label: string;
        kind: string;
        warnings: string[];
    }[]>([]), [sheet, setSheet] = useState(1);
    const selectedSheet = useRef(1);
    selectedSheet.current = sheet;
    const previewRequest = useRef(0);
    const current = useRef(doc), privateRef = useRef(details), savedKey = useRef(''), revisions = useRef(new Map<string, number>()), queue = useRef(Promise.resolve()), loadedIdentity = useRef<string | undefined>(undefined);
    current.current = doc;
    privateRef.current = details;
    const privateAccess = !!ws?.member, key = doc ? serialize(doc, details, privateAccess) : '', dirty = key !== savedKey.current;
    useEffect(() => {
        if (!ws)
            return;
        const identity = ws.member?.id ?? 'guest';
        if (loadedIdentity.current !== undefined && loadedIdentity.current !== identity) {
            setSvg('');
            setDoc(null);
            setDetails({ ...emptyDetails });
            setHistory([]);
            savedKey.current = '';
        }
        loadedIdentity.current = identity;
        const query = new URLSearchParams(window.location.search), ref = projectReference(query.get('proyecto'));
        if (ref && !current.current) {
            const next = newDocument(ws.profile, ref);
            revisions.current.set(next.id, 0);
            current.current = next;
            setDoc(next);
            setCoordinates(`${next.lat}, ${next.lon}`);
            setStatus('Datos del proyecto reutilizados');
        }
    }, [ws?.member?.id, ws?.profile.id]);
    async function preview(id: string, requested = selectedSheet.current) {
        const call = ++previewRequest.current;
        const manifest = await readDocumentApi<{
            sheets: {
                sheet: number;
                label: string;
                kind: string;
                warnings: string[];
            }[];
        }>(`?view=sheets&id=${id}`);
        const number = Math.min(requested, manifest.sheets.length) || 1;
        const response = await documentRequest(`/api/diagrams?view=preview&id=${id}&sheet=${number}`, { cache: 'no-store' });
        if (!response.ok)
            throw new Error('No se pudo preparar la vista previa.');
        const next = await response.text();
        if (current.current?.id === id && call === previewRequest.current) {
            setSheets(manifest.sheets);
            setSheet(number);
            setSvg(next);
            setPreviewReady(true);
        }
    }
    async function persist(snapshot: TechnicalDocument, privateData: PrivateDetails) {
        const snapshotKey = serialize(snapshot, privateData, privateAccess);
        if (savedKey.current === snapshotKey)
            return snapshot;
        const saved = await documentApi<TechnicalDocument>({ action: 'document', document: { ...snapshot, revision: revisions.current.get(snapshot.id) ?? snapshot.revision }, ...(privateAccess ? { details: privateData } : {}) });
        revisions.current.set(saved.id, saved.revision);
        if (current.current?.id === saved.id) {
            savedKey.current = snapshotKey;
            setDoc(d => d && ({ ...d, revision: saved.revision, updatedAt: saved.updatedAt }));
            setStatus(ws?.local ? 'Guardado en la base local' : 'Guardado en Supabase');
            await preview(saved.id);
        }
        return saved;
    }
    function enqueue(snapshot: TechnicalDocument, privateData: PrivateDetails) { const task = queue.current.catch(() => { }).then(() => persist(snapshot, privateData)); queue.current = task.then(() => { }, () => { }); return task; }
    async function flush() {
        if (!current.current)
            return null;
        return enqueue(current.current, privateRef.current);
    }
    useEffect(() => {
        if (!doc || !ws || !dirty || busy)
            return;
        setStatus('Cambios pendientes de guardar…');
        setConsent(false);
        setPreviewReady(false);
        const timer = setTimeout(() => { void enqueue(doc, details).catch(e => { setError(e.message); setStatus('No se pudo guardar'); }); }, 700);
        return () => clearTimeout(timer);
    }, [doc?.id, key, ws?.member?.id, busy]);
    async function open(id: string) {
        setBusy(true);
        setError('');
        try {
            await flush();
            const r = await readDocumentApi<{
                document: TechnicalDocument;
                details: PrivateDetails;
                history: Snapshot[];
            }>(`?view=document&id=${id}`);
            revisions.current.set(id, r.document.revision);
            current.current = r.document;
            setDoc(r.document);
            setDetails(r.details);
            privateRef.current = r.details;
            savedKey.current = serialize(r.document, r.details, privateAccess);
            setCoordinates(r.document.lat ? `${r.document.lat}, ${r.document.lon}` : '');
            setHistory(r.history);
            setStep(0);
            setSheet(1);
            selectedSheet.current = 1;
            setSignatureId('');
            setConsent(false);
            setStatus(ws?.local ? 'Guardado en la base local' : 'Guardado en Supabase');
            await preview(id);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'No se pudo abrir.');
        }
        finally {
            setBusy(false);
        }
    }
    async function create() {
        if (!ws)
            return;
        setBusy(true);
        setError('');
        try {
            await flush();
            const next = { ...newDocument(ws.profile), electrical: emptyElectrical() };
            current.current = next;
            setDoc(next);
            setDetails({ ...emptyDetails });
            privateRef.current = { ...emptyDetails };
            savedKey.current = '';
            revisions.current.set(next.id, 0);
            setHistory([]);
            setSheets([]);
            setSheet(1);
            setSvg('');
            setStep(0);
            setCoordinates('');
            setSignatureId('');
            setConsent(false);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'No se pudo crear.');
        }
        finally {
            setBusy(false);
        }
    }
    function update<K extends keyof TechnicalDocument>(key: K, value: TechnicalDocument[K]) { setDoc(d => d && ({ ...d, [key]: value })); setError(''); setConsent(false); }
    async function action(fn: () => Promise<unknown>) {
        setBusy(true);
        setError('');
        try {
            await fn();
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'No se pudo completar.');
        }
        finally {
            setBusy(false);
        }
    }
    async function makeVersion(withSignature = false) {
        const saved = await flush();
        if (!saved)
            return;
        const row = await documentApi<Snapshot>({ action: 'snapshot', id: saved.id, revision: saved.revision, signatureId: withSignature ? signatureId : null, consent: withSignature && consent });
        setHistory(h => [row, ...h]);
        setConsent(false);
        await session.refresh();
    }
    const field = (label: string, key: keyof PrivateDetails) => <label className="field" key={key}>{label}<input value={details[key]} maxLength={key === 'address' ? 240 : 120} onChange={e => { setDetails(d => ({ ...d, [key]: e.target.value })); setConsent(false); }}/></label>;
    return <DocumentFrame session={session} title="Diagramas">{ws && <>{!doc ? <><div className="drawing-start"><div><DraftingCompass size={32}/><h2>Del sistema solar al plano técnico.</h2><p>Define strings, inversores y conexiones. El unifilar se distribuye en hojas legibles y reutiliza los datos y la identidad de tu proyecto.</p><button className="primary" onClick={() => void create()}><Plus size={17}/> Nuevo unifilar</button><small>Salida AC desde la ficha del inversor y criterios generales. Propuestas sujetas a revisión técnica.</small></div><div className="drawing-start-paper"><div>UNIFILAR</div><span>Strings → Inversor → Interconexión</span><section><b>SEER solar</b><small>Proyecto · responsable · fecha · hoja</small></section></div></div><h2 className="drawing-list-title">Mis documentos</h2>{ws.documents.length ? <div className="document-list">{ws.documents.map(d => <button key={d.id} onClick={() => void open(d.id)}><span><b>{d.title}</b><small>{d.electrical ? 'Unifilar · ' + d.electrical.systems.length + ' sistemas' : kindLabels[d.kind]} · revisión {d.revision}</small></span><span>Continuar</span></button>)}</div> : <p className="drawing-empty">Todavía no hay documentos guardados. Crea la primera plantilla para comenzar.</p>}</> : <><div className="drawing-editor-heading"><button className="text-button" disabled={busy} onClick={() => void action(async () => { await flush(); setDoc(null); await session.refresh(); })}><ArrowLeft size={15}/> Documentos</button><span role="status">{status}</span>{dirty && <button className="text-button" disabled={busy} onClick={() => void action(() => flush())}>Guardar ahora</button>}</div>{error && <p className="drawing-error" role="alert">{error}</p>}<div className="drawing-steps" aria-label="Pasos de preparación">{['Datos del proyecto', 'Configuración eléctrica', 'Revisión y descargas'].map((label, i) => <button key={label} disabled={busy} aria-current={step === i ? 'step' : undefined} onClick={() => setStep(i)}><span>{i + 1}</span>{label}</button>)}</div><div className="drawing-workbench"><div className="drawing-form"><h2>{['Datos que se reutilizan', 'Configura el unifilar', 'Revisa antes de exportar'][step]}</h2>{step === 0 ? <><label className="field">Nombre del documento<input maxLength={100} value={doc.title} onChange={e => update('title', e.target.value)}/></label><label className="field">Descripción<input maxLength={160} value={doc.description} onChange={e => update('description', e.target.value)}/></label><label className="field">Coordenadas juntas<input value={coordinates} placeholder="19.4521002, -70.7083723" onChange={e => setCoordinates(e.target.value)} onBlur={() => {
                        if (!coordinates.trim()) {
                            update('lat', '');
                            update('lon', '');
                            return;
                        }
                        const p = parseCoordinates(coordinates);
                        if (!p) {
                            setError('Pega latitud y longitud válidas de República Dominicana, separadas por coma.');
                            return;
                        }
                        setDoc(d => d && ({ ...d, ...p }));
                        setError('');
                    }}/></label><label className="field">Distribuidora<select value={doc.distributor} onChange={e => update('distributor', e.target.value as TechnicalDocument['distributor'])}>{['EDENORTE', 'EDESUR', 'EDEESTE', 'Otra'].map(v => <option key={v}>{v}</option>)}</select></label>{doc.source && <p className="document-source">Datos de <b>{doc.source.name}</b>: {doc.source.panelCount} paneles y {doc.source.powerKW.toFixed(3)} kWp. No se han inferido strings ni inversores.</p>}<details className="document-details"><summary>Datos administrativos reservados</summary>{privateAccess ? <div>{field('Propietario', 'owner')}{field('Dirección', 'address')}{field('Municipio', 'municipality')}{field('Provincia', 'province')}{field('NIC', 'nic')}{field('Número de medidor', 'meter')}{field('Circuito', 'circuit')}{field('CT', 'ct')}{field('Poste', 'pole')}{field('Tipo de servicio', 'service')}{field('Voltaje', 'voltage')}{field('Número de fases', 'phases')}</div> : <p>Los responsables autorizados completan y consultan estos campos. No aparecen en la vista del invitado.</p>}</details></> : step === 1 ? <>
        {doc.kind !== 'location' && (doc.electrical ? <ElectricalEditor preferences={ws.profiles.find(p => p.id === doc.profileId)?.engineering} value={doc.electrical} source={doc.source} onChange={value => update('electrical', value)}/> : <div className="document-source"><p>Esta plantilla conserva el formato de la Fase 1.</p><button className="secondary" onClick={() => update('electrical', emptyElectrical())}>Activar generador unifilar</button></div>)}
        <details className="document-details" open={!doc.electrical}><summary>Plantilla y responsables</summary>
        {!doc.electrical && <><label className="field">Tipo de plantilla<select value={doc.kind} onChange={e => update('kind', e.target.value as TechnicalDocument['kind'])}>{Object.entries(kindLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label><label className="drawing-check"><input type="checkbox" checked={doc.existingEdenorte} onChange={e => update('existingEdenorte', e.target.checked)}/>Identificar instalación existente en EDENORTE</label></>}
        <label className="field">Ingeniero responsable<select value={doc.professionalId ?? ''} onChange={e => update('professionalId', e.target.value || null)}><option value="">Pendiente de asignar</option>{ws.professionals.filter(p => p.active).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="field">Dibujante<select value={doc.drafterId ?? ''} onChange={e => update('drafterId', e.target.value || null)}><option value="">Pendiente de asignar</option>{ws.professionals.filter(p => p.active).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="field">Fecha<input type="date" value={doc.date} onChange={e => update('date', e.target.value)}/></label>
        <label className="field">Versión de configuración<select value={doc.profileId} onChange={e => update('profileId', e.target.value)}>{ws.profiles.map(p => <option key={p.id} value={p.id}>Versión {p.version} · {p.paper.toUpperCase()} · {p.orientation === 'landscape' ? 'horizontal' : 'vertical'}</option>)}</select></label>
        <p className="drawing-help">El unifilar utiliza hojas horizontales. Red y cero se separan automáticamente. Los documentos históricos conservan su configuración.</p>
        </details>
        </> : <><dl className="document-review"><div><dt>Documento</dt><dd>{doc.title}</dd></div><div><dt>Tipo</dt><dd>{doc.electrical ? 'Unifilar / ' + doc.electrical.systems.length + ' sistemas / ' + sheets.length + ' hojas' : kindLabels[doc.kind]}</dd></div><div><dt>Estado</dt><dd>Borrador · sin aprobación técnica</dd></div><div><dt>Escala</dt><dd>Sin escala</dd></div></dl><details className="document-details"><summary>Pendientes de revisión ({doc.electrical ? electricalNotices(doc.electrical, doc.source).length : 0})</summary>{doc.electrical && <ul className="electrical-notices">{electricalNotices(doc.electrical, doc.source).map(n => <li key={n}>{n}</li>)}</ul>}<p>Los datos faltantes se muestran como pendientes. Las protecciones, tensiones, MPPT y calibres requieren revisión de ingeniería.</p></details><p className="drawing-help">El PDF conserva texto y líneas vectoriales. El SVG puede abrirse en un editor vectorial. Ninguna descarga equivale a un plano aprobado.</p><div className="document-downloads"><button className="primary" disabled={busy} onClick={() => void action(async () => {
                        const d = await flush();
                        if (d)
                            await downloadDocument(`/api/diagrams?view=export&id=${d.id}&format=pdf`);
                    })}><Download size={16}/> PDF de todas las hojas</button><button className="secondary" disabled={busy} onClick={() => void action(async () => {
                        const d = await flush();
                        if (d)
                            await downloadDocument(`/api/diagrams?view=export&id=${d.id}&format=svg&sheet=${sheet}`);
                    })}>SVG de esta hoja</button></div><button className="secondary" disabled={busy || !privateAccess} onClick={() => void action(() => makeVersion())}>Guardar versión de revisión</button>{doc.professionalId && canUseSignature(ws.member, doc.professionalId) && <details className="document-details"><summary>Muestra con firma autorizada</summary><p>Aplica una imagen de firma a una instantánea de revisión. No emite ni aprueba un plano y no constituye una firma digital criptográfica.</p><label className="field">Versión de firma<select value={signatureId} onChange={e => { setSignatureId(e.target.value); setConsent(false); }}><option value="">Seleccionar</option>{ws.signatures.filter(s => s.professionalId === doc.professionalId).map(s => <option key={s.id} value={s.id}>Versión {s.version} · {s.sha256.slice(0, 10)}</option>)}</select></label><label className="drawing-check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}/> Autorizo esta firma únicamente para los datos y la revisión visibles.</label><button className="secondary" disabled={busy || dirty || !previewReady || !signatureId || !consent} onClick={() => void action(() => makeVersion(true))}>Autorizar muestra de revisión</button></details>}{history.length > 0 && <details className="document-details"><summary>Versiones conservadas ({history.length})</summary>{history.map(h => <div className="document-history-row" key={h.id}><b>Revisión {h.revision} · {h.label}</b><small>{new Date(h.createdAt).toLocaleString('es-DO')} · {h.sha256.slice(0, 12)}</small><button className="text-button" onClick={() => void action(() => downloadDocument(`/api/diagrams?view=snapshot&id=${h.id}&format=pdf`))}>Descargar PDF de esta versión</button></div>)}</details>}</>}{step < 2 && <button className="primary" disabled={busy} onClick={() => setStep(step + 1)}>Continuar</button>}</div><div><div className="electrical-sheet-select"><label className="field">Hoja del unifilar<select value={sheet} disabled={!sheets.length || busy} onChange={e => { const n = Number(e.target.value); setSheet(n); void preview(doc.id, n).catch(e => setError(e.message)); }}>{sheets.map(s => <option key={s.sheet} value={s.sheet}>{s.label}</option>)}</select></label><span>{sheets.length} {sheets.length === 1 ? 'hoja' : 'hojas'}</span></div>{sheets.find(s => s.sheet === sheet)?.warnings.map(w => <p className="drawing-error" role="alert" key={w}>{w}</p>)}<SvgPreview svg={svg} title={dirty ? 'Vista previa · guardando cambios' : 'Unifilar de revisión · sin escala'}/>{!svg && <p role="status">La vista previa aparece después del primer guardado.</p>}</div></div></>}</>}</DocumentFrame>;
}
