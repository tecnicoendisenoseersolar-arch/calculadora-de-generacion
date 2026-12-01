import StorageModule from "../../components/storage/storage-module";
export const metadata={title:"Baterías y Autonomía | Seersolar"};
export default async function Page({searchParams}:{searchParams:Promise<{proyecto?:string|string[]}>}){const query=await searchParams;return <StorageModule projectId={typeof query.proyecto==="string"?query.proyecto:null}/>;}
