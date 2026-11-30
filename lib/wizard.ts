import type {Installation} from "./installation";
export type WizardIssue={step:number;groupId?:string;field:string;message:string};
export function wizardIssue(input:Installation,coordinatesValid:boolean,through=2):WizardIssue|null{
 if(!input.name.trim()||input.name.length>100)return {step:0,field:"name",message:"Escribe un nombre para el proyecto (hasta 100 caracteres)."};
 if(!coordinatesValid)return {step:0,field:"coordinates",message:"Pega coordenadas válidas dentro de República Dominicana o selecciona la ubicación en el mapa."};
 const groups=input.groups??[];
 if(through>=1)for(const g of groups){
  if(!g.label.trim()||g.label.length>40)return {step:1,groupId:g.id,field:"groupLabel",message:"Escribe un nombre de hasta 40 caracteres para este plano."};
  const ranges:[string,string,number,number,boolean?][]=[["panels","Cantidad de paneles",1,100000,true],["watts","Potencia del panel",1,1500]];
  if(g.panelType==="bifacial")ranges.push(["bifaciality","Bifacialidad",0,100],["albedo","Albedo",0,1],["moduleHeight","Altura libre",.05,20],["moduleLength","Longitud del módulo",1,5]);
  if(through>=2)ranges.push(["azimuth","Orientación",0,360],["tilt","Inclinación",0,90],["loss","Pérdidas",0,50]);
  for(const [field,label,min,max,integer] of ranges){const raw=g[field as keyof typeof g],n=Number(raw);if(String(raw).trim()===""||!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isInteger(n)))return {step:["azimuth","tilt","loss"].includes(field)?2:1,groupId:g.id,field,message:`${g.label}: ${label.toLowerCase()} debe estar entre ${min} y ${max}${integer?", en números enteros":""}.`};}
 }
 return null;
}
