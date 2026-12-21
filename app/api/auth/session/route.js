import { NextResponse } from 'next/server';
import { getAuthContext } from '@/app/lib/requestAuth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { supabase, user } = await getAuthContext(request);
    if (!user) {
      return NextResponse.json({ authenticated: false, user: null, profile: null });
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    return NextResponse.json({
      authenticated: true,
      user: { id: user.id, email: user.email },
      profile: profileError ? null : profile,
    });
  } catch (err) {
    console.error('GET /api/auth/session error:', err);
    return NextResponse.json({ authenticated: false, user: null, profile: null });
  }
}
