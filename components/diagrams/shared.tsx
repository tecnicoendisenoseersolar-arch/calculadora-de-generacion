'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { LockKeyhole, LogOut } from 'lucide-react';
import WorkspaceShell from '../workspace-shell';
import { documentApi, readDocumentApi, documentRequest } from '../../lib/diagrams/client';
import type { Workspace } from '../../lib/diagrams/types';
export function useDocumentSession() {
    const [data, setData] = useState<Workspace | null>(null), [error, setError] = useState('');
    async function refresh() { const next = await readDocumentApi<Workspace>(); setData(next); return next; }
    useEffect(() => {
        let active = true;
        void readDocumentApi<Workspace>().then(d => {
            if (active)
                setData(d);
        }).catch(e => {
            if (active)
                setError(e.message);
        });
        return () => { active = false; };
    }, []);
    return { data, error, setError, refresh };
}
export function DocumentFrame({ children, title, configuration = false, session }: {
    children: ReactNode;
    title: string;
    configuration?: boolean;
    session: ReturnType<typeof useDocumentSession>;
}) {
    const [loginOpen, setLoginOpen] = useState(false), [busy, setBusy] = useState(false), [loginError, setLoginError] = useState('');
    return <WorkspaceShell active="diagrams" title="Diagramas"><div className="drawing-heading"><div><h1>{title}</h1><p>{configuration ? 'Una configuración para todos los documentos.' : 'Configura el sistema y revisa sus conexiones.'}</p></div><span className="local-document-tag">{session.data?.local ? 'Fase 2 · Entorno local' : 'Espacio compartido'}</span></div><nav className="drawing-tabs" aria-label="Secciones de Diagramas"><Link href="/diagramas" aria-current={!configuration ? 'page' : undefined}>Documentos</Link><Link href="/diagramas/configuracion" aria-current={configuration ? 'page' : undefined}>Configuración general</Link></nav><div className="document-session"><div><LockKeyhole size={15}/><span>{session.data?.member ? `${session.data.member.name} · ${session.data.member.role === 'admin' ? 'Administrador documental' : session.data.member.role === 'signer' ? 'Responsable de firma' : 'Revisor'}` : 'Invitado · borradores compartidos'}</span></div>{session.data?.member ? <button className="text-button" onClick={() => void documentApi({ action: 'logout' }).then(() => window.location.reload())}><LogOut size={14}/> Salir</button> : <button className="text-button" onClick={() => setLoginOpen(v => !v)}>Acceso de responsables</button>}</div>{loginOpen && !session.data?.member && <form className="document-login" onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setLoginError('');
                const form = new FormData(e.currentTarget);
                try {
                    await documentApi({ action: 'login', email: form.get('email'), password: form.get('password') });
                    await session.refresh();
                    setLoginOpen(false);
                }
                catch (e) {
                    setLoginError(e instanceof Error ? e.message : 'No se pudo entrar.');
                }
                finally {
                    setBusy(false);
                }
            }}><p>Solo para administrar recursos, consultar datos reservados o autorizar firmas. La identidad se verifica de forma segura.</p><label className="field">Correo autorizado<input name="email" type="email" required autoComplete="username"/></label><label className="field">Contraseña<input name="password" type="password" required autoComplete="current-password"/></label><button className="primary" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>{loginError && <p className="drawing-error" role="alert">{loginError}</p>}</form>}{session.error && <p className="drawing-error" role="alert">{session.error}</p>}{!session.data && !session.error ? <p role="status">Abriendo el espacio documental…</p> : children}<p className="document-environment-note">{session.data?.local ? 'Datos guardados en esta computadora. Supabase de producción no está conectado a este entorno de revisión.' : 'Documentos guardados en Supabase. Disponibles desde cualquier equipo.'}</p></WorkspaceShell>;
}
export function SvgPreview({ svg, title }: {
    svg: string;
    title: string;
}) {
    const [zoom, setZoom] = useState(100), [expanded, setExpanded] = useState(false), button = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (!expanded)
            return;
        const old = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        button.current?.focus();
        return () => { document.body.style.overflow = old; button.current?.focus(); };
    }, [expanded]);
    return <section className={expanded ? 'document-paper expanded' : 'document-paper'} role={expanded ? 'dialog' : undefined} aria-modal={expanded ? true : undefined} aria-label={expanded ? 'Vista ampliada de la plantilla' : undefined} onKeyDown={e => {
            if (!expanded)
                return;
            if (e.key === 'Escape')
                setExpanded(false);
            if (e.key === 'Tab') {
                const nodes = e.currentTarget.querySelectorAll<HTMLElement>('button,select');
                const first = nodes[0], last = nodes[nodes.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last?.focus();
                }
                else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first?.focus();
                }
            }
        }}><div className="document-paper-toolbar"><span>{title}</span><div><button ref={button} className="text-button" onClick={() => setExpanded(v => !v)}>{expanded ? 'Cerrar vista ampliada' : 'Ampliar'}</button><label>Zoom<select aria-label="Zoom de la plantilla" value={zoom} onChange={e => setZoom(Number(e.target.value))}>{[75, 100, 125, 150, 200].map(n => <option key={n} value={n}>{n}%</option>)}</select></label></div></div><div className="document-paper-scroll"><div className="document-svg" style={{ width: zoom + '%' }} dangerouslySetInnerHTML={{ __html: svg }}/></div></section>;
}
export async function downloadDocument(url: string) {
    const response = await documentRequest(url, { cache: 'no-store' });
    if (!response.ok) {
        const body = await response.json();
        throw new Error(body.error || 'No se pudo descargar.');
    }
    const blob = await response.blob(), a = document.createElement('a'), objectUrl = URL.createObjectURL(blob);
    a.href = objectUrl;
    a.download = response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'SEERSOLAR-plantilla';
    a.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
