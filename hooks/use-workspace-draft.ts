"use client";
import {useEffect,useRef,useState} from "react";
import {cacheDraft,advanceCachedRevision,readDraft,writeDraft,type WorkspaceDraft,type StoredDraft} from "../lib/workspace-draft";
import {putProject} from "../lib/project-storage";
import {validateSavedProject} from "../lib/project-validation";
export function useWorkspaceDraft(data:WorkspaceDraft,ready:boolean,identity:string|undefined,onRestore:(draft:StoredDraft)=>void,onSaved:()=>void){
 const [hydrated,setHydrated]=useState(false),[status,setStatus]=useState("Cargando trabajo guardado…"),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
 const lastSaved=useRef(""),revision=useRef(0),id=useRef(""),queue=useRef(Promise.resolve()),epoch=useRef(0),restore=useRef(onRestore),saved=useRef(onSaved);
 restore.current=onRestore;saved.current=onSaved;const serialized=JSON.stringify(data);
 useEffect(()=>{if(!ready)return;let active=true;setHydrated(false);void readDraft().then(draft=>{if(!active)return;if(draft){id.current=draft.data.id;revision.current=draft.revision;lastSaved.current=draft.pending?"":JSON.stringify(draft.data);restore.current(draft);}setHydrated(true);setFailed(false);}).catch(e=>{if(active){setHydrated(true);setStatus(e.message);setFailed(true);}});return()=>{active=false;};},[ready,identity,retry]);
 useEffect(()=>{if(!ready||!hydrated)return;const snapshot=JSON.parse(serialized) as WorkspaceDraft,current=++epoch.current;if(serialized===lastSaved.current){setStatus("Guardado en Supabase");return;}setStatus("Cambios pendientes de guardar…");setFailed(false);cacheDraft({data:snapshot,revision:id.current===snapshot.id?revision.current:0,updatedAt:new Date().toISOString(),pending:true});
 const timer=setTimeout(()=>{queue.current=queue.current.catch(()=>{}).then(async()=>{if(current!==epoch.current)return;if(serialized===lastSaved.current){setStatus("Guardado en Supabase");return;}setStatus("Guardando…");try{const result=await writeDraft(snapshot,id.current===snapshot.id?revision.current:0);id.current=snapshot.id;revision.current=result.revision;advanceCachedRevision(snapshot.id,result.revision);
 if(snapshot.result&&JSON.stringify(snapshot.installation)===snapshot.savedInput){const project={id:snapshot.id,inputs:snapshot.installation,result:snapshot.result,meta:snapshot.meta};let valid=true;try{validateSavedProject(project);}catch{valid=false;}if(valid)await putProject(project);}
 lastSaved.current=serialized;if(current===epoch.current){cacheDraft({data:snapshot,revision:result.revision,updatedAt:new Date().toISOString(),pending:false});setStatus(result.cloud?"Guardado en Supabase":"Guardado en este navegador · Nube no disponible");setFailed(false);saved.current();}
 }catch(e){if(current===epoch.current){setStatus(e instanceof Error?e.message:"No se pudo guardar. Tus cambios siguen en esta pantalla.");setFailed(true);}}});},900);
 return()=>clearTimeout(timer);},[serialized,hydrated,ready]);
 useEffect(()=>{const online=()=>setRetry(n=>n+1);window.addEventListener("online",online);return()=>window.removeEventListener("online",online);},[]);
 return {hydrated,status,failed,reload:()=>setRetry(n=>n+1),adopt:(draft:StoredDraft)=>{++epoch.current;queue.current=queue.current.catch(()=>{}).then(()=>{id.current=draft.data.id;revision.current=draft.revision;lastSaved.current=draft.pending?"":JSON.stringify(draft.data);});}};
}
