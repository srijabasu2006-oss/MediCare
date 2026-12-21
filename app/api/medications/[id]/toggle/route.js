import { NextResponse } from 'next/server';
import { getAuthContext } from '@/app/lib/requestAuth';

export const dynamic = 'force-dynamic';

export async function PUT(request, { params }) {
  try {
    const medId = params.id;
    const { supabase, user } = await getAuthContext(request);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const takenAt = now.toTimeString().split(' ')[0];

    const { data: med, error: medError } = await supabase
      .from('medications')
      .select('*')
      .eq('id', medId)
      .eq('user_id', user.id)
      .single();

    if (medError || !med) {
      return NextResponse.json({ error: 'Medication not found' }, { status: 404 });
    }

    const { data: existingLog } = await supabase
      .from('dose_logs')
      .select('*')
      .eq('user_id', user.id)
      .eq('medication_id', medId)
      .eq('log_date', todayKey)
      .maybeSingle();

    if (existingLog && existingLog.status === 'taken') {
      await supabase
        .from('dose_logs')
        .delete()
        .eq('id', existingLog.id);

      await supabase
        .from('medications')
        .update({ stock: (med.stock || 0) + 1, updated_at: new Date().toISOString() })
        .eq('id', medId);

      return NextResponse.json({ ...med, status: 'pending', lastTakenAt: null });
    } else {
      if (existingLog) {
        await supabase
          .from('dose_logs')
          .update({ status: 'taken', taken_at: takenAt })
          .eq('id', existingLog.id);
      } else {
        await supabase
          .from('dose_logs')
          .insert({
            user_id: user.id,
            medication_id: medId,
            log_date: todayKey,
            status: 'taken',
            taken_at: takenAt,
          });
      }

      await supabase
        .from('medications')
        .update({ stock: Math.max(0, (med.stock || 0) - 1), updated_at: new Date().toISOString() })
        .eq('id', medId);

      return NextResponse.json({ ...med, status: 'taken', lastTakenAt: takenAt });
    }
  } catch (err) {
    console.error('PUT /api/medications/[id]/toggle error:', err);
    return NextResponse.json({ error: 'Failed to toggle medication' }, { status: 500 });
  }
}
