import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Supabase server environment variables are missing.');
}

/**
 * Creates a Supabase admin client (service role) for server-side operations.
 * Bypasses RLS - use only after verifying the user's identity.
 */
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

/**
 * Creates a Supabase client scoped to an authenticated user's JWT.
 * RLS policies will apply based on the user's auth.uid() from the token.
 */
export function createUserClient(accessToken) {
  return createClient(supabaseUrl, supabaseServiceKey, {
    global: {
      headers: {
        Authorization: accessToken ? `Bearer ${accessToken}` : '',
      },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
