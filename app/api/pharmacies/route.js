import { NextResponse } from 'next/server';
import { getAuthContext } from '@/app/lib/requestAuth';

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

function buildOverpassQuery(lat, lng, radiusMeters = 2500) {
  return `
    [out:json][timeout:20];
    (
      node[amenity=pharmacy](around:${radiusMeters},${lat},${lng});
      way[amenity=pharmacy](around:${radiusMeters},${lat},${lng});
      node[amenity=clinic](around:${radiusMeters},${lat},${lng});
      way[amenity=clinic](around:${radiusMeters},${lat},${lng});
      node[amenity=hospital](around:${radiusMeters},${lat},${lng});
      way[amenity=hospital](around:${radiusMeters},${lat},${lng});
    );
    out center tags tags;
  `;
}

function normalizeElement(el) {
  const tags = el.tags || {};
  const lat = el.lat != null ? el.lat : el.center?.lat;
  const lng = el.lon != null ? el.lon : el.center?.lon;
  const name =
    tags.name ||
    tags.brand ||
    (tags.amenity === 'pharmacy' ? 'Pharmacy' : tags.amenity === 'clinic' ? 'Clinic' : 'Medical Center');
  return {
    name: name || 'Unnamed Pharmacy',
    address: tags['addr:street'] || tags['addr:full'] || tags.location || '',
    lat: Number(lat),
    lng: Number(lng),
    amenity: tags.amenity || 'pharmacy',
    stock_status: 'unknown',
  };
}

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const lat = searchParams.get('lat');
    const lng = searchParams.get('lng');

    if (!lat || !lng) {
      return NextResponse.json({ error: 'lat and lng query parameters are required.' }, { status: 400 });
    }

    const latF = parseFloat(lat);
    const lngF = parseFloat(lng);
    if (!Number.isFinite(latF) || !Number.isFinite(lngF)) {
      return NextResponse.json({ error: 'Invalid lat or lng value.' }, { status: 400 });
    }

    const query = buildOverpassQuery(latF, lngF);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);

    let pharmacies = [];
    try {
      const res = await fetch(OVERPASS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: query }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        const seen = new Set();
        pharmacies = (data.elements || [])
          .map((el) => normalizeElement(el))
          .filter((p) => {
            if (!p.lat || !p.lng) return false;
            const key = `${p.lat.toFixed(4)}|${p.lng.toFixed(4)}|${p.name}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          })
          .slice(0, 20);
      } else {
        throw new Error('Overpass API returned non-ok');
      }
    } catch (overpassErr) {
      console.warn('Overpass lookup failed:', overpassErr.message);
      clearTimeout(timer);
    }

    return NextResponse.json({ pharmacies, count: pharmacies.length });
  } catch (err) {
    console.error('GET /api/pharmacies error:', err);
    return NextResponse.json({ error: 'Pharmacy lookup failed.', pharmacies: [], count: 0 }, { status: 500 });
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
    const address = String(body.address || '').trim();
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    const stock_status = String(body.stock_status || 'unknown').trim();
    const reminder_note = String(body.reminder_note || '').trim();

    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json({ error: 'name, lat, and lng are required.' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('pharmacy_reminders')
      .insert({
        user_id: user.id,
        name,
        address: address || null,
        lat,
        lng,
        stock_status: stock_status || 'unknown',
        refill_reminder: true,
        reminder_note: reminder_note || null,
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, reminder: data }, { status: 201 });
  } catch (err) {
    console.error('POST /api/pharmacies error:', err);
    return NextResponse.json({ error: 'Failed to save pharmacy reminder.' }, { status: 500 });
  }
}
