'use client';

import { useState, useRef } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  Check,
  FileText,
  PackagePlus,
  Pill,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Trash2,
  UserCheck,
} from 'lucide-react';
import VitalsChart from './VitalsChart';
import FdaDirectoryCard from './FdaDirectoryCard';

export default function CaregiverPortal({
  t,
  patient,
  medications,
  vitals,
  interactions,
  adherenceHistory,
  catalog,
  samplePrescriptions,
  onAddMedication,
  onToggleMedication,
  onRefillMedication,
  onDeleteMedication,
  onAddVital,
  onCheckAgeSafety,
  onScanPrescription,
  onDashboardAction,
  onUpdateProfile,
}) {
  // Add medication form state
  const [medName, setMedName] = useState('');
  const [medDosage, setMedDosage] = useState('');
  const [editingBloodGroup, setEditingBloodGroup] = useState(false);
  const [bloodGroupInput, setBloodGroupInput] = useState(patient?.blood_group || '');
  const [medSchedule, setMedSchedule] = useState('');
  const [medStock, setMedStock] = useState(30);
  const [medInstructions, setMedInstructions] = useState('Take after meal with water');
  const [medCategory, setMedCategory] = useState('');
  const [medNdc, setMedNdc] = useState('');
  const [medManufacturer, setMedManufacturer] = useState('');

  // Vitals form state
  const [bp, setBp] = useState('');
  const [sugar, setSugar] = useState('');
  const [heartRate, setHeartRate] = useState('');
  const [vitalNotes, setVitalNotes] = useState('');

  // Age safety checker state
  const [checkAge, setCheckAge] = useState(String(patient?.age || 72));
  const [checkMed, setCheckMed] = useState('');
  const [ageResult, setAgeResult] = useState(null);

  // Prescription scanner state
  const [isScanning, setIsScanning] = useState(false);
  const [scanFeedback, setScanFeedback] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const fileInputRef = useRef(null);

  // Inventory filters
  const [invFilter, setInvFilter] = useState('all'); // 'all' | 'pending' | 'low'
  const [searchQuery, setSearchQuery] = useState('');

  const totalCount = medications.length;
  const takenCount = medications.filter((m) => m.status === 'taken').length;
  const adherenceRate = totalCount > 0 ? Math.round((takenCount / totalCount) * 100) : 100;
  const lowStockMeds = medications.filter((m) => m.stock <= 5);

  const applyCatalogSelection = (drugName) => {
    setMedName(drugName);
    const match = catalog.find((d) => d.name.toLowerCase() === drugName.toLowerCase());
    if (match) {
      setMedSchedule(match.defaultSchedule);
      setMedInstructions(match.defaultInstructions);
      setMedCategory(match.category);
    }
  };

  const handleMedSubmit = async (e) => {
    e.preventDefault();
    if (!medName.trim() || !medSchedule.trim()) return;
    await onAddMedication({
      name: medName.trim(),
      dosage: medDosage.trim() || undefined,
      schedule: medSchedule.trim(),
      stock: parseInt(medStock, 10) || 30,
      instructions: medInstructions.trim(),
      category: medCategory || undefined,
      ndc: medNdc || undefined,
      manufacturer: medManufacturer || undefined,
    });
    setMedName('');
    setMedDosage('');
    setMedSchedule('');
    setMedStock(30);
    setMedCategory('');
    setMedNdc('');
    setMedManufacturer('');
  };

  const handleVitalSubmit = async (e) => {
    e.preventDefault();
    if (!bp.trim() && !sugar.trim() && !vitalNotes.trim()) return;
    await onAddVital({
      blood_pressure: bp.trim(),
      blood_sugar: sugar.trim(),
      heartRate: heartRate ? parseInt(heartRate, 10) : undefined,
      notes: vitalNotes.trim(),
    });
    setBp('');
    setSugar('');
    setHeartRate('');
    setVitalNotes('');
  };

  const handleAgeSubmit = async (e) => {
    e.preventDefault();
    if (!checkAge || !checkMed.trim()) return;
    const res = await onCheckAgeSafety(checkMed.trim(), parseInt(checkAge, 10));
    setAgeResult(res);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }

    setIsScanning(true);
    setScanFeedback(null);
    const formData = new FormData();
    formData.append('file', file);

    const result = await onScanPrescription({ formData });
    setIsScanning(false);
    if (result?.extracted) {
      setMedName(result.extracted.name || '');
      setMedSchedule(result.extracted.schedule || '');
      setMedStock(result.extracted.stock || 30);
      setMedInstructions(result.extracted.instructions || '');
      setMedCategory(result.extracted.category || '');
      setScanFeedback({ ok: true, message: result.note });
    } else {
      setScanFeedback({ ok: false, message: result?.error || 'Could not parse file.' });
    }
  };

  const handleSampleScan = async (sampleId) => {
    setPreviewUrl(null);
    setIsScanning(true);
    const result = await onScanPrescription({ json: { sampleId } });
    setIsScanning(false);
    if (result?.extracted) {
      setMedName(result.extracted.name || '');
      setMedSchedule(result.extracted.schedule || '');
      setMedStock(result.extracted.stock || 30);
      setMedInstructions(result.extracted.instructions || '');
      setMedCategory(result.extracted.category || '');
      setScanFeedback({ ok: true, message: result.note });
    }
  };

  const filteredMeds = medications.filter((m) => {
    const matchesSearch =
      !searchQuery.trim() ||
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.category || '').toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;
    if (invFilter === 'pending') return m.status !== 'taken';
    if (invFilter === 'low') return m.stock <= 5;
    return true;
  });

  const severityStyles = (severity) => {
    if (severity === 'critical') {
      return {
        bg: 'var(--accent-danger-soft)',
        border: 'var(--accent-danger)',
        color: 'var(--accent-danger)',
        label: 'Critical',
      };
    }
    if (severity === 'moderate') {
      return {
        bg: 'var(--accent-warm-soft)',
        border: 'var(--accent-warm)',
        color: 'var(--accent-warm)',
        label: 'Monitor',
      };
    }
    return {
      bg: 'var(--accent-primary-soft)',
      border: 'var(--accent-primary)',
      color: 'var(--accent-primary)',
      label: 'Timing Note',
    };
  };

  return (
    <main style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Patient Clinical Header Bar */}
      <section
        className="glass-panel glass-panel--strong"
        style={{
          padding: '1.25rem 1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 className="font-serif text-glow" style={{ margin: 0, fontSize: '1.55rem', fontWeight: 500, color: 'var(--text-primary)' }}>
              {patient?.name || 'Patient Profile'}
            </h1>
            <span className="font-mono-num" style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
              Age {patient?.age} · Blood {patient?.blood_group || 'Not specified'}
            </span>
          </div>
          <div style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)', marginTop: '4px' }}>
            Attending: {patient?.physician} · Emergency: {patient?.emergency_contact}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '0.6rem' }}>
            {(patient?.conditions || []).map((cond) => (
              <span
                key={cond}
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  padding: '0.22rem 0.62rem',
                  borderRadius: '999px',
                  background: 'var(--bg-subtle)',
                  color: 'var(--ink-secondary)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                {cond}
              </span>
            ))}
          </div>
        </div>

        <div className="no-print" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-subtle"
            onClick={() => onDashboardAction('new_day')}
          >
            <RefreshCw size={15} />
            Complete Day & Archive
          </button>
          <button
            type="button"
            className="btn-subtle"
            onClick={() => onDashboardAction('reset_demo')}
          >
            <RotateCcw size={15} />
            Reset Clinical Dataset
          </button>
        </div>
      </section>

      {/* KPI Summary Strip */}
      <section className="kpi-grid">
        <div className="glass-panel" style={{ padding: '1.15rem 1.25rem' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink-secondary)', letterSpacing: '0.01em' }}>
            Today&apos;s Adherence
          </div>
          <div className="font-serif font-mono-num stat-value kpi-value" style={{ fontSize: '2rem', fontWeight: 500, marginTop: '0.35rem' }}>
            {adherenceRate}%
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: '2px' }}>
            {takenCount} of {totalCount} doses logged
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.15rem 1.25rem' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink-secondary)', letterSpacing: '0.01em' }}>
            Active Prescriptions
          </div>
          <div className="font-serif font-mono-num stat-value kpi-value" style={{ fontSize: '2rem', fontWeight: 500, marginTop: '0.35rem' }}>
            {totalCount}
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: '2px' }}>
            {totalCount - takenCount} doses still pending today
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.15rem 1.25rem' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink-secondary)', letterSpacing: '0.01em' }}>
            Interaction Advisories
          </div>
          <div
            className="font-serif font-mono-num stat-value kpi-value"
            style={{
              fontSize: '2rem',
              fontWeight: 500,
              marginTop: '0.35rem',
            }}
          >
            {interactions.length}
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: '2px' }}>
            {interactions.length === 0 ? 'No conflicts detected' : 'Clinical review active'}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.15rem 1.25rem' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink-secondary)', letterSpacing: '0.01em' }}>
            Refill Threshold
          </div>
          <div
            className="font-serif font-mono-num stat-value kpi-value"
            style={{
              fontSize: '2rem',
              fontWeight: 500,
              marginTop: '0.35rem',
            }}
          >
            {lowStockMeds.length}
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: '2px' }}>
            {lowStockMeds.length > 0 ? `${lowStockMeds[0].name} low` : 'All stocks healthy'}
          </div>
        </div>
      </section>

      {/* Main Bento Grid */}
      <div className="bento-grid">
        {/* LEFT COLUMN: Vitals Chart + Adherence + Inventory */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Vitals & Symptoms Diary */}
          <section className="glass-panel scroll-reveal" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '1rem' }}>
              <Activity size={20} style={{ color: 'var(--accent-primary)' }} />
              <h2 className="font-serif text-glow" style={{ margin: 0, fontSize: '1.45rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                Biometric Vitals & Trend Diary
              </h2>
            </div>

            <VitalsChart vitals={vitals} />

            {/* Weekly Adherence Strip */}
            {adherenceHistory?.length > 0 && (
              <div
                style={{
                  marginTop: '1.25rem',
                  paddingTop: '1rem',
                  borderTop: '1px solid var(--border-hairline)',
                }}
              >
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.6rem' }}>
                  Past 6-Day Medication Adherence
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${adherenceHistory.length}, minmax(0, 1fr))`, gap: '0.5rem' }}>
                  {adherenceHistory.map((item) => (
                    <div
                      key={item.date}
                      style={{
                        background: 'var(--bg-subtle)',
                        borderRadius: '10px',
                        padding: '0.5rem 0.4rem',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{item.day}</div>
                      <div
                        className="font-mono-num"
                        style={{
                          fontSize: '0.86rem',
                          fontWeight: 700,
                          color: item.rate >= 90 ? 'var(--accent-ok)' : 'var(--accent-warm)',
                          marginTop: '2px',
                        }}
                      >
                        {item.rate}%
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Log Vitals Form */}
            <form
              onSubmit={handleVitalSubmit}
              className="no-print"
              style={{
                marginTop: '1.35rem',
                paddingTop: '1.25rem',
                borderTop: '1px solid var(--border-hairline)',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                gap: '0.75rem',
                alignItems: 'end',
              }}
            >
              <div>
                <label className="field-label" htmlFor="vital-bp">Blood Pressure</label>
                <input
                  id="vital-bp"
                  className="field-input"
                  type="text"
                  placeholder="124/78"
                  value={bp}
                  onChange={(e) => setBp(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="vital-sugar">Blood Glucose</label>
                <input
                  id="vital-sugar"
                  className="field-input"
                  type="text"
                  placeholder="104 mg/dL"
                  value={sugar}
                  onChange={(e) => setSugar(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="vital-hr">Pulse (bpm)</label>
                <input
                  id="vital-hr"
                  className="field-input"
                  type="number"
                  placeholder="72"
                  value={heartRate}
                  onChange={(e) => setHeartRate(e.target.value)}
                />
              </div>
              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <input
                  aria-label="Clinical notes or symptoms"
                  className="field-input"
                  style={{ flex: 1, minWidth: '200px' }}
                  type="text"
                  placeholder="Notes / symptoms (e.g. fasting check, mild dizziness)"
                  value={vitalNotes}
                  onChange={(e) => setVitalNotes(e.target.value)}
                />
                <button type="submit" className="btn-primary">
                  <Plus size={16} />
                  Log Reading
                </button>
              </div>
            </form>

            {/* Recent Vitals Entries */}
            {vitals.length > 0 && (
              <div style={{ marginTop: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {vitals
                  .slice(-4)
                  .reverse()
                  .map((v, i) => (
                    <div
                      key={v.id || i}
                      style={{
                        background: 'var(--bg-subtle)',
                        padding: '0.7rem 0.95rem',
                        borderRadius: '11px',
                        fontSize: '0.84rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span className="font-mono-num" style={{ fontWeight: 600 }}>
                        {v.date} · {v.recordedAt || 'Morning'} — BP {v.blood_pressure} · Sugar {v.blood_sugar}
                      </span>
                      <span style={{ color: 'var(--ink-secondary)' }}>{v.notes}</span>
                    </div>
                  ))}
              </div>
            )}
          </section>

          {/* Active Prescriptions & Refill Inventory */}
          <section className="glass-panel scroll-reveal" style={{ padding: '1.5rem' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.8rem',
                marginBottom: '1rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Pill size={20} style={{ color: 'var(--accent-primary)' }} />
                <h2 className="font-serif text-glow" style={{ margin: 0, fontSize: '1.45rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                  {t.allMedsTitle}
                </h2>
              </div>

              <div className="pill-switch no-print">
                <button
                  type="button"
                  data-active={invFilter === 'all'}
                  onClick={() => setInvFilter('all')}
                >
                  All ({medications.length})
                </button>
                <button
                  type="button"
                  data-active={invFilter === 'pending'}
                  onClick={() => setInvFilter('pending')}
                >
                  Pending ({totalCount - takenCount})
                </button>
                <button
                  type="button"
                  data-active={invFilter === 'low'}
                  onClick={() => setInvFilter('low')}
                >
                  Low Stock ({lowStockMeds.length})
                </button>
              </div>
            </div>

            <div className="no-print" style={{ position: 'relative', marginBottom: '1rem' }}>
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
                placeholder="Filter by medication name or drug class..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ paddingLeft: '2.35rem' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {filteredMeds.map((med) => {
                const isLow = med.stock <= 5;
                const isTaken = med.status === 'taken';
                return (
                  <div
                    key={med.id}
                    style={{
                      background: 'var(--bg-subtle)',
                      border: `1px solid ${isLow ? 'var(--accent-warm)' : 'var(--border-hairline)'}`,
                      borderRadius: '14px',
                      padding: '1rem 1.15rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.85rem',
                    }}
                  >
                    <div style={{ minWidth: '210px', flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: '1rem' }}>{med.name}</span>
                        <span
                          className="font-mono-num"
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            padding: '0.18rem 0.52rem',
                            borderRadius: '999px',
                            background: isTaken ? 'var(--accent-ok-soft)' : 'var(--bg-subtle)',
                            color: isTaken ? 'var(--accent-ok)' : 'var(--ink-secondary)',
                          }}
                        >
                          {isTaken ? 'Taken' : 'Pending'}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: '3px' }}>
                        {med.schedule} {med.dosage ? `· ${med.dosage}` : ''}{med.category ? ` · ${med.category}` : ''}
                        {med.ndc ? ` · FDA NDC ${med.ndc}` : ''}
                      </div>
                      <div className="font-mono-num" style={{ fontSize: '0.8rem', marginTop: '4px', color: isLow ? 'var(--accent-danger)' : 'var(--accent-ok)', fontWeight: 600 }}>
                        Stock: {med.stock} pills remaining {isLow ? '— Refill needed' : ''}
                      </div>
                    </div>

                    <div className="no-print" style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-subtle"
                        onClick={() => onToggleMedication(med.id)}
                        title="Toggle dose status"
                      >
                        <Check size={14} />
                        {isTaken ? 'Undo' : 'Mark Taken'}
                      </button>
                      <button
                        type="button"
                        className="btn-subtle"
                        onClick={() => onRefillMedication(med.id, 15)}
                        title="Add 15 pills to stock"
                      >
                        <PackagePlus size={14} />
                        +15
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMedication(med.id)}
                        style={{
                          padding: '0.55rem 0.72rem',
                          borderRadius: '6px',
                          border: '1px solid var(--border-hairline)',
                          background: 'var(--accent-danger-soft)',
                          color: 'var(--accent-danger)',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                        }}
                        aria-label={`Remove ${med.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}

              {filteredMeds.length === 0 && (
                <p style={{ color: 'var(--ink-muted)', margin: '0.5rem 0' }}>
                  No medications match the selected filter.
                </p>
              )}
            </div>
          </section>

          <FdaDirectoryCard
            onSelectForSchedule={(drug) => {
              setMedName(drug.name);
              setMedCategory(drug.category || '');
              setMedNdc(drug.ndc || '');
              setMedManufacturer(drug.manufacturer || '');
              if (!medSchedule) setMedSchedule('Morning (9:00 AM)');
              document.getElementById('add-med-name')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
            onScreenSafety={async (drugName) => {
              setCheckMed(drugName);
              const res = await onCheckAgeSafety(drugName, parseInt(checkAge, 10) || 72);
              setAgeResult(res);
              document.getElementById('safety-med')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
          />
        </div>

        {/* RIGHT COLUMN: Interactions + Age Safety + Scanner + Add Form */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Clinical Interaction Matrix */}
          <section className="glass-panel scroll-reveal" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.85rem' }}>
              <ShieldAlert size={20} style={{ color: 'var(--accent-warm)' }} />
              <h2 className="font-serif text-glow" style={{ margin: 0, fontSize: '1.4rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                Drug Interaction Screening
              </h2>
            </div>

            {interactions.length === 0 ? (
              <div
                style={{
                  padding: '0.95rem 1rem',
                  borderRadius: '12px',
                  background: 'var(--accent-ok-soft)',
                  color: 'var(--accent-ok)',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <ShieldCheck size={18} />
                No adverse drug-drug pairs detected across current {totalCount} active prescriptions.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {interactions.map((item) => {
                  const st = severityStyles(item.severity);
                  return (
                    <div
                      key={item.id}
                      style={{
                        padding: '0.95rem 1rem',
                        borderRadius: '12px',
                        background: st.bg,
                        border: `1px solid ${st.border}`,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.92rem', color: st.color }}>
                          {item.title}
                        </span>
                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: st.color,
                          }}
                        >
                          {st.label}
                        </span>
                      </div>
                      <div className="font-mono-num" style={{ fontSize: '0.78rem', color: 'var(--ink-primary)', marginTop: '4px', fontWeight: 600 }}>
                        {item.drugs.join(' + ')}
                      </div>
                      <p style={{ margin: '0.35rem 0 0.25rem', fontSize: '0.83rem', color: 'var(--ink-secondary)' }}>
                        {item.detail}
                      </p>
                      <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-primary)' }}>
                        <strong>Guidance:</strong> {item.recommendation}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Age Safety & Beers Criteria Checker */}
          <section className="glass-panel scroll-reveal" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.45rem' }}>
              <Stethoscope size={20} style={{ color: 'var(--accent-primary)' }} />
              <h2 className="font-serif text-glow" style={{ margin: 0, fontSize: '1.4rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                Age Safety & Beers Screener
              </h2>
            </div>
            <p style={{ margin: '0 0 1rem', fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
              Screens prescriptions against AGS Beers Criteria (65+) and pediatric contraindications.
            </p>

            <form onSubmit={handleAgeSubmit} style={{ display: 'grid', gridTemplateColumns: '95px 1fr', gap: '0.7rem' }}>
              <div>
                <label className="field-label" htmlFor="safety-age">Age</label>
                <input
                  id="safety-age"
                  type="number"
                  min="0"
                  max="120"
                  className="field-input"
                  value={checkAge}
                  onChange={(e) => setCheckAge(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="safety-med">Medication Name</label>
                <input
                  id="safety-med"
                  list="medicare-drug-catalog"
                  type="text"
                  className="field-input"
                  placeholder="Try Diphenhydramine, Zolpidem, Aspirin..."
                  value={checkMed}
                  onChange={(e) => setCheckMed(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn-primary" style={{ gridColumn: '1 / -1' }}>
                <UserCheck size={16} />
                Run Clinical Age Check
              </button>
            </form>

            {ageResult && (
              <div
                style={{
                  marginTop: '0.95rem',
                  padding: '0.95rem 1rem',
                  borderRadius: '12px',
                  background: ageResult.safe ? 'var(--accent-ok-soft)' : 'var(--accent-danger-soft)',
                  border: `1px solid ${ageResult.safe ? 'var(--accent-ok)' : 'var(--accent-danger)'}`,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    color: ageResult.safe ? 'var(--accent-ok)' : 'var(--accent-danger)',
                  }}
                >
                  {ageResult.safe ? <ShieldCheck size={16} /> : <AlertTriangle size={16} />}
                  {ageResult.category || 'Clinical Verdict'}
                </div>
                <p style={{ margin: '0.35rem 0 0.25rem', fontSize: '0.86rem', fontWeight: 600 }}>
                  {ageResult.warning}
                </p>
                <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--ink-secondary)' }}>
                  {ageResult.recommendation}
                </p>
              </div>
            )}
          </section>

          {/* Prescription Scanner */}
          <section className="glass-panel scroll-reveal no-print" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.45rem' }}>
              <Camera size={20} style={{ color: 'var(--accent-primary)' }} />
              <h2 className="font-serif text-glow" style={{ margin: 0, fontSize: '1.4rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                {t.scanTitle}
              </h2>
            </div>
            <p style={{ margin: '0 0 1rem', fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
              {t.scanDesc}
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.txt,.md,.csv"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />

            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-primary"
                disabled={isScanning}
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera size={16} />
                {isScanning ? t.scanBtnScanning : t.scanBtnDefault}
              </button>
            </div>

            {samplePrescriptions?.length > 0 && (
              <div style={{ marginTop: '0.85rem' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.45rem' }}>
                  Test with Sample Clinical Rx
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {samplePrescriptions.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      className="btn-subtle"
                      style={{ justifyContent: 'flex-start', fontSize: '0.8rem', textAlign: 'left' }}
                      onClick={() => handleSampleScan(sample.id)}
                    >
                      <FileText size={14} style={{ flexShrink: 0 }} />
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {previewUrl && (
              <img
                src={previewUrl}
                alt="Uploaded prescription preview"
                style={{
                  marginTop: '0.9rem',
                  width: '100%',
                  maxHeight: '160px',
                  objectFit: 'cover',
                  borderRadius: '10px',
                  border: '1px solid var(--border-hairline)',
                }}
              />
            )}

            {scanFeedback && (
              <div
                style={{
                  marginTop: '0.85rem',
                  padding: '0.75rem 0.9rem',
                  borderRadius: '10px',
                  background: scanFeedback.ok ? 'var(--accent-ok-soft)' : 'var(--accent-danger-soft)',
                  color: scanFeedback.ok ? 'var(--accent-ok)' : 'var(--accent-danger)',
                  fontSize: '0.83rem',
                  fontWeight: 600,
                }}
              >
                {scanFeedback.message}
              </div>
            )}
          </section>

          {/* Add Medication Form */}
          <section className="glass-panel scroll-reveal no-print" style={{ padding: '1.5rem' }}>
            <h2 className="font-serif text-glow" style={{ margin: '0 0 0.35rem', fontSize: '1.4rem', fontWeight: 500, color: 'var(--text-primary)' }}>
              {t.addTitle}
            </h2>
            <p style={{ margin: '0 0 1rem', fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
              {t.addDesc}
            </p>

            <datalist id="medicare-drug-catalog">
              {catalog.map((d) => (
                <option key={d.name} value={d.name} />
              ))}
            </datalist>

            <form onSubmit={handleMedSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div>
                <label className="field-label" htmlFor="add-med-name">{t.labelName}</label>
                <input
                  id="add-med-name"
                  list="medicare-drug-catalog"
                  type="text"
                  className="field-input"
                  placeholder={t.placeholderName}
                  value={medName}
                  onChange={(e) => applyCatalogSelection(e.target.value)}
                  required
                />
              </div>

              <div>
                  <label className="field-label" htmlFor="add-med-dosage">
                    Dosage / Strength
                  </label>
                  <input
                    id="add-med-dosage"
                    type="text"
                    className="field-input"
                    placeholder="e.g. 40 mg twice daily"
                    value={medDosage}
                    onChange={(e) => setMedDosage(e.target.value)}
                  />
                </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: '0.7rem' }}>
                <div>
                  <label className="field-label" htmlFor="add-med-schedule">{t.labelSchedule}</label>
                  <input
                    id="add-med-schedule"
                    type="text"
                    className="field-input"
                    placeholder={t.placeholderSchedule}
                    value={medSchedule}
                    onChange={(e) => setMedSchedule(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="add-med-stock">{t.labelStock}</label>
                  <input
                    id="add-med-stock"
                    type="number"
                    min="1"
                    className="field-input"
                    value={medStock}
                    onChange={(e) => setMedStock(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="field-label" htmlFor="add-med-inst">{t.labelInstructions}</label>
                <input
                  id="add-med-inst"
                  type="text"
                  className="field-input"
                  value={medInstructions}
                  onChange={(e) => setMedInstructions(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="btn-primary">
                <Plus size={16} />
                {t.saveBtn}
              </button>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}
