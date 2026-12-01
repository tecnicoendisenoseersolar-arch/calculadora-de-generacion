import { notFound } from 'next/navigation';
import { documentsEnabled } from '../../../lib/diagrams/environment';
import DocumentConfiguration from '../../../components/diagrams/configuration';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Configuración documental | Seersolar' };
export default function Page() { if (!documentsEnabled())
    notFound(); return <DocumentConfiguration />; }
