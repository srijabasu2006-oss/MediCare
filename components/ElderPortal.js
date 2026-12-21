'use client';

import { useState, useEffect } from 'react';
import { useMedicationAlarm } from '@/components/MedicationAlarmProvider';
import {
  AlertCircle,
  Bell,
  BellOff,
  Check,
  Clock,
  ExternalLink,
  MapPin,
  Mic,
  MicOff,
  PhoneCall,
  Pill,
  ShieldAlert,
  Stethoscope,
  Sun,
  Sunset,
  Moon,
  Sunrise,
  UserCheck,
  Volume2,
  Plus,
} from 'lucide-react';

const PERIOD_META = {
  morning: { label: 'Morning Routine', Icon: Sunrise },
  afternoon: { label: 'Afternoon', Icon: Sun },
  evening: { label: 'Evening', Icon: Sunset },
  night: { label: 'Bedtime', Icon: Moon },
};

function getDoseTimingState(med, nowMinutes) {
  if (med.status === 'taken') {
    return { kind: 'taken', label: med.lastTakenAt ? `Taken at ${med.lastTakenAt}` : 'Taken' };
  }
  const [hStr, mStr] = (med.time24 || '09:00').split(':');
  const targetMins = parseInt(hStr, 10) * 60 + parseInt(mStr || '0', 10);
  const diff = nowMinutes - targetMins;

  if (diff >= -15 && diff <= 30) {
    return { kind: 'due', label: 'Due Now' };
  }
  if (diff > 30) {
    const hrs = Math.floor(diff / 60);
    const mins = diff % 60;
    const span = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
    return { kind: 'overdue', label: `Overdue by ${span}` };
  }
  const until = Math.abs(diff);
  const hrs = Math.floor(until / 60);
  const mins = until % 60;
  return {
    kind: 'upcoming',
    label: hrs > 0 ? `In ${hrs}h ${mins}m` : `In ${mins}m`,
  };
}

export default function ElderPortal({
  t,
  patient,
  medications,
  latestVital,
  interactions,
  isListening,
  voiceReply,
  onStartVoice,
  onQuickPrompt,
  onToggleMedication,
  onUpdateProfile,
}) {
  const { enabled: alarmEnabled, enableAlarms, testAlarm } = useMedicationAlarm();

  const [locationStatus, setLocationStatus] = useState('');
  const [nearbyPlaces, setNearbyPlaces] = useState([]);
  const [editingBloodGroup, setEditingBloodGroup] = useState(false);
  const [bloodGroupInput, setBloodGroupInput] = useState(patient?.blood_group || '');
  const [nowMinutes, setNowMinutes] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });
  const [pharmacySaving, setPharmacySaving] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const totalCount = medications.length;
  const takenCount = medications.filter((m) => m.status === 'taken').length;
  const pendingMeds = medications.filter((m) => m.status !== 'taken');
  const nextMed = pendingMeds[0] || null;
  const adherencePct = totalCount > 0 ? Math.round((takenCount / totalCount) * 100) : 100;

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (adherencePct / 100) * circumference;

  const handleGetLocation = async () => {
    if (!navigator.geolocation) {
      setLocationStatus('GPS location is not supported by this browser.');
      return;
    }
    setLocationStatus('Locating nearby pharmacies and clinics...');
    try {
      const pos = await new Promise((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject)
      );
      const { latitude: lat, longitude: lng } = pos.coords;
      setLocationStatus('Fetching nearby pharmacies from OpenStreetMap...');
      try {
        const res = await fetch(
          `/api/pharmacies?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`
        );
        if (res.ok) {
          const data = await res.json();
          const pharmacies = Array.isArray(data.pharmacies) ? data.pharmacies : [];
          setNearbyPlaces(pharmacies);
          setLocationStatus(
            pharmacies.length > 0
              ? `Found ${pharmacies.length} nearby pharmacies and clinics.`
              : 'No nearby pharmacies found in OpenStreetMap for your location.'
          );
        } else {
          throw new Error('pharmacy lookup failed');
        }
      } catch {
        setLocationStatus('Live pharmacy lookup is unavailable right now. Showing general map links instead.');
        setNearbyPlaces(buildFallbackPlaces(lat, lng));
      }
    } catch {
      setLocationStatus('Location permission declined. Showing general map search links.');
      setNearbyPlaces(buildFallbackPlaces());
    }
  };

  const buildFallbackPlaces = (lat, lng) => {
    const at = lat != null && lng != null ? `@${lat},${lng},14z` : '';
    return [
      {
        title: '24/7 Pharmacies',
        subtitle: 'Prescription refills & OTC',
        url: `https://www.google.com/maps/search/24+hour+pharmacy/${at}`,
        kind: 'link',
      },
      {
        title: 'Local Clinics & Physicians',
        subtitle: 'Primary & geriatric care',
        url: `https://www.google.com/maps/search/doctors+clinic/${at}`,
        kind: 'link',
      },
      {
        title: 'Emergency Hospitals',
        subtitle: 'Urgent medical response',
        url: `https://www.google.com/maps/search/hospital+emergency/${at}`,
        kind: 'link',
      },
    ];
  };

  const handleSavePharmacyReminder = async (place) => {
    setPharmacySaving(place.name);
    try {
      const res = await fetch('/api/pharmacies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: place.name,
          address: place.address || '',
          lat: Number(place.lat),
          lng: Number(place.lng),
          stock_status: place.stock_status || 'unknown',
          reminder_note:
            'Refill reminder saved from MediCare nearby pharmacy locator.',
        }),
      });
      if (res.ok) {
        setLocationStatus(`Reminder saved for ${place.name}.`);
      } else {
        setLocationStatus(`Could not save reminder for ${place.name}.`);
      }
    } catch {
      setLocationStatus(`Could not save reminder for ${place.name}.`);
    } finally {
      setPharmacySaving(null);
    }
  };

  const groupedPeriods = ['morning', 'afternoon', 'evening', 'night']
    .map((key) => ({
      key,
      ...PERIOD_META[key],
      items: medications.filter((m) => (m.period || 'morning') === key),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <main style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      {/* Editorial Greeting + Adherence Ring Hero */}
      <section className="glass-panel glass-panel--strong scroll-reveal elder-hero-grid" style={{ padding: '2rem' }}>
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '0.32rem 0.78rem',
                borderRadius: '999px',
                background: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
                fontSize: '0.78rem',
                fontWeight: 700,
                letterSpacing: '0.03em',
                textTransform: 'uppercase',
              }}
            >
              <UserCheck size={14} />
              {patient?.name || 'Patient'} · Age {patient?.age || 72} · Blood{' '}
              {editingBloodGroup ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="text"
                    value={bloodGroupInput}
                    onChange={(e) => setBloodGroupInput(e.target.value.toUpperCase())}
                    maxLength="3"
                    style={{
                      width: '44px',
                      padding: '2px 6px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-hairline)',
                      background: 'var(--bg-subtle)',
                      color: 'var(--ink-primary)',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                    }}
                  />
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={async () => {
                        if (!bloodGroupInput.trim()) return;
                        await onUpdateProfile({ blood_group: bloodGroupInput.trim().toUpperCase() });
                        setEditingBloodGroup(false);
                      }}
                      style={{
                        padding: '2px 8px',
                        fontSize: '0.75rem',
                      }}
                    >
                    Save
                  </button>
                    <button
                      type="button"
                      className="btn-subtle"
                      onClick={() => {
                        setBloodGroupInput(patient?.blood_group || '');
                        setEditingBloodGroup(false);
                      }}
                      style={{
                        padding: '2px 8px',
                        fontSize: '0.75rem',
                      }}
                    >
                    Cancel
                  </button>
                </div>
              ) : patient?.blood_group ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    textDecoration: 'underline',
                    color: 'var(--accent-primary)',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                  }}
                  onClick={() => {
                    setBloodGroupInput(patient?.blood_group || '');
                    setEditingBloodGroup(true);
                  }}
                >
                  {patient.blood_group} <span style={{ fontSize: '0.65rem' }}>✎</span>
                </span>
              ) : (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    color: 'var(--ink-muted)',
                    fontSize: '0.78rem',
                  }}
                  onClick={() => setEditingBloodGroup(true)}
                >
                  Not specified <span style={{ fontSize: '0.65rem' }}>+</span>
                </span>
              )}
            </span>
            {patient?.allergies?.length > 0 && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '0.32rem 0.78rem',
                  borderRadius: '999px',
                  background: 'var(--accent-warm-soft)',
                  color: 'var(--accent-warm)',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                }}
              >
                Allergy: {patient.allergies.join(', ')}
              </span>
            )}
          </div>

          <h1
            className="font-serif text-glow"
            style={{
              margin: '0 0 0.6rem',
              fontSize: 'clamp(1.85rem, 3.2vw, 2.55rem)',
              fontWeight: 500,
              lineHeight: 1.12,
              letterSpacing: '-0.02em',
              color: 'var(--text-primary)',
            }}
          >
            {t.greeting}
          </h1>

          <p
            style={{
              margin: '0 0 1.4rem',
              fontSize: '1.02rem',
              lineHeight: 1.55,
              color: 'var(--ink-secondary)',
              maxWidth: '54ch',
            }}
          >
            {t.voiceInstruction}
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
            <button
              type="button"
              onClick={onStartVoice}
              className={`btn-primary ${isListening ? 'listening-ring' : ''}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              {isListening ? <MicOff size={19} /> : <Mic size={19} />}
              {isListening ? t.voiceBtnListening : t.voiceBtnTalk}
            </button>

            <button type="button" className="btn-subtle" onClick={() => onQuickPrompt('next')}>
              <Volume2 size={15} />
              {t.nextDoseBtn}
            </button>
            <button type="button" className="btn-subtle" onClick={() => onQuickPrompt('stock')}>
              <AlertCircle size={15} />
              {t.refillCheckBtn}
            </button>
            <button
              type="button"
              className="btn-subtle"
              onClick={enableAlarms}
              style={{
                borderColor: alarmEnabled ? 'var(--accent-primary)' : undefined,
                color: alarmEnabled ? 'var(--accent-primary)' : undefined,
              }}
            >
              {alarmEnabled ? <Bell size={15} /> : <BellOff size={15} />}
              {alarmEnabled ? t.doseAlarmsEnabled : t.enableDoseAlarms}
            </button>
            <button type="button" className="btn-subtle" onClick={testAlarm}>
              <Volume2 size={15} />
              {t.testAlarmNow}
            </button>
          </div>

          {voiceReply && (
            <div
              role="status"
              style={{
                marginTop: '1.15rem',
                padding: '0.85rem 1.05rem',
                borderRadius: '14px',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-hairline)',
                fontSize: '0.94rem',
                color: 'var(--ink-primary)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
              }}
            >
              <Volume2 size={17} style={{ color: 'var(--accent-primary)', flexShrink: 0, marginTop: '2px' }} />
              <span>{voiceReply}</span>
            </div>
          )}
        </div>

        {/* Right Side: Daily Adherence & Next Dose + Emergency Call */}
        <div
          style={{
            background: 'var(--bg-subtle)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '18px',
            padding: '1.35rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.1rem' }}>
            <svg width="92" height="92" viewBox="0 0 92 92" aria-label={`Daily adherence ${adherencePct}%`}>
              <circle cx="46" cy="46" r={radius} fill="none" stroke="var(--border-strong)" strokeWidth="7" />
              <circle
                cx="46"
                cy="46"
                r={radius}
                fill="none"
                stroke="var(--accent-ok)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                transform="rotate(-90 46 46)"
                style={{ transition: 'stroke-dashoffset 450ms ease' }}
              />
              <text
                x="46"
                y="50"
                textAnchor="middle"
                fontSize="16"
                fontWeight="700"
                fill="var(--ink-primary)"
                className="font-mono-num"
              >
                {adherencePct}%
              </text>
            </svg>

            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Today&apos;s Progress
              </div>
              <div className="font-serif" style={{ fontSize: '1.45rem', fontWeight: 500, marginTop: '2px' }}>
                <span className="font-mono-num">{takenCount}</span> of{' '}
                <span className="font-mono-num">{totalCount}</span> doses
              </div>
              {latestVital && (
                <div className="font-mono-num" style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: '4px' }}>
                  Latest BP {latestVital.blood_pressure.replace(' mmHg', '')} · Sugar {latestVital.blood_sugar}
                </div>
              )}
            </div>
          </div>

          {nextMed ? (
            <div
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-hairline)',
                borderRadius: '14px',
                padding: '0.95rem 1rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--accent-warm)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Up Next
                </div>
                <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: '2px' }}>{nextMed.name}</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>{nextMed.schedule}</div>
              </div>
              <button
                type="button"
                className="btn-primary"
                onClick={() => onToggleMedication(nextMed.id)}
                style={{ padding: '0.62rem 1.05rem', fontSize: '0.85rem' }}
              >
                <Check size={16} />
                {t.statusPending}
              </button>
            </div>
          ) : (
            <div
              style={{
                background: 'var(--accent-ok-soft)',
                color: 'var(--accent-ok)',
                borderRadius: '14px',
                padding: '0.9rem 1rem',
                fontWeight: 600,
                fontSize: '0.9rem',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Check size={18} />
              All scheduled doses complete for today.
            </div>
          )}

          {/* One-Tap Family & Doctor Call Buttons */}
          {(patient?.emergency_phone || patient?.doctor_phone) && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.55rem' }}>
              {patient?.emergency_phone && (
                <a
                  href={`tel:${patient.emergency_phone.replace(/\s+/g, '')}`}
                  className="btn-subtle"
                  style={{ textDecoration: 'none', fontSize: '0.8rem' }}
                >
                  <PhoneCall size={14} style={{ color: 'var(--accent-primary)' }} />
                  Call {patient.emergency_contact?.split('(')[0]?.trim() || 'Family'}
                </a>
              )}
              {patient?.doctor_phone && (
                <a
                  href={`tel:${patient.doctor_phone.replace(/\s+/g, '')}`}
                  className="btn-subtle"
                  style={{ textDecoration: 'none', fontSize: '0.8rem' }}
                >
                  <Stethoscope size={14} style={{ color: 'var(--accent-warm)' }} />
                  Call Doctor
                </a>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Clinical Advisory Strip if Interactions exist */}
      {interactions.length > 0 && (
        <div
          className="glass-panel"
          style={{
            padding: '1rem 1.35rem',
            borderColor: 'var(--accent-warm)',
            background: 'var(--accent-warm-soft)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
          }}
        >
          <ShieldAlert size={20} style={{ color: 'var(--accent-warm)', flexShrink: 0, marginTop: '2px' }} />
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--ink-primary)' }}>
              Caregiver Clinical Notice: {interactions[0].title}
            </div>
            <div style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: '2px' }}>
              {interactions[0].recommendation}
            </div>
          </div>
        </div>
      )}

      {/* Time-of-day Medication Schedule */}
      <section className="glass-panel scroll-reveal" style={{ padding: '1.75rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            flexWrap: 'wrap',
            gap: '0.75rem',
            marginBottom: '1.5rem',
          }}
        >
          <h2 className="font-serif" style={{ margin: 0, fontSize: '1.6rem', fontWeight: 500 }}>
            {t.todaysMeds}
          </h2>
          <span className="font-mono-num" style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
            {pendingMeds.length} pending · {takenCount} taken
          </span>
        </div>

        {medications.length === 0 ? (
          <p style={{ color: 'var(--ink-secondary)', margin: 0 }}>{t.noMedsElder}</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {groupedPeriods.map(({ key, label, Icon, items }) => (
              <div key={key}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: 'var(--ink-muted)',
                    marginBottom: '0.75rem',
                  }}
                >
                  <Icon size={15} />
                  {label}
                </div>

                <div style={{ display: 'grid', gap: '0.85rem' }}>
                  {items.map((med) => {
                    const isTaken = med.status === 'taken';
                    const timing = getDoseTimingState(med, nowMinutes);
                    const badgeStyle =
                      timing.kind === 'due'
                        ? { bg: 'var(--accent-warm-soft)', color: 'var(--accent-warm)' }
                        : timing.kind === 'overdue'
                        ? { bg: 'var(--accent-danger-soft)', color: 'var(--accent-danger)' }
                        : timing.kind === 'taken'
                        ? { bg: 'var(--accent-ok-soft)', color: 'var(--accent-ok)' }
                        : { bg: 'var(--bg-subtle)', color: 'var(--ink-secondary)' };

                    return (
                      <div
                        key={med.id}
                        style={{
                          background: 'var(--bg-subtle)',
                          border: `1px solid ${
                            timing.kind === 'due'
                              ? 'var(--accent-warm)'
                              : isTaken
                              ? 'var(--border-hairline)'
                              : 'var(--border-strong)'
                          }`,
                          borderRadius: '16px',
                          padding: '1.15rem 1.3rem',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '1rem',
                          opacity: isTaken ? 0.85 : 1,
                        }}
                      >
                        <div style={{ minWidth: '240px', flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                            <span
                              style={{
                                fontSize: '1.18rem',
                                fontWeight: 700,
                                textDecoration: isTaken ? 'line-through' : 'none',
                                color: 'var(--ink-primary)',
                              }}
                            >
                              {med.name}
                            </span>
                            <span
                              className="font-mono-num"
                              style={{
                                fontSize: '0.73rem',
                                fontWeight: 700,
                                padding: '0.2rem 0.58rem',
                                borderRadius: '999px',
                                background: badgeStyle.bg,
                                color: badgeStyle.color,
                              }}
                            >
                              {timing.label}
                            </span>
                            {med.stock <= 5 && (
                              <span
                                style={{
                                  fontSize: '0.73rem',
                                  fontWeight: 700,
                                  padding: '0.2rem 0.58rem',
                                  borderRadius: '999px',
                                  background: 'var(--accent-warm-soft)',
                                  color: 'var(--accent-warm)',
                                }}
                              >
                                Refill Soon ({med.stock} left)
                              </span>
                            )}
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '14px',
                              flexWrap: 'wrap',
                              marginTop: '0.4rem',
                              fontSize: '0.9rem',
                              color: 'var(--ink-secondary)',
                            }}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                              <Clock size={14} />
                              {med.schedule}
                            </span>
                            {med.ndc && (
                              <span className="font-mono-num" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                                FDA NDC {med.ndc}
                              </span>
                            )}
                          </div>

                          {med.instructions && (
                            <p style={{ margin: '0.45rem 0 0', fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
                              {med.instructions}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => onToggleMedication(med.id)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '8px',
                          }}
                        >
                          <Check size={17} />
                          {isTaken ? t.statusTaken : t.statusPending}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Nearby Pharmacies & Clinics */}
      <section className="glass-panel scroll-reveal" style={{ padding: '1.6rem 1.75rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div>
              <h3 className="font-serif" style={{ margin: 0, fontSize: '1.35rem', fontWeight: 500 }}>
                {t.localCare}
              </h3>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
              {locationStatus || 'Quickly open verified nearby pharmacies, clinics, and hospitals on Google Maps.'}
            </p>
          </div>
          <button type="button" className="btn-primary" onClick={handleGetLocation}>
            <MapPin size={17} />
            {t.findNearbyBtn}
          </button>
        </div>

        {nearbyPlaces.length > 0 && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '0.85rem',
              marginTop: '1.25rem',
            }}
          >
            {nearbyPlaces.map((place) => (
              <div
                key={place.title || place.name}
                style={{
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-hairline)',
                  borderRadius: '14px',
                  padding: '1rem 1.1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                    {place.title || place.name}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                    {place.subtitle || ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  {place.url ? (
                    <a
                      href={place.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-subtle"
                      style={{ textDecoration: 'none', fontSize: '0.78rem', padding: '0.45rem 0.72rem' }}
                    >
                      <ExternalLink size={13} />
                      Open Maps
                    </a>
                  ) : null}
                  {place.lat != null && place.lng != null && (
                    <button
                      type="button"
                      className="btn-subtle"
                      disabled={pharmacySaving === place.name}
                      onClick={() => handleSavePharmacyReminder(place)}
                      style={{ fontSize: '0.78rem', padding: '0.45rem 0.72rem' }}
                    >
                      {pharmacySaving === place.name ? 'Saving...' : (<> <Plus size={13} /> Save Reminder</>)}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
