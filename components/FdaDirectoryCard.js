'use client';

import { useState, useEffect, useCallback } from 'react';
import { BookOpen, Database, Plus, Search, ShieldCheck, X } from 'lucide-react';

/**
 * Interactive browser for the real U.S. FDA OpenFDA NDC medication dataset
 * stored in data/openfda-drugs.json, with live api.fda.gov drug label lookup.
 */
export default function FdaDirectoryCard({ onSelectForSchedule, onScreenSafety }) {
  const [query, setQuery] = useState('');
  const [useLive, setUseLive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState({ totalDatasetCount: 149, matchedCount: 0 });
  const [results, setResults] = useState([]);
  const [labelInfo, setLabelInfo] = useState(null);
  const [labelLoading, setLabelLoading] = useState(false);

  const fetchFda = useCallback(async (searchText, liveFlag) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q: searchText,
        limit: '8',
        live: liveFlag ? 'true' : 'false',
      });
      const res = await fetch(`/api/fda-drugs?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setResults(data.results || []);
        setMeta({
          totalDatasetCount: data.totalDatasetCount || 0,
          matchedCount: data.matchedCount || 0,
        });
      }
    } catch (err) {
      console.error('OpenFDA directory lookup failed:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchFda(query, useLive);
    }, 240);
    return () => clearTimeout(timer);
  }, [query, useLive, fetchFda]);

  const handleFetchLabel = async (drug) => {
    setLabelLoading(true);
    setLabelInfo({ brand: drug.brand_name, ndc: drug.ndc, loading: true });
    try {
      const params = new URLSearchParams({
        ndc: drug.ndc || '',
        name: drug.generic_name || drug.brand_name || '',
      });
      const res = await fetch(`/api/fda-label?${params.toString()}`);
      const data = await res.json();
      setLabelInfo({ ...data, ndc: drug.ndc, brand: data.brand || drug.brand_name });
    } catch {
      setLabelInfo({
        found: false,
        brand: drug.brand_name,
        message: 'Could not reach OpenFDA Drug Label API.',
      });
    } finally {
      setLabelLoading(false);
    }
  };

  return (
    <section className="glass-panel scroll-reveal no-print" style={{ padding: '1.5rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '0.45rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Database size={20} style={{ color: 'var(--accent-primary)' }} />
          <h2 className="font-serif" style={{ margin: 0, fontSize: '1.45rem', fontWeight: 500 }}>
            OpenFDA Drug Reference Directory
          </h2>
        </div>

        <span
          className="font-mono-num"
          style={{
            fontSize: '0.75rem',
            fontWeight: 700,
            padding: '0.24rem 0.65rem',
            borderRadius: '999px',
            background: 'var(--accent-primary-soft)',
            color: 'var(--accent-primary)',
          }}
        >
          {meta.totalDatasetCount} Local + Live FDA Records
        </span>
      </div>

      <p style={{ margin: '0 0 1rem', fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
        Look up any prescription or OTC medicine to inspect official FDA warnings, active ingredients, and add it directly to your grandparent&apos;s schedule.
      </p>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1rem' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--ink-muted)',
            }}
          />
          <input
            type="search"
            className="field-input"
            placeholder="Search any medicine, NDC code, or class..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ paddingLeft: '2.35rem' }}
          />
        </div>

        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.82rem',
            fontWeight: 600,
            color: 'var(--ink-secondary)',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={useLive}
            onChange={(e) => setUseLive(e.target.checked)}
            style={{ accentColor: 'var(--accent-primary)' }}
          />
          Live api.fda.gov search
        </label>
      </div>

      {labelInfo && (
        <div
          style={{
            marginBottom: '1rem',
            padding: '1rem 1.15rem',
            borderRadius: '14px',
            background: 'var(--bg-subtle)',
            border: '1px solid var(--accent-primary)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
            <strong style={{ fontSize: '0.95rem' }}>
              Official FDA Label: {labelInfo.brand} {labelInfo.ndc ? `(NDC ${labelInfo.ndc})` : ''}
            </strong>
            <button
              type="button"
              onClick={() => setLabelInfo(null)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--ink-secondary)',
                cursor: 'pointer',
              }}
              aria-label="Close FDA label details"
            >
              <X size={16} />
            </button>
          </div>
          {labelLoading ? (
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>Loading FDA Structured Product Labeling...</div>
          ) : labelInfo.found ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
              {labelInfo.indications && (
                <div>
                  <strong style={{ color: 'var(--ink-primary)' }}>Indications:</strong> {labelInfo.indications}
                </div>
              )}
              {labelInfo.warnings && (
                <div>
                  <strong style={{ color: 'var(--accent-warm)' }}>Warnings &amp; Cautions:</strong> {labelInfo.warnings}
                </div>
              )}
              {labelInfo.dosage && (
                <div>
                  <strong style={{ color: 'var(--ink-primary)' }}>Dosage:</strong> {labelInfo.dosage}
                </div>
              )}
            </div>
          ) : (
            <div style={{ fontSize: '0.83rem', color: 'var(--ink-muted)' }}>{labelInfo.message}</div>
          )}
        </div>
      )}

      {loading ? (
        <div style={{ padding: '1rem 0', fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
          Searching OpenFDA dataset...
        </div>
      ) : results.length === 0 ? (
        <div style={{ padding: '1rem 0', fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
          No matching OpenFDA records found.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {results.map((drug) => {
            const labelName =
              drug.brand_name && drug.brand_name.toLowerCase() !== drug.generic_name?.toLowerCase()
                ? `${drug.brand_name} (${drug.generic_name})`
                : drug.generic_name || drug.brand_name;
            const medDisplayName = drug.displayStrength
              ? `${drug.brand_name} ${drug.displayStrength.replace(/\/1/g, '')}`
              : drug.brand_name;

            return (
              <div
                key={drug.ndc}
                style={{
                  background: 'var(--bg-surface-strong)',
                  border: '1px solid var(--border-hairline)',
                  borderRadius: '13px',
                  padding: '0.85rem 1rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                }}
              >
                <div style={{ flex: 1, minWidth: '220px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.94rem' }}>{labelName}</span>
                    <span
                      className="font-mono-num"
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        padding: '0.15rem 0.48rem',
                        borderRadius: '6px',
                        background: 'var(--bg-subtle)',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      NDC {drug.ndc}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: '3px' }}>
                    {drug.displayClass} · {drug.dosage_form} · {drug.labeler_name}
                  </div>
                  {drug.active_ingredients?.length > 0 && (
                    <div className="font-mono-num" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '3px' }}>
                      {drug.active_ingredients
                        .slice(0, 3)
                        .map((a) => `${a.name} (${a.strength})`)
                        .join(' · ')}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-subtle"
                    style={{ fontSize: '0.78rem', padding: '0.45rem 0.72rem' }}
                    onClick={() => handleFetchLabel(drug)}
                  >
                    <BookOpen size={13} />
                    FDA Label
                  </button>
                  <button
                    type="button"
                    className="btn-subtle"
                    style={{ fontSize: '0.78rem', padding: '0.45rem 0.72rem' }}
                    onClick={() => onScreenSafety(drug.generic_name || drug.brand_name)}
                  >
                    <ShieldCheck size={13} />
                    Safety
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ fontSize: '0.78rem', padding: '0.45rem 0.8rem' }}
                    onClick={() =>
                      onSelectForSchedule({
                        name: medDisplayName,
                        category: drug.displayClass,
                        ndc: drug.ndc,
                        manufacturer: drug.labeler_name,
                      })
                    }
                  >
                    <Plus size={13} />
                    Use in Form
                  </button>
                </div>
              </div>
            );
          })}
          <div className="font-mono-num" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
            Showing {results.length} of {meta.matchedCount} matching OpenFDA entries.
          </div>
        </div>
      )}
    </section>
  );
}
