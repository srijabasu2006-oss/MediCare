import { NextResponse } from 'next/server';
import { getAuthContext } from '@/app/lib/requestAuth';
import { evaluateAgeSafety } from '@/app/lib/store';

export async function POST(request) {
  try {
    const { supabase, user } = await getAuthContext(request);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const result = evaluateAgeSafety(body.medication_name, body.age);
    return NextResponse.json(result);
  } catch (err) {
    console.error('POST /api/check-age-safety error:', err);
    return NextResponse.json({ error: 'Invalid safety check payload' }, { status: 400 });
  }
}
