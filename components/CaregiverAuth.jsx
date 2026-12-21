
'use client';

import { useState } from 'react';
import { UserPlus, ArrowRight, LogOut } from 'lucide-react';
import { supabase } from '../app/lib/supabase';
import MediCareLogo from '@/components/MediCareLogo';

export default function CaregiverAuth({ onAuthenticated, onBack }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');

    if (mode === 'register' && !name.trim()) {
      setError('Please enter your full name.');
      return;
    }

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    if (password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    setLoading(true);

    try {
      if (mode === 'register') {
        const regRes = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim(),
            password,
            age: undefined,
            phone: undefined,
            bloodGroup: 'O+',
            allergies: [],
            conditions: [],
            physician: 'Family Physician',
            doctorPhone: undefined,
            emergencyContact: 'Family Caregiver',
            emergencyPhone: undefined,
            trustedDevice: false,
          }),
        });

        const regData = await regRes.json();
        if (!regRes.ok) throw new Error(regData.error || 'Registration failed.');

        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (signInError) throw signInError;

        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData.session) {
          document.cookie = `sb-access-token=${sessionData.session.access_token}; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`;
        }
        onAuthenticated?.(sessionData.session);
      } else {
        const { data, error: signInError } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password
          });

        if (signInError) throw signInError;

        onAuthenticated?.(data.session);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }


  return (
    <main style={{ minHeight: '75vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem 1.25rem' }}>
      <section className="glass-panel glass-panel--strong" style={{
        width: '100%',
        maxWidth: '400px',
        padding: '2rem',
      }}>
        <div style={{ marginBottom: '1.75rem', textAlign: 'center' }}>
          <MediCareLogo size={84} />

          <h1 style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--ink-primary)', margin: 0 }}>
            Caregiver Portal
          </h1>

          <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: 'var(--ink-secondary)' }}>
            Secure access to your family's care dashboard.
          </p>
        </div>

        <div className="pill-switch" role="tablist" aria-label="Auth mode" style={{ marginBottom: '1.5rem' }}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            data-active={mode === 'login'}
            onClick={() => { setMode('login'); setError(''); setMessage(''); }}
          >
            Sign In
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            data-active={mode === 'register'}
            onClick={() => { setMode('register'); setError(''); setMessage(''); }}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {mode === 'register' && (
            <div>
              <label style={{ marginBottom: '0.25rem', display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#1E293B' }}>
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                autoComplete="name"
                style={{
                  width: '100%',
                  borderRadius: '12px',
                  border: '1px solid rgba(94, 114, 130, 0.25)',
                  padding: '0.75rem 0.9rem',
                  fontSize: '0.925rem',
                  color: 'var(--text-primary)',
                  outline: 'none',
                }}
                required
              />
            </div>
          )}

          <div>
            <label style={{ marginBottom: '0.25rem', display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#1E293B' }}>
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              className="field-input"
              required
            />
          </div>

          <div>
            <label style={{ marginBottom: '0.25rem', display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#1E293B' }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              className="field-input"
              required
              minLength={8}
            />
          </div>

          {error && (
            <p role="alert" style={{
              borderRadius: '10px',
              background: 'var(--accent-danger-soft)',
              padding: '0.75rem',
              fontSize: '0.875rem',
              color: 'var(--accent-danger)',
              margin: 0,
            }}>
              {error}
            </p>
          )}

          {message && (
            <p role="status" style={{
              borderRadius: '10px',
              background: 'var(--accent-ok-soft)',
              padding: '0.75rem',
              fontSize: '0.875rem',
              color: 'var(--accent-ok)',
              margin: 0,
            }}>
              {message}
            </p>
          )}

          <button
            type="submit"
            className="btn-primary"
            disabled={loading}
            style={{
              width: '100%',
              opacity: loading ? 0.6 : 1,
            }}
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In Securely'
                : 'Create Caregiver Account'}
          </button>
        </form>

        {onBack && (
          <button
            type="button"
            onClick={onBack}
            style={{
              marginTop: '1.25rem',
              width: '100%',
              fontSize: '0.875rem',
              color: 'var(--ink-secondary)',
              cursor: 'pointer',
              background: 'none',
              border: 'none',
              padding: '0.5rem',
              textAlign: 'left',
              transition: 'color 180ms ease',
            }}
          >
            ← Back
          </button>
        )}
      </section>
    </main>
  );
}
