'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Globe,
  LogIn,
  LogOut,
  Moon,
  Printer,
  ShieldAlert,
  Sun,
  User,
  Users,
} from 'lucide-react';
import { TRANSLATIONS } from '@/app/lib/translations';
import LivingBackground from '@/components/LivingBackground';
import MediCareLogo from '@/components/MediCareLogo';
import { MedicationAlarmProvider } from '@/components/MedicationAlarmProvider';
import ElderSignIn from '@/components/ElderSignIn';
import ElderPortal from '@/components/ElderPortal';
import CaregiverPortal from '@/components/CaregiverPortal';
import { supabase } from '@/app/lib/supabase';
import { speakInLanguage } from '@/lib/speakText';

export default function Home() {
  const [lang, setLang] = useState('en');
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  const [theme, setTheme] = useState('light');
  const [activePortal, setActivePortal] = useState('elder');

  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [profiles, setProfiles] = useState([]);
  const [patient, setPatient] = useState(null);
  const [medications, setMedications] = useState([]);
  const [vitals, setVitals] = useState([]);
  const [interactions, setInteractions] = useState([]);
  const [adherenceHistory, setAdherenceHistory] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [samplePrescriptions, setSamplePrescriptions] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [isListening, setIsListening] = useState(false);
  const [voiceReply, setVoiceReply] = useState('');
  const recognitionRef = useRef(null);

  const showToast = useCallback((message) => {
    setToast(message);

    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!user) {
      setIsLoading(false);
      setAuthLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/dashboard', {
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${user.access_token || ''}`,
        },
      });

      if (!res.ok) {
        throw new Error('Dashboard load failed');
      }

      const data = await res.json();

      setPatient(data.patient || null);
      setMedications(data.medications || []);
      setVitals(data.vitals || []);
      setInteractions(data.interactions || []);
      setAdherenceHistory(data.adherenceHistory || []);
      setCatalog(data.catalog || []);
      setSamplePrescriptions(data.samplePrescriptions || []);
      setProfiles(data.profiles || []);
    } catch (err) {
      console.error('Failed to load MediCare data:', err);
    } finally {
      setIsLoading(false);
      setAuthLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    setAuthLoading(true);

    async function initSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!error && data.session) {
        setUser({
          id: data.session.user.id,
          email: data.session.user.email,
          access_token: data.session.access_token,
        });
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.session.user.id)
          .single();
        setProfile(profile || null);
      }

      setAuthLoading(false);
    }

    initSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session) {
        setUser({
          id: session.user.id,
          email: session.user.email,
          access_token: session.access_token,
        });
        document.cookie = `sb-access-token=${session.access_token}; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`;
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single();
        setProfile(profile || null);
      } else {
        document.cookie = 'sb-access-token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
        setUser(null);
        setProfile(null);
        setPatient(null);
        setMedications([]);
        setVitals([]);
        setIsLoading(false);
        setAuthLoading(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const speakCompanion = useCallback(
    (text) => {
      setVoiceReply(text);
      speakInLanguage(text, lang);
    },
    [lang]
  );

  const handleQuickPrompt = useCallback(
    (kind) => {
      const pending = medications.filter((m) => m.status !== 'taken');
      const lowStock = medications.filter((m) => m.stock <= 5);

      if (kind === 'stock') {
        if (lowStock.length === 0) {
          speakCompanion(t.speechStockOk);
        } else {
          const list = lowStock
            .map((m) => `${m.name} (${m.stock} left)`)
            .join(', ');

          speakCompanion(t.speechStockLow(list));
        }

        return;
      }

      if (kind === 'summary') {
        const taken = medications.length - pending.length;

        if (pending.length > 0) {
          speakCompanion(
            `${t.speechSummaryTaken(taken, medications.length)} ${t.pendingSpeech(
              1,
              pending[0].name,
              pending[0].schedule
            )}`
          );
        } else {
          speakCompanion(t.speechAllTaken);
        }

        return;
      }

      if (pending.length > 0) {
        speakCompanion(
          t.pendingSpeech(
            pending.length,
            pending[0].name,
            pending[0].schedule
          )
        );
      } else {
        speakCompanion(t.speechAllTaken);
      }
    },
    [medications, speakCompanion, t]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();

    recognition.lang = t.speechLang;
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);

    const triggers = t.voiceTriggers || {
      stock: ['stock', 'refill'],
      summary: ['summary', 'all'],
    };

    recognition.onresult = (event) => {
      const transcript =
        event.results?.[0]?.[0]?.transcript?.toLowerCase() || '';

      const stockHit = (triggers.stock || []).some((word) =>
        transcript.includes(String(word).toLowerCase())
      );
      const summaryHit = (triggers.summary || []).some((word) =>
        transcript.includes(String(word).toLowerCase())
      );

      if (stockHit) {
        handleQuickPrompt('stock');
      } else if (summaryHit) {
        handleQuickPrompt('summary');
      } else {
        handleQuickPrompt('next');
      }
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.stop();
      recognitionRef.current = null;
    };
  }, [t.speechLang, t.voiceTriggers, handleQuickPrompt]);

  const handleStartVoice = () => {
    if (recognitionRef.current) {
      speakCompanion(t.speechIntro);

      try {
        recognitionRef.current.start();
      } catch {
        handleQuickPrompt('next');
      }
    } else {
      handleQuickPrompt('next');
    }
  };

  const handleAuthenticated = async (signedInPatient) => {
    setVoiceReply('');
    await loadDashboard();

    setActivePortal('elder');

    showToast(
      `Signed in as ${signedInPatient?.name || 'Patient'}.`
    );
  };

  const handleLogin = async (email, password) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      showToast('Signed in successfully.');
    } catch (err) {
      showToast(err.message || 'Sign-in failed.');
    }
  };

  const handleSignup = async (email, password, name, age) => {
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name,
            age: age ? parseInt(age, 10) : undefined,
          },
        },
      });

      if (error) throw error;

      showToast('Account created! Please check your email to verify, then sign in.');
    } catch (err) {
      showToast(err.message || 'Registration failed.');
    }
  };

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      showToast('Could not sign out. Please try again.');
      return;
    }

    setUser(null);
    setProfile(null);
    setPatient(null);
    setMedications([]);
    setVitals([]);
    setActivePortal('elder');

    showToast('Signed out successfully.');
  };

  const handleToggleMedication = async (id) => {
    const res = await fetch(`/api/medications/${id}/toggle`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${user?.access_token || ''}`,
      },
    });

    if (res.ok) {
      await loadDashboard();
      speakCompanion(t.speechStatusUpdated);
      showToast('Dose status updated.');
    }
  };

  const handleAddMedication = async (payload) => {
    const res = await fetch('/api/medications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user?.access_token || ''}`,
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      await loadDashboard();
      speakCompanion(t.speechMedSaved);
      showToast(`Added ${payload.name}.`);
    }
  };

  const handleRefillMedication = async (id, refillAmount) => {
    const res = await fetch(`/api/medications/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user?.access_token || ''}`,
      },
      body: JSON.stringify({ refillAmount }),
    });

    if (res.ok) {
      await loadDashboard();
      showToast(`Added +${refillAmount} pills to inventory.`);
    }
  };

  const handleDeleteMedication = async (id) => {
    const res = await fetch(`/api/medications/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${user?.access_token || ''}`,
      },
    });

    if (res.ok) {
      await loadDashboard();
      showToast('Medication removed.');
    }
  };

  const handleAddVital = async (payload) => {
    const res = await fetch('/api/vitals', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user?.access_token || ''}`,
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      await loadDashboard();
      showToast('Vital reading recorded.');
    }
  };

  const handleUpdateProfile = async (updates) => {
    const res = await fetch('/api/dashboard', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user?.access_token || ''}`,
      },
      body: JSON.stringify({ patient: updates }),
    });

    if (res.ok) {
      await loadDashboard();
      showToast('Profile updated.');
    }
  };

  const handleCheckAgeSafety = async (medication_name, age) => {
    const res = await fetch('/api/check-age-safety', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user?.access_token || ''}`,
      },
      body: JSON.stringify({
        medication_name,
        age,
      }),
    });

    return res.json();
  };

  const handleScanPrescription = async ({ formData, json }) => {
    const headers = {
      Authorization: `Bearer ${user?.access_token || ''}`,
    };

    const res = formData
      ? await fetch('/api/scan-prescription', {
          method: 'POST',
          headers,
          body: formData,
        })
      : await fetch('/api/scan-prescription', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...headers,
          },
          body: JSON.stringify(json),
        });

    return res.json();
  };

  const handleDashboardAction = async (action) => {
    const res = await fetch('/api/dashboard', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user?.access_token || ''}`,
      },
      body: JSON.stringify({ action }),
    });

    if (res.ok) {
      await loadDashboard();

      showToast(
        action === 'new_day'
          ? 'Today archived to weekly adherence and doses reset.'
          : 'Clinical sample dataset restored.'
      );
    }
  };

  const latestVital =
    vitals.length > 0 ? vitals[vitals.length - 1] : null;

  const showAuthView = !user;

  // Protected route: redirect to /login if not authenticated
  if (authLoading) {
    return (
      <div
        className="glass-panel"
        style={{
          padding: '3rem',
          textAlign: 'center',
          color: 'var(--ink-secondary)',
        }}
      >
        Authenticating...
      </div>
    );
  }

  if (showAuthView) {
    return (
      <div className="container-main" style={{ paddingTop: '2rem', paddingBottom: '3rem' }}>
        <section
          style={{
            maxWidth: '760px',
            margin: '0 auto 1.5rem',
            textAlign: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '0.75rem' }}>
            <MediCareLogo size={44} />
            <h1
              className="font-serif text-glow"
              style={{
                margin: 0,
                fontSize: 'clamp(1.9rem, 4vw, 2.6rem)',
                fontWeight: 500,
                color: 'var(--text-primary)',
              }}
            >
              MediCare
            </h1>
          </div>
          <p style={{ color: 'var(--ink-secondary)', margin: '0.4rem 0 0' }}>
            Clinical medication reminders &amp; caregiver care
          </p>
        </section>

        <ElderSignIn
          profiles={[]}
          dark={theme === 'dark'}
          onAuthenticated={handleAuthenticated}
          onContinueCaregiver={() => setActivePortal('caregiver')}
        />
      </div>
    );
  }

  return (
    <MedicationAlarmProvider
      medications={medications}
      accessToken={user?.access_token}
      onMarkTaken={loadDashboard}
      speechLang={t.speechLang}
    >
      <LivingBackground theme={theme} />

      <div className="app-shell">
        <header className="topbar no-print">
          <div className="topbar-inner">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <MediCareLogo size={68} />

              <div>
                <div
                  className="font-serif text-glow"
                  style={{
                    fontSize: '1.35rem',
                    fontWeight: 600,
                    lineHeight: 1.05,
                    letterSpacing: '-0.02em',
                    color: 'var(--text-primary)',
                  }}
                >
                  MediCare
                </div>

                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.73rem',
                    fontWeight: 600,
                    color: 'var(--accent-ok)',
                  }}
                >
                  <span
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: 'var(--accent-ok)',
                    }}
                  />
                  {t.online}
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                flexWrap: 'wrap',
              }}
            >
              {user ? (
                <button
                  type="button"
                  className="icon-chip-btn"
                  onClick={handleLogout}
                  title="Sign out"
                >
                  <LogOut size={14} />
                  <span>{profile?.name || 'Patient'} · {t.signOut}</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="icon-chip-btn"
                  onClick={() => setActivePortal('elder')}
                >
                  <LogIn size={14} />
                  <span>Sign In</span>
                </button>
              )}

                <button
                  type="button"
                  className="icon-chip-btn"
                  onClick={() =>
                    setTheme((prev) =>
                      prev === 'light' ? 'dark' : 'light'
                    )
                  }
                aria-label={
                  theme === 'light'
                    ? 'Switch to dark theme'
                    : 'Switch to light theme'
                }
              >
                {theme === 'light' ? (
                  <Moon size={14} />
                ) : (
                  <Sun size={14} />
                )}
                <span>
                  {theme === 'light' ? t.themeDark : t.themeLight}
                </span>
              </button>

              <button
                type="button"
                className="icon-chip-btn"
                onClick={() => window.print()}
              >
                <Printer size={14} />
                <span>{t.printChart}</span>
              </button>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '0.38rem 0.72rem',
                  borderRadius: '999px',
                  border: '1px solid var(--border-hairline)',
                  background: 'var(--bg-surface)',
                }}
              >
                <Globe
                  size={14}
                  style={{ color: 'var(--ink-secondary)' }}
                />

                <select
                  aria-label="Select language"
                  value={lang}
                  onChange={(e) => setLang(e.target.value)}
                  style={{
                    border: '1px solid rgba(45, 212, 191, 0.35)',
                    backgroundColor:
                      theme === 'dark' ? '#0A2E2A' : '#F2FBF9',
                    color: theme === 'dark' ? '#F0FDFA' : '#0A2E2A',
                    colorScheme: theme,
                    padding: '0.22rem 0.4rem',
                    borderRadius: '6px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  <option value="en">English</option>
                  <option value="hi">हिंदी (Hindi)</option>
                  <option value="bn">বাংলা (Bengali)</option>
                  <option value="ta">தமிழ் (Tamil)</option>
                  <option value="ml">മലയാളം (Malayalam)</option>
                  <option value="te">తెలుగు (Telugu)</option>
                </select>
              </label>

              <div
                className="pill-switch"
                role="tablist"
                aria-label="Portal View Switcher"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activePortal === 'elder'}
                  data-active={activePortal === 'elder'}
                  onClick={() => setActivePortal('elder')}
                >
                  <User size={15} />
                  {t.elderView}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activePortal === 'caregiver'}
                  data-active={activePortal === 'caregiver'}
                  onClick={() => setActivePortal('caregiver')}
                >
                  <Users size={15} />
                  {t.caregiverPortal}
                </button>
              </div>
            </div>
          </div>
        </header>

        {!showAuthView &&
          interactions.some((i) => i.severity === 'critical') && (
            <div
              style={{
                background: 'var(--accent-danger-soft)',
                borderBottom: '1px solid var(--accent-danger)',
                color: 'var(--accent-danger)',
                padding: '0.7rem 1.5rem',
                fontSize: '0.88rem',
                fontWeight: 600,
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <ShieldAlert size={17} />

              <span>
                {
                  interactions.find(
                    (i) => i.severity === 'critical'
                  )?.title
                }
                {' — '}
                {interactions
                  .find((i) => i.severity === 'critical')
                  ?.drugs?.join(' + ')}
              </span>
            </div>
          )}

        <div className="container-main">
          {showAuthView && (
            <section className="medicine-hero">
              <video
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
              >
                <source
                  src="/bg/medicine.mp4"
                  type="video/mp4"
                />
              </video>
            </section>
          )}

          {activePortal === 'elder' ? (
            isLoading ? (
              <div
                className="glass-panel"
                style={{
                  padding: '3rem',
                  textAlign: 'center',
                  color: 'var(--ink-secondary)',
                }}
              >
                Loading clinical medication schedule and biometric records...
              </div>
            ) : (
              <ElderPortal
                t={t}
                patient={patient || profile}
                medications={medications}
                latestVital={latestVital}
                interactions={interactions}
                isListening={isListening}
                voiceReply={voiceReply}
                onStartVoice={handleStartVoice}
                onQuickPrompt={handleQuickPrompt}
                onToggleMedication={handleToggleMedication}
                onUpdateProfile={handleUpdateProfile}
              />
            )
          ) : (
            <CaregiverPortal
              t={t}
              patient={patient || profile}
              medications={medications}
              vitals={vitals}
              interactions={interactions}
              adherenceHistory={adherenceHistory}
              catalog={catalog}
              samplePrescriptions={samplePrescriptions}
              onAddMedication={handleAddMedication}
              onToggleMedication={handleToggleMedication}
              onRefillMedication={handleRefillMedication}
              onDeleteMedication={handleDeleteMedication}
              onAddVital={handleAddVital}
              onCheckAgeSafety={handleCheckAgeSafety}
              onScanPrescription={handleScanPrescription}
              onDashboardAction={handleDashboardAction}
              onUpdateProfile={handleUpdateProfile}
            />
          )}
        </div>

        <footer
          style={{
            marginTop: 'auto',
            background: theme === 'dark' ? 'rgba(8, 38, 38, 0.85)' : 'rgba(242, 251, 249, 0.82)',
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
            borderTop: '1px solid rgba(13, 110, 110, 0.35)',
            color: theme === 'dark' ? '#F0FDFA' : '#072A26',
            padding: '3rem 1.5rem 2rem',
          }}
        >
          <div
            style={{
              maxWidth: '1100px',
              margin: '0 auto',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '2rem',
              alignItems: 'start',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.85rem' }}>
                <MediCareLogo size={60} />
                <div style={{ fontSize: '1.15rem', fontWeight: 800, letterSpacing: '0.01em', lineHeight: 1 }}>
                  MediCare
                </div>
              </div>
              <p style={{ fontSize: '1rem', lineHeight: 1.7, maxWidth: '40ch', margin: 0 }}>
                Empowering elders and families across every home with timely, accessible medication care.
              </p>
            </div>

            <div>
              <div
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.12em',
                  marginBottom: '1rem',
                  opacity: 0.8,
                }}
              >
                Medical Safety &amp; Emergency Helplines
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: '0.95rem', lineHeight: 2.2 }}>
                <li>
                  <strong>108</strong> — Emergency Medical Services (ambulance)
                </li>
                <li>
                  <strong>112</strong> — Single Emergency Number (police, fire, medical)
                </li>
                <li>Poison control &amp; nearest emergency hospital</li>
                <li>Non-urgent care: contact your family physician</li>
              </ul>
            </div>
          </div>

          <div
            style={{
              marginTop: '2.5rem',
              borderTop: '1px solid rgba(13, 110, 110, 0.25)',
              paddingTop: '1rem',
              fontSize: '0.85rem',
              textAlign: 'center',
              opacity: 0.9,
            }}
          >
            © 2026 MediCare · Built with Care for Real People · Crafted by Srija ·{' '}
            <a
              href="https://www.linkedin.com/in/srija-basu-881b9b383"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: theme === 'dark' ? '#2DD4BF' : '#0D6E6E',
                fontWeight: 700,
                textDecoration: 'underline',
              }}
            >
              LinkedIn
            </a>
          </div>
        </footer>
      </div>

      {toast && (
        <div
          role="status"
          className="glass-panel glass-panel--strong no-print"
          style={{
            position: 'fixed',
            bottom: '1.25rem',
            right: '1.25rem',
            zIndex: 60,
            padding: '0.75rem 1.15rem',
            borderColor: 'var(--accent-primary)',
            fontSize: '0.86rem',
            fontWeight: 600,
            boxShadow: 'var(--shadow-elevated)',
          }}
        >
          {toast}
        </div>
      )}
    </MedicationAlarmProvider>
  );
}
