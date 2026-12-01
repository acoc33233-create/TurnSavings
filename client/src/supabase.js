import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) console.error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. Copy client/.env.example to client/.env and fill them in.');
// the anon key is public by design; the database tables are locked down with RLS (see supabase/schema.sql)
export const supabase = createClient(url || 'http://localhost', key || 'missing-key');
