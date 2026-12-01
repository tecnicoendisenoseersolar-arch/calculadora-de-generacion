import type { ElectricalSystem } from './electrical';
export const ENGINEERING_VERSION='seersolar-cen-2025-ac-1.0.0';
export const CEN_SOURCE='https://sie.gob.do/wp-content/uploads/2025/08/SIE-097-2025-REG.pdf';
export type EngineeringPreferences={
    ruleSet:'CEN-RD-2025'; preferredVoltageV:number|null; ambientC:number; terminalC:60|75;
    insulation:'THWN-2'|'THW'; currentCarrying:number; currentBasis:'maximum'|'rated';
    minimumColdCellC:number|null; maximumHotCellC:number|null;
};
export const defaultEngineering:EngineeringPreferences={ruleSet:'CEN-RD-2025',preferredVoltageV:null,ambientC:30,terminalC:60,insulation:'THWN-2',currentCarrying:3,currentBasis:'maximum',minimumColdCellC:null,maximumHotCellC:null};
export function validateEngineering(value:unknown):EngineeringPreferences{
    if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Preferencias eléctricas inválidas.');const v=value as Record<string,unknown>;
    const number=(n:unknown,min:number,max:number,optional=false)=>{if(n===null&&optional)return null;if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max)throw new Error('Revisa las condiciones de cálculo.');return n;};
    if(v.ruleSet!=='CEN-RD-2025'||(v.terminalC!==60&&v.terminalC!==75)||!['THWN-2','THW'].includes(String(v.insulation))||!['maximum','rated'].includes(String(v.currentBasis)))throw new Error('Selecciona un perfil de cálculo soportado.');
    const currentCarrying=number(v.currentCarrying,1,40)!;if(!Number.isInteger(currentCarrying))throw new Error('La cantidad de conductores debe ser entera.');
    const minimumColdCellC=number(v.minimumColdCellC,-50,50,true),maximumHotCellC=number(v.maximumHotCellC,25,100,true);if(minimumColdCellC!==null&&maximumHotCellC!==null&&minimumColdCellC>=maximumHotCellC)throw new Error('Revisa las temperaturas de diseño.');
    return {ruleSet:'CEN-RD-2025',preferredVoltageV:number(v.preferredVoltageV,100,600,true),ambientC:number(v.ambientC,-10,80)!,terminalC:v.terminalC as 60|75,insulation:v.insulation as 'THWN-2'|'THW',currentCarrying,currentBasis:v.currentBasis as 'maximum'|'rated',minimumColdCellC,maximumHotCellC};
}
// Small, versioned Copper subset, table 310.15(B)(16), printed p.357 / PDF p.368.
// No parallel conductors, aluminum or free-air ratings are inferred from this subset.
export const copperAmpacity=[
    {awg:'14',a60:15,a75:20,a90:25,smallOcp:15},{awg:'12',a60:20,a75:25,a90:30,smallOcp:20},
    {awg:'10',a60:30,a75:35,a90:40,smallOcp:30},{awg:'8',a60:40,a75:50,a90:55,smallOcp:Infinity},
    {awg:'6',a60:55,a75:65,a90:75,smallOcp:Infinity},{awg:'4',a60:70,a75:85,a90:95,smallOcp:Infinity},
    {awg:'3',a60:85,a75:100,a90:110,smallOcp:Infinity},{awg:'2',a60:95,a75:115,a90:130,smallOcp:Infinity},
    {awg:'1',a60:110,a75:130,a90:150,smallOcp:Infinity},{awg:'1/0',a60:125,a75:150,a90:170,smallOcp:Infinity},
    {awg:'2/0',a60:145,a75:175,a90:195,smallOcp:Infinity},{awg:'3/0',a60:165,a75:200,a90:225,smallOcp:Infinity},
    {awg:'4/0',a60:195,a75:230,a90:260,smallOcp:Infinity},
];
// Table 240.6(A), printed p.192 / PDF p.203. Includes Dominican listed 16/32/63/75 A.
export const standardBreakers=[15,16,20,25,30,32,35,40,45,50,60,63,70,75,80,90,100,110,125,150,160,175,200];
// Temperature factors from table 310.15(B)(16), printed pp.357-358.
export function temperatureFactor(ambient:number,insulation:'THWN-2'|'THW'){
    if(ambient<=30)return 1; // conservative: no ampacity bonus for lower ambient temperatures
    const rows=[[35,.94,.96],[40,.88,.91],[45,.82,.87],[50,.75,.82],[55,.67,.76],[60,.58,.71],[65,.47,.65],[70,.33,.58],[75,0,.50],[80,0,.41]];
    return rows.find(r=>ambient<=r[0])?.[insulation==='THW'?1:2]??0;
}
export function groupingFactor(count:number){return count<=3?1:count<=6?.8:count<=9?.7:count<=20?.5:count<=30?.45:.4;}
export type AutomaticAC={voltage:string;phases:string;acBreaker:string;acConductor:string;currentA:number|null;requiredA:number|null;breakerA:number|null;awg:string|null;effectiveAmpacity:number|null;mode:'auto'|'manual';issues:string[];assumptions:string[];version:string};
export function automaticAC(s:ElectricalSystem,preferences:EngineeringPreferences=defaultEngineering):AutomaticAC{
    const mode=s.outputMode??'manual';
    const result:AutomaticAC={voltage:s.voltage,phases:s.phases,acBreaker:s.acBreaker,acConductor:s.acConductor,currentA:null,requiredA:null,breakerA:null,awg:null,effectiveAmpacity:null,mode,issues:[],assumptions:[],version:ENGINEERING_VERSION};
    if(mode==='manual'){if(!s.manualReason?.trim())result.issues.push('Datos manuales: falta registrar el motivo de la modificación.');return result;}
    result.voltage='';result.phases='';result.acBreaker='';result.acConductor='';
    const inv=s.inverterSpec;if(!inv){result.issues.push('Selecciona un inversor de la biblioteca para completar la salida AC.');return result;}
    const voltage=preferences.preferredVoltageV??inv.gridVoltagesV[0];
    result.voltage=voltage?`${voltage} V`:'';result.phases=inv.phases===1?'Monofásico':'Trifásico';
    if(voltage&&!inv.gridVoltagesV.includes(voltage)){result.issues.push(`La tensión configurada (${voltage} V) no figura en la variante ${inv.variant}. Cambia el inversor o la configuración antes de dimensionar.`);return result;}
    result.currentA=preferences.currentBasis==='rated'?inv.ratedAcCurrentA??null:inv.maxAcCurrentA;
    if(result.currentA===null){result.issues.push('La ficha no aporta la corriente AC seleccionada.');return result;}
    result.requiredA=result.currentA*1.25; // CEN 705.60(B); no 100%-rated assembly exception assumed
    const breaker=standardBreakers.find(n=>n+1e-9>=result.requiredA!);
    if(!breaker){result.issues.push('La protección excede el rango automático de 200 A.');return result;}
    const factorT=temperatureFactor(preferences.ambientC,preferences.insulation),factorG=groupingFactor(preferences.currentCarrying);
    const wire=copperAmpacity.map(w=>({...w,effective:Math.min(preferences.terminalC===60?w.a60:w.a75,(preferences.insulation==='THW'?w.a75:w.a90)*factorT*factorG)})).find(w=>w.effective+1e-9>=breaker&&w.smallOcp>=breaker);
    result.breakerA=breaker;result.acBreaker=`${breaker} A / propuesta`;
    if(!wire){result.issues.push('No se encontró conductor en el subconjunto automático; requiere ingeniería.');return result;}
    result.awg=wire.awg;result.effectiveAmpacity=wire.effective;result.acConductor=`#${wire.awg} ${preferences.insulation} Cu`;
    result.assumptions=[`Cobre, ${preferences.insulation}, ambiente ${preferences.ambientC} °C, terminales ${preferences.terminalC} °C, ${preferences.currentCarrying} conductores portadores.`,`Corriente base ${preferences.currentBasis==='maximum'?'máxima':'nominal continua'} de ficha; 125 % y siguiente protección normalizada.`,`Tensión ${preferences.preferredVoltageV===null?'tomada de la variante del inversor':'tomada de configuración'}; confirmar servicio real.`];
    result.issues.push('Propuesta por ampacidad: faltan caída de tensión, capacidad interruptiva, límites de terminales y protección del fabricante e interconexión.');
    return result;
}
