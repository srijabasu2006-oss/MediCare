import { NextResponse } from 'next/server';
import { getAuthContext } from '@/app/lib/requestAuth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { supabase, user } = await getAuthContext(request);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { data: vitals, error } = await supabase
      .from('vitals')
      .select('*')
      .eq('user_id', user.id)
      .order('date', { ascending: false });

    if (error) throw error;

    return NextResponse.json(vitals || []);
  } catch (err) {
    console.error('GET /api/vitals error:', err);
    return NextResponse.json({ error: 'Failed to load vitals' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { supabase, user } = await getAuthContext(request);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const bp = String(body.blood_pressure || '').trim();
    const sugar = String(body.blood_sugar || '').trim();
    const notes = String(body.notes || '').trim();

    if (!bp && !sugar && !notes) {
      return NextResponse.json(
        { error: 'Enter at least blood pressure, blood sugar, or clinical notes.' },
        { status: 400 }
      );
    }

    const bpMatch = bp.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
    const systolic = bpMatch ? parseInt(bpMatch[1], 10) : null;
    const diastolic = bpMatch ? parseInt(bpMatch[2], 10) : null;
    const sugarMatch = sugar.match(/(\d{2,3})/);
    const sugarValue = sugarMatch ? parseInt(sugarMatch[1], 10) : null;
    const now = new Date();

    const newVital = {
      user_id: user.id,
      date: now.toISOString().split('T')[0],
      recorded_at: now.toTimeString().split(' ')[0],
      systolic,
      diastolic,
      blood_pressure: bp ? (bp.includes('mmHg') ? bp : `${bp} mmHg`) : 'Not recorded',
      blood_sugar: sugar ? (sugar.includes('mg') ? sugar : `${sugar} mg/dL`) : 'Not recorded',
      sugar_value: sugarValue,
      heart_rate: body.heartRate ? Number(body.heartRate) : 72,
      spo2: body.spo2 ? Number(body.spo2) : 98,
      notes: notes || 'Routine caregiver log',
    };

    const { data, error } = await supabase
      .from('vitals')
      .insert(newVital)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, vital: data }, { status: 201 });
  } catch (err) {
    console.error('POST /api/vitals error:', err);
    return NextResponse.json({ error: 'Invalid vital reading payload' }, { status: 400 });
  }
}
