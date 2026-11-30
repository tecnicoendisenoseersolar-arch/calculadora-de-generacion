"use client";
import {useCallback,useEffect,useState} from "react";
import {listPanels} from "../lib/library-storage";
import {initialPanels,type PanelSpec} from "../lib/panels";
export function usePanels(){const [panels,setPanels]=useState<PanelSpec[]>(initialPanels),[loading,setLoading]=useState(true),[error,setError]=useState("");const refresh=useCallback(async()=>{setLoading(true);setError("");try{setPanels(await listPanels());}catch(e){setError(e instanceof Error?e.message:"No se pudo cargar tu biblioteca.");}finally{setLoading(false);}},[]);useEffect(()=>{void refresh();},[refresh]);return {panels,loading,error,refresh};}
