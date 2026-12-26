# MediCare
Live app- https://medicare-srija.vercel.app/

A full-stack multilingual geriatric medication adherence and clinical decision support Progressive Web App (PWA): create a patient clinical profile, schedule medications with continuous Web Audio and voice alarms in 6 Indian languages, verify drug labels and interactions against live **OpenFDA** records, scan prescriptions, track biometric vitals, and discover nearby pharmacies in real time.


```text
app/                         Next.js 14 App Router UI: synchronized Elder View
                             and Caregiver Portal, multilingual voice assistant,
                             continuous Web Audio alarm scheduler, and PWA support.

app/api/                     Next.js Server API Routes: authentication, dashboard
                             aggregation, medication CRUD, OpenFDA safety checks,
                             AI prescription OCR/analysis, TTS, and Overpass places.

lib/                         Client audio & speech engines (Web Audio API alarm
                             synthesizer + native/server multilingual TTS).
```

## Architecture

```text
 ┌──────────────────┐   HTTPS / JSON    ┌───────────────────────┐
 │  Browser / PWA   │──────────────────▶│  Next.js App Router   │
 │ (Elder & Care    │                   │  Server API Routes    │
 │  Portals + Audio)│◀──────────────────│  (/api/*)             │
 └──────────────────┘   RLS-Scoped      └─────┬───────────┬─────┘
                        Data & Audio          │           │
                                              ▼           ▼
                                   ┌───────────────┐ ┌────────────────────┐
                                   │   Supabase    │ │   External APIs    │
                                   │  PostgreSQL   │ │ • OpenFDA Drug API │
                                   │  + Auth (RLS) │ │ • Overpass Places  │
                                   └───────────────┘ │ • Gemini / TTS     │
                                                     └────────────────────┘
```

All sensitive API keys (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`) stay strictly on the server inside Next.js API routes and never ship to the browser. Client-side Web Audio alarm synthesis and `SpeechRecognition` run directly in the browser with automatic server-side `/api/tts` fallback for Indian languages (`English`, `हिंदी`, `বাংলা`, `தமிழ்`, `മലയാളം`, `తెలుగు`).

## Quick start

```bash
git clone https://github.com
cd MediCare
cp .env.example .env      # add your Supabase & AI API keys
npm install
npm run dev               # http://localhost:3000
```

To create an optimized production bundle:

```bash
npm run build
npm start
```

## API reference

| Method | Path | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Create a new user account and initialize patient profile |
| `POST` | `/api/auth/login` | Authenticate user credentials and establish session |
| `GET` | `/api/auth/session` | Validate active user session and profile metadata |
| `POST` | `/api/auth/logout` | Terminate active user session |
| `GET` | `/api/dashboard` | Fetch aggregated medications, vitals, profile, and adherence stats |
| `GET` | `/api/medications` | List scheduled prescriptions for the authenticated user |
| `POST` | `/api/medications` | Add a new medication schedule with dosage, timing, and stock |
| `PATCH` | `/api/medications/:id/toggle` | Mark a scheduled dose as `Taken` or `Pending` in real time |
| `DELETE` | `/api/medications/:id` | Remove a medication entry |
| `GET` | `/api/fda-drugs` | Search local + live **OpenFDA** drug directory by name or NDC |
| `POST` | `/api/check-interactions` | Analyze multi-drug interactions across active prescriptions |
| `POST` | `/api/check-age-safety` | Screen medications against geriatric **Beers Criteria** advisories |
| `POST` | `/api/scan-prescription` | Extract and structure medicine details from prescription images |
| `GET` | `/api/vitals` | Fetch logged biometric vitals history |
| `POST` | `/api/vitals` | Record blood pressure, blood glucose, heart rate, or temperature |
| `GET` | `/api/pharmacies` | Locate nearby pharmacies and clinics via OpenStreetMap Overpass |
| `GET` | `/api/tts` | Stream multilingual speech audio fallback (`en`, `hi`, `bn`, `ta`, `ml`, `te`) |

### Example: `POST /api/check-interactions`

Request:

```json
{
  "medications": ["Warfarin", "Aspirin", "Metformin"]
}
```

Response:

```json
{
  "hasInteractions": true,
  "severity": "high",
  "summary": "Concurrent use of Warfarin and Aspirin significantly increases bleeding risk.",
  "pairs": [
    {
      "drugA": "Warfarin",
      "drugB": "Aspirin",
      "riskLevel": "Major",
      "mechanism": "Additive anticoagulant and antiplatelet effects on hemostasis."
    }
  ]
}
```

## Storage

Data persists in **Supabase PostgreSQL** (`profiles`, `medications`, `vitals`, and `pharmacy_reminders`), protected by **Row-Level Security (RLS)** policies (`auth.uid() = id` on `profiles` and `auth.uid() = user_id` on clinical records) so every patient and caregiver account is cryptographically isolated at the database layer.

## Notes

* **Resilient Fallbacks:** If external AI or OpenFDA endpoints are rate-limited or offline, `/api/check-interactions`, `/api/check-age-safety`, and `/api/fda-drugs` gracefully fall back to curated local clinical rules and records.
* **Persistent Multi-Sensory Alarms:** The scheduler checks pending doses every 5 seconds against the local device clock and loops a Web Audio clinical chime + multilingual voice announcement until the dose is confirmed taken or snoozed.
* **Clinical Disclaimer:** MediCare is an adherence and clinical decision-support aid, not a licensed medical device — always consult a qualified physician before altering prescribed medications.
