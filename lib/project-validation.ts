import {validateInstallation} from "./solar";
import type {Project} from "./project-storage";
import {validateMeta} from "./project-insights";
export function validateSavedProject(value:unknown):Project{
 if(!value||typeof value!=="object")throw new Error("El respaldo contiene un proyecto inválido.");const p=value as Project;
 if(typeof p.id!=="string"||!/^[a-f0-9-]{36}$/.test(p.id)||!p.inputs||typeof p.inputs.name!=="string"||p.inputs.name.length>100||!p.result||JSON.stringify(p).length>1048576)throw new Error("El respaldo contiene un proyecto inválido.");
 validateInstallation(p.inputs);validateMeta(p.meta);const r=p.result;
 if(!Number.isFinite(r.annual)||r.annual<=0||!Number.isFinite(r.daily)||r.daily<=0||!Array.isArray(r.monthly)||r.monthly.length!==12||r.monthly.some((m,i)=>m.month!==i+1||!Number.isFinite(m.energy)||m.energy<0||!Number.isFinite(m.daily)||m.daily<0)||Math.abs(r.monthly.reduce((sum,m)=>sum+m.energy,0)-r.annual)>Math.max(2,r.annual*.002))throw new Error("El respaldo contiene resultados solares incompletos.");
 return p;
}
