import { cloudScope, supabase } from '../supabase';
import type { Project } from '../project-storage';
import { installedPower, panelCount, normalizeInstallation } from '../installation';
import { validateSource } from './validation';
import type { ProjectReference } from './types';
export async function documentRequest(url:string,init:RequestInit={}) {
    const headers=new Headers(init.headers);
    if(process.env.NEXT_PUBLIC_LOCAL_WORKSPACE!=='1') {
        const scope=await cloudScope(); if(!scope)throw new Error('No se pudo abrir el espacio compartido.');
        const {data,error}=await scope.db.auth.getSession();if(error||!data.session)throw new Error('Recarga para recuperar tu sesión.');
        headers.set('Authorization',`Bearer ${data.session.access_token}`);
    }
    return fetch(url,{...init,headers,cache:'no-store'});
}
export async function documentApi<T>(body: unknown): Promise<T> {
    const action=body as {action?:string;email?:string;password?:string};
    if(process.env.NEXT_PUBLIC_LOCAL_WORKSPACE!=='1' && ['login','logout'].includes(action.action??'')){
        const db=supabase();if(!db)throw new Error('La conexión a Supabase no está configurada.');
        const result=action.action==='login'?await db.auth.signInWithPassword({email:action.email??'',password:action.password??''}):await db.auth.signOut();
        if(result.error)throw new Error('No se pudo completar el acceso. Revisa tus credenciales.');
        return {ok:true} as T;
    }
    const response = await documentRequest('/api/diagrams', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const result = await response.json();
    if (!response.ok)
        throw new Error(result.error || 'No se pudo guardar.');
    return result as T;
}
export async function readDocumentApi<T>(query = ''): Promise<T> {
    const response = await documentRequest('/api/diagrams' + query, { cache: 'no-store' });
    if (!response.ok) {
        const body = await response.json();
        throw new Error(body.error || 'No se pudo abrir el documento.');
    }
    return response.json();
}
export function stageProject(project: Project) { const ref = validateSource({ id: project.id, name: project.inputs.name, lat: project.inputs.lat, lon: project.inputs.lon, panelCount: panelCount(project.inputs), powerKW: installedPower(project.inputs), panels: normalizeInstallation(project.inputs).groups.map(g => ({ label: g.label.slice(0, 60), model: g.panelName.slice(0, 60), watts: Number(g.watts), quantity: Number(g.panels) })) }); sessionStorage.setItem('seersolar-diagram-project-v1', JSON.stringify(ref)); return ref; }
export function projectReference(id: string | null): ProjectReference | null {
    if (!id)
        return null;
    try {
        const value = validateSource(JSON.parse(sessionStorage.getItem('seersolar-diagram-project-v1') || 'null'));
        return value?.id === id ? value : null;
    }
    catch {
        return null;
    }
}
