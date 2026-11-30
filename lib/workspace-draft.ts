"use client";
import {cloudScope,cloudError,cloudConfigured} from "./supabase";
import {normalizeInstallation,groupFrom,initial,type Installation,type Result} from "./installation";
import {validateMeta,type ProjectMeta} from "./project-insights";
import type {Project} from "./project-storage";
import {validateSavedProject} from "./project-validation";
export type WorkspaceDraft={id:string;installation:Installation;activeId:string;coordinateText:string;meta:ProjectMeta;step:number;result:Result|null;savedInput:string;baseline?:Project|null};
export type StoredDraft={data:WorkspaceDraft;revision:number;updatedAt:string;pending?:boolean};
const key="seersolar-current-draft-v2";
function validDraft(value:unknown):WorkspaceDraft{
 const d=value as WorkspaceDraft;
 if(!d||!d.installation||!/^[a-f0-9-]{36}$/.test(d.id)||typeof d.installation.name!=="string"||typeof d.installation.lat!=="string"||typeof d.installation.lon!=="string"||!Array.isArray(d.installation.groups)||d.installation.groups.length<1||d.installation.groups.length>4||d.installation.groups.some(g=>!g||typeof g.id!=="string"||typeof g.label!=="string"||Object.keys(groupFrom(initial)).some(k=>g[k as keyof typeof g]!==undefined&&typeof g[k as keyof typeof g]!=="string"))||typeof d.coordinateText!=="string"||!Number.isInteger(d.step)||d.step<0||d.step>2||typeof d.savedInput!=="string"||JSON.stringify(d).length>1048576)throw new Error("El borrador guardado no tiene un formato válido.");
 validateMeta({...d.meta,monthlyConsumption:d.meta?.monthlyConsumption===0?undefined:d.meta?.monthlyConsumption});
 if(d.baseline){try{validateSavedProject(d.baseline);}catch{d.baseline=null;}}
 const result=d.result;try{if(result)validateSavedProject({id:d.id,inputs:JSON.parse(d.savedInput),result});}catch{d.result=null;d.savedInput="";}
 return {...d,meta:d.meta&&typeof d.meta==="object"?d.meta:{},installation:normalizeInstallation(d.installation)};
}
export function cacheDraft(draft:StoredDraft){try{localStorage.setItem(key,JSON.stringify(draft));}catch{/* Cloud persistence does not depend on a local cache. */}}
function cached():StoredDraft|null{try{const c=JSON.parse(localStorage.getItem(key)||"null");return c?{...c,data:validDraft(c.data)}:null;}catch{return null;}}
export function advanceCachedRevision(id:string,revision:number){const local=cached();if(local?.data.id===id)cacheDraft({...local,revision});}
export async function readDraft(id?:string):Promise<StoredDraft|null>{
 const local=cached();const scope=await cloudScope();if(!scope)return !id||local?.data.id===id?local:null;
 let query=scope.db.from("seersolar_drafts").select("id,payload,revision,updated_at").eq("archived",false);if(id)query=query.eq("id",id);const {data,error}=await query.order("updated_at",{ascending:false}).limit(1).maybeSingle();if(error)throw cloudError(error);
 if(local?.pending&&(!id||local.data.id===id))return local;
 return data?{data:validDraft(data.payload),revision:data.revision,updatedAt:data.updated_at}:null;
}
export async function writeDraft(data:WorkspaceDraft,revision:number){const scope=await cloudScope();if(!scope){if(cloudConfigured)throw new Error("No hay conexión a Supabase. Tus cambios siguen pendientes; reintenta la conexión para guardarlos en el espacio compartido.");const next=revision+1;cacheDraft({data,revision:next,updatedAt:new Date().toISOString(),pending:false});return {revision:next,cloud:false};}
 const response=await scope.db.rpc("seersolar_save_draft",{draft_id:data.id,draft_payload:data,expected_revision:revision});
 if(response.error){if(response.error.message.includes("DRAFT_CONFLICT"))throw new Error("Otro equipo modificó este borrador. Guarda una copia para conservar tus cambios.");throw cloudError(response.error);}
 return {revision:response.data as number,cloud:true};
}
export async function listDrafts(){const scope=await cloudScope();if(!scope){const c=cached();return c?[c]:[];}const {data,error}=await scope.db.from("seersolar_drafts").select("id,payload,revision,updated_at").order("updated_at",{ascending:false}).limit(50);if(error)throw cloudError(error);return data.flatMap(row=>{try{return [{data:validDraft(row.payload),revision:row.revision,updatedAt:row.updated_at}];}catch{return [];}});}
