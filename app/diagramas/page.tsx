import { notFound } from 'next/navigation';
import { documentsEnabled } from '../../lib/diagrams/environment';
import DiagramWorkspace from '../../components/diagrams/workspace';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Diagramas | Seersolar' };
export default function Page() { if (!documentsEnabled())
    notFound(); return <DiagramWorkspace />; }
