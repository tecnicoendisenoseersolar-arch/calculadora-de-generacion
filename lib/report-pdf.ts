import {directionName} from "./location";
import type {jsPDF as PdfDocument} from "jspdf";
import {installedPower,panelCount,productionLevels,productionColors,type Installation,type Result} from "./installation";
export type SolarReportResult=Result;
type Assets={map:string;logo:string;fontRegular:string;fontBold:string};
export async function createReportPdf(inputs:Installation,result:SolarReportResult,assets:Assets){
 if(!assets.map.startsWith("data:image/jpeg;base64,"))throw new Error("Espera a que cargue la imagen de ubicación.");
 if(result.monthly.length!==12||!Number.isFinite(result.annual))throw new Error("Faltan resultados mensuales para generar el informe.");
 const {jsPDF}=await import("jspdf"),doc=new jsPDF({orientation:"landscape",unit:"mm",format:"a4",compress:true});
 doc.addFileToVFS("Ubuntu-Regular.ttf",assets.fontRegular);doc.addFont("Ubuntu-Regular.ttf","Ubuntu","normal");doc.addFileToVFS("Ubuntu-Bold.ttf",assets.fontBold);doc.addFont("Ubuntu-Bold.ttf","Ubuntu","bold");
 const groups=inputs.groups&&inputs.groups.length>1?inputs.groups:[];
 const details=groups.map(group=>{const detail=result.groups?.find(r=>r.id===group.id);if(!detail||detail.result.monthly.length!==12)throw new Error(`Falta el detalle de «${group.label}». Vuelve a calcular antes de descargar el informe.`);return {group,detail};});
 doc.setProperties({title:`${inputs.name} | Generación Seersolar`,author:"SEER solar",subject:"Estimación de generación fotovoltaica",creator:"Generación Seersolar"});
 drawReportPage(doc,inputs,result,assets);
 for(const {group,detail} of details){doc.addPage("a4","landscape");drawReportPage(doc,{...inputs,...group,name:group.label,groups:undefined},detail.result,assets,inputs.name);}
 const total=doc.getNumberOfPages();
 for(let page=1;page<=total;page++){doc.setPage(page);doc.setFont("Ubuntu","normal");doc.setFontSize(7);doc.setTextColor("#596271");doc.text(`Informe técnico · ${page} / ${total}`,285,205,{align:"right"});}
 return doc;
}
function drawReportPage(doc:PdfDocument,inputs:Installation,result:SolarReportResult,assets:Assets,projectName?:string){
 const navy="#051D97",blue="#4688BF",orange="#FFA300",ink="#202B44",muted="#596271",line="#DFE3EE";
 const f=(n:number,d=0)=>new Intl.NumberFormat("es-DO",{maximumFractionDigits:d}).format(n);
 const text=(value:string,x:number,y:number,size=9,color=ink,bold=false,align:"left"|"right"|"center"="left")=>{doc.setFont("Ubuntu",bold?"bold":"normal");doc.setFontSize(size);doc.setTextColor(color);doc.text(value,x,y,{align});};
 const rule=(x:number,y:number,w:number)=>{doc.setDrawColor(line);doc.setLineWidth(.2);doc.line(x,y,x+w,y);};
 doc.setFillColor(orange);doc.rect(0,0,297,2.4,"F");doc.addImage(assets.logo,"PNG",12,8,42,18);
 let titleSize=19;doc.setFont("Ubuntu","bold");doc.setFontSize(titleSize);let title=doc.splitTextToSize(inputs.name||"Instalación solar",151) as string[];
 while(title.length>2&&titleSize>12){titleSize--;doc.setFontSize(titleSize);title=doc.splitTextToSize(inputs.name,151) as string[];}
 text(title[0]||"Instalación solar",62,14,titleSize,navy,true);if(title[1])text(title[1],62,21,titleSize,navy,true);
 doc.setFont("Ubuntu","normal");doc.setFontSize(9);const subtitle=projectName?`Detalle de estructura · ${projectName}`:"Informe de generación solar estimada";text((doc.splitTextToSize(subtitle,151) as string[])[0],62,title.length>1?28:23,9,muted);
 text(inputs.groups&&inputs.groups.length>1?`${panelCount(inputs)} paneles · ${inputs.groups.length} planos`:`${inputs.panels} paneles × ${f(Number(inputs.watts),1)} W`,285,13,11,navy,true,"right");text(`${f(installedPower(inputs),2)} kWp instalados`,285,21,10,muted,false,"right");rule(12,33,273);
 // Left panel: the reference map deliberately contains only the location point.
 text("Ubicación de la instalación",12,41,11,navy,true);doc.addImage(assets.map,"JPEG",12,45,84,84);doc.setDrawColor(line);doc.rect(12,45,84,84);
 const coordinates=`${Number(inputs.lat).toFixed(7)}, ${Number(inputs.lon).toFixed(7)}`;
 text(coordinates,12,135,8.3,navy,true);doc.link(12,131,84,6,{url:`https://www.google.com/maps?q=${encodeURIComponent(inputs.lat+","+inputs.lon)}`});text("Abrir ubicación en Google Maps",12,140,7.5,muted);
 text(inputs.groups&&inputs.groups.length>1?"Planos y configuración":"Panel y configuración",12,149,10,navy,true);
 if(inputs.groups&&inputs.groups.length>1){inputs.groups.forEach((g,i)=>{const y=154+i*8.5;const short=(s:string,n:number)=>s.length>n?s.slice(0,n-1)+"…":s;const annual=result.groups?.find(r=>r.id===g.id)?.result.annual; text(`${short(g.label,28)} · ${g.panels} × ${g.watts} W${annual!=null?" · "+f(annual)+" kWh/año":""}`,12,y,7.1,navy,true);text(short(g.panelName||"Panel manual",57),12,y+2.7,6.8,muted);text(`${directionName(Number(g.azimuth))} ${g.azimuth}° · Inclinación ${g.tilt}° · Pérdidas ${g.loss}%`,12,y+5.4,6.8,muted);});}else{
 doc.setFontSize(8);doc.setFont("Ubuntu","bold");const panelLines=doc.splitTextToSize(inputs.panelName||"Panel introducido manualmente",84) as string[];
 const panelText=panelLines.slice(0,3);panelText.forEach((value,i)=>text(value,12,154+i*3.7,8,ink,true));
 const afterPanel=154+panelText.length*3.7;
 const types:Record<string,string>={mono:"Monocristalino monofacial",poly:"Policristalino monofacial",bifacial:"Bifacial de silicio cristalino"};
 text(types[inputs.panelType]||"Silicio cristalino",12,afterPanel+1,8,muted);
 text(`Orientación: ${directionName(Number(inputs.azimuth))} · ${f(Number(inputs.azimuth),1)}°`,12,afterPanel+6,8.3);text(`Inclinación: ${inputs.tilt}° desde la horizontal`,12,afterPanel+11,8.3);
 text(`Pérdidas adicionales: ${inputs.loss} %`,12,afterPanel+16,8.3);
 if(inputs.panelType==="bifacial")text(`Bifacialidad: ${inputs.bifaciality} % · albedo: ${inputs.albedo}`,12,afterPanel+21,7.3,muted);
 }
 // Three clearly separated indicators, followed by the monthly chart.
 const stats=[{label:"Promedio mensual",value:f(result.annual/12),unit:"kWh/mes"},{label:"Promedio diario",value:f(result.daily,1),unit:"kWh/día"},{label:"Generación anual",value:f(result.annual),unit:"kWh/año"}];
 stats.forEach((s,i)=>{const x=106+i*61;doc.setFillColor(i===2?navy:"#F1F4FC");doc.roundedRect(x,40,57,31,2,2,"F");text(s.label,x+4,47,8.5,i===2?"#FFFFFF":muted);text(s.value,x+4,58,22,i===2?"#FFFFFF":navy,true);text(s.unit,x+4,66,8,i===2?"#FFFFFF":muted);});
 text("Producción mes a mes",106,81,10,navy,true);text("kWh / mes",285,81,7.5,muted,false,"right");
 const chartX=106,chartY=90,chartW=179,baseline=139,chartH=42,max=Math.max(...result.monthly.map(m=>m.energy)),monthShort=["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
 for(let i=0;i<4;i++)rule(chartX,baseline-i*14,chartW);
 const levels=productionLevels(result.monthly);
 result.monthly.forEach((m,i)=>{const cell=chartW/12,x=chartX+i*cell+2.2,h=m.energy/max*chartH;doc.setFillColor(productionColors[levels[i]]);doc.roundedRect(x,baseline-h,cell-4.4,h,1,1,"F");text(f(m.energy),x+(cell-4.4)/2,baseline-h-2,6.9,muted,false,"center");text(monthShort[m.month-1],x+(cell-4.4)/2,144,7.1,muted,false,"center");});
 [["Producción mensual",productionColors.normal],["Mayor producción",productionColors.maximum],["Menor producción",productionColors.minimum]].forEach(([label,color],i)=>{const x=106+i*59;doc.setFillColor(color);doc.rect(x,147,2,2,"F");text(label,x+3,149,6.2,muted);});
 // Two six-month tables keep all 12 exact monthly values on one landscape page.
 const monthFull=["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
 for(let side=0;side<2;side++){const x=106+side*92;text("Mes",x,154,7.5,navy,true);text("kWh/mes",x+57,154,7.5,navy,true,"right");text("kWh/día",x+86,154,7.5,navy,true,"right");rule(x,156,86);for(let i=0;i<6;i++){const m=result.monthly[side*6+i],y=161+i*4.7;text(monthFull[m.month-1],x,y,7.5);text(f(m.energy,1),x+57,y,7.5,ink,false,"right");text(f(m.daily,1),x+86,y,7.5,ink,false,"right");rule(x,y+1.3,86);}}
 rule(12,190,273);const date=new Date(result.calculatedAt).toLocaleDateString("es-DO",{timeZone:"America/Santo_Domingo"});
 text(`Fuente: PVGIS ${result.version||"5.3"} / ${result.database}, periodo ${result.start}-${result.end}. Cálculo: ${date}. ${result.variability!=null?`Variación interanual: ${f(result.variability,1)} kWh (desviación estándar).`:"Total: suma de los planos independientes; variación interanual conjunta no estimada."}`,12,195,7.1,muted);
 text("Estimación de referencia, no garantía. No incluye sombras cercanas o entre filas, recorte específico del inversor, baterías ni cortes de red. Modelo térmico genérico.",12,200,7.1,muted);
 text("Generación Seersolar",12,205,7,navy,true);
}
function toBase64(bytes:ArrayBuffer){let out="";const view=new Uint8Array(bytes);for(let i=0;i<view.length;i+=8192)out+=String.fromCharCode(...view.subarray(i,i+8192));return btoa(out);}
export async function loadReportAssets(map:string):Promise<Assets>{
 const load=async(url:string)=>{const r=await fetch(url);if(!r.ok)throw new Error("No se pudieron cargar los recursos del informe. Reintenta la descarga.");return r;};
 const [logoText,regular,bold]=await Promise.all([(await load("/seersolar-logo.svg")).text(),(await load("/fonts/ubuntu-400.ttf")).arrayBuffer(),(await load("/fonts/ubuntu-700.ttf")).arrayBuffer()]);
 const logo=await new Promise<string>((resolve,reject)=>{const image=new Image();image.onload=()=>{const canvas=document.createElement("canvas");canvas.width=680;canvas.height=290;const ctx=canvas.getContext("2d");if(!ctx){reject(new Error("No se pudo preparar el logotipo."));return;}ctx.fillStyle="#fff";ctx.fillRect(0,0,680,290);ctx.drawImage(image,0,0,680,290);resolve(canvas.toDataURL("image/png"));};image.onerror=()=>reject(new Error("No se pudo cargar el logotipo."));image.src="data:image/svg+xml;base64,"+btoa(logoText);});
 return {map,logo,fontRegular:toBase64(regular),fontBold:toBase64(bold)};
}
