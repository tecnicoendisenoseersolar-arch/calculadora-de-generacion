"use client";
import {createContext,useContext,useEffect,useState,type ReactNode} from "react";
import type {User} from "@supabase/supabase-js";
import {Cloud,HardDrive} from "lucide-react";
import {supabase,cloudConfigured,guestAccess} from "../lib/supabase";
type Account={user:User|null;ready:boolean;error:string};
const Context=createContext<Account>({user:null,ready:false,error:""});
export const useAccount=()=>useContext(Context);
export function CloudProvider({children}:{children:ReactNode}){
 const [account,setAccount]=useState<Account>({user:null,ready:!cloudConfigured,error:""});
 useEffect(()=>{const db=supabase();if(!db)return;let active=true;
 // A public proposal never creates a visitor account.
 if(window.location.pathname.startsWith("/propuesta/")){setAccount({user:null,ready:true,error:""});return;}
 guestAccess().then(user=>{if(active)setAccount({user,ready:true,error:""});}).catch(()=>{if(active)setAccount({user:null,ready:true,error:"No se pudo conectar el guardado en la nube. Puedes trabajar y guardar en este navegador."});});
 const {data}=db.auth.onAuthStateChange((event,session)=>{if(active&&event!=="INITIAL_SESSION")setAccount({user:session?.user??null,ready:true,error:""});});
 return()=>{active=false;data.subscription.unsubscribe();};},[]);
 return <Context.Provider value={account}>{children}</Context.Provider>;
}
export default function CloudAccount(){const {user,ready,error}=useAccount();return <div className="guest-status" role="status">{user?<Cloud size={15}/>:<HardDrive size={15}/>}<span>{!ready?"Preparando tu espacio…":user?"Guardado en la nube · Sin registro":"Guardado en este navegador · Sin registro"}</span>{error&&<small>{error}</small>}</div>;}
