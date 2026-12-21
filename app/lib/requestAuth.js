import { cookies } from 'next/headers';
import { createUserClient } from '@/app/lib/supabase/server';

/**
 * Resolves the Supabase access token from either the httpOnly-compatible
 * `sb-access-token` cookie or the `Authorization: Bearer` header.
 */
export function extractAccessToken(request) {
  const cookieStore = cookies();
  const cookieToken =
    cookieStore.get('sb-access-token')?.value ||
    cookieStore.get('Authorization')?.value;

  const headerToken = request?.headers.get('authorization') || '';
  const headerValue = headerToken.startsWith('Bearer ')
    ? headerToken.slice(7)
    : headerToken;

  const cookieValue = cookieToken?.startsWith('Bearer ')
    ? cookieToken.slice(7)
    : cookieToken;

  return cookieValue || headerValue || null;
}

/** Creates a user-scoped Supabase client and verifies the session. */
export async function getAuthContext(request) {
  const token = extractAccessToken(request);
  const supabase = createUserClient(token);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { supabase, user, token };
}