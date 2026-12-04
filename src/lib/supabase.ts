import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// The publishable (anon) key is meant for browsers; what each user may read and write is
// decided by the row-level rules in supabase/migrations.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          // PKCE puts the code in the query string, so the password-reset link does not
          // collide with the hash routes the app uses.
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null
