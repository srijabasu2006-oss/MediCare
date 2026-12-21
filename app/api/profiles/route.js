import { NextResponse } from 'next/server';
import { getAuthContext } from '@/app/lib/requestAuth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { supabase, user } = await getAuthContext(request);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { data: profiles, error } = await supabase
      .from('profiles')
      .select('*')
      .order('name');

    if (error) throw error;

    return NextResponse.json({ profiles: profiles || [] });
  } catch (err) {
    console.error('GET /api/profiles error:', err);
    return NextResponse.json({ error: 'Failed to load profiles' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const { supabase, user } = await getAuthContext(request);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { pin, pinHash, ...safeUpdates } = body;

    const updateData = {
      ...safeUpdates,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('profiles')
      .update(updateData)
      .eq('id', user.id)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      patient: data,
      profiles: [data],
    });
  } catch (err) {
    console.error('PATCH /api/profiles error:', err);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 400 });
  }
}
