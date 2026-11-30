import type {normalizeResult} from "./solar";
export type Inputs={name:string;lat:string;lon:string;panels:string;watts:string;azimuth:string;tilt:string;loss:string;mounting:string;panelType:string;siliconModel:string;bifaciality:string;albedo:string;moduleHeight:string;moduleLength:string;panelName:string;panelId:string;panelDetails:string};
export type PanelGroup=Omit<Inputs,"name"|"lat"|"lon">&{id:string;label:string};
export type Installation=Inputs&{groups?:PanelGroup[]};
export type SingleResult=ReturnType<typeof normalizeResult>;
export type GroupResult={id:string;label:string;power:number;result:SingleResult};
export type Result=Omit<SingleResult,"variability">&{variability:number|null;groups?:GroupResult[]};
export const MAX_GROUPS=4;
export const initial:Inputs={name:"Mi instalación solar",lat:"19.45210021016045",lon:"-70.70837231934772",panels:"10",watts:"550",azimuth:"180",tilt:"18",loss:"14",mounting:"free",panelType:"mono",siliconModel:"standard",bifaciality:"70",albedo:"0.2",moduleHeight:"1",moduleLength:"2",panelName:"",panelId:"",panelDetails:""};
export function groupFrom(input:Inputs,id="principal",label="Plano principal"):PanelGroup{const {name,lat,lon,...group}=input;return {...group,id,label};}
export function normalizeInstallation(value:Installation):Installation&{groups:PanelGroup[]}{const merged={...initial,...value};return {...merged,groups:value.groups?.length?value.groups.map(g=>({...groupFrom(initial),...g})):[groupFrom(merged)]};}
export function installedPower(input:Installation){return (input.groups?.length?input.groups:[input]).reduce((sum,g)=>sum+Number(g.panels)*Number(g.watts)/1000,0);}
export function panelCount(input:Installation){return (input.groups?.length?input.groups:[input]).reduce((sum,g)=>sum+Number(g.panels),0);}
export function productionLevels(monthly:{energy:number}[]){const values=monthly.map(m=>m.energy),max=Math.max(...values),min=Math.min(...values);return values.map(value=>max===min?"normal":value===max?"maximum":value===min?"minimum":"normal");}
export const productionColors={normal:"#4688BF",maximum:"#051D97",minimum:"#F7C738"};
