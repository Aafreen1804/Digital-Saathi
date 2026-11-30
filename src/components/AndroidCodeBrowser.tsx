import React, { useState } from 'react';
import { Check, Copy, Download, FileCode2, Smartphone } from 'lucide-react';

import androidManifestRaw from '../../android/app/src/main/AndroidManifest.xml?raw';
import buildGradleRaw from '../../android/app/build.gradle.kts?raw';
import settingsGradleRaw from '../../android/settings.gradle.kts?raw';
import mainActivityRaw from '../../android/app/src/main/java/in/digitalsaathi/app/MainActivity.kt?raw';
import accessibilityServiceRaw from '../../android/app/src/main/java/in/digitalsaathi/app/service/SaathiAccessibilityService.kt?raw';
import floatingServiceRaw from '../../android/app/src/main/java/in/digitalsaathi/app/service/FloatingAssistantService.kt?raw';
import screenCaptureServiceRaw from '../../android/app/src/main/java/in/digitalsaathi/app/service/ScreenCaptureService.kt?raw';
import backendClientRaw from '../../android/app/src/main/java/in/digitalsaathi/app/data/SaathiBackendClient.kt?raw';
import voiceManagersRaw from '../../android/app/src/main/java/in/digitalsaathi/app/voice/VoiceAndTtsManagers.kt?raw';
import navigationEngineRaw from '../../android/app/src/main/java/in/digitalsaathi/app/engine/NavigationEngine.kt?raw';
import accessibilityXmlRaw from '../../android/app/src/main/res/xml/saathi_accessibility_config.xml?raw';

const ANDROID_FILES = [
  {
    path: 'android/app/src/main/java/in/digitalsaathi/app/service/FloatingAssistantService.kt',
    label: 'FloatingAssistantService.kt',
    summary: 'Persistent START_STICKY WisprFlow-style SYSTEM_ALERT_WINDOW widget active in background.',
    content: floatingServiceRaw,
  },
  {
    path: 'android/app/src/main/java/in/digitalsaathi/app/service/SaathiAccessibilityService.kt',
    label: 'SaathiAccessibilityService.kt',
    summary: 'Real-time TYPE_VIEW_TEXT_SELECTION_CHANGED capture + in-place ACTION_SET_TEXT replacement.',
    content: accessibilityServiceRaw,
  },
  {
    path: 'android/app/src/main/java/in/digitalsaathi/app/data/SaathiBackendClient.kt',
    label: 'SaathiBackendClient.kt',
    summary: 'OkHttp client wired directly to your live Digital Saathi /api/saathi/* server.',
    content: backendClientRaw,
  },
  {
    path: 'android/app/src/main/java/in/digitalsaathi/app/voice/VoiceAndTtsManagers.kt',
    label: 'VoiceAndTtsManagers.kt',
    summary: 'Android SpeechRecognizer & TextToSpeech across English, Hindi, Kannada, Tamil, Telugu.',
    content: voiceManagersRaw,
  },
  {
    path: 'android/app/src/main/java/in/digitalsaathi/app/service/ScreenCaptureService.kt',
    label: 'ScreenCaptureService.kt',
    summary: 'User-consented MediaProjection foreground service capturing single frames on demand.',
    content: screenCaptureServiceRaw,
  },
  {
    path: 'android/app/src/main/java/in/digitalsaathi/app/engine/NavigationEngine.kt',
    label: 'NavigationEngine.kt',
    summary: 'App-agnostic 10-step loop uniting Accessibility nodes, MediaProjection, and backend AI.',
    content: navigationEngineRaw,
  },
  {
    path: 'android/app/src/main/java/in/digitalsaathi/app/MainActivity.kt',
    label: 'MainActivity.kt',
    summary: 'Grants permissions once, starts background overlay service, and minimizes app to background.',
    content: mainActivityRaw,
  },
  {
    path: 'android/app/src/main/AndroidManifest.xml',
    label: 'AndroidManifest.xml',
    summary: 'Declares Accessibility, MediaProjection, Overlay, Audio permissions and PROCESS_TEXT.',
    content: androidManifestRaw,
  },
  {
    path: 'android/app/build.gradle.kts',
    label: 'app/build.gradle.kts',
    summary: 'Kotlin, Compose BOM, Material 3, LifecycleService, DataStore, and OkHttp setup.',
    content: buildGradleRaw,
  },
  {
    path: 'android/settings.gradle.kts',
    label: 'settings.gradle.kts',
    summary: 'Root Android Studio Gradle settings.',
    content: settingsGradleRaw,
  },
  {
    path: 'android/app/src/main/res/xml/saathi_accessibility_config.xml',
    label: 'saathi_accessibility_config.xml',
    summary: 'Accessibility service events including real-time text selection & focus tracking.',
    content: accessibilityXmlRaw,
  },
];

const RUNTIME_PARITY = [
  {
    capability: 'Gemini Multimodal Reasoning & Search Grounding',
    webPreview: 'Live server-side @google/genai (gemini-4-hydrogen) + Google Search grounding',
    nativeAndroid: 'Connects to the same /api/saathi/* backend endpoints via OkHttp (BuildConfig URL)',
  },
  {
    capability: 'Voice Recognition & Spoken TTS (5 Languages)',
    webPreview: 'Live browser Web Speech API + SpeechSynthesis (en, hi, kn, ta, te + mixed)',
    nativeAndroid: 'Android SpeechRecognizer + Android TextToSpeech with regional Voice packs',
  },
  {
    capability: 'Accessibility UI Tree Extraction',
    webPreview: 'Live DOM AccessibilityNode extractor inside the interactive Android sandbox',
    nativeAndroid: 'SaathiAccessibilityService.kt (BIND_ACCESSIBILITY_SERVICE) across all installed apps',
  },
  {
    capability: 'Screen Capture (MediaProjection)',
    webPreview: 'Live browser getDisplayMedia() + Canvas PNG snapshot + image upload',
    nativeAndroid: 'ScreenCaptureService.kt (FOREGROUND_SERVICE_MEDIA_PROJECTION) on Android device',
  },
  {
    capability: 'Floating System Overlay',
    webPreview: 'Movable floating mic & expandable sheet over the interactive app sandbox',
    nativeAndroid: 'FloatingAssistantService.kt (SYSTEM_ALERT_WINDOW) requires Android Studio / device APK build',
  },
];

export const AndroidCodeBrowser: React.FC = () => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const activeFile = ANDROID_FILES[selectedIdx];

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-amber-900">
            <Smartphone className="w-5 h-5 text-amber-700 shrink-0" />
            <h2 className="text-lg font-bold text-slate-900">
              Install on Your Android Phone (Background Floating Widget)
            </h2>
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">
            Browsers cannot float over WhatsApp, DigiLocker, or system apps when closed. Download this pre-configured Android Studio project—its <code className="font-mono text-slate-900">SAATHI_BACKEND_URL</code> is automatically wired to your live server—build the APK, grant Microphone + Overlay + Accessibility once, and Digital Saathi runs permanently in the background just like WisprFlow.
          </p>
        </div>
        <a
          href="/api/android/download-project.zip"
          download="digital-saathi-android.zip"
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>Download Android Project (.zip)</span>
        </a>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
        <h3 className="text-base font-bold text-slate-900">
          Test in Android Studio (Emulator or Physical Phone)
        </h3>
        <ol className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-700 leading-relaxed">
          <li className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="font-bold text-slate-900">1. Open Project & Sync Gradle:</span> Unzip <code className="font-mono text-slate-900">digital-saathi-android.zip</code>, open the folder in Android Studio (Ladybug/Meerkat+), and wait for Gradle 8.9 sync.
          </li>
          <li className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="font-bold text-slate-900">2. Verify Backend URL:</span> Open <code className="font-mono text-slate-900">app/build.gradle.kts</code>. It points to your live URL; if running <code className="font-mono text-slate-900">npm run dev</code> locally for an Emulator, set it to <code className="font-mono text-slate-900">"http://10.0.2.2:3000/"</code>.
          </li>
          <li className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="font-bold text-slate-900">3. Run & Grant 3 Permissions:</span> Launch on an API 34/35 Emulator or phone. Tap <strong>Allow Microphone</strong>, <strong>Allow Display Over Other Apps</strong>, and enable <strong>Digital Saathi</strong> under <strong>Settings → Accessibility</strong>.
          </li>
          <li className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="font-bold text-slate-900">4. Minimize & Test Over Any App:</span> Tap <strong>Start Background Widget & Minimize App</strong>, open Chrome, Messages, or Gmail, highlight text, tap <strong>Saathi · Text Ready</strong>, speak/ask, and tap <strong>Replace in App</strong>.
          </li>
        </ol>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Live Web Execution vs. Native Android Build Scope
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            Because this workspace runs in a Node.js + browser container without Android Studio SDK/Gradle, all AI reasoning, voice, screen capture, and selection-replacement demos run live in the Companion tab while the complete Kotlin + Jetpack Compose project exports cleanly via the button above.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Capability</th>
                <th className="py-2.5 pr-4 font-semibold">Working Live Here</th>
                <th className="py-2.5 font-semibold">Native Android APK Layer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {RUNTIME_PARITY.map((row) => (
                <tr key={row.capability}>
                  <td className="py-3 pr-4 font-semibold text-slate-900">{row.capability}</td>
                  <td className="py-3 pr-4 text-emerald-800">{row.webPreview}</td>
                  <td className="py-3 text-slate-600">{row.nativeAndroid}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-3 space-y-1">
          <div className="px-2 py-1.5 text-xs font-bold text-slate-700">Native Kotlin & XML Files</div>
          {ANDROID_FILES.map((file, idx) => (
            <button
              key={file.path}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors flex items-start gap-2.5 ${
                selectedIdx === idx ? 'bg-slate-900 text-white' : 'hover:bg-slate-100 text-slate-800'
              }`}
            >
              <FileCode2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{file.label}</div>
                <div
                  className={`text-[11px] line-clamp-2 ${
                    selectedIdx === idx ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {file.summary}
                </div>
              </div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 bg-slate-950 text-slate-100 rounded-2xl border border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-xs font-mono text-amber-400 truncate">{activeFile.path}</div>
              <div className="text-[11px] text-slate-400 truncate">{activeFile.summary}</div>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="p-4 text-xs font-mono leading-relaxed overflow-x-auto max-h-[580px]">
            <code>{activeFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
