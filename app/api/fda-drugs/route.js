import fs from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const FDA_PATH = path.join(process.cwd(), 'data', 'openfda-drugs.json');

function loadFdaDataset() {
  try {
    const raw = fs.readFileSync(FDA_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to read OpenFDA dataset:', err);
    return { source: 'OpenFDA', count: 0, results: [] };
  }
}

function formatStrength(item) {
  if (!Array.isArray(item.active_ingredients) || item.active_ingredients.length === 0) {
    return '';
  }
  return item.active_ingredients
    .slice(0, 2)
    .map((ing) => ing.strength || '')
    .filter(Boolean)
    .join(' / ');
}

function formatPharmClass(item) {
  if (!Array.isArray(item.pharm_class) || item.pharm_class.length === 0) {
    return item.dosage_form || 'FDA Registered Drug';
  }
  return item.pharm_class[0].replace(/\s*\[.*?\]/g, '');
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') || '').trim().toLowerCase();
  const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '18', 10)));
  const useLive = searchParams.get('live') === 'true';

  const dataset = loadFdaDataset();
  let matches = dataset.results || [];

  if (q) {
    matches = matches.filter((item) => {
      const hay = [
        item.ndc,
        item.brand_name,
        item.generic_name,
        item.labeler_name,
        item.dosage_form,
        ...(item.pharm_class || []),
        ...(item.active_ingredients || []).map((a) => `${a.name} ${a.strength}`),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  // Optional live fallback to api.fda.gov if query has few local matches
  if (useLive && q && matches.length < 3) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const encoded = encodeURIComponent(`(generic_name:"${q}" OR brand_name:"${q}") AND finished:true`);
      const res = await fetch(`https://api.fda.gov/drug/ndc.json?search=${encoded}&limit=8`, {
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const liveJson = await res.json();
        const existingNdc = new Set(matches.map((m) => m.ndc));
        for (const item of liveJson.results || []) {
          if (item.product_ndc && !existingNdc.has(item.product_ndc)) {
            matches.push({
              ndc: item.product_ndc,
              brand_name: item.brand_name || item.generic_name || 'Unknown',
              generic_name: item.generic_name || '',
              dosage_form: item.dosage_form || '',
              route: item.route || [],
              active_ingredients: item.active_ingredients || [],
              pharm_class: item.pharm_class || [],
              labeler_name: item.labeler_name || '',
              product_type: item.product_type || '',
              rxcui: item.openfda?.rxcui || [],
              live: true,
            });
          }
        }
      }
    } catch {
      // Fall back silently to local dataset when offline
    }
  }

  const formatted = matches.slice(0, limit).map((item) => ({
    ...item,
    displayStrength: formatStrength(item),
    displayClass: formatPharmClass(item),
  }));

  return NextResponse.json({
    source: dataset.source,
    fetched_at: dataset.fetched_at,
    totalDatasetCount: dataset.count || dataset.results?.length || 0,
    matchedCount: matches.length,
    results: formatted,
  });
}
