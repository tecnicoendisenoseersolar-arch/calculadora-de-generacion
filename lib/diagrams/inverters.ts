export type TrackerSpec = { maxCurrentA: number | null; maxShortCircuitA: number | null; maxStrings: number | null };
export type InverterSpec = {
    id: string; version: number; brand: string; model: string; variant: string; phases: 1 | 3;
    nominalPowerW: number; maxDcPowerW: number | null; maxDcVoltageV: number | null;
    mpptMinV: number | null; mpptMaxV: number | null; startupV: number | null;
    gridVoltagesV: number[]; maxAcCurrentA: number | null; ratedAcCurrentA?: number | null; maxStringCurrentA: number | null;
    trackers: TrackerSpec[];
    source: { title: string; page: number; url: string; assetId?: string | null; provenance: 'datasheet-transcription' | 'manual'; notes: string };
};
const monoSource = { title: 'LIVOLTEK GT1 D2 · ficha aportada (object 8)', page: 1, url: '/datasheets/livoltek-gt1-d2.pdf', provenance: 'datasheet-transcription' as const, notes: 'L+N+PE. AFCI opcional. Los límites dependen de la variante y del código de red; no acredita homologación local.' };
const threeSource = { title: 'LIVOLTEK GT3 · ficha aportada (object 9)', url: '/datasheets/livoltek-gt3.pdf', provenance: 'datasheet-transcription' as const, notes: 'La variante de tensión debe coincidir con la red real. Limitación de exportación opcional; requiere equipos y configuración confirmados.' };
const trackers = (count: number, maxCurrentA: number, maxShortCircuitA: number, maxStrings: number): TrackerSpec[] => Array.from({ length: count }, () => ({ maxCurrentA, maxShortCircuitA, maxStrings }));
export const initialInverters: InverterSpec[] = [
    ...['GT1-2K5D2','GT1-3KD2','GT1-3K3D2','GT1-3K6D2','GT1-4KD2','GT1-5KD2C','GT1-5KD2','GT1-6KD2'].map((model,i) => {
        const nominalPowerW = [2500,3000,3300,3600,4000,5000,5000,6000][i];
        return { id: `livoltek-${model.toLowerCase()}`, version: 1, brand: 'LIVOLTEK', model, variant: 'Monofásico 220/230/240 V', phases: 1 as const, nominalPowerW, maxDcPowerW: nominalPowerW*1.5, maxDcVoltageV:600, mpptMinV:70, mpptMaxV:550, startupV:90, gridVoltagesV:[220,230,240], maxAcCurrentA:[12.5,15,16.5,18,20,22.7,25,30][i], ratedAcCurrentA:[11.4,13.6,15,16.3,18.2,22.7,22.7,27.3][i], maxStringCurrentA:16, trackers:trackers(2,16,20,1), source:{...monoSource} };
    }),
    ...[
        { models:['GT3-30KD1','GT3-30KT1','GT3-33KT1','GT3-37K5T1','GT3-36KQ1','GT3-37K5Q1','GT3-40KQ1','GT3-50KQ1','GT3-60KQ1'], powers:[30,30,33,37.5,36,37.5,40,50,60], counts:[2,3,3,3,4,4,4,4,4], currents:[50.1,50.1,55.2,57,60.2,57,66.9,83.6,91], rated:[45.6,45.6,50.1,57,54.7,57,60.8,76,91], voltages:[380,400], dc:1100, min:180, max:1000, start:180, variant:'EN · 380/400 V', page:1 },
        { models:['GT3-15KDL1','GT3-20KDL1','GT3-25KDL1','GT3-10KTL1','GT3-15KTL1','GT3-20KTL1','GT3-30KTL1','GT3-25KQL1','GT3-30KQL1'], powers:[15,20,25,10,15,20,30,25,30], counts:[2,2,2,3,3,3,3,4,4], currents:[43.3,57.7,72.2,28.9,43.3,57.7,86.6,72.2,86.6], rated:[39.4,52.5,65.6,26.2,39.4,52.5,78.7,65.6,78.7], voltages:[220], dc:800, min:180, max:700, start:200, variant:'UL · 127/220 V', page:2 },
        { models:['GT3-30KTM1','GT3-36KQM1','GT3-40KQM1','GT3-50KQM1','GT3-60KQM1'], powers:[30,36,40,50,60], counts:[3,4,4,4,4], currents:[39.7,47.6,52.9,66.2,79.4], rated:[36.1,43.3,48.1,60.1,72.2], voltages:[480], dc:1100, min:180, max:1000, start:200, variant:'UL · 277/480 V', page:2 },
    ].flatMap(family => family.models.map((model,i) => ({ id:`livoltek-${model.toLowerCase()}`, version:1, brand:'LIVOLTEK', model, variant:family.variant, phases:3 as const, nominalPowerW:family.powers[i]*1000, maxDcPowerW:family.powers[i]*1500, maxDcVoltageV:family.dc, mpptMinV:family.min, mpptMaxV:family.max, startupV:family.start, gridVoltagesV:[...family.voltages], maxAcCurrentA:family.currents[i], ratedAcCurrentA:family.rated[i], maxStringCurrentA:20, trackers:trackers(family.counts[i],40,52,2), source:{...threeSource,page:family.page} }))),
];
export function validateInverter(value: unknown): InverterSpec {
    const object=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new Error('Ficha de inversor inválida.');return v as Record<string,unknown>;};
    const v=object(value),source=object(v.source);
    const text=(v:unknown,max:number,required=false)=>{if(typeof v!=='string'||v.length>max||/[\x00-\x1f]/.test(v)||required&&!v.trim())throw new Error('Revisa los textos de la ficha.');return v.trim();};
    const num=(v:unknown,max:number,required=false):number|null=>{if(v===null&&!required)return null;if(typeof v!=='number'||!Number.isFinite(v)||v<=0||v>max)throw new Error('Revisa los valores y las unidades de la ficha.');return v;};
    if(v.phases!==1&&v.phases!==3)throw new Error('Selecciona una o tres fases.');
    if(!Number.isInteger(v.version)||Number(v.version)<0)throw new Error('Versión de ficha inválida.');
    if(!Array.isArray(v.trackers)||v.trackers.length<1||v.trackers.length>12)throw new Error('Indica entre 1 y 12 MPPT.');
    if(!Array.isArray(v.gridVoltagesV)||v.gridVoltagesV.length>6)throw new Error('Revisa las tensiones de red.');
    const mppts=v.trackers.map(raw=>{const t=object(raw);const count=num(t.maxStrings,20);if(count!==null&&!Number.isInteger(count))throw new Error('Los strings por MPPT son enteros.');return {maxCurrentA:num(t.maxCurrentA,2000),maxShortCircuitA:num(t.maxShortCircuitA,4000),maxStrings:count};});
    const mpptMinV=num(v.mpptMinV,3000),mpptMaxV=num(v.mpptMaxV,3000),maxDcVoltageV=num(v.maxDcVoltageV,3000);
    if(mpptMinV!==null&&mpptMaxV!==null&&mpptMinV>=mpptMaxV||mpptMaxV!==null&&maxDcVoltageV!==null&&mpptMaxV>maxDcVoltageV)throw new Error('El rango MPPT no concuerda con la tensión máxima DC.');
    const url=text(source.url,300);if(url&&!/^\/datasheets\/[a-z0-9_.-]+\.pdf$/.test(url)&&!/^https:\/\//.test(url))throw new Error('Usa una fuente HTTPS o una ficha local de la biblioteca.');
    const assetId=source.assetId==null?null:text(source.assetId,36);if(assetId&&!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(assetId))throw new Error('PDF de origen inválido.');
    if(!Number.isInteger(source.page)||Number(source.page)<1||Number(source.page)>999)throw new Error('Indica la página de la ficha.');
    return { id:text(v.id,80,true),version:Number(v.version),brand:text(v.brand,60,true),model:text(v.model,60,true),variant:text(v.variant,80),phases:v.phases,nominalPowerW:num(v.nominalPowerW,2e6,true)!,maxDcPowerW:num(v.maxDcPowerW,3e6),maxDcVoltageV,mpptMinV,mpptMaxV,startupV:num(v.startupV,3000),gridVoltagesV:v.gridVoltagesV.map(n=>num(n,1500,true)!),maxAcCurrentA:num(v.maxAcCurrentA,10000),...(v.ratedAcCurrentA===undefined?{}:{ratedAcCurrentA:num(v.ratedAcCurrentA,10000)}),maxStringCurrentA:num(v.maxStringCurrentA,2000),trackers:mppts,source:{title:text(source.title,200,true),page:Number(source.page),url,assetId,provenance:source.provenance==='datasheet-transcription'?'datasheet-transcription':'manual',notes:text(source.notes,1000)} };
}
