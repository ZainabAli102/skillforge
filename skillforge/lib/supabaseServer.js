import { createClient } from '@supabase/supabase-js';

// For server-side operations. In production, add SUPABASE_SERVICE_ROLE_KEY
// for admin operations. For now, uses anon key which is fine for API routes
// that operate on behalf of the authenticated user.
export function getServerSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  
  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
