import { NextResponse } from 'next/server';
import { getAuthContext } from '@/app/lib/requestAuth';

export async function DELETE(request, { params }) {
  try {
    const medId = params.id;
    const { supabase, user } = await getAuthContext(request);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { error } = await supabase
      .from('medications')
      .delete()
      .eq('id', medId);

    if (error) throw error;

    return NextResponse.json({ success: true, id: medId });
  } catch (err) {
    console.error('DELETE /api/medications/[id] error:', err);
    return NextResponse.json({ error: 'Medication not found' }, { status: 404 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const medId = params.id;
    const { supabase, user } = await getAuthContext(request);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();

    const updateData = {};
    if (typeof body.name === 'string' && body.name.trim()) updateData.name = body.name.trim();
    if (typeof body.dosage === 'string') updateData.dosage = body.dosage.trim() || null;
    if (typeof body.refillAmount === 'number') {
      const { data: curMed } = await supabase
        .from('medications')
        .select('stock')
        .eq('id', medId)
        .single();
      if (curMed) {
        updateData.stock = Math.max(0, Number(curMed.stock || 0) + body.refillAmount);
      }
    }
    if (typeof body.stock === 'number') {
      updateData.stock = Math.max(0, body.stock);
    }
    if (typeof body.schedule === 'string' && body.schedule.trim()) {
      updateData.schedule = body.schedule.trim();
      const m = body.schedule.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
      if (m) {
        let hour = parseInt(m[1], 10);
        const ampm = (m[3] || '').toUpperCase();
        if (ampm === 'PM' && hour < 12) hour += 12;
        if (ampm === 'AM' && hour === 12) hour = 0;
        updateData.time24 = `${String(hour).padStart(2, '0')}:${m[2]}`;
      }
      const h = parseInt(updateData.time24 || '09:00', 10);
      updateData.period = h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night';
    } else if (typeof body.time24 === 'string' && /^\d{2}:\d{2}$/.test(body.time24)) {
      updateData.time24 = body.time24;
    }
    if (typeof body.instructions === 'string' && body.instructions.trim()) {
      updateData.instructions = body.instructions.trim();
    }
    updateData.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('medications')
      .update(updateData)
      .eq('id', medId)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(data);
  } catch (err) {
    console.error('PATCH /api/medications/[id] error:', err);
    return NextResponse.json({ error: 'Failed to update medication' }, { status: 400 });
  }
}
