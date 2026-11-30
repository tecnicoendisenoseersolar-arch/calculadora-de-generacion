import {calculateGroups,normalizeResult,solarUrl,validateInstallation} from "../../../lib/solar";
export const maxDuration=120;
export async function POST(request:Request){
 let input;
 try {const text=await request.text();if(text.length>32768)return Response.json({error:"Solicitud demasiado grande."},{status:413});input=validateInstallation(JSON.parse(text));}
 catch(e){return Response.json({error:e instanceof SyntaxError?"La solicitud no es válida.":e instanceof Error?e.message:"Revisa los datos."},{status:400});}
 try {
  const result=await calculateGroups(input,async group=>{const response=await fetch(solarUrl(group),{signal:AbortSignal.timeout(45000),headers:{Accept:"application/json"}});
  if(!response.ok){if(response.status===429||response.status===529)throw new Error("El servicio solar está ocupado. Espera unos segundos y vuelve a calcular.");throw new Error("No se pudieron obtener datos solares para esta ubicación. Comprueba las coordenadas y vuelve a intentarlo.");}
  return normalizeResult(await response.json());});
  return Response.json(result,{headers:{"Cache-Control":"no-store"}});
 }catch(e){return Response.json({error:e instanceof Error&&/Timeout|abort/i.test(e.name)?"La consulta solar tardó demasiado. Vuelve a intentarlo.":e instanceof Error&&e.message!=="fetch failed"?e.message:"No se pudo conectar con PVGIS. Vuelve a intentarlo más tarde."},{status:502});}
}
