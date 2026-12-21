import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/app/lib/supabase/server';

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim();
    const password = String(body.password || '').trim();

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Please enter your email and password.' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    if (data.user && data.session) {
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();

      return NextResponse.json({
        success: true,
        user: { id: data.user.id, email: data.user.email },
        profile: profile || null,
        access_token: data.session.access_token,
      });
    }

    return NextResponse.json({ error: 'Sign-in failed' }, { status: 400 });
  } catch (err) {
    console.error('POST /api/auth/login error:', err);
    return NextResponse.json({ error: err.message || 'Sign-in failed' }, { status: 400 });
  }
}
