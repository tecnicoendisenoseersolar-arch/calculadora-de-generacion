"use client";
import {cloudScope,cloudError,supabase} from "./supabase";
import {installedPower,panelCount} from "./installation";
import {validateSavedProject} from "./project-validation";
import type {Project} from "./project-storage";
export type Proposal={name:string;power:number;panels:number;annual:number;daily:number;monthly:{month:number;energy:number;daily:number}[];calculatedAt:string;database:string};
export function proposalSnapshot(p:Project):Proposal{validateSavedProject(p);return {name:p.inputs.name,power:installedPower(p.inputs),panels:panelCount(p.inputs),annual:p.result.annual,daily:p.result.daily,monthly:p.result.monthly.map(({month,energy,daily})=>({month,energy,daily})),calculatedAt:p.result.calculatedAt,database:p.result.database};}
export async function publishProposal(p:Project){const scope=await cloudScope();if(!scope)throw new Error("Necesitas conexión a la nube para crear un enlace. Puedes descargar una imagen mientras tanto.");const token=crypto.randomUUID();const {error}=await scope.db.from("seersolar_proposals").insert({token,owner_id:scope.userId,project_id:p.id,snapshot:proposalSnapshot(p)});if(error)throw cloudError(error);return {token,url:location.origin+"/propuesta/"+token};}
export async function revokeProposal(projectId:string){const scope=await cloudScope();if(!scope)throw new Error("La nube no está disponible.");const {error}=await scope.db.from("seersolar_proposals").update({revoked:true}).eq("owner_id",scope.userId).eq("project_id",projectId).eq("revoked",false);if(error)throw cloudError(error);}
export async function readProposal(token:string):Promise<Proposal|null>{if(!/^[a-f0-9-]{36}$/.test(token))return null;const db=supabase();if(!db)throw new Error("La conexión no está configurada.");const {data,error}=await db.rpc("seersolar_read_proposal",{proposal_token:token});if(error)throw new Error("No se pudo cargar la propuesta. Revisa tu conexión e inténtalo otra vez.");return data as Proposal|null;}
