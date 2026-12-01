"use client";
import {useEffect,useRef,useState} from "react";
import {useAccount} from "../components/cloud-account";
import {calculateStorage} from "../lib/storage/engine";
import {parseStorageForm} from "../lib/storage/validation";
import {appendStorageRun,cacheStorage,draftKey,listStorageScenarios,loadStorageScenario,newStorageScenario,persistStorageDraft,readStorageCache,readPendingStorage,storageProject,type StorageCache} from "../lib/storage/persistence";
import type {StorageForm,StorageRun,StorageScenario} from "../lib/storage/types";
export function useStorageWorkspace(projectId:string|null){
 const account=useAccount();const [scenario,setScenario]=useState<StorageScenario>(()=>newStorageScenario(projectId));
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("Cargando estudios…"),[error,setError]=useState(""),[items,setItems]=useState<StorageScenario[]>([]),[pendingRun,setPendingRun]=useState(false);
 const live=useRef(scenario),pending=useRef(false),queue=useRef(Promise.resolve()),epoch=useRef(0),revisions=useRef(new Map<string,number>()),savedKeys=useRef(new Map<string,string>());
 live.current=scenario;pending.current=pendingRun;
 const refresh=async()=>{const rows=await listStorageScenarios(projectId??undefined);const pending=readPendingStorage().filter(c=>!projectId||c.scenario.draft.projectId===projectId).map(c=>c.scenario);setItems([...pending,...rows.filter(r=>!pending.some(p=>p.id===r.id))]);};
 useEffect(()=>{if(!account.ready)return;let active=true;setReady(false);void(async()=>{const cached=readStorageCache(projectId);let linkedName:string|null=null;if(projectId)linkedName=(await storageProject(projectId)).inputs.name;const rows=await listStorageScenarios(projectId??undefined);if(!active)return;setItems(rows);let selected:StorageScenario;
 if(cached?.pending&&(!projectId||cached.scenario.draft.projectId===projectId)){selected=cached.scenario;setPendingRun(cached.pendingRun);}
 else if(rows[0])selected=await loadStorageScenario(rows[0].id);else selected=newStorageScenario(projectId,linkedName);
 if(!active)return;revisions.current.set(selected.id,selected.revision);if(selected.revision>0&&!(cached?.pending&&cached.scenario.id===selected.id))savedKeys.current.set(selected.id,draftKey(selected.draft));setScenario(selected);live.current=selected;setError("");setReady(true);setStatus(selected.revision?"Guardado en Supabase":"Preparando borrador…");
 })().catch(e=>{if(active){const cached=readStorageCache(projectId);if(cached&&(!projectId||cached.scenario.draft.projectId===projectId)){setScenario(cached.scenario);live.current=cached.scenario;setPendingRun(cached.pendingRun);revisions.current.set(cached.scenario.id,cached.scenario.revision);setReady(true);}else if(!projectId)setReady(true);setError(e instanceof Error?e.message:"No se pudo cargar el espacio de almacenamiento.");setStatus("Sin guardar en la nube");}});return()=>{active=false;++epoch.current;};},[account.ready,account.user?.id,projectId]);
 const persist=async(snapshot:StorageScenario,runToSave:StorageRun|null)=>{
  let revision=revisions.current.get(snapshot.id)??snapshot.revision;
  const save=async(value:StorageScenario)=>{const key=draftKey(value.draft);if(savedKeys.current.get(value.id)===key&&revision>0)return;revision=await persistStorageDraft(value,revision);revisions.current.set(value.id,revision);savedKeys.current.set(value.id,key);if(live.current.id===value.id)cacheStorage({scenario:{...live.current,revision},pending:true,pendingRun:pending.current});};
  if(runToSave){const runDraft={...snapshot,draft:{...snapshot.draft,form:runToSave.form,step:2}};await save(runDraft);await appendStorageRun(snapshot.id,revision,runToSave);runToSave={...runToSave,scenarioRevision:revision};}
  await save(snapshot);
  const next={...snapshot,revision,updatedAt:new Date().toISOString(),run:runToSave??snapshot.run};
  if(live.current.id===snapshot.id){if(draftKey(live.current.draft)===draftKey(snapshot.draft)&&live.current.run?.id===snapshot.run?.id){setScenario(next);live.current=next;setPendingRun(false);pending.current=false;cacheStorage({scenario:next,pending:false,pendingRun:false});setStatus("Guardado en Supabase");setError("");}else{setScenario(current=>({...current,revision,run:runToSave&&current.run?.id===runToSave.id?next.run:current.run}));if(runToSave&&live.current.run?.id===runToSave.id){setPendingRun(false);pending.current=false;}}}
  return next;
 };
 const enqueue=(snapshot:StorageScenario,run:StorageRun|null)=>{let resolve!:(s:StorageScenario)=>void,reject!:(e:unknown)=>void;const task=new Promise<StorageScenario>((yes,no)=>{resolve=yes;reject=no;});queue.current=queue.current.catch(()=>{}).then(async()=>{try{setStatus(run?"Guardando cálculo…":"Guardando…");resolve(await persist(snapshot,run));}catch(e){reject(e);}});return task;};
 const key=draftKey(scenario.draft);
 useEffect(()=>{if(!ready||busy)return;const generation=++epoch.current;const dirty=savedKeys.current.get(scenario.id)!==key||pendingRun;cacheStorage({scenario,pending:dirty,pendingRun});if(!dirty){setStatus("Guardado en Supabase");return;}setStatus("Cambios pendientes de guardar…");const timer=setTimeout(()=>{if(generation!==epoch.current)return;void enqueue(scenario,pendingRun?scenario.run:null).then(()=>refresh()).catch(e=>{if(generation===epoch.current){setStatus("No se pudo guardar");setError(e instanceof Error?e.message:"Tus cambios siguen pendientes en esta pantalla.");}});},900);return()=>clearTimeout(timer);},[scenario.id,key,ready,busy,pendingRun]);
 async function flush(){++epoch.current;return enqueue(live.current,pending.current?live.current.run:null);}
 async function calculate(){setBusy(true);setError("");++epoch.current;try{const inputs=parseStorageForm(live.current.draft.form),result=calculateStorage(inputs),run:StorageRun={id:crypto.randomUUID(),scenarioRevision:0,createdAt:new Date().toISOString(),form:{...live.current.draft.form},inputs,result};const snapshot={...live.current,draft:{...live.current.draft,step:2},run};live.current=snapshot;pending.current=true;setScenario(snapshot);setPendingRun(true);cacheStorage({scenario:snapshot,pending:true,pendingRun:true});await enqueue(snapshot,run);await refresh();return true;}catch(e){setError(e instanceof Error?e.message:"No se pudo calcular o guardar el estudio.");setStatus("Cambios pendientes");return false;}finally{setBusy(false);}}
 async function open(id:string){setBusy(true);setError("");try{await flush();const cached=readPendingStorage().find(c=>c.scenario.id===id),selected=cached?.scenario??await loadStorageScenario(id);revisions.current.set(id,selected.revision);if(cached)savedKeys.current.delete(id);else savedKeys.current.set(id,draftKey(selected.draft));live.current=selected;pending.current=cached?.pendingRun??false;setPendingRun(cached?.pendingRun??false);setScenario(selected);setReady(true);}catch(e){setError(e instanceof Error?e.message:"No se pudo abrir el estudio.");}finally{setBusy(false);}}
 async function create(duplicate=false,forceCopy=false){setBusy(true);try{if(!forceCopy)await flush();const old=live.current,next=newStorageScenario(old.draft.projectId,old.draft.projectName);if(duplicate){next.studyId=forceCopy?next.studyId:old.studyId;next.draft={...old.draft,step:1,form:{...old.draft.form,label:(old.draft.form.label+" · alternativa").slice(0,100)}};}live.current=next;pending.current=false;setPendingRun(false);setScenario(next);setError("");setReady(true);}catch(e){setError(e instanceof Error?e.message:"No se pudo crear el estudio.");}finally{setBusy(false);}}
 function update(field:keyof StorageForm,value:string){setScenario(current=>({...current,draft:{...current.draft,form:{...current.draft.form,[field]:value}}}));setError("");}
 function step(value:number){setScenario(current=>({...current,draft:{...current.draft,step:value}}));}
 async function retry(){setBusy(true);setError("");try{await flush();await refresh();}catch(e){setError(e instanceof Error?e.message:"No se pudo guardar.");}finally{setBusy(false);}}
 useEffect(()=>{if(!ready)return;const load=()=>{void refresh().catch(()=>{});};const online=()=>{void retry();};window.addEventListener("focus",load);window.addEventListener("online",online);return()=>{window.removeEventListener("focus",load);window.removeEventListener("online",online);};},[ready]);
 return {scenario,items,ready,busy,status,error,pendingRun,update,step,calculate,open,create,retry,setError};
}



