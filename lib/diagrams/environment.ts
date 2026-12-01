export const localDocumentsEnabled = () => process.env.DIAGRAMS_LOCAL_ONLY === '1' && process.env.NEXT_PUBLIC_LOCAL_WORKSPACE === '1' && !process.env.VERCEL;
export const cloudDocumentsEnabled = () => process.env.NEXT_PUBLIC_LOCAL_WORKSPACE !== '1' && !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const documentsEnabled = () => localDocumentsEnabled() || cloudDocumentsEnabled();
