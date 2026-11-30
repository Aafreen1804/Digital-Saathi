# Digital Saathi (डिजिटल साथी)

**Digital Saathi** is a voice-first, multilingual AI companion built to make smartphones and unfamiliar digital portals accessible across India through natural conversation.

Once launched, Digital Saathi runs in the background and surfaces as a persistent floating bubble over any app. Tapping the bubble invokes real-time voice listening and opens three core verticals—**Edit**, **Create**, and **Navigate**—across **English, Hindi, Kannada, Tamil, and Telugu** (including mixed speech such as Hinglish and Kanglish).

---

## Core Verticals

1. **Edit (Edit & Analyze on Top of Apps)**
   - Highlight text in Chrome, messages, or government portals (for example, a Kannada circular on a Karnataka government website) and tap the floating bubble.
   - Ask by voice what the text means to get a simplified translation, plain-language summary, and key-term breakdown directly on top of the active app, then collapse back to the bubble.

2. **Create (Voice-Driven Creation Dialog)**
   - Open an app such as X (Twitter) or Instagram, tap the floating bubble, and speak what you want to write (e.g., a quirky Hampi travel caption with emojis or a take on trending tech news).
   - Opens an editable **Creation Dialog** with the generated draft, spoken read-back, **Copy**, **Regenerate**, and **Insert & Collapse** to insert directly into the active app field.

3. **Navigate (Screen Sharing + Step-by-Step Guidance)**
   - Select **Navigate** and enable **Share Screen** (`MediaProjection` on Android / live screen capture in the web companion).
   - Analyzes visible UI elements and Accessibility nodes without hardcoded app scripts (e.g., downloading an Aadhaar card in DigiLocker or booking an OPD slip on an unfamiliar hospital portal).
   - Highlights the exact button to tap next, supports back-and-forth voice follow-up questions over the live screen, and pauses automatically whenever an OTP, password, or UPI PIN field appears.

---

## Privacy & Safety Guardrails

- **Sensitive Field Masking:** Password, Aadhaar, OTP, and UPI PIN inputs are masked (`[PROTECTED_FIELD]`) before screen context is analyzed.
- **Privacy Pause:** Navigation automatically pauses at OTP or PIN verification screens so users enter private credentials themselves.
- **Explicit Screen Sharing:** Screen capture is off by default and only active when toggled on under **Navigate**.

---

## Quick Start

### Option 1: Docker (One Command, Zero Secret Keys Required)

```bash
docker-compose up
```
*(or `docker compose up`)*

- Opens the containerized development environment on `http://localhost:3000`.
- Works out of the box **without any API keys** via the built-in screen-aware demo responder, or uses live Gemini (`gemini-4-hydrogen`) automatically if `GEMINI_API_KEY` is provided in `.env` or your shell environment.

### Option 2: Local Node.js Development

Requires Node.js 22+.

```bash
npm install
npm run dev
```

For a production build:

```bash
npm run build
npm start
```

---

## Environment Configuration

See `.env.example` for optional runtime variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port for the Express + Vite server |
| `NODE_ENV` | `development` | Runtime mode (`development` or `production`) |
| `GEMINI_API_KEY` | *(optional)* | Enables live `@google/genai` multimodal & search-grounded responses; falls back to built-in keyless demo mode when omitted |
| `APP_URL` | `http://localhost:3000` | Public URL injected as `SAATHI_BACKEND_URL` when exporting the Android Studio ZIP |

---

## Testing the Native Android App (Android Studio)

The repository includes a full native Android Kotlin + Jetpack Compose implementation in `android/` using `SYSTEM_ALERT_WINDOW`, `AccessibilityService`, `MediaProjection`, Android `SpeechRecognizer`, and `TextToSpeech`.

1. Open the **Android APK** tab in the running web app and click **Download Android Project (.zip)** (served from `GET /api/android/download-project.zip` with `SAATHI_BACKEND_URL` pre-configured), or open the `android/` directory directly in Android Studio.
2. Wait for Gradle sync (`Gradle 8.9`). For local Android Emulator testing against `npm run dev` on your host machine, verify `SAATHI_BACKEND_URL` in `android/app/build.gradle.kts` points to `http://10.0.2.2:3000/`.
3. Run the app on an API 26+ (Android 8+) device or API 34/35 emulator.
4. Grant Microphone, Display Over Other Apps, and Accessibility Service permissions once, then tap **Dismiss App & Keep Floating Bubble** to use Digital Saathi across all installed apps.

---

## Project Structure

```text
├── server.ts               # Express server, Vite dev middleware, Gemini API routes, & Android ZIP packager
├── Dockerfile              # Multi-stage dev & production Node 22 container definition
├── docker-compose.yml      # Single-command development container setup on port 3000
├── .env.example            # Environment variable template
├── src/
│   ├── App.tsx             # Hackathon demo stage, phone sandbox & voice orchestration
│   ├── components/         # FloatingSaathiOverlay, AndroidSandboxApps, ExternalScreenLab, AndroidCodeBrowser, ArchitectureView
│   ├── data/               # Supported Indian language configs (en, hi, kn, ta, te)
│   ├── types/              # Shared TypeScript interfaces
│   └── utils/              # DOM Accessibility extractor & Web Speech / TTS wrappers
└── android/                # Native Kotlin + Jetpack Compose Android Studio project
    └── app/src/main/java/in/digitalsaathi/app/
        ├── MainActivity.kt
        ├── service/        # FloatingAssistantService, SaathiAccessibilityService, ScreenCaptureService
        ├── voice/          # VoiceRecognizerManager & TextToSpeechManager
        ├── engine/         # NavigationEngine
        └── data/           # SaathiBackendClient (OkHttp)
```

---

## Tech Stack

- **Frontend / Demo Sandbox:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Web Speech API
- **Backend:** Node.js 22, Express, `@google/genai` (`gemini-4-hydrogen` + Google Search grounding)
- **Native Android:** Kotlin, Jetpack Compose, Material 3, `AccessibilityService`, `MediaProjection`, `SYSTEM_ALERT_WINDOW`, OkHttp
- **Containerization:** Docker & Docker Compose
