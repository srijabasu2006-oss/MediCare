'use client';

import { useState, useEffect } from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Phone,
  ShieldCheck,
  TabletSmartphone,
  UserPlus,
  Users,
} from 'lucide-react';
import { supabase } from '@/app/lib/supabase';
import MediCareLogo from '@/components/MediCareLogo';

export default function ElderSignIn({
  profiles = [],
  onAuthenticated,
  onContinueCaregiver,
  dark = false,
}) {
  const [mode, setMode] = useState('signin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regAge, setRegAge] = useState('72');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regBloodGroup, setRegBloodGroup] = useState('O+');
  const [regAllergies, setRegAllergies] = useState('');
  const [regConditions, setRegConditions] = useState('');
  const [regPhysician, setRegPhysician] = useState('');
  const [regDoctorPhone, setRegDoctorPhone] = useState('');
  const [regEmergencyContact, setRegEmergencyContact] = useState('');
  const [regEmergencyPhone, setRegEmergencyPhone] = useState('');
  const [regTrusted, setRegTrusted] = useState(true);

  const handleSignIn = async (e) => {
    if (e) e.preventDefault();
    setError('');

    if (!identifier.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: identifier.trim(),
        password,
      });

      if (signInError) throw signInError;

      if (data.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .single();

        setPassword('');
        await onAuthenticated(profile || {
          id: data.user.id,
          name: data.user.user_metadata?.full_name || 'Patient',
          age: data.user.user_metadata?.age,
        });
      }
    } catch (err) {
      setError(err.message || 'Could not sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');

    if (!regName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!regEmail.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (!regPassword) {
      setError('Please choose a password.');
      return;
    }
    if (regPassword.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const regRes = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName.trim(),
          email: regEmail.trim(),
          password: regPassword,
          age: regAge ? parseInt(regAge, 10) : undefined,
          phone: regPhone,
          bloodGroup: regBloodGroup,
          allergies: regAllergies ? regAllergies.split(',').map(s => s.trim()).filter(Boolean) : [],
          conditions: regConditions ? regConditions.split(',').map(s => s.trim()).filter(Boolean) : [],
          physician: regPhysician || 'Family Physician',
          doctorPhone: regDoctorPhone,
          emergencyContact: regEmergencyContact || 'Family Caregiver',
          emergencyPhone: regEmergencyPhone || regPhone,
          trustedDevice: regTrusted,
        }),
      });

      const regData = await regRes.json();
      if (!regRes.ok) throw new Error(regData.error || 'Registration failed.');

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: regEmail.trim(),
        password: regPassword,
      });

      if (signInError) throw signInError;

      setPassword('');
      setMode('login');
      setMessage('Account created and signed in successfully.');
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      style={{
        maxWidth: '1000px',
        margin: '0 auto',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.5rem',
      }}
    >
      <div className="glass-panel glass-panel--strong" style={{ padding: '1.75rem 2rem' }}>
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
<div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '0.65rem',
            }}
          >
            <MediCareLogo size={84} />
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '0.28rem 0.72rem',
                borderRadius: '999px',
                background: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
                fontSize: '0.76rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              <ShieldCheck size={14} />
              Family Care Sign-In
            </div>
          </div>
            <h1
              className="font-serif text-glow"
              style={{
                margin: 0,
                fontSize: 'clamp(1.75rem, 3vw, 2.35rem)',
                fontWeight: 500,
                letterSpacing: '-0.02em',
                color: 'var(--text-primary)',
              }}
            >
              Who is taking medicines today?
            </h1>
            <p style={{ margin: '0.35rem 0 0', color: 'var(--ink-secondary)', fontSize: '0.96rem' }}>
              Sign in with your email and password, or create a new account for your family member.
            </p>
          </div>

          <div className="pill-switch" role="tablist" aria-label="Sign-in or add account">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              data-active={mode === 'signin'}
              onClick={() => {
                setMode('signin');
                setError('');
                setMessage('');
              }}
            >
              <KeyRound size={15} />
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              data-active={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError('');
                setMessage('');
              }}
            >
              <UserPlus size={15} />
              Create Account
            </button>
          </div>
        </div>
      </div>

      {mode === 'signin' ? (
        <form onSubmit={handleSignIn} className="glass-panel" style={{ padding: '1.75rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
            <h2 className="font-serif" style={{ margin: 0, fontSize: '1.35rem', fontWeight: 500 }}>
              1. Sign In
            </h2>
          </div>
          <p style={{ margin: '0 0 1rem', fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
            Enter your registered email and password to access your medication schedule.
          </p>

          <div style={{ marginBottom: '1rem' }}>
            <label className="field-label" htmlFor="signin-email">Email Address</label>
            <input
              id="signin-email"
              type="email"
              className="field-input"
              placeholder="you@example.com"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                setError('');
              }}
              required
            />
          </div>

          <div style={{ position: 'relative', marginBottom: '1rem' }}>
            <input
              id="signin-password"
              type={showPassword ? 'text' : 'password'}
              className="field-input"
              placeholder="Password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
              required
              style={{ paddingRight: '2.3rem' }}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--ink-secondary)',
              }}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {error && (
            <div
              role="alert"
              style={{
                marginBottom: '0.9rem',
                padding: '0.7rem 0.9rem',
                borderRadius: '10px',
                background: 'var(--accent-danger-soft)',
                color: 'var(--accent-danger)',
                fontSize: '0.84rem',
                fontWeight: 600,
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn-primary"
            disabled={submitting}
            style={{ width: '100%', padding: '0.9rem 1.25rem', fontSize: '1rem' }}
          >
            {submitting ? 'Signing In...' : 'Sign In'}
            <ArrowRight size={17} />
          </button>
        </form>
      ) : (
        <form onSubmit={handleRegister} className="glass-panel" style={{ padding: '1.75rem' }}>
          <h2 className="font-serif" style={{ margin: '0 0 0.35rem', fontSize: '1.45rem', fontWeight: 500 }}>
            Create New Account
          </h2>
          <p style={{ margin: '0 0 1.2rem', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
            Enter your details to create a new MediCare account.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '0.9rem',
              marginBottom: '1.25rem',
            }}
          >
            <div>
              <label className="field-label" htmlFor="reg-name">Full Name *</label>
              <input
                id="reg-name"
                type="text"
                className="field-input"
                placeholder="e.g. Grandma / Kamala Basu"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="field-label" htmlFor="reg-email">Email Address *</label>
              <input
                id="reg-email"
                type="email"
                className="field-input"
                placeholder="you@example.com"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="field-label" htmlFor="reg-age">Age *</label>
              <input
                id="reg-age"
                type="number"
                min="1"
                max="120"
                className="field-input"
                value={regAge}
                onChange={(e) => setRegAge(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="field-label" htmlFor="reg-password">Password *</label>
              <input
                id="reg-password"
                type="password"
                className="field-input font-mono-num"
                placeholder="At least 8 characters"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                required
                minLength={8}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="reg-confirm-password">Confirm Password *</label>
              <input
                id="reg-confirm-password"
                type="password"
                className="field-input font-mono-num"
                placeholder="Confirm password"
                value={regConfirmPassword}
                onChange={(e) => setRegConfirmPassword(e.target.value)}
                required
                minLength={8}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="reg-phone">Phone Number</label>
              <input
                id="reg-phone"
                type="text"
                className="field-input"
                placeholder="+91 98..."
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="reg-blood">Blood Group</label>
              <select
                id="reg-blood"
                className="field-input"
                value={regBloodGroup}
                onChange={(e) => setRegBloodGroup(e.target.value)}
              >
                {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="reg-allergies">Drug Allergies</label>
              <input
                id="reg-allergies"
                type="text"
                className="field-input"
                placeholder="e.g. Penicillin, Sulfa (or None)"
                value={regAllergies}
                onChange={(e) => setRegAllergies(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="reg-doc">Doctor Name</label>
              <input
                id="reg-doc"
                type="text"
                className="field-input"
                placeholder="Dr. ..."
                value={regPhysician}
                onChange={(e) => setRegPhysician(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="reg-doc-phone">Doctor Phone</label>
              <input
                id="reg-doc-phone"
                type="text"
                className="field-input"
                placeholder="+91 ..."
                value={regDoctorPhone}
                onChange={(e) => setRegDoctorPhone(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="reg-emg-name">Family Emergency Contact</label>
              <input
                id="reg-emg-name"
                type="text"
                className="field-input"
                placeholder="e.g. Srija (Granddaughter)"
                value={regEmergencyContact}
                onChange={(e) => setRegEmergencyContact(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="reg-emg-phone">Emergency Phone</label>
              <input
                id="reg-emg-phone"
                type="text"
                className="field-input"
                placeholder="+91 ..."
                value={regEmergencyPhone}
                onChange={(e) => setRegEmergencyPhone(e.target.value)}
              />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label className="field-label" htmlFor="reg-cond">Health Conditions (comma-separated)</label>
              <input
                id="reg-cond"
                type="text"
                className="field-input"
                placeholder="e.g. Hypertension, Type 2 Diabetes, Arthritis"
                value={regConditions}
                onChange={(e) => setRegConditions(e.target.value)}
              />
            </div>
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '1.15rem',
              fontSize: '0.88rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={regTrusted}
              onChange={(e) => setRegTrusted(e.target.checked)}
              style={{ accentColor: 'var(--accent-primary)', width: '16px', height: '16px' }}
            />
            Enable One-Tap Sign-In on this home device
          </label>

          {error && (
            <div
              role="alert"
              style={{
                marginBottom: '0.9rem',
                padding: '0.7rem 0.9rem',
                borderRadius: '10px',
                background: 'var(--accent-danger-soft)',
                color: 'var(--accent-danger)',
                fontSize: '0.84rem',
                fontWeight: 600,
              }}
            >
              {error}
            </div>
          )}

          {message && (
            <div
              role="status"
              style={{
                marginBottom: '0.9rem',
                padding: '0.7rem 0.9rem',
                borderRadius: '10px',
                background: 'var(--accent-ok-soft)',
                color: 'var(--accent-ok)',
                fontSize: '0.84rem',
                fontWeight: 600,
              }}
            >
              {message}
            </div>
          )}

          <button type="submit" className="btn-primary" disabled={submitting}>
            <UserPlus size={16} />
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>
      )}

      <div style={{ marginTop: '1rem', textAlign: 'center' }}>
        <button
          type="button"
          className="btn-subtle"
          onClick={onContinueCaregiver}
          style={{ width: '100%', padding: '0.75rem 1rem' }}
        >
          <Users size={15} />
          Caregiver Portal
        </button>
      </div>
    </section>
  );
}
