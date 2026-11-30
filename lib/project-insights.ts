import {installedPower,type Result} from "./installation";
import type {Project} from "./project-storage";
export type ProjectMeta={client?:string;option?:string;monthlyConsumption?:number;actual?:Record<string,number>};
export function validateMeta(meta:ProjectMeta|undefined){
 if(meta===undefined)return;
 if(!meta||typeof meta!=="object"||Array.isArray(meta))throw new Error("Datos del cliente inválidos.");
 for(const key of ["client","option"] as const)if(meta[key]!==undefined&&(typeof meta[key]!=="string"||meta[key]!.length>100))throw new Error("Cliente u opción demasiado largos.");
 if(meta.monthlyConsumption!==undefined&&(!Number.isFinite(meta.monthlyConsumption)||meta.monthlyConsumption<=0||meta.monthlyConsumption>1e8))throw new Error("Indica un consumo mensual mayor que cero.");
 if(meta.actual!==undefined&&(!meta.actual||Array.isArray(meta.actual)||typeof meta.actual!=="object"||Object.keys(meta.actual).length>600||Object.entries(meta.actual).some(([month,kwh])=>!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)||!Number.isFinite(kwh)||kwh<0||kwh>1e9)))throw new Error("Registro de producción real inválido.");
}
export const weakestMonth=(result:Result)=>result.monthly.reduce((lowest,m)=>m.energy<lowest.energy?m:lowest);
export const specificYield=(p:Project)=>p.result.annual/installedPower(p.inputs);
export function compareProjects(projects:Project[]){
 const maxAnnual=Math.max(...projects.map(p=>p.result.annual)),maxYield=Math.max(...projects.map(specificYield)),base=projects[0]?.result.annual;
 return projects.map(p=>({project:p,power:installedPower(p.inputs),yield:specificYield(p),difference:base?(p.result.annual/base-1)*100:0,mostEnergy:Math.abs(p.result.annual-maxAnnual)<.01,bestYield:Math.abs(specificYield(p)-maxYield)<.01}));
}
export function changeImpact(base:Project,current:Result){const delta=current.annual-base.result.annual;return {delta,percent:delta/base.result.annual*100};}
