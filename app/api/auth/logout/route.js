import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/app/lib/supabase/server';

export async function POST(request) {
  try {
    const { error } = await supabaseAdmin.auth.signOut();

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('POST /api/auth/logout error:', err);
    return NextResponse.json({ error: err.message || 'Logout failed' }, { status: 400 });
  }
}
