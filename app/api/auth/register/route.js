import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/app/lib/supabase/server';

export async function POST(request) {
  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const age = parseInt(body.age, 10);
    const email = String(body.email || '').trim();
    const password = String(body.password || '').trim();
    const phone = String(body.phone || '').trim();
    const bloodGroup = String(body.bloodGroup || 'O+').trim();
    const allergies = Array.isArray(body.allergies)
      ? body.allergies
      : String(body.allergies || '').split(',').map((s) => s.trim()).filter(Boolean);
    const conditions = Array.isArray(body.conditions)
      ? body.conditions
      : String(body.conditions || '').split(',').map((s) => s.trim()).filter(Boolean);
    const physician = String(body.physician || 'Family Physician').trim();
    const doctorPhone = String(body.doctorPhone || '').trim();
    const emergencyContact = String(body.emergencyContact || 'Family Caregiver').trim();
    const emergencyPhone = String(body.emergencyPhone || body.phone || '').trim();
    const trustedDevice = Boolean(body.trustedDevice);

    if (!name || Number.isNaN(age) || age < 1 || age > 120) {
      return NextResponse.json(
        { error: 'Please enter a valid full name and age.' },
        { status: 400 }
      );
    }

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Please enter your email and password.' },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Password must contain at least 8 characters.' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: name,
        age,
        phone,
        blood_group: bloodGroup,
        allergies,
        conditions,
        physician,
        doctor_phone: doctorPhone,
        emergency_contact: emergencyContact,
        emergency_phone: emergencyPhone,
        trusted_device: trustedDevice,
        role: 'patient',
      },
    });

    if (error) throw error;

    await supabaseAdmin
      .from('profiles')
      .insert({
        id: data.user.id,
        name,
        age,
        phone,
        email,
        blood_group: bloodGroup,
        allergies,
        conditions,
        physician,
        doctor_phone: doctorPhone,
        emergency_contact: emergencyContact,
        emergency_phone: emergencyPhone,
        trusted_device: trustedDevice,
      });

    return NextResponse.json(
      { success: true, user: { id: data.user?.id, email: data.user?.email, name } },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/auth/register error:', err);
    return NextResponse.json({ error: err.message || 'Registration failed.' }, { status: 400 });
  }
}
