# PawPass Vet Ops

**A voice-first clinical workflow agent for veterinary clinics, synchronized in real time with a verified Parent Pet Passport.**

Built for the **Build with Google Gemini Hackathon** (Track: *Open Innovation — Real-World Voice AI with Google Gemini*) using **Google Cloud Run** and the **Vertex AI Gemini Multimodal Live API**.

---

## Quick Links

- **Live Prototype:** [https://pawpass-vet-ops-212080478540.us-central1.run.app/](https://pawpass-vet-ops-212080478540.us-central1.run.app/)
- **Demo Video (2 min):** [https://youtu.be/2Xh-b3DY7XU](https://youtu.be/2Xh-b3DY7XU)
- **GitHub Repository:** [https://github.com/iprincekumark/pawpass-vet-ops](https://github.com/iprincekumark/pawpass-vet-ops)
- **Build Journey Post:** https://x.com/iprincekumark/status/2129501219840503966?a=wNVsRx83-dVTh2gCazk&s=20

---

## Overview

Veterinary clinics operate in fast-paced, noisy environments where clinicians rarely have free hands during examinations. Routine vaccination documentation—reviewing paper booklets, checking allergy notes, entering records into clinic software, and setting follow-up reminders—typically takes **4 to 5 minutes per visit** and can easily result in delayed or incomplete updates. For pet parents, unverified medical records also make it difficult to safely socialize indoor pets (particularly cats and small pets) with nearby owners.

**PawPass Vet Ops** brings both sides of this workflow together in one reliable platform:

1. **Hands-Free Clinical Documentation:** Clinicians log vaccinations, dosages, batch numbers, and examination notes naturally by voice over live clinic noise.
2. **Strict Safety & Confirmation Gates:** AI tool calls never overwrite permanent medical records directly. Every clinical entry passes through a server-enforced two-phase commit (`DRAFT` → `COMMITTED`).
3. **Instant Parent Ecosystem Sync:** As soon as a clinician approves and locks a record, the pet's QR Digital ID flips to **Vaccine Verified**, unlocking privacy-safe nearby pet-parent matches.

---

## Core Operational Capabilities

### 1. Strict Confirmation Gates (Two-Phase Commit)
Clinical record integrity is enforced at the backend state-machine level rather than relying on prompt instructions alone:
- **Stage First (`DRAFT`):** Voice requests invoke `stage_clinical_record`, which creates a staged draft and runs automated safety guardrails for **documented drug allergies**, **species-specific dosage ranges**, and **14-day duplicate vaccinations**.
- **Explicit Clinician Sign-Off (`COMMITTED`):** Permanent medical records remain untouched until the clinician explicitly confirms by voice (*"Confirm commit"*) or selects **Approve & Lock** using a server-issued `confirmationToken`. Unverified or mismatched commits are rejected server-side (`HTTP 400`).
- **Immutable Audit Trail:** Every patient lookup, staged draft, safety warning, barge-in edit, cancellation, and final commit is recorded with timestamps and actor attribution.

### 2. Noisy-Clinic Voice Barge-In
Instead of turn-based speech-to-text, PawPass streams bidirectional audio directly through the **Vertex AI Gemini Multimodal Live API** (`gemini-live-2.5-flash-native-audio`):
- Captures **16 kHz PCM** microphone input through a custom `AudioWorklet` with browser Acoustic Echo Cancellation (AEC) and noise suppression enabled.
- Plays **24 kHz PCM** voice responses through a cancellable audio playback queue.
- When a clinician interrupts mid-sentence to adjust a dosage or add an exam note, the client detects the `interrupted` event, flushes speaker playback immediately, and updates the staged `DRAFT` via `update_staged_draft` without restarting the visit.

### 3. Quantified Clinic Time Savings
The **Operations Telemetry Bar** times each encounter from start to commit and benchmarks it against a **4m 30s (270-second)** manual clinic workflow baseline (card lookup, paper booklet entry, EMR typing, and reminder scheduling). Verified live runs demonstrate:
- **37s–49s live voice encounters** (averaging **~42s** across visits vs. **4m 30s** manual baseline)
- **84%–86% time reduction** (~3m 48s saved per visit)
- **~1.58–1.61 hours reclaimed per veterinarian per day** (based on 25 outpatient visits/day)
- **Real-time barge-in tracking** with zero-lag playback flush and live draft patching

### 4. Vaccine-Verified Parent Pet Passport
Switching to the **Parent Pet Passport** tab demonstrates the downstream ecosystem value:
- Displays each pet's QR Digital ID, temperament tags, and clinic-verified medical history.
- Enforces a **Vaccine-Verified Safety Gate**, keeping nearby playdate discovery (within an anonymized 2–3 km neighborhood zone) locked until a clinic commits an up-to-date vaccination record.

---

## System Architecture

1. **Browser Client (React + TypeScript):** Captures 16 kHz PCM audio via `AudioWorklet` (with AEC and noise suppression), streams 24 kHz PCM responses with instant barge-in queue flushing, and renders the Vet Clinic Ops Console, Telemetry Bar, and Parent Pet Passport.
2. **Google Cloud Run Backend (Node.js + Express + WebSockets):** Runs the authenticated Vertex AI Live WebSocket proxy (`/ws/live`), executes clinical tools server-side, enforces allergy/dosage/duplicate guardrails, manages the `DRAFT` → `confirmationToken` → `COMMITTED` state machine, and logs immutable audit and telemetry records.
3. **Google Cloud Vertex AI (`us-central1`):** Powers real-time bidirectional voice streaming, mid-sentence interruption detection, and structured function calling via `gemini-live-2.5-flash-native-audio`.

---

## Guided Reviewer Walkthrough (Under 60 Seconds)

No sign-up or login is required. The live deployment includes pre-seeded patients, including **Milo (`PP-104`)**, a 10-month-old Persian cat with documented penicillin allergies and an overdue booster.

1. **Start a Voice Visit:** Open [https://pawpass-vet-ops-212080478540.us-central1.run.app/](https://pawpass-vet-ops-212080478540.us-central1.run.app/), allow microphone access, and click **Start Voice Visit**.
2. **Stage a Record (`DRAFT`):** Say:
   > *"Stage an FVRCP booster for PP-104, batch FX-204, 1.0 mL."*
   Notice the amber **Strict Confirmation Gate** card appear with `DRAFT · AWAITING VET SIGN-OFF`, while the permanent ledger remains unchanged.
3. **Test Live Barge-In:** While Gemini reads back the staged draft, interrupt mid-sentence:
   > *"Wait—change that to 0.5 mL and add mild ear redness."*
   Notice speaker playback stop immediately (`⚡ Barge-In Cut`), the barge-in counter increment, and the staged draft update live to `0.5 mL`.
4. **Lock via Confirmation Gate:** Say:
   > *"Confirm commit."*
   Notice the record commit to the permanent ledger, `RECORD_COMMITTED` appear in the **Immutable Audit Trail**, and the **Telemetry Bar** update visit time savings.
5. **Verify Parent Sync:** Switch to the **Parent Pet Passport** tab and select **Milo (`PP-104`)** to confirm his passport has updated to **VACCINE VERIFIED BY CLINIC**, unlocking verified nearby cat parents.

*(Use **Reset Demo** in the top-right corner at any time to restore the initial seeded state.)*

---

## Technology Stack

| Layer | Technologies Used |
| :--- | :--- |
| **AI & Voice Engine** | Google Cloud Vertex AI, Gemini Multimodal Live API (`gemini-live-2.5-flash-native-audio`), Function Calling |
| **Backend & Proxy** | Node.js 22, TypeScript, Express, `ws` WebSockets, `google-auth-library` |
| **Frontend & Audio** | React 18, TypeScript, Vite, Tailwind CSS, Web Audio API (`AudioWorklet`), Lucide Icons |
| **Cloud & Deployment** | Google Cloud Run (`us-central1`), Google Cloud Build, Artifact Registry, Docker |

---

## Project Structure

```text
pawpass-vet-ops/
├── .env.example                      # Environment variable template
├── .gcloudignore                     # Excludes local dependencies and secrets from Cloud Build
├── Dockerfile                        # Single-container production build for Cloud Run
├── package.json                      # Root workspace and build scripts
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts                  # Express REST API, static client hosting, and /ws/live endpoint
│       ├── geminiLiveProxy.ts        # Vertex AI Live bidirectional proxy & server-side tool handler
│       ├── store.ts                  # Two-phase commit state machine, guardrails, audit logs & telemetry
│       └── types.ts                  # Shared backend domain types
└── client/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    ├── public/
    │   └── audio-processor.js        # AudioWorklet for 16 kHz PCM capture & mic level metering
    └── src/
        ├── main.tsx
        ├── index.css
        ├── types.ts
        ├── App.tsx                   # Top navigation, role switcher, and live state sync
        ├── hooks/
        │   └── useGeminiLive.ts      # WebSocket audio streaming + instant barge-in queue flush
        └── components/
            ├── TelemetryBar.tsx      # Live encounter stopwatch and clinic time-savings metrics
            ├── VetOpsConsole.tsx     # Clinic queue, voice console, confirmation gate & audit trail
            └── ParentPassport.tsx    # QR Pet Digital ID & vaccine-gated nearby pet-parent matches
```

---

## Key Backend Endpoints

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/ws/live` | `WS` | Bidirectional audio and tool-execution proxy to Vertex AI Gemini Live API |
| `/api/health` | `GET` | Service health and active Vertex AI model configuration check |
| `/api/state` | `GET` | Full snapshot of pets, active draft, audit logs, and clinic telemetry |
| `/api/clinical/stage` | `POST` | Stages a `DRAFT` clinical record and runs allergy, dosage, and duplicate checks |
| `/api/clinical/stage/:draftId` | `PATCH` | Modifies an open `DRAFT` during live barge-in or manual clinician edits |
| `/api/clinical/commit` | `POST` | Enforces `confirmationToken` sign-off, commits the record, and verifies the Pet Passport |
| `/api/clinical/cancel/:draftId` | `POST` | Discards an open `DRAFT` without modifying the permanent ledger |
| `/api/matches/:petCode` | `GET` | Returns nearby pet-parent matches (locked unless `vaccineVerified` is true) |
| `/api/demo/reset` | `POST` | Resets seeded patients, drafts, and telemetry for fresh walkthroughs |

---

## Local Setup & Cloud Run Deployment

### Prerequisites
- Node.js 20 or higher
- A Google Cloud project with the **Vertex AI API** (`aiplatform.googleapis.com`) enabled
- Google Cloud CLI (`gcloud`) authenticated with Application Default Credentials

### Running Locally
1. **Clone the repository and configure environment variables:**
   ```bash
   git clone https://github.com/iprincekumark/pawpass-vet-ops.git
   cd pawpass-vet-ops
   cp .env.example .env
   ```
   Set `GCP_PROJECT_ID` in `.env` to your Google Cloud Project ID.

2. **Authenticate Google Cloud Application Default Credentials:**
   ```bash
   gcloud auth application-default login
   gcloud auth application-default set-quota-project <YOUR_GCP_PROJECT_ID>
   ```

3. **Install dependencies and launch both services:**
   ```bash
   npm run install:all

   # Terminal 1 — Backend & Vertex AI Live Proxy (Port 8080)
   npm run dev:server

   # Terminal 2 — Frontend Client (Port 5173)
   npm run dev:client
   ```
   Open `http://localhost:5173` in Chrome to start testing.

### Deploying to Google Cloud Run
Ensure your Cloud Run compute service account has the **Vertex AI User** (`roles/aiplatform.user`) IAM role, then deploy from the project root:

```bash
gcloud run deploy pawpass-vet-ops \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars GCP_PROJECT_ID=<YOUR_GCP_PROJECT_ID>,GCP_LOCATION=us-central1,VERTEX_API_VERSION=v1beta1,GEMINI_LIVE_MODEL=gemini-live-2.5-flash-native-audio
```

---

## Acknowledgments & Author

Thank you to the **Google Cloud**, **YourStory**, and **Hack2skill** teams for hosting the *Build with Google Gemini Hackathon* and for the thoughtful shortlist feedback that helped shape this prototype into a safety-first clinical workflow.

If you have any questions, suggestions, or feedback regarding this project, please feel free to reach out or open an issue on this repository.

**Warm regards,**  
**Prince Kanoujiya**  
GitHub: [@iprincekumark](https://github.com/iprincekumark)
