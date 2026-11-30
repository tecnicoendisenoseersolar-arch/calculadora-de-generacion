"use client";
import {cloudError,type cloudScope} from "./supabase";
import {validatePanel,type PanelSpec} from "./panels";
type Scope=NonNullable<Awaited<ReturnType<typeof cloudScope>>>;
export const panelBucket="seersolar-panel-files";
export type CloudPanelRow={id:string;spec:PanelSpec;file_path:string|null};
export async function cloudPanelRows(scope:Scope){const {data,error}=await scope.db.from("seersolar_panels").select("id,spec,file_path").eq("archived",false).order("created_at");if(error)throw cloudError(error);return (data as CloudPanelRow[]).flatMap(row=>{try{return [{...row,spec:{...row.spec,...validatePanel(row.spec)}}];}catch{return [];}});}
export async function cloudPanelList(scope:Scope){return Promise.all((await cloudPanelRows(scope)).map(async r=>{let sourceUrl="";if(r.file_path){const {data,error}=await scope.db.storage.from(panelBucket).createSignedUrl(r.file_path,3600);if(error)throw cloudError(error);sourceUrl=data.signedUrl;}return {...r.spec,id:r.id,origin:"personal" as const,sourceUrl};}));}
export async function cloudSavePanel(scope:Scope,panel:PanelSpec,file:Blob|null,skipExisting=false){
 if(skipExisting){const {data,error}=await scope.db.from("seersolar_panels").select("id").eq("id",panel.id).maybeSingle();if(error)throw cloudError(error);if(data)return;}
 const filePath=file?`${scope.userId}/${panel.id}.pdf`:null,spec={...validatePanel(panel),id:panel.id,origin:"personal" as const,sourceUrl:"",fileId:file?panel.id:""};let uploaded=false;
 if(file&&filePath){const {error}=await scope.db.storage.from(panelBucket).upload(filePath,file,{contentType:"application/pdf",upsert:false});if(error)throw cloudError(error);uploaded=true;}
 const {error}=await scope.db.from("seersolar_panels").insert({id:panel.id,owner_id:scope.userId,spec,file_path:filePath});
 if(error){if(uploaded&&filePath)await scope.db.storage.from(panelBucket).remove([filePath]);throw cloudError(error);}
}
export async function cloudPanelBackup(scope:Scope){return Promise.all((await cloudPanelRows(scope)).map(async r=>{let file:Blob|null=null;if(r.file_path){const {data,error}=await scope.db.storage.from(panelBucket).download(r.file_path);if(error)throw cloudError(error);file=data;}return {id:r.id,spec:r.spec,file};}));}
