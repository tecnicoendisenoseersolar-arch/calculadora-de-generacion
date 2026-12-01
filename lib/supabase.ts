"use client";
import {createClient,type SupabaseClient} from "@supabase/supabase-js";
export const cloudConfigured=process.env.NEXT_PUBLIC_LOCAL_WORKSPACE!=='1'&&!!(process.env.NEXT_PUBLIC_SUPABASE_URL&&process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
let client:SupabaseClient|null=null;
export function supabase(){if(!cloudConfigured)return null;if(!client)client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});return client;}
let guestAttempt:Promise<import("@supabase/supabase-js").User|null>|null=null;
export function guestAccess(){if(!guestAttempt)guestAttempt=(async()=>{const db=supabase();if(!db)return null;const {data,error}=await db.auth.getSession();if(error)throw error;if(data.session)return data.session.user;const signed=await db.auth.signInAnonymously();if(signed.error)throw signed.error;return signed.data.user;})().finally(()=>{guestAttempt=null;});return guestAttempt;}
export async function cloudScope(){if(guestAttempt)await guestAttempt.catch(()=>null);const db=supabase();if(!db)return null;const {data,error}=await db.auth.getSession();if(error)throw new Error("No se pudo recuperar tu espacio. Recarga la página antes de guardar.");if(data.session)return {db,userId:data.session.user.id};const user=await guestAccess();return user?{db,userId:user.id}:null;}
export function cloudError(error:{message?:string}|null){return new Error(error?.message?.includes("JWT")?"No se pudo recuperar tu espacio. Recarga la página.":"No se pudo completar la operación en la nube. Revisa la conexión e inténtalo otra vez; tus datos locales se conservan.");}
