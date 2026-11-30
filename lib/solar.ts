export function validateInputs(value: unknown) {
 if (!value || typeof value !== "object") throw new Error("Introduce los datos de la instalación.");
 const input = value as Record<string, unknown>;
 const numeric=(key:string,min:number,max:number,integer=false)=>{const raw=input[key];if((typeof raw!=="string"&&typeof raw!=="number")||String(raw).trim()==="")throw new Error(`Falta el dato: ${key}.`);const n=Number(raw);if(!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isInteger(n)))throw new Error(`Revisa ${key}: debe estar entre ${min} y ${max}${integer?" y ser entero":""}.`);return n;};
 const lat=numeric("lat",17.4,20.2),lon=numeric("lon",-72.2,-68),panels=numeric("panels",1,100000,true),watts=numeric("watts",1,1500),azimuth=numeric("azimuth",0,360),tilt=numeric("tilt",0,90),loss=numeric("loss",0,50);
 if(input.mounting!=="free"&&input.mounting!=="building")throw new Error("Selecciona un montaje válido.");
 const panelType=input.panelType??"mono",siliconModel=input.siliconModel??"standard";
 if(!["mono","poly","bifacial"].includes(String(panelType)))throw new Error("Selecciona un tipo de panel válido.");
 if(!["standard","modern"].includes(String(siliconModel)))throw new Error("Selecciona un modelo de silicio válido.");
 const bifaciality=panelType==="bifacial"?numeric("bifaciality",0,100):0;
 const albedo=panelType==="bifacial"?numeric("albedo",0,1):.2;
 const moduleHeight=panelType==="bifacial"?numeric("moduleHeight",.05,20):1;
 const moduleLength=panelType==="bifacial"?numeric("moduleLength",1,5):2;
 if(panelType==="bifacial"&&input.mounting!=="free")throw new Error("Para el modelo bifacial selecciona montaje ventilado sobre estructura, con la cara posterior expuesta.");
 return {lat,lon,panels,watts,azimuth,tilt,loss,mounting:String(input.mounting),panelType:String(panelType),siliconModel:String(siliconModel),bifaciality,albedo,moduleHeight,moduleLength};
}
export function solarUrl(input:ReturnType<typeof validateInputs>) {
 const params=new URLSearchParams({latitude:String(input.lat),longitude:String(input.lon),"peak-power":String(input.panels*input.watts/1000),system_efficiency:String(1-input.loss/100),surface_tilt:String(input.tilt),surface_orientation:String(input.azimuth),photovoltaic_module:`cSi:${input.mounting==="free"?"Free standing":"Integrated"}${input.siliconModel==="modern"?" 2025":""}`,photovoltaic_module_type:input.panelType==="bifacial"?"Bi-Facial":"Mono-Facial",bifacialy_factor:String(input.bifaciality/100),albedo:String(input.albedo),module_height:String(input.moduleHeight),module_length:String(input.moduleLength),irradiance_source:"ERA5",horizon_profile:"PVGIS",start_time:"2014-01-01T00:00:00",end_time:"2025-12-31T23:59:59",frequency:"Hourly",timezone:"UTC",statistics:"true",analysis:"Simple",metadata:"true"});
 return "https://photovoltaic-geographic-information-system.ec.europa.eu/api/v6/performance/broadband?"+params;
}
export function normalizeResult(data: unknown) {
 type Value<T>={value:T;units:string};
 const d=data as {statistics?:{yearly_average_energy:Value<number>;monthly_energy_summary:Value<number[]>;monthly_global_inclined_irradiance_before_reflectivity_summary:Value<number[]>;year_to_year_energy_variability:Value<number>;start:string;end:string;count:number};metadata?:{input_query_parameters?:Record<string,string>};photovoltaic_performance?:{mount_type:string}};
 const s=d?.statistics,q=d?.metadata?.input_query_parameters;
 if(!s||!q||!d.photovoltaic_performance)throw new Error("La fuente solar devolvió datos incompletos. Vuelve a intentarlo.");
 const scale=(units:string,irradiation=false)=>{if(units===(irradiation?"kWh/m²":"kWh"))return 1;if(units===(irradiation?"Wh/m²":"Wh"))return .001;throw new Error("La fuente solar devolvió unidades no reconocidas.");};
 const annual=s.yearly_average_energy?.value*scale(s.yearly_average_energy?.units),variability=s.year_to_year_energy_variability?.value*scale(s.year_to_year_energy_variability?.units);
 const energy=s.monthly_energy_summary?.value?.map(n=>n*scale(s.monthly_energy_summary.units)),irradiation=s.monthly_global_inclined_irradiance_before_reflectivity_summary?.value?.map(n=>n*scale(s.monthly_global_inclined_irradiance_before_reflectivity_summary.units,true));
 const start=Number(s.start?.slice(0,4)),end=Number(s.end?.slice(0,4));
 if(!Number.isFinite(annual)||annual<=0||!Number.isFinite(variability)||variability<0||start!==2014||end!==2025||s.count<105000||energy?.length!==12||irradiation?.length!==12||energy.some(n=>!Number.isFinite(n)||n<0)||irradiation.some(n=>!Number.isFinite(n)||n<0))throw new Error("La fuente solar devolvió datos incompletos para el periodo solicitado.");
 if(Math.abs(energy.reduce((a,b)=>a+b,0)-annual)>Math.max(2,annual*.002))throw new Error("Los resultados mensuales no coinciden con el total anual.");
 const averageDays=Array.from({length:12},(_,month)=>Array.from({length:end-start+1},(_,i)=>new Date(Date.UTC(start+i,month+1,0)).getUTCDate()).reduce((a,b)=>a+b,0)/(end-start+1));
 return {annual,daily:annual/(averageDays.reduce((a,b)=>a+b,0)),variability,monthly:energy.map((n,i)=>({month:i+1,energy:n,daily:n/averageDays[i],irradiation:irradiation[i]})),database:"ERA5",version:"6",model:q.photovoltaic_module,panelType:q.photovoltaic_module_type,start,end,calculatedAt:new Date().toISOString()};
}
