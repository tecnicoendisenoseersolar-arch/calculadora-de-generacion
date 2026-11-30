export const directions=["N","NE","E","SE","S","SO","O","NO"] as const;
export function directionName(degrees:number){return directions[Math.round(((degrees%360)+360)%360/45)%8];}
export function parseCoordinates(text:string){
 const match=text.trim().match(/^\(?\s*([+-]?\d+(?:\.\d+)?)\s*[,;]\s*([+-]?\d+(?:\.\d+)?)\s*\)?$/);
 if(!match)return null;
 const lat=Number(match[1]),lon=Number(match[2]);
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<17.4||lat>20.2||lon< -72.2||lon> -68)return null;
 return {lat:String(lat),lon:String(lon)};
}
export function bearingFromPoint(x:number,y:number){return Math.round((Math.atan2(x,-y)*180/Math.PI+360)%360*10)/10;}
export function tilePosition(lat:number,lon:number,zoom:number){const n=2**zoom,sin=Math.sin(lat*Math.PI/180);return {x:(lon+180)/360*n*256,y:(.5-Math.log((1+sin)/(1-sin))/(4*Math.PI))*n*256};}
export function coordinateAtPixel(x:number,y:number,zoom:number){const size=256*2**zoom;return {lat:Math.atan(Math.sinh(Math.PI*(1-2*y/size)))*180/Math.PI,lon:x/size*360-180};}
