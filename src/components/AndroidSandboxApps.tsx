import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  Download,
  FileText,
  Globe,
  Hospital,
  Lock,
  MessageSquare,
  Mic,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { LANGUAGE_LIST, SUPPORTED_LANGUAGES } from '../data/languages';
import type { LiveTextSelection } from './FloatingSaathiOverlay';
import type {
  InteractionRecord,
  PermissionState,
  SandboxAppId,
  SupportedLanguageCode,
} from '../types/saathi';

export type DigiLockerScreen = 'home' | 'search' | 'aadhaar_form' | 'otp_gate' | 'issued';
export type HospitalScreen = 'landing' | 'opd_form' | 'token_slip';

export const DEFAULT_KANNADA_PORTAL_TEXT = `ಕರ್ನಾಟಕ ಸರ್ಕಾರ — ಇಂಧನ ಇಲಾಖೆ (ಗೃಹ ಜ್ಯೋತಿ ಯೋಜನೆ ಸೂಚನೆ)
ಸೂಚನೆ ಸಂಖ್ಯೆ: BESCOM/2026/44-KN
ಗೃಹ ಜ್ಯೋತಿ ಯೋಜನೆಯಡಿ ನೋಂದಾಯಿತ ಗೃಹ ಬಳಕೆದಾರರ ಕಳೆದ 12 ತಿಂಗಳ ಸರಾಸರಿ ವಿದ್ಯುತ್ ಬಳಕೆ ಹಾಗೂ ಶೇ.10 ರಷ್ಟು ಹೆಚ್ಚುವರಿ ಮಿತಿಯು 200 ಯೂನಿಟ್ ಒಳಗಿದ್ದಲ್ಲಿ ಶೂನ್ಯ ಬಿಲ್ ಸೌಲಭ್ಯ ಮುಂದುವರಿಯುತ್ತದೆ. ಆಧಾರ್ ಆಧಾರಿತ ಇ-ಕೆವೈಸಿ (e-KYC) ಪರಿಶೀಲನೆಯನ್ನು ಈ ತಿಂಗಳ 25ನೇ ತಾರೀಖಿನೊಳಗೆ ಸೇವಾ ಸಿಂಧು ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಪೂರ್ಣಗೊಳಿಸತಕ್ಕದ್ದು. ಮಿತಿ ಮೀರಿದ ಬಳಕೆಗೆ ಮಾತ್ರ ಹೆಚ್ಚುವರಿ ಯೂನಿಟ್ ಶುಲ್ಕ ವಿಧಿಸಲಾಗುತ್ತದೆ.`;

interface AndroidSandboxAppsProps {
  activeApp: SandboxAppId;
  onSelectApp: (app: SandboxAppId) => void;
  language: SupportedLanguageCode;
  onChangeLanguage: (lang: SupportedLanguageCode) => void;
  permissions: PermissionState;
  onTogglePermission: (key: keyof PermissionState) => void;
  floatingEnabled: boolean;
  onToggleFloating: () => void;
  onboardingCompleted: boolean;
  onCompleteOnboarding: () => void;
  recentInteractions: InteractionRecord[];
  composerText: string;
  onChangeComposerText: (text: string) => void;
  selectedNoticeText: string;
  onChangeSelectedNoticeText: (text: string) => void;
  onAskSaathiWithSelection: (text: string) => void;
  onQuickInvokeMode: (mode: 'create' | 'understand' | 'navigate', presetPrompt?: string) => void;
  digiLockerScreen: DigiLockerScreen;
  onChangeDigiLockerScreen: (screen: DigiLockerScreen) => void;
  hospitalScreen: HospitalScreen;
  onChangeHospitalScreen: (screen: HospitalScreen) => void;
  onSelectionDetected: (selection: LiveTextSelection | null) => void;
  onMinimizeToBackground: () => void;
}

export const AndroidSandboxApps: React.FC<AndroidSandboxAppsProps> = ({
  activeApp,
  onSelectApp,
  language,
  onChangeLanguage,
  permissions,
  onTogglePermission,
  floatingEnabled,
  onToggleFloating,
  onboardingCompleted,
  onCompleteOnboarding,
  recentInteractions,
  composerText,
  onChangeComposerText,
  selectedNoticeText,
  onChangeSelectedNoticeText,
  onAskSaathiWithSelection,
  onQuickInvokeMode,
  digiLockerScreen,
  onChangeDigiLockerScreen,
  hospitalScreen,
  onChangeHospitalScreen,
  onSelectionDetected,
  onMinimizeToBackground,
}) => {
  const [postPublished, setPostPublished] = useState(false);

  // DigiLocker interactive fields
  const [aadhaarInput, setAadhaarInput] = useState('');
  const [aadhaarConsent, setAadhaarConsent] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [aadhaarDownloaded, setAadhaarDownloaded] = useState(false);

  // Hospital OPD interactive fields
  const [patientName, setPatientName] = useState('');
  const [department, setDepartment] = useState('General Medicine');
  const [abhaChecked, setAbhaChecked] = useState(false);

  const langMeta = SUPPORTED_LANGUAGES[language];

  // ANDROID PHONE HOME SCREEN (Digital Saathi runs in background)
  if (activeApp === 'android_home') {
    return (
      <div className="h-full overflow-y-auto bg-slate-900 text-white px-5 py-6 flex flex-col justify-between">
        <div className="space-y-6">
          <div className="space-y-1">
            <div className="text-2xl font-bold tracking-tight tabular-nums">09:41</div>
            <div className="text-xs text-slate-300">
              {floatingEnabled
                ? 'Digital Saathi is running in background · Tap any app below'
                : 'Digital Saathi widget is paused'}
            </div>
          </div>

          <div className="bg-slate-800/80 border border-slate-700 rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-slate-300">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Search apps or invoke floating Saathi widget</span>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-2">
            <button
              type="button"
              data-a11y-id="launcher_twitter"
              onClick={() => onSelectApp('twitter_composer')}
              className="flex flex-col items-center gap-2 p-2 rounded-2xl hover:bg-slate-800/70 transition-colors"
            >
              <div className="w-14 h-14 rounded-2xl bg-slate-950 border border-slate-700 flex items-center justify-center text-lg font-bold">
                X
              </div>
              <span className="text-[11px] font-medium text-slate-200 text-center">X (Twitter)</span>
            </button>

            <button
              type="button"
              data-a11y-id="launcher_chrome"
              onClick={() => onSelectApp('chrome_kannada_portal')}
              className="flex flex-col items-center gap-2 p-2 rounded-2xl hover:bg-slate-800/70 transition-colors"
            >
              <div className="w-14 h-14 rounded-2xl bg-blue-600 flex items-center justify-center">
                <Globe className="w-7 h-7 text-white" />
              </div>
              <span className="text-[11px] font-medium text-slate-200 text-center">Chrome</span>
            </button>

            <button
              type="button"
              data-a11y-id="launcher_digilocker"
              onClick={() => onSelectApp('digilocker')}
              className="flex flex-col items-center gap-2 p-2 rounded-2xl hover:bg-slate-800/70 transition-colors"
            >
              <div className="w-14 h-14 rounded-2xl bg-indigo-700 flex items-center justify-center">
                <ShieldCheck className="w-7 h-7 text-white" />
              </div>
              <span className="text-[11px] font-medium text-slate-200 text-center">DigiLocker</span>
            </button>

            <button
              type="button"
              data-a11y-id="launcher_hospital"
              onClick={() => onSelectApp('hospital_portal')}
              className="flex flex-col items-center gap-2 p-2 rounded-2xl hover:bg-slate-800/70 transition-colors"
            >
              <div className="w-14 h-14 rounded-2xl bg-teal-700 flex items-center justify-center">
                <Hospital className="w-7 h-7 text-white" />
              </div>
              <span className="text-[11px] font-medium text-slate-200 text-center">Hospital OPD</span>
            </button>

            <button
              type="button"
              data-a11y-id="launcher_saathi"
              onClick={() => onSelectApp('saathi_home')}
              className="flex flex-col items-center gap-2 p-2 rounded-2xl hover:bg-slate-800/70 transition-colors"
            >
              <div className="w-14 h-14 rounded-2xl bg-amber-600 flex items-center justify-center">
                <Mic className="w-7 h-7 text-white" />
              </div>
              <span className="text-[11px] font-medium text-slate-200 text-center">Digital Saathi</span>
            </button>
          </div>
        </div>

        <div className="bg-slate-800/70 border border-slate-700 rounded-2xl p-3 text-[11px] text-slate-300 leading-relaxed">
          Tap any app above. Digital Saathi stays dismissed in the background with its floating bubble ready on top of whatever you open.
        </div>
      </div>
    );
  }

  // DIGITAL SAATHI SETUP / BACKGROUND LAUNCHER
  if (activeApp === 'saathi_home') {
    if (!onboardingCompleted) {
      return (
        <div className="h-full overflow-y-auto bg-slate-50 px-4 py-5 space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-amber-700">Digital Saathi · First Launch</p>
            <h2 className="text-xl font-bold text-slate-900 leading-snug">
              {langMeta.onboardingTitle}
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              {langMeta.onboardingSubtitle}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
            <p className="text-xs font-semibold text-slate-800">1. Choose Your Language</p>
            <div className="grid grid-cols-2 gap-2">
              {LANGUAGE_LIST.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  data-a11y-id={`onboard_lang_${lang.code}`}
                  onClick={() => onChangeLanguage(lang.code)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-colors ${
                    language === lang.code
                      ? 'bg-amber-50 border-amber-600 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold">{lang.nativeName}</div>
                  <div className="text-[11px] text-slate-500">{lang.name}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
            <p className="text-xs font-semibold text-slate-800">2. Permissions</p>
            {(
              [
                {
                  key: 'microphone' as const,
                  title: 'Microphone (RECORD_AUDIO)',
                  desc: 'Voice commands in English, Hindi, Kannada, Tamil, Telugu.',
                },
                {
                  key: 'overlay' as const,
                  title: 'Floating Widget (SYSTEM_ALERT_WINDOW)',
                  desc: 'Keep Digital Saathi accessible over X, Chrome, and DigiLocker.',
                },
                {
                  key: 'accessibility' as const,
                  title: 'Text Selection & Replace (Accessibility)',
                  desc: 'Capture highlighted text and insert generated drafts.',
                },
                {
                  key: 'screenCapture' as const,
                  title: 'Live Screen Help (MediaProjection)',
                  desc: 'Only reads your screen when you enable Screen Sharing.',
                },
              ]
            ).map((perm) => (
              <div
                key={perm.key}
                className="flex items-center justify-between gap-2 py-2 border-b last:border-b-0 border-slate-100"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900">{perm.title}</div>
                  <div className="text-[11px] text-slate-500 leading-snug">{perm.desc}</div>
                </div>
                <button
                  type="button"
                  data-a11y-id={`perm_${perm.key}`}
                  onClick={() => onTogglePermission(perm.key)}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    permissions[perm.key]
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                  }`}
                >
                  {permissions[perm.key] ? 'Allowed' : 'Allow'}
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            data-a11y-id="complete_onboarding_btn"
            onClick={() => {
              onCompleteOnboarding();
              onMinimizeToBackground();
            }}
            className="w-full min-h-[48px] bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm rounded-xl transition-colors"
          >
            Dismiss App & Keep Floating Bubble
          </button>
        </div>
      );
    }

    return (
      <div className="h-full overflow-y-auto bg-slate-50 px-4 py-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Digital Saathi</h2>
            <p className="text-xs text-slate-500">डिजिटल साथी · {langMeta.nativeName}</p>
          </div>
          <select
            aria-label="Preferred language"
            data-a11y-id="home_language_select"
            value={language}
            onChange={(e) => onChangeLanguage(e.target.value as SupportedLanguageCode)}
            className="min-h-[40px] bg-white border border-slate-300 rounded-xl px-2.5 text-xs font-semibold text-slate-800"
          >
            {LANGUAGE_LIST.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeName} ({l.name})
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900">Background Floating Widget</div>
              <div className="text-[11px] text-slate-500">
                {floatingEnabled ? 'Active over all phone apps' : 'Widget paused'}
              </div>
            </div>
            <button
              type="button"
              data-a11y-id="toggle_floating_btn"
              onClick={onToggleFloating}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                floatingEnabled
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {floatingEnabled ? 'Active' : 'Activate'}
            </button>
          </div>
          <button
            type="button"
            data-a11y-id="minimize_to_background_btn"
            onClick={onMinimizeToBackground}
            className="w-full min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
          >
            Dismiss App & Run Floating Bubble in Background
          </button>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-slate-700">Three Widget Verticals</p>
          <button
            type="button"
            onClick={() => {
              onSelectApp('twitter_composer');
              onQuickInvokeMode('create');
            }}
            className="w-full text-left bg-white border border-slate-200 hover:border-amber-500 rounded-2xl p-3.5 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">1. Create (X / Messages)</span>
              <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Draft X/Twitter posts from trending news + your opinion, then insert right into the draft.
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectApp('chrome_kannada_portal');
              onQuickInvokeMode('understand');
            }}
            className="w-full text-left bg-white border border-slate-200 hover:border-amber-500 rounded-2xl p-3.5 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">2. Edit & Analyze (Chrome Kannada)</span>
              <FileText className="w-4 h-4 text-indigo-700 shrink-0" />
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Highlight Kannada govt notices in Chrome to translate, summarize, or rewrite instantly.
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectApp('digilocker');
              onQuickInvokeMode('navigate');
            }}
            className="w-full text-left bg-white border border-slate-200 hover:border-amber-500 rounded-2xl p-3.5 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">3. Navigate Screen (Live Share + Q&A)</span>
              <Compass className="w-4 h-4 text-emerald-700 shrink-0" />
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Share your screen for step-by-step guidance & back-and-forth Q&A inside DigiLocker or Chrome.
            </p>
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-700">Recent Interactions</p>
            <span className="text-[11px] text-slate-500 tabular-nums">{recentInteractions.length} saved</span>
          </div>
          {recentInteractions.length > 0 && (
            <div className="space-y-2">
              {recentInteractions.slice(0, 3).map((rec) => (
                <div key={rec.id} className="bg-white border border-slate-200 rounded-xl p-2.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{rec.intent} · {SUPPORTED_LANGUAGES[rec.language].name}</span>
                    <span>{rec.appContext}</span>
                  </div>
                  <p className="text-xs font-medium text-slate-900 mt-0.5 line-clamp-1">{rec.prompt}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // VERTICAL 1: X (TWITTER) POST COMPOSER
  if (activeApp === 'twitter_composer') {
    const charCount = composerText.length;
    return (
      <div className="h-full overflow-y-auto bg-white flex flex-col">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <button
            type="button"
            data-a11y-id="twitter_back_btn"
            onClick={() => onSelectApp('android_home')}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-bold text-slate-900">X · New Post Draft</span>
          <button
            type="button"
            data-a11y-id="publish_post_btn"
            onClick={() => setPostPublished(true)}
            className="min-h-[38px] px-4 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            Post
          </button>
        </div>

        <div className="p-4 space-y-3 flex-1">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500">Trending in India · Technology</div>
            <div className="text-xs font-bold text-slate-900">
              UPI crosses 16 billion monthly transactions & expands to 7 countries
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold shrink-0">
              AK
            </div>
            <div className="flex-1 space-y-2">
              <textarea
                data-a11y-id="twitter_post_input"
                data-a11y-desc="What is happening X post draft box"
                value={composerText}
                onChange={(e) => {
                  setPostPublished(false);
                  onChangeComposerText(e.target.value);
                }}
                onSelect={(e) => {
                  const el = e.currentTarget;
                  const start = el.selectionStart ?? 0;
                  const end = el.selectionEnd ?? 0;
                  const selected = el.value.slice(start, end).trim();
                  if (selected.length > 0) {
                    onSelectionDetected({
                      text: selected,
                      isEditable: true,
                      start,
                      end,
                      appName: 'X (Twitter)',
                    });
                  }
                }}
                placeholder="What's happening? Tap the floating Saathi widget and tell it your opinion on this trending news..."
                className="w-full h-48 p-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
              />
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className="tabular-nums">{charCount} / 280 chars</span>
                <button
                  type="button"
                  onClick={() =>
                    onQuickInvokeMode(
                      'create',
                      'Create a crisp Twitter post about UPI crossing 16 billion monthly transactions, and my opinion is that voice-first vernacular AI will bring the next 500M Indians online.'
                    )
                  }
                  className="font-semibold text-amber-700 hover:underline flex items-center gap-1"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Invoke Saathi Create
                </button>
              </div>
            </div>
          </div>

          {postPublished && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2 text-xs text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Your X post has been published.</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // VERTICAL 2: CHROME BROWSING KANNADA KARNATAKA GOVT PORTAL
  if (activeApp === 'chrome_kannada_portal') {
    return (
      <div className="h-full overflow-y-auto bg-slate-50 flex flex-col">
        {/* Chrome Mobile Address Bar */}
        <div className="px-3 py-2.5 border-b border-slate-200 bg-white flex items-center gap-2">
          <button
            type="button"
            data-a11y-id="chrome_back_btn"
            onClick={() => onSelectApp('android_home')}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex-1 min-h-[36px] bg-slate-100 rounded-full px-3 flex items-center gap-2 text-xs text-slate-700 truncate">
            <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span className="truncate">sevasindhu.karnataka.gov.in/gruhajyothi</span>
          </div>
        </div>

        <div className="p-4 space-y-3 flex-1">
          <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-900">
                Karnataka Government Portal (Kannada)
              </span>
              <button
                type="button"
                onClick={() => {
                  onSelectionDetected({
                    text: selectedNoticeText,
                    isEditable: false,
                    start: 0,
                    end: selectedNoticeText.length,
                    appName: 'Chrome · Karnataka Portal',
                  });
                  onAskSaathiWithSelection(selectedNoticeText);
                }}
                className="text-[11px] font-semibold text-amber-700 hover:underline shrink-0"
              >
                Select & Translate
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Highlight any Kannada words below, then tap the floating bubble to translate or explain them right on top of Chrome.
            </p>
            <textarea
              data-a11y-id="chrome_kannada_textarea"
              value={selectedNoticeText}
              onChange={(e) => onChangeSelectedNoticeText(e.target.value)}
              onSelect={(e) => {
                const el = e.currentTarget;
                const start = el.selectionStart ?? 0;
                const end = el.selectionEnd ?? 0;
                const selected = el.value.slice(start, end).trim();
                if (selected.length > 0) {
                  onSelectionDetected({
                    text: selected,
                    isEditable: false,
                    start,
                    end,
                    appName: 'Chrome · Karnataka Portal',
                  });
                }
              }}
              rows={9}
              className="w-full text-xs text-slate-900 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <button
            type="button"
            data-a11y-id="reset_kannada_btn"
            onClick={() => onChangeSelectedNoticeText(DEFAULT_KANNADA_PORTAL_TEXT)}
            className="text-[11px] font-semibold text-slate-600 hover:text-slate-900"
          >
            Reset sample Kannada circular
          </button>
        </div>
      </div>
    );
  }

  // VERTICAL 3: DIGILOCKER INTERACTIVE APP (LIVE SCREEN GUIDANCE + Q&A)
  if (activeApp === 'digilocker') {
    return (
      <div className="h-full overflow-y-auto bg-slate-50 flex flex-col">
        <div className="px-4 py-3 border-b border-indigo-900/10 bg-indigo-900 text-white flex items-center justify-between">
          <button
            type="button"
            data-a11y-id="digilocker_back_btn"
            onClick={() => {
              if (digiLockerScreen === 'home') {
                onSelectApp('android_home');
              } else if (digiLockerScreen === 'search' || digiLockerScreen === 'issued') {
                onChangeDigiLockerScreen('home');
              } else if (digiLockerScreen === 'aadhaar_form') {
                onChangeDigiLockerScreen('search');
              } else {
                onChangeDigiLockerScreen('aadhaar_form');
              }
            }}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-indigo-800"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-bold tracking-tight">DigiLocker</span>
          <button
            type="button"
            data-a11y-id="digilocker_reset_btn"
            onClick={() => {
              setAadhaarDownloaded(false);
              setAadhaarInput('');
              setOtpInput('');
              setAadhaarConsent(false);
              onChangeDigiLockerScreen('home');
            }}
            className="min-h-[40px] px-2 text-xs text-indigo-100 hover:text-white"
          >
            Reset
          </button>
        </div>

        <div className="p-4 space-y-3 flex-1">
          {digiLockerScreen === 'home' && (
            <>
              <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
                <div className="text-xs font-bold text-slate-900">Namaste, Aarav Kulkarni</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Digital Wallet for Authentic Government Documents
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-a11y-id="digilocker_issued_docs"
                  data-a11y-desc="Issued Documents"
                  onClick={() => onChangeDigiLockerScreen('issued')}
                  className="min-h-[76px] bg-white border border-slate-200 hover:border-indigo-500 rounded-2xl p-3 text-left"
                >
                  <FileText className="w-4 h-4 text-indigo-700 mb-1.5" />
                  <div className="text-xs font-bold text-slate-900">Issued Documents</div>
                  <div className="text-[11px] text-slate-500">Saved certificates</div>
                </button>

                <button
                  type="button"
                  data-a11y-id="digilocker_search_tab"
                  data-a11y-desc="Search Documents"
                  onClick={() => onChangeDigiLockerScreen('search')}
                  className="min-h-[76px] bg-white border border-slate-200 hover:border-indigo-500 rounded-2xl p-3 text-left"
                >
                  <Search className="w-4 h-4 text-amber-600 mb-1.5" />
                  <div className="text-xs font-bold text-slate-900">Search Documents</div>
                  <div className="text-[11px] text-slate-500">Fetch new IDs</div>
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2">
                <div className="text-xs font-bold text-slate-800">Quick Services</div>
                <button
                  type="button"
                  data-a11y-id="digilocker_uidai_shortcut"
                  onClick={() => onChangeDigiLockerScreen('search')}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs font-medium text-slate-800"
                >
                  <span>Central Government · UIDAI / PAN / Driving License</span>
                  <span className="text-indigo-700 font-semibold">Open</span>
                </button>
              </div>
            </>
          )}

          {digiLockerScreen === 'search' && (
            <>
              <div className="text-xs font-bold text-slate-800">Search Issuers & Documents</div>
              <button
                type="button"
                data-a11y-id="uidai_card"
                data-a11y-desc="Unique Identification Authority of India Aadhaar"
                onClick={() => onChangeDigiLockerScreen('aadhaar_form')}
                className="w-full text-left bg-white border border-slate-200 hover:border-indigo-600 rounded-2xl p-3.5 space-y-1"
              >
                <div className="text-xs font-bold text-slate-900">
                  Unique Identification Authority of India (UIDAI)
                </div>
                <div className="text-[11px] text-slate-500">Aadhaar Card · e-Aadhaar Download</div>
              </button>

              <button
                type="button"
                data-a11y-id="morth_card"
                onClick={() => onChangeDigiLockerScreen('issued')}
                className="w-full text-left bg-white border border-slate-200 rounded-2xl p-3.5 space-y-1"
              >
                <div className="text-xs font-bold text-slate-900">
                  Ministry of Road Transport & Highways
                </div>
                <div className="text-[11px] text-slate-500">Driving Licence · Vehicle RC</div>
              </button>

              <button
                type="button"
                data-a11y-id="incometax_card"
                onClick={() => onChangeDigiLockerScreen('issued')}
                className="w-full text-left bg-white border border-slate-200 rounded-2xl p-3.5 space-y-1"
              >
                <div className="text-xs font-bold text-slate-900">Income Tax Department</div>
                <div className="text-[11px] text-slate-500">PAN Verification Record</div>
              </button>
            </>
          )}

          {digiLockerScreen === 'aadhaar_form' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-3">
              <div className="text-xs font-bold text-slate-900">Fetch Aadhaar Card (UIDAI)</div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-700">
                  12-Digit Aadhaar Number
                </label>
                <input
                  type="password"
                  data-a11y-id="aadhaar_number_input"
                  data-a11y-sensitive="true"
                  value={aadhaarInput}
                  onChange={(e) => setAadhaarInput(e.target.value)}
                  placeholder="Enter your 12-digit Aadhaar privately"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  data-a11y-id="aadhaar_consent_check"
                  checked={aadhaarConsent}
                  onChange={(e) => setAadhaarConsent(e.target.checked)}
                  className="mt-1 w-4 h-4"
                />
                <span className="text-[11px] text-slate-600 leading-snug">
                  I provide my consent to share my Aadhaar details with DigiLocker for fetching e-Aadhaar.
                </span>
              </label>

              <button
                type="button"
                data-a11y-id="get_document_btn"
                onClick={() => onChangeDigiLockerScreen('otp_gate')}
                className="w-full min-h-[44px] bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl text-xs font-semibold"
              >
                Get Document (Send OTP)
              </button>
            </div>
          )}

          {digiLockerScreen === 'otp_gate' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-amber-800">
                <Lock className="w-4 h-4 shrink-0" />
                <span className="text-xs font-bold">UIDAI OTP Verification</span>
              </div>
              <p className="text-[11px] text-slate-600">
                Enter the 6-digit OTP sent to your Aadhaar-registered mobile number. Digital Saathi pauses here to keep your OTP private.
              </p>
              <input
                type="password"
                data-a11y-id="otp_input"
                data-a11y-sensitive="true"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="Enter 6-digit OTP"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-xs tracking-widest"
              />
              <button
                type="button"
                data-a11y-id="verify_otp_btn"
                onClick={() => onChangeDigiLockerScreen('issued')}
                className="w-full min-h-[44px] bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold"
              >
                Verify OTP & Continue
              </button>
            </div>
          )}

          {digiLockerScreen === 'issued' && (
            <div className="space-y-3">
              <div className="text-xs font-bold text-slate-800">Your Issued Documents</div>
              <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-900">Aadhaar Card</div>
                    <div className="text-[11px] text-slate-500">
                      Unique Identification Authority of India
                    </div>
                  </div>
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-a11y-id="download_aadhaar_pdf_btn"
                    onClick={() => setAadhaarDownloaded(true)}
                    className="flex-1 min-h-[44px] bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF
                  </button>
                </div>
                {aadhaarDownloaded && (
                  <div
                    data-a11y-id="aadhaar_download_success"
                    className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 text-xs text-emerald-900 flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>Aadhaar_Card_Verified.pdf saved to Downloads.</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // UNFAMILIAR HOSPITAL OPD PORTAL
  return (
    <div className="h-full overflow-y-auto bg-slate-50 flex flex-col">
      <div className="px-4 py-3 border-b border-slate-200 bg-teal-900 text-white flex items-center justify-between">
        <button
          type="button"
          data-a11y-id="hospital_back_btn"
          onClick={() => {
            if (hospitalScreen === 'landing') onSelectApp('android_home');
            else onChangeHospitalScreen('landing');
          }}
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-teal-800"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <span className="text-xs font-bold truncate">District e-Hospital OPD Portal</span>
        <Globe className="w-4 h-4 text-teal-200 shrink-0" />
      </div>

      <div className="p-4 space-y-3 flex-1">
        {hospitalScreen === 'landing' && (
          <>
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-1.5">
              <div className="flex items-center gap-2">
                <Hospital className="w-4 h-4 text-teal-700" />
                <span className="text-xs font-bold text-slate-900">Citizen Outpatient Desk (ORS)</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Unfamiliar civic portal demo: Gemini inspects the live DOM + screenshot without any hardcoded workflow.
              </p>
            </div>

            <button
              type="button"
              data-a11y-id="hospital_book_opd_btn"
              onClick={() => onChangeHospitalScreen('opd_form')}
              className="w-full min-h-[48px] bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-semibold"
            >
              e-OPD Counter Slip Registration
            </button>

            <button
              type="button"
              data-a11y-id="hospital_abha_btn"
              onClick={() => onChangeHospitalScreen('opd_form')}
              className="w-full min-h-[44px] bg-white border border-slate-200 text-slate-800 rounded-xl text-xs font-semibold"
            >
              ABHA Health ID Verification
            </button>

            <button
              type="button"
              data-a11y-id="hospital_lab_reports_btn"
              onClick={() => onChangeHospitalScreen('landing')}
              className="w-full min-h-[44px] bg-white border border-slate-200 text-slate-800 rounded-xl text-xs font-semibold"
            >
              Diagnostic Lab Queue Status
            </button>
          </>
        )}

        {hospitalScreen === 'opd_form' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-3">
            <div className="text-xs font-bold text-slate-900">Patient OPD Slip Form</div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-700">Patient Full Name</label>
              <input
                type="text"
                data-a11y-id="hospital_patient_name"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Enter full name"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-700">Specialty Clinic</label>
              <select
                data-a11y-id="hospital_department_select"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-xs bg-white"
              >
                <option>General Medicine</option>
                <option>Orthopaedics</option>
                <option>Ophthalmology</option>
                <option>Paediatrics</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-[11px] text-slate-700">
              <input
                type="checkbox"
                data-a11y-id="hospital_pmjay_checkbox"
                checked={abhaChecked}
                onChange={(e) => setAbhaChecked(e.target.checked)}
              />
              <span>Senior Citizen / Ayushman Bharat Priority Counter</span>
            </label>

            <button
              type="button"
              data-a11y-id="hospital_generate_slip_btn"
              onClick={() => onChangeHospitalScreen('token_slip')}
              className="w-full min-h-[44px] bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-semibold"
            >
              Generate OPD Token Slip
            </button>
          </div>
        )}

        {hospitalScreen === 'token_slip' && (
          <div
            data-a11y-id="hospital_token_confirmed"
            className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-2"
          >
            <div className="flex items-center gap-2 text-emerald-900">
              <UserCheck className="w-4 h-4 text-emerald-700" />
              <span className="text-xs font-bold">OPD Token #OPD-408 Confirmed</span>
            </div>
            <p className="text-xs text-emerald-800">
              Patient: {patientName || 'Citizen Guest'} · {department} · Counter 3 (9:30 AM)
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
