import ProposalView from "../../../components/proposal-view";
export const metadata={title:"Propuesta solar | Seersolar",robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{token:string}>}){const {token}=await params;return <ProposalView token={token}/>;}
