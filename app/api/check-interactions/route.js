import { NextResponse } from 'next/server';
import { getAuthContext } from '@/app/lib/requestAuth';
import { evaluateInteractions } from '@/app/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { supabase, user } = await getAuthContext(request);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { data: medications, error } = await supabase
      .from('medications')
      .select('*')
      .eq('user_id', user.id);

    if (error) throw error;

    const interactions = evaluateInteractions(medications || []);

    return NextResponse.json({ interactions });
  } catch (err) {
    console.error('GET /api/check-interactions error:', err);
    return NextResponse.json({ error: 'Failed to check interactions', interactions: [] }, { status: 500 });
  }
}
