import {registerHooks} from 'node:module';
import {randomBytes} from 'node:crypto';
registerHooks({resolve(spec,context,next){if(context.parentURL?.includes('/lib/diagrams/')&&spec.startsWith('.')&&!/\.[a-z]+$/.test(spec))return next(spec+'.ts',context);return next(spec,context);}});
if(process.env.VERCEL)throw new Error('Solo local.');
process.env.DIAGRAMS_LOCAL_ONLY='1';process.env.NEXT_PUBLIC_LOCAL_WORKSPACE='1';
const email=process.argv[2];if(!email||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))throw new Error('Usa: npm run diagrams:admin -- correo@empresa.com');
const {seedMember}=await import('../lib/diagrams/local-store.ts');
const password=randomBytes(18).toString('base64url');seedMember(email,'Administrador local','admin',password);
console.log('Cuenta local creada. Correo:',email);console.log('Contraseña generada (guárdala en un gestor):',password);console.log('No se creó ningún usuario en Supabase.');
