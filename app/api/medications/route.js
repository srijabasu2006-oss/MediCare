import { NextResponse } from 'next/server';
import { getAuthContext } from '@/app/lib/requestAuth';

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
      .eq('user_id', user.id)
      .order('period');

    if (error) throw error;

    return NextResponse.json(medications || []);
  } catch (err) {
    console.error('GET /api/medications error:', err);
    return NextResponse.json({ error: 'Failed to load medications' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { supabase, user } = await getAuthContext(request);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const name = String(body.name || '').trim();
    const schedule = String(body.schedule || '').trim();

    if (!name || !schedule) {
      return NextResponse.json(
        { error: 'Medication name and schedule are required.' },
        { status: 400 }
      );
    }

    const time24 = body.time24 || schedule.match(/(\d{1,2}:\d{2})\s*(AM|PM)?/i)
      ? (() => {
          const m = schedule.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
          if (!m) return '09:00';
          let hour = parseInt(m[1], 10);
          const min = m[2];
          const ampm = (m[3] || '').toUpperCase();
          if (ampm === 'PM' && hour < 12) hour += 12;
          if (ampm === 'AM' && hour === 12) hour = 0;
          return `${String(hour).padStart(2, '0')}:${min}`;
        })()
      : '09:00';

    const hour = parseInt(time24.split(':')[0], 10);
    const period = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : hour < 21 ? 'evening' : 'night';

    const newMedication = {
      user_id: user.id,
      name,
      dosage: body.dosage || null,
      category: body.category || 'Prescribed Medication',
      ndc: body.ndc || null,
      manufacturer: body.manufacturer || null,
      schedule,
      time24,
      period,
      stock: Math.max(0, parseInt(body.stock, 10) || 30),
      instructions: String(body.instructions || '').trim() || 'Take as directed by physician',
    };

    const { data, error } = await supabase
      .from('medications')
      .insert(newMedication)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(
      { ...data, status: 'pending', lastTakenAt: null },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/medications error:', err);
    return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
  }
}
