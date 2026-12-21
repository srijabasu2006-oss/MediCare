import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Fetches official FDA Structured Product Labeling (warnings, indications, dosage)
 * directly from https://api.fda.gov/drug/label.json for a given NDC or generic name.
 */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const ndc = (searchParams.get('ndc') || '').trim();
  const name = (searchParams.get('name') || '').trim();

  if (!ndc && !name) {
    return NextResponse.json({ error: 'Provide ndc or name parameter.' }, { status: 400 });
  }

  const queries = [];
  if (ndc) queries.push(`openfda.product_ndc:"${ndc}"`);
  if (name) {
    const cleanName = name.replace(/[^a-zA-Z0-9\s-]/g, '').trim();
    if (cleanName) {
      queries.push(`openfda.generic_name:"${cleanName}"`);
      queries.push(`openfda.brand_name:"${cleanName}"`);
    }
  }

  for (const q of queries) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const url = `https://api.fda.gov/drug/label.json?search=${encodeURIComponent(q)}&limit=1`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) continue;

      const data = await res.json();
      const label = data.results?.[0];
      if (!label) continue;

      const pickFirst = (arr) => (Array.isArray(arr) && arr[0] ? arr[0].slice(0, 750) : null);
      return NextResponse.json({
        found: true,
        source: 'U.S. FDA OpenFDA Drug Label API',
        brand: label.openfda?.brand_name?.[0] || name,
        generic: label.openfda?.generic_name?.[0] || '',
        indications: pickFirst(label.indications_and_usage) || pickFirst(label.purpose),
        warnings:
          pickFirst(label.boxed_warning) ||
          pickFirst(label.warnings_and_cautions) ||
          pickFirst(label.warnings),
        dosage: pickFirst(label.dosage_and_administration),
        interactions: pickFirst(label.drug_interactions),
      });
    } catch {
      // try next query or offline fallback
    }
  }

  return NextResponse.json({
    found: false,
    message: 'Official FDA label monograph unavailable offline or no matching SPL record found for this NDC.',
  });
}
