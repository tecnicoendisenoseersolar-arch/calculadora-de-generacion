"use client";
import {createClient,type SupabaseClient} from "@supabase/supabase-js";
export const cloudConfigured=!!(process.env.NEXT_PUBLIC_SUPABASE_URL&&process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
let client:SupabaseClient|null=null;
export function supabase(){if(!cloudConfigured)return null;if(!client)client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});return client;}
export async function cloudScope(){const db=supabase();if(!db)return null;const {data,error}=await db.auth.getSession();if(error)throw new Error("No se pudo verificar tu sesión. Vuelve a iniciar sesión antes de guardar.");return data.session?{db,userId:data.session.user.id}:null;}
export function cloudError(error:{message?:string}|null){return new Error(error?.message?.includes("JWT")?"Tu sesión venció. Vuelve a iniciar sesión.":"No se pudo completar la operación en la nube. Revisa la conexión e inténtalo otra vez; tus datos locales se conservan.");}
