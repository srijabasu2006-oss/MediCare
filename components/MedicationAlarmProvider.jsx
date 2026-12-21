'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { BellRing } from 'lucide-react';
import {
  startAlarmLoop,
  stopAlarm,
  startAnnouncementLoop,
  unlockAudio,
} from '@/lib/alarmSound';

const MedicationAlarmContext = createContext(null);

function toMinutes(time24) {
  if (!time24) return null;
  const match = String(time24).match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function currentHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function MedicationAlarmProvider({
  children,
  medications = [],
  accessToken,
  onMarkTaken,
  speechLang = 'en-US',
}) {
  const [enabled, setEnabled] = useState(false);
  const [activeDue, setActiveDue] = useState(null);
  const [ringing, setRinging] = useState(false);
  const [snoozedUntil, setSnoozedUntil] = useState(0);
  const [message, setMessage] = useState('');

  useEffect(() => {
    try {
      if (window.localStorage.getItem('medicare.alarms.enabled') === 'true') {
        enabledRef.current = true;
        setEnabled(true);
      }
    } catch {
      // Ignore storage restrictions; alarms can still be enabled manually.
    }
  }, []);

  const medicationsRef = useRef(medications);
  const enabledRef = useRef(false);
  const snoozedRef = useRef(0);
  const activeRef = useRef(null);
  const testMedRef = useRef(null);
  const checkRef = useRef(null);

  useEffect(() => {
    medicationsRef.current = medications;
  }, [medications]);

  const beginRing = useCallback(
    (medication) => {
      if (!medication) return;

      activeRef.current = medication;
      setActiveDue(medication);
      setRinging(true);
      setMessage('');

      startAlarmLoop();
      startAnnouncementLoop(
        medication.name,
        medication.dosage || medication.instructions || 'as directed',
        speechLang
      );

      if (
        typeof window !== 'undefined' &&
        typeof window.Notification !== 'undefined' &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification('MediCare Medication Due', {
            body: `Time for ${medication.name} (${medication.dosage || 'as directed'}).`,
            tag: `medicare-${medication.id}`,
          });
        } catch {
          // Notifications are best-effort.
        }
      }
    },
    [speechLang]
  );

  const stopRing = useCallback(() => {
    stopAlarm();
    setRinging(false);
    setActiveDue(null);
    activeRef.current = null;
  }, []);

  const checkDue = useCallback(() => {
    if (!enabledRef.current) {
      if (activeRef.current) stopRing();
      return;
    }

    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const snooze = snoozedRef.current;
    const list = medicationsRef.current || [];

    const isDue = (medication) => {
      if (medication.status === 'taken') return false;
      const target = toMinutes(medication.time24);
      if (target === null) return false;

      const diff = nowMinutes - target;
      if (snooze && now.getTime() < snooze) return false;

      const maxWindow = snooze && now.getTime() >= snooze ? 180 : 30;
      return diff >= -2 && diff <= maxWindow;
    };

    const realDue = list.filter(isDue);
    const forced =
      testMedRef.current && realDue.length === 0 ? [testMedRef.current] : [];
    const candidates = [...realDue, ...forced];

    if (candidates.length === 0) {
      if (activeRef.current) stopRing();
      return;
    }

    const next = candidates[0];
    if (!activeRef.current || activeRef.current.id !== next.id) {
      beginRing(next);
    }
  }, [beginRing, stopRing]);

  useEffect(() => {
    checkRef.current = checkDue;
  }, [checkDue]);

  useEffect(() => {
    return () => stopAlarm();
  }, []);

  useEffect(() => {
    checkDue();
    const interval = setInterval(checkDue, 5000);
    return () => clearInterval(interval);
  }, [checkDue]);

  // Unlock the AudioContext on the first user gesture anywhere on the page.
  useEffect(() => {
    const unlock = () => unlockAudio();

    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });

    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Escape must never dismiss the medication modal.
  useEffect(() => {
    if (!ringing || !activeDue) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [ringing, activeDue]);

  const enableAlarms = useCallback(async () => {
    unlockAudio();

    if (typeof window !== 'undefined' && typeof window.Notification !== 'undefined') {
      if (window.Notification.permission === 'default') {
        try {
          await window.Notification.requestPermission();
        } catch {
          // In-app chime still works if permission is denied.
        }
      }
    }

    enabledRef.current = true;
    setEnabled(true);
    try {
      window.localStorage.setItem('medicare.alarms.enabled', 'true');
    } catch {
      // Ignore storage restrictions.
    }
    checkDue();
  }, [checkDue]);

  const testAlarm = useCallback(() => {
    unlockAudio();

    if (
      typeof window !== 'undefined' &&
      typeof window.Notification !== 'undefined' &&
      window.Notification.permission === 'default'
    ) {
      window.Notification.requestPermission().catch(() => {});
    }

    const pending = (medicationsRef.current || []).filter(
      (medication) => medication.status !== 'taken'
    );

    const medication =
      pending[0] || {
        id: 'demo-medication',
        name: 'Demonstration Dose',
        dosage: '1 tablet',
        time24: currentHHMM(),
        status: 'pending',
        _demo: true,
      };

    testMedRef.current = medication;
    snoozedRef.current = 0;
    setSnoozedUntil(0);
    enabledRef.current = true;
    setEnabled(true);
    beginRing(medication);
  }, [beginRing]);

  const snooze = useCallback(() => {
    const medication = activeRef.current;
    if (!medication) return;

    if (testMedRef.current && testMedRef.current.id === medication.id) {
      testMedRef.current = null;
    }

    stopRing();

    const until = Date.now() + 5 * 60 * 1000;
    snoozedRef.current = until;
    setSnoozedUntil(until);
    setMessage('Snoozed for 5 minutes.');
  }, [stopRing]);

  const markTaken = useCallback(
    async (medication) => {
      if (!medication) return;

      if (medication._demo) {
        if (testMedRef.current && testMedRef.current.id === medication.id) {
          testMedRef.current = null;
        }
        stopRing();
        setMessage('Demonstration dose cleared.');
        return;
      }

      try {
        const response = await fetch(`/api/medications/${medication.id}/toggle`, {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${accessToken || ''}`,
          },
        });

        if (!response.ok) {
          throw new Error('Could not update dose');
        }

        if (testMedRef.current && testMedRef.current.id === medication.id) {
          testMedRef.current = null;
        }

        stopRing();
        setMessage('Dose marked as taken. Alarm turned off.');
        if (typeof onMarkTaken === 'function') onMarkTaken();
      } catch {
        // Keep ringing so the user can retry; the dose remains pending in Supabase.
        setMessage('Could not save to Supabase. Please try again.');
      }
    },
    [accessToken, onMarkTaken, stopRing]
  );

  const value = {
    enabled,
    activeDue,
    ringing,
    snoozedUntil,
    message,
    enableAlarms,
    testAlarm,
    snooze,
    markTaken,
  };

  return (
    <MedicationAlarmContext.Provider value={value}>
      {children}

      {ringing && activeDue && (
        <div
          className="alarm-overlay"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="medicare-alarm-title"
          aria-describedby="medicare-alarm-text"
        >
          <div className="alarm-card">
            <div className="alarm-ring">
              <BellRing size={38} strokeWidth={2.4} aria-hidden="true" />
            </div>

            <h2 id="medicare-alarm-title" className="alarm-title">
              MEDICATION DUE NOW
            </h2>

            <p id="medicare-alarm-text" className="alarm-med">
              {activeDue.name}
            </p>
            <p className="alarm-dosage">
              {activeDue.dosage || activeDue.instructions || 'Take as directed'}
              {activeDue.schedule ? ` · ${activeDue.schedule}` : ''}
            </p>

            {message && (
              <p
                role="status"
                style={{
                  margin: '0.9rem 0 0',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  color: 'var(--accent-danger)',
                }}
              >
                {message}
              </p>
            )}

            <div className="alarm-actions">
              <button
                type="button"
                className="alarm-btn alarm-btn-primary"
                onClick={() => markTaken(activeDue)}
              >
                I Took My Medicine (Turn Off Alarm)
              </button>
              <button
                type="button"
                className="alarm-btn alarm-btn-snooze"
                onClick={snooze}
              >
                Snooze 5 Minutes
              </button>
            </div>
          </div>
        </div>
      )}
    </MedicationAlarmContext.Provider>
  );
}

export function useMedicationAlarm() {
  const context = useContext(MedicationAlarmContext);
  if (!context) {
    throw new Error('useMedicationAlarm must be used within MedicationAlarmProvider');
  }
  return context;
}