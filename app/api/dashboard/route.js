import { NextResponse } from 'next/server';
import { getAuthContext } from '@/app/lib/requestAuth';
import { evaluateInteractions, computeAdherenceHistory } from '@/app/lib/store';
import { SAMPLE_PRESCRIPTIONS } from '@/app/lib/clinicalDataset';

export const dynamic = 'force-dynamic';

function localTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function GET(request) {
  try {
    const { supabase, user } = await getAuthContext(request);
    if (!user) {
      return NextResponse.json({
        authenticated: false,
        todayKey: new Date().toISOString().split('T')[0],
        patient: null,
        medications: [],
        vitals: [],
        adherenceHistory: [],
        interactions: [],
        profiles: [],
        catalog: [],
      });
    }

    const todayKey = localTodayKey();

    const [profileRes, medsRes, vitalsRes, doseLogsRes, catalogRes, adherenceRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('medications').select('*').eq('user_id', user.id).order('period'),
      supabase.from('vitals').select('*').eq('user_id', user.id).order('date', { ascending: true }).limit(50),
      supabase.from('dose_logs').select('*').eq('user_id', user.id).eq('log_date', todayKey),
      supabase.from('drug_catalog').select('*').limit(100),
      supabase.from('adherence_history').select('*').eq('user_id', user.id).order('date', { ascending: false }).limit(6),
    ]);

    const patient = profileRes.error ? null : profileRes.data;
    const medications = medsRes.error ? [] : medsRes.data;
    const vitalsRaw = vitalsRes.error ? [] : vitalsRes.data;
    const doseLogs = doseLogsRes.error ? [] : doseLogsRes.data;
    const catalog = catalogRes.error ? [] : catalogRes.data;
    const adherenceHistory = adherenceRes.error ? [] : adherenceRes.data;

    const doseLogMap = {};
    for (const log of doseLogs) {
      doseLogMap[String(log.medication_id)] = log;
    }

    const hydratedMeds = medications.map((med) => {
      const entry = doseLogMap[String(med.id)];
      return {
        ...med,
        status: entry?.status === 'taken' ? 'taken' : 'pending',
        lastTakenAt: entry?.taken_at || null,
      };
    });

    const vitals = vitalsRaw.map((v) => ({
      ...v,
      sugarValue: v.sugar_value ?? v.sugarValue,
      heartRate: v.heart_rate ?? v.heartRate,
      recordedAt: v.recorded_at ?? v.recordedAt,
    }));

    const latestVital = vitals.length > 0 ? vitals[vitals.length - 1] : null;

    const interactions = evaluateInteractions(hydratedMeds);

    return NextResponse.json({
      authenticated: true,
      todayKey,
      patient,
      medications: hydratedMeds,
      vitals,
      adherenceHistory: adherenceHistory.length > 0 ? adherenceHistory : computeAdherenceHistory({ medications: hydratedMeds }),
      interactions,
      profiles: patient ? [patient] : [],
      catalog,
      samplePrescriptions: SAMPLE_PRESCRIPTIONS,
      latestVital,
    });
  } catch (err) {
    console.error('GET /api/dashboard error:', err);
    return NextResponse.json({ error: 'Failed to load dashboard' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const { supabase, user } = await getAuthContext(request);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();

    if (body.patient) {
      const { pin, pinHash, ...safeUpdates } = body.patient;
      const updateData = {
        ...safeUpdates,
        age: safeUpdates.age !== undefined ? Number(safeUpdates.age) : undefined,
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
        patient: data,
        profiles: [data],
      });
    }

    if (body.action === 'new_day') {
      const todayKey = localTodayKey();

      const { data: todaysLogs } = await supabase
        .from('dose_logs')
        .select('medication_id, status')
        .eq('user_id', user.id)
        .eq('log_date', todayKey);

      const taken = (todaysLogs || []).filter((l) => l.status === 'taken').length;

      const { data: meds } = await supabase
        .from('medications')
        .select('id')
        .eq('user_id', user.id);
      const total = Math.max(1, (meds || []).length);
      const rate = Math.min(100, Math.round((taken / total) * 100));

      const d = new Date();
      await supabase.from('adherence_history').insert({
        user_id: user.id,
        day: d.toLocaleDateString('en-US', { weekday: 'short' }),
        date: todayKey,
        rate,
        taken,
        total,
      });

      await supabase.from('dose_logs').delete().eq('user_id', user.id).eq('log_date', todayKey);

      return NextResponse.json({
        success: true,
        archived: true,
        message: 'Today archived to weekly adherence and doses reset.',
      });
    }

    if (body.action === 'reset_demo') {
      await supabase.from('dose_logs').delete().eq('user_id', user.id);
      await supabase.from('adherence_history').delete().eq('user_id', user.id);
      return NextResponse.json({
        success: true,
        reset: true,
        message: 'Clinical sample dataset restored.',
      });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (err) {
    console.error('PATCH /api/dashboard error:', err);
    return NextResponse.json({ error: 'Failed to update dashboard' }, { status: 500 });
  }
}
