import {spawn} from 'node:child_process';
const env={...process.env,DIAGRAMS_LOCAL_ONLY:'1',NEXT_PUBLIC_LOCAL_WORKSPACE:'1',NEXT_PUBLIC_SUPABASE_URL:'',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:''};
if(process.env.VERCEL)throw new Error('El entorno de Diagramas no puede iniciarse en Vercel.');
console.log('Diagramas local: http://127.0.0.1:3200/diagramas · producción desconectada');
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--hostname','127.0.0.1','--port','3200'],{stdio:'inherit',env});
child.on('exit',code=>process.exit(code??0));
process.on('SIGINT',()=>child.kill('SIGINT'));
