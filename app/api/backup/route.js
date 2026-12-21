import { NextResponse } from 'next/server';
import { getAuthContext } from '@/app/lib/requestAuth';

export const dynamic = 'force-dynamic';

async function getAuthedSupabase(request) {
  const { supabase, user } = await getAuthContext(request);
  return { supabase, user };
}

export async function GET(request) {
  try {
    const { supabase, user } = await getAuthedSupabase(request);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const [profileRes, medicationsRes, vitalsRes, doseLogsRes, adherenceRes] =
      await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).single(),
        supabase.from('medications').select('*').eq('user_id', user.id),
        supabase.from('vitals').select('*').eq('user_id', user.id),
        supabase.from('dose_logs').select('*').eq('user_id', user.id),
        supabase.from('adherence_history').select('*').eq('user_id', user.id),
      ]);

    if (profileRes.error || medicationsRes.error || vitalsRes.error || doseLogsRes.error || adherenceRes.error) {
      return NextResponse.json(
        { error: 'Failed to load backup data' },
        { status: 500 }
      );
    }

    const body = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        profile: profileRes.data,
        medications: medicationsRes.data || [],
        vitals: vitalsRes.data || [],
        doseLogs: doseLogsRes.data || [],
        adherenceHistory: adherenceRes.data || [],
      },
      null,
      2
    );

    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': 'attachment; filename="medicare-backup.json"',
      },
    });
  } catch (err) {
    console.error('GET /api/backup error:', err);
    return NextResponse.json({ error: 'Failed to export backup' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { user } = await getAuthedSupabase(request);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    return NextResponse.json(
      {
        error:
          'Automatic backup import is disabled. Restore data through the MediCare clinical workflow instead.',
      },
      { status: 403 }
    );
  } catch (err) {
    console.error('POST /api/backup error:', err);
    return NextResponse.json({ error: 'Failed to import backup' }, { status: 400 });
  }
}