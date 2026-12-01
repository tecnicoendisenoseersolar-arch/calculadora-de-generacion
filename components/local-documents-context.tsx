'use client';
import {createContext,useContext,type ReactNode} from 'react';
const Context=createContext(false);
export const useLocalDocuments=()=>useContext(Context);
export function LocalDocumentsProvider({enabled,children}:{enabled:boolean;children:ReactNode}){return <Context.Provider value={enabled}>{children}</Context.Provider>;}
