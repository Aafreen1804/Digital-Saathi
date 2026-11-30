import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Battery,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  FileText,
  Languages,
  ShieldCheck,
  Signal,
  Sparkles,
  Wifi,
} from 'lucide-react';
import {
  AndroidSandboxApps,
  DEFAULT_KANNADA_PORTAL_TEXT,
  type DigiLockerScreen,
  type HospitalScreen,
} from './components/AndroidSandboxApps';
import {
  FloatingSaathiOverlay,
  ScreenHighlightOverlay,
  type LiveTextSelection,
  type WidgetVertical,
} from './components/FloatingSaathiOverlay';
import { ExternalScreenLab } from './components/ExternalScreenLab';
import { AndroidCodeBrowser } from './components/AndroidCodeBrowser';
import { ArchitectureView } from './components/ArchitectureView';
import { LANGUAGE_LIST, SUPPORTED_LANGUAGES } from './data/languages';
import { extractAccessibilityContext } from './utils/accessibilityExtractor';
import {
  speakMultilingualText,
  startVoiceRecognition,
  stopSpeaking,
} from './utils/speechManager';
import type {
  AccessibilityNode,
  InteractionRecord,
  NavigationStepResult,
  PermissionState,
  SaathiResponse,
  SandboxAppId,
  SupportedLanguageCode,
} from './types/saathi';

type TopTab = 'companion' | 'live_screen' | 'android_code' | 'architecture';

const APP_SWITCHER_TABS: Array<{ id: SandboxAppId; label: string }> = [
  { id: 'android_home', label: 'Phone Home' },
  { id: 'twitter_composer', label: 'X (Twitter)' },
  { id: 'chrome_kannada_portal', label: 'Chrome (KN)' },
  { id: 'digilocker', label: 'DigiLocker' },
  { id: 'hospital_portal', label: 'Hospital' },
  { id: 'saathi_home', label: 'Saathi App' },
];

export default function App() {
  const [topTab, setTopTab] = useState<TopTab>('companion');
  const [activeApp, setActiveApp] = useState<SandboxAppId>('android_home');
  const [language, setLanguage] = useState<SupportedLanguageCode>(() => {
    const saved = localStorage.getItem('saathi_language');
    if (saved === 'hi' || saved === 'kn' || saved === 'ta' || saved === 'te' || saved === 'en') {
      return saved;
    }
    return 'en';
  });

  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(() => {
    return localStorage.getItem('saathi_onboarded') === 'true';
  });

  const [permissions, setPermissions] = useState<PermissionState>({
    microphone: true,
    accessibility: true,
    overlay: true,
    screenCapture: true,
  });

  const [floatingVisible, setFloatingVisible] = useState(true);
  const [overlayExpanded, setOverlayExpanded] = useState(false);
  const [modeHint, setModeHint] = useState<WidgetVertical>('create');
  const [promptText, setPromptText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [screenSharingActive, setScreenSharingActive] = useState(false);
  const [showInspector, setShowInspector] = useState(false);

  // App-specific interactive states
  const [composerText, setComposerText] = useState('');
  const [selectedNoticeText, setSelectedNoticeText] = useState(DEFAULT_KANNADA_PORTAL_TEXT);
  const [digiLockerScreen, setDigiLockerScreen] = useState<DigiLockerScreen>('home');
  const [hospitalScreen, setHospitalScreen] = useState<HospitalScreen>('landing');
  const [liveSelection, setLiveSelection] = useState<LiveTextSelection | null>(null);

  // AI response & Navigation states
  const [aiResponse, setAiResponse] = useState<SaathiResponse | null>(null);
  const [editedContent, setEditedContent] = useState('');
  const [conversationHistory, setConversationHistory] = useState<
    Array<{ role: 'user' | 'assistant'; text: string }>
  >([]);
  const [lastSubmittedPrompt, setLastSubmittedPrompt] = useState('');

  const [navGoal, setNavGoal] = useState('');
  const [navStep, setNavStep] = useState<NavigationStepResult | null>(null);
  const [navStack, setNavStack] = useState<NavigationStepResult[]>([]);
  const [navChatHistory, setNavChatHistory] = useState<
    Array<{ role: 'user' | 'assistant'; text: string }>
  >([]);

  // Inspector snapshots (real extracted data)
  const [inspectedNodes, setInspectedNodes] = useState<AccessibilityNode[]>([]);
  const [inspectedScreenshot, setInspectedScreenshot] = useState<string>('');
  const [recentInteractions, setRecentInteractions] = useState<InteractionRecord[]>(() => {
    try {
      const raw = localStorage.getItem('saathi_recent');
      return raw ? (JSON.parse(raw) as InteractionRecord[]) : [];
    } catch {
      return [];
    }
  });

  // Speech state
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsFallbackNote, setTtsFallbackNote] = useState<string | undefined>(undefined);

  const phoneViewportRef = useRef<HTMLDivElement | null>(null);
  const stopVoiceRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    localStorage.setItem('saathi_language', language);
  }, [language]);

  const saveRecentInteraction = useCallback((record: InteractionRecord) => {
    setRecentInteractions((prev) => {
      const next = [record, ...prev].slice(0, 8);
      localStorage.setItem('saathi_recent', JSON.stringify(next));
      return next;
    });
  }, []);

  const captureScreenContext = useCallback(() => {
    if (!permissions.accessibility && !permissions.screenCapture) {
      return { nodes: [] as AccessibilityNode[], screenshotBase64: '' };
    }
    const extracted = extractAccessibilityContext(phoneViewportRef.current);
    const nodes = permissions.accessibility ? extracted.nodes : [];
    const screenshotBase64 = permissions.screenCapture ? extracted.screenshotBase64 : '';
    setInspectedNodes(nodes);
    setInspectedScreenshot(screenshotBase64);
    return { nodes, screenshotBase64 };
  }, [permissions.accessibility, permissions.screenCapture]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const extracted = extractAccessibilityContext(phoneViewportRef.current);
      setInspectedNodes(extracted.nodes);
      setInspectedScreenshot(extracted.screenshotBase64);
    }, 80);
    return () => clearTimeout(timer);
  }, [activeApp, digiLockerScreen, hospitalScreen, onboardingCompleted]);

  const stopVoiceCapture = useCallback(() => {
    stopVoiceRef.current?.();
    stopVoiceRef.current = null;
    setIsListening(false);
  }, []);

  const startVoiceCapture = useCallback(
    (onSpokenFinal: (text: string) => void) => {
      stopVoiceRef.current?.();
      setErrorMessage(null);
      setIsListening(true);
      stopVoiceRef.current = startVoiceRecognition({
        language,
        onInterim: (txt) => setPromptText(txt),
        onFinal: (txt) => {
          setPromptText(txt);
          setIsListening(false);
          if (txt.trim()) {
            onSpokenFinal(txt.trim());
          }
        },
        onError: (msg) => {
          setErrorMessage(msg);
          setIsListening(false);
        },
        onEnd: () => setIsListening(false),
      });
    },
    [language]
  );

  const handleSpeak = (text: string, lang: SupportedLanguageCode) => {
    speakMultilingualText(text, lang, (status) => {
      setIsSpeaking(status.speaking);
      setTtsFallbackNote(status.fallbackNote);
    });
  };

  const runNavigationStep = useCallback(
    async (
      goalToRun: string,
      historySteps: string[],
      options?: {
        langOverride?: SupportedLanguageCode;
        followUpQuestion?: string;
        forceScreenShare?: boolean;
      }
    ) => {
      const activeLang = options?.langOverride || language;
      const isScreenShared = options?.forceScreenShare ?? screenSharingActive;
      if (!isScreenShared) {
        setErrorMessage('Enable Screen Sharing above so Digital Saathi can see your live screen.');
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);
      setAiResponse(null);

      const { nodes, screenshotBase64 } = captureScreenContext();
      if (nodes.length === 0 && !screenshotBase64) {
        setIsLoading(false);
        setErrorMessage(
          'Screen Capture & Accessibility permissions are off. Enable them in Saathi App to inspect screens.'
        );
        return;
      }

      try {
        const res = await fetch('/api/saathi/navigate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            goal: goalToRun,
            preferredLanguage: activeLang,
            accessibilityNodes: nodes,
            screenshotBase64,
            stepHistory: historySteps,
            followUpQuestion: options?.followUpQuestion,
            conversationHistory: navChatHistory,
            appContextHint: `${activeApp} (${digiLockerScreen} / ${hospitalScreen})`,
            useWebResearch: true,
          }),
        });
        const data = (await res.json()) as NavigationStepResult & { error?: string };
        if (!res.ok) throw new Error(data.error || 'Navigation analysis failed.');

        setNavGoal(goalToRun);
        setNavStep(data);

        if (options?.followUpQuestion) {
          setNavChatHistory((prev) => [
            ...prev,
            { role: 'user', text: options.followUpQuestion! },
            { role: 'assistant', text: data.instruction },
          ]);
        } else if (historySteps.length === 0) {
          setNavChatHistory([{ role: 'assistant', text: data.instruction }]);
        } else {
          setNavChatHistory((prev) => [
            ...prev,
            { role: 'assistant', text: `Step ${data.stepNumber}: ${data.instruction}` },
          ]);
        }

        if (data.spokenInstruction) {
          handleSpeak(data.spokenInstruction, activeLang);
        }

        if (historySteps.length === 0 && !options?.followUpQuestion) {
          saveRecentInteraction({
            id: String(Date.now()),
            timestamp: Date.now(),
            intent: 'NAVIGATE',
            language: activeLang,
            prompt: goalToRun,
            summary: data.instruction,
            appContext: activeApp,
          });
        }
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to analyze screen.');
      } finally {
        setIsLoading(false);
      }
    },
    [
      activeApp,
      captureScreenContext,
      digiLockerScreen,
      hospitalScreen,
      language,
      navChatHistory,
      saveRecentInteraction,
      screenSharingActive,
    ]
  );

  const runRespond = useCallback(
    async (
      instructionText: string,
      options?: {
        forceMode?: WidgetVertical;
        selectedTextOverride?: string;
        langOverride?: SupportedLanguageCode;
      }
    ) => {
      const effectiveMode = options?.forceMode || modeHint;
      const effectiveLang = options?.langOverride || language;
      const trimmed = instructionText.trim();
      if (!trimmed) return;

      setLastSubmittedPrompt(trimmed);
      setOverlayExpanded(true);
      setFloatingVisible(true);

      if (effectiveMode === 'navigate') {
        setScreenSharingActive(true);
        setNavStack([]);
        await runNavigationStep(trimmed, [], {
          langOverride: effectiveLang,
          forceScreenShare: true,
        });
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);
      setNavStep(null);

      const shouldIncludeScreen =
        effectiveMode === 'understand' || activeApp === 'chrome_kannada_portal';
      const screenCtx = shouldIncludeScreen ? captureScreenContext() : { nodes: [], screenshotBase64: '' };

      try {
        const res = await fetch('/api/saathi/respond', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            instruction: trimmed,
            preferredLanguage: effectiveLang,
            modeHint: effectiveMode,
            selectedText:
              options?.selectedTextOverride ??
              liveSelection?.text ??
              (activeApp === 'chrome_kannada_portal' ? selectedNoticeText : ''),
            appContext: activeApp,
            accessibilityNodes: screenCtx.nodes,
            screenshotBase64: screenCtx.screenshotBase64,
            conversationHistory,
          }),
        });

        const data = (await res.json()) as SaathiResponse & { error?: string };
        if (!res.ok) throw new Error(data.error || 'Digital Saathi could not process this request.');

        setAiResponse(data);
        setEditedContent(data.generatedContent);
        setConversationHistory((prev) =>
          [
            ...prev,
            { role: 'user' as const, text: trimmed },
            { role: 'assistant' as const, text: data.generatedContent },
          ].slice(-6)
        );

        if (data.spokenReply) {
          handleSpeak(data.spokenReply, data.responseLanguage);
        }

        saveRecentInteraction({
          id: String(Date.now()),
          timestamp: Date.now(),
          intent: data.intent,
          language: data.responseLanguage,
          prompt: trimmed,
          summary: data.title,
          appContext: activeApp,
        });
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Request failed.');
      } finally {
        setIsLoading(false);
      }
    },
    [
      activeApp,
      captureScreenContext,
      conversationHistory,
      language,
      liveSelection,
      modeHint,
      runNavigationStep,
      saveRecentInteraction,
      selectedNoticeText,
    ]
  );

  const activeHighlightBox = useMemo(() => {
    if (!navStep) return null;
    if (navStep.targetNodeId) {
      const matched = inspectedNodes.find((n) => n.nodeId === navStep.targetNodeId);
      if (matched) {
        return {
          xmin: matched.bounds.x,
          ymin: matched.bounds.y,
          xmax: matched.bounds.x + matched.bounds.width,
          ymax: matched.bounds.y + matched.bounds.height,
        };
      }
    }
    return navStep.highlightBox ?? null;
  }, [inspectedNodes, navStep]);

  const handleLaunchHackathonDemo = (
    demo:
      | 'twitter_create'
      | 'instagram_hampi'
      | 'chrome_kannada'
      | 'digilocker_navigate'
      | 'hospital_navigate'
  ) => {
    stopVoiceCapture();
    setTopTab('companion');
    setFloatingVisible(true);
    setOverlayExpanded(true);
    setConversationHistory([]);
    setNavStep(null);
    setNavStack([]);
    setNavChatHistory([]);
    setAiResponse(null);
    setLiveSelection(null);

    if (demo === 'twitter_create') {
      const prompt =
        'I want to create a Twitter post about UPI crossing 16 billion monthly transactions, and my opinion is that voice-first vernacular AI will bring the next 500M Indians online.';
      setActiveApp('twitter_composer');
      setModeHint('create');
      setLanguage('en');
      setPromptText(prompt);
      setTimeout(() => runRespond(prompt, { forceMode: 'create', langOverride: 'en' }), 120);
    } else if (demo === 'instagram_hampi') {
      const prompt =
        'Create a quirky Instagram caption about my visit to Hampi with lots of emojis.';
      setActiveApp('twitter_composer');
      setModeHint('create');
      setLanguage('en');
      setPromptText(prompt);
      setTimeout(() => runRespond(prompt, { forceMode: 'create', langOverride: 'en' }), 120);
    } else if (demo === 'chrome_kannada') {
      const prompt = 'Translate this Kannada government notice to English and summarize the key points.';
      setActiveApp('chrome_kannada_portal');
      setModeHint('understand');
      setLanguage('en');
      setLiveSelection({
        text: selectedNoticeText,
        isEditable: false,
        start: 0,
        end: selectedNoticeText.length,
        appName: 'Chrome · Karnataka Portal',
      });
      setPromptText(prompt);
      setTimeout(
        () =>
          runRespond(prompt, {
            forceMode: 'understand',
            selectedTextOverride: selectedNoticeText,
            langOverride: 'en',
          }),
        120
      );
    } else if (demo === 'digilocker_navigate') {
      const prompt = 'Help me download my Aadhaar card from DigiLocker.';
      setActiveApp('digilocker');
      setDigiLockerScreen('home');
      setModeHint('navigate');
      setScreenSharingActive(true);
      setLanguage('en');
      setPromptText(prompt);
      setTimeout(
        () =>
          runNavigationStep(prompt, [], {
            langOverride: 'en',
            forceScreenShare: true,
          }),
        150
      );
    } else if (demo === 'hospital_navigate') {
      const prompt = 'Guide me to register for an OPD slip on this unfamiliar hospital portal.';
      setActiveApp('hospital_portal');
      setHospitalScreen('landing');
      setModeHint('navigate');
      setScreenSharingActive(true);
      setLanguage('en');
      setPromptText(prompt);
      setTimeout(
        () =>
          runNavigationStep(prompt, [], {
            langOverride: 'en',
            forceScreenShare: true,
          }),
        150
      );
    }
  };

  const handleVoiceSubmission = useCallback(
    (spoken: string) => {
      if (modeHint === 'navigate' && navStep && navGoal) {
        const historyStrings = navStack.map((s) => `Step ${s.stepNumber}: ${s.instruction}`);
        runNavigationStep(navGoal, historyStrings, { followUpQuestion: spoken });
      } else {
        runRespond(spoken);
      }
    },
    [modeHint, navGoal, navStack, navStep, runNavigationStep, runRespond]
  );

  const handleToggleVoice = useCallback(() => {
    if (isListening) {
      stopVoiceCapture();
      return;
    }
    startVoiceCapture(handleVoiceSubmission);
  }, [handleVoiceSubmission, isListening, startVoiceCapture, stopVoiceCapture]);

  const handleToggleOverlayExpand = useCallback(
    (open: boolean) => {
      setOverlayExpanded(open);
      if (open) {
        if (liveSelection) {
          setModeHint('understand');
        }
        startVoiceCapture(handleVoiceSubmission);
      } else {
        stopVoiceCapture();
      }
    },
    [handleVoiceSubmission, liveSelection, startVoiceCapture, stopVoiceCapture]
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setTopTab('companion');
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Digital Saathi
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          {(
            [
              { id: 'companion', label: 'Hackathon Demo' },
              { id: 'live_screen', label: 'Live Screen' },
              { id: 'android_code', label: 'Android APK' },
              { id: 'architecture', label: 'Architecture' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTopTab(tab.id)}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                topTab === tab.id
                  ? 'border-amber-600 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setTopTab('companion');
              setFloatingVisible(true);
              handleToggleOverlayExpand(!overlayExpanded);
            }}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            {floatingVisible && overlayExpanded ? 'Collapse to Bubble' : 'Open Floating Bubble'}
          </button>
        </div>
      </header>

      {/* Mobile Tab Bar */}
      <div className="md:hidden bg-white border-b border-slate-200 px-3 py-2 flex items-center gap-2 overflow-x-auto">
        {(
          [
            { id: 'companion', label: 'Hackathon Demo' },
            { id: 'live_screen', label: 'Live Screen' },
            { id: 'android_code', label: 'Android APK' },
            { id: 'architecture', label: 'Architecture' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setTopTab(tab.id)}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
              topTab === tab.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <main className="flex-1">
        {topTab === 'companion' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 lg:py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Android Phone Running in Background Mode */}
            <div className="lg:col-span-5 flex flex-col items-center space-y-3">
              {/* App Switcher */}
              <div className="w-full max-w-[392px] flex items-center gap-1 p-1 bg-slate-200/80 rounded-xl overflow-x-auto">
                {APP_SWITCHER_TABS.map((appTab) => (
                  <button
                    key={appTab.id}
                    type="button"
                    onClick={() => {
                      setActiveApp(appTab.id);
                      setNavStep(null);
                      if (appTab.id === 'saathi_home') setOnboardingCompleted(true);
                    }}
                    className={`flex-1 min-h-[36px] px-2 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      activeApp === appTab.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {appTab.label}
                  </button>
                ))}
              </div>

              {/* Android Phone Frame */}
              <div className="w-full max-w-[392px] h-[680px] bg-slate-950 rounded-[36px] p-2.5 shadow-xl border border-slate-800 flex flex-col">
                <div className="px-5 py-1.5 flex items-center justify-between text-[11px] text-slate-200 shrink-0">
                  <span className="font-semibold tabular-nums">9:41</span>
                  <div className="w-16 h-3.5 rounded-full bg-slate-900" />
                  <div className="flex items-center gap-1.5">
                    <Signal className="w-3 h-3" />
                    <Wifi className="w-3 h-3" />
                    <Battery className="w-3.5 h-3.5" />
                  </div>
                </div>

                <div
                  ref={phoneViewportRef}
                  data-screen-title={activeApp}
                  onMouseUp={() => {
                    const sel = window.getSelection();
                    const text = sel?.toString().trim() ?? '';
                    if (text.length < 2) return;
                    const anchorEl =
                      sel?.anchorNode instanceof Element
                        ? sel.anchorNode
                        : sel?.anchorNode?.parentElement;
                    if (!anchorEl) return;
                    if (anchorEl.closest('[data-saathi-overlay="true"]')) return;
                    if (anchorEl.closest('[data-a11y-sensitive="true"], input[type="password"]')) return;
                    setLiveSelection({
                      text: text.slice(0, 600),
                      isEditable: false,
                      appName: activeApp,
                    });
                  }}
                  className="relative flex-1 bg-white rounded-[26px] overflow-hidden"
                >
                  <AndroidSandboxApps
                    activeApp={activeApp}
                    onSelectApp={(app) => {
                      setActiveApp(app);
                      setNavStep(null);
                    }}
                    language={language}
                    onChangeLanguage={setLanguage}
                    permissions={permissions}
                    onTogglePermission={(key) =>
                      setPermissions((p) => ({ ...p, [key]: !p[key] }))
                    }
                    floatingEnabled={floatingVisible}
                    onToggleFloating={() => setFloatingVisible((v) => !v)}
                    onboardingCompleted={onboardingCompleted}
                    onCompleteOnboarding={() => {
                      localStorage.setItem('saathi_onboarded', 'true');
                      setOnboardingCompleted(true);
                    }}
                    recentInteractions={recentInteractions}
                    composerText={composerText}
                    onChangeComposerText={setComposerText}
                    selectedNoticeText={selectedNoticeText}
                    onChangeSelectedNoticeText={setSelectedNoticeText}
                    onAskSaathiWithSelection={(text) => {
                      setModeHint('understand');
                      setOverlayExpanded(true);
                      setFloatingVisible(true);
                      const q = `Translate this into ${SUPPORTED_LANGUAGES[language].name} and summarize the key points.`;
                      setPromptText(q);
                      runRespond(q, { forceMode: 'understand', selectedTextOverride: text });
                    }}
                    onQuickInvokeMode={(mode, presetPrompt) => {
                      setModeHint(mode);
                      setFloatingVisible(true);
                      setOverlayExpanded(true);
                      if (presetPrompt) {
                        setPromptText(presetPrompt);
                      }
                    }}
                    digiLockerScreen={digiLockerScreen}
                    onChangeDigiLockerScreen={setDigiLockerScreen}
                    hospitalScreen={hospitalScreen}
                    onChangeHospitalScreen={setHospitalScreen}
                    onSelectionDetected={(sel) => setLiveSelection(sel)}
                    onMinimizeToBackground={() => {
                      setFloatingVisible(true);
                      setOverlayExpanded(false);
                      setActiveApp('android_home');
                    }}
                  />

                  <ScreenHighlightOverlay
                    box={activeHighlightBox}
                    label={navStep?.targetLabel}
                  />

                  <FloatingSaathiOverlay
                    visible={floatingVisible}
                    expanded={overlayExpanded}
                    onToggleExpand={handleToggleOverlayExpand}
                    language={language}
                    onChangeLanguage={setLanguage}
                    modeHint={modeHint}
                    onChangeModeHint={(m) => {
                      setModeHint(m);
                      setErrorMessage(null);
                    }}
                    promptText={promptText}
                    liveSelection={liveSelection}
                    onClearSelection={() => setLiveSelection(null)}
                    isListening={isListening}
                    onToggleVoice={handleToggleVoice}
                    isLoading={isLoading}
                    errorMessage={errorMessage}
                    screenSharingActive={screenSharingActive}
                    onToggleScreenSharing={(enabled) => {
                      setScreenSharingActive(enabled);
                      setErrorMessage(null);
                    }}
                    aiResponse={aiResponse}
                    editedContent={editedContent}
                    onChangeEditedContent={setEditedContent}
                    onSubmitPrompt={(override) => runRespond(override || promptText)}
                    onRegenerate={() => {
                      if (lastSubmittedPrompt) runRespond(lastSubmittedPrompt);
                    }}
                    onInsertOrReplaceInApp={(text) => {
                      if (
                        activeApp === 'twitter_composer' &&
                        liveSelection?.isEditable &&
                        typeof liveSelection.start === 'number' &&
                        typeof liveSelection.end === 'number' &&
                        liveSelection.end >= liveSelection.start
                      ) {
                        const updated =
                          composerText.slice(0, liveSelection.start) +
                          text +
                          composerText.slice(liveSelection.end);
                        setComposerText(updated);
                      } else {
                        setComposerText(text);
                        setActiveApp('twitter_composer');
                      }
                      setLiveSelection(null);
                      handleToggleOverlayExpand(false);
                    }}
                    canInsertIntoApp={
                      activeApp === 'twitter_composer' ||
                      Boolean(liveSelection?.isEditable) ||
                      aiResponse?.intent === 'CREATE'
                    }
                    navStep={navStep}
                    navChatHistory={navChatHistory}
                    navHistoryCount={navStack.length}
                    onNextNavStep={() => {
                      if (!navStep) return;
                      const updatedStack = [...navStack, navStep];
                      setNavStack(updatedStack);
                      const historyStrings = updatedStack.map(
                        (s) => `Step ${s.stepNumber}: ${s.instruction}`
                      );
                      runNavigationStep(navGoal, historyStrings);
                    }}
                    onPrevNavStep={() => {
                      if (navStack.length === 0) return;
                      const prev = navStack[navStack.length - 1];
                      setNavStack((s) => s.slice(0, -1));
                      setNavStep(prev);
                    }}
                    onDoneNav={() => {
                      setNavStep(null);
                      setNavStack([]);
                      setNavChatHistory([]);
                      setOverlayExpanded(false);
                    }}
                    isSpeaking={isSpeaking}
                    ttsFallbackNote={ttsFallbackNote}
                    onSpeakText={handleSpeak}
                    onStopSpeaking={() => {
                      stopSpeaking();
                      setIsSpeaking(false);
                    }}
                  />
                </div>

                <div className="pt-2 pb-1 flex items-center justify-center shrink-0">
                  <div className="w-24 h-1 rounded-full bg-slate-700" />
                </div>
              </div>
            </div>

            {/* Right Column: Hackathon Stage & 3 Solution Verticals */}
            <div className="lg:col-span-7 space-y-6">
              <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5 max-w-xl">
                    <p className="text-xs font-semibold text-amber-700">
                      डिजिटल साथी · Always-Available Background AI Layer
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
                      One floating widget across every app on your Android phone.
                    </h1>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Install once, minimize Digital Saathi to the background, and use its floating widget over X, Chrome, DigiLocker, or any unfamiliar portal.
                    </p>
                  </div>
                  <a
                    href="/api/android/download-project.zip"
                    download="digital-saathi-android.zip"
                    className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Android Project</span>
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 mr-1">
                    <Languages className="w-4 h-4" />
                    Language:
                  </span>
                  {LANGUAGE_LIST.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => setLanguage(lang.code)}
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold transition-colors ${
                        language === lang.code
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {lang.nativeName} · {lang.name}
                    </button>
                  ))}
                </div>
              </section>

              {/* 3 Hackathon Demo Verticals */}
              <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Three Solution Verticals (Click to Run Live Demo)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Each button opens the target phone app, invokes the floating widget, and runs a real Gemini request.
                  </p>
                </div>

                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => handleLaunchHackathonDemo('twitter_create')}
                    className="w-full text-left p-4 rounded-xl border border-slate-200 hover:border-amber-600 bg-slate-50/70 hover:bg-amber-50/40 transition-colors flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-amber-800">Vertical 1 · Create</div>
                      <div className="text-sm font-bold text-slate-900">
                        X (Twitter) Post from Trending News + Your Opinion
                      </div>
                      <p className="text-xs text-slate-600">
                        Opens X draft composer, speaks your take on trending UPI news, generates a sharp post, and inserts it straight into X.
                      </p>
                    </div>
                    <Sparkles className="w-5 h-5 text-amber-600 shrink-0 mt-1" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleLaunchHackathonDemo('chrome_kannada')}
                    className="w-full text-left p-4 rounded-xl border border-slate-200 hover:border-indigo-600 bg-slate-50/70 hover:bg-indigo-50/40 transition-colors flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-indigo-800">Vertical 2 · Edit & Analyze</div>
                      <div className="text-sm font-bold text-slate-900">
                        Translate & Summarize Kannada Govt Portal in Chrome
                      </div>
                      <p className="text-xs text-slate-600">
                        Selects a Kannada BESCOM / Seva Sindhu circular in Chrome for a non-Kannada resident and translates + summarizes it into plain English.
                      </p>
                    </div>
                    <FileText className="w-5 h-5 text-indigo-700 shrink-0 mt-1" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleLaunchHackathonDemo('digilocker_navigate')}
                    className="w-full text-left p-4 rounded-xl border border-slate-200 hover:border-emerald-700 bg-slate-50/70 hover:bg-emerald-50/40 transition-colors flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-emerald-800">
                        Vertical 3 · Navigate Screen (Live Screen Sharing + Q&A)
                      </div>
                      <div className="text-sm font-bold text-slate-900">
                        Step-by-Step Aadhaar Download in DigiLocker with Follow-Up Q&A
                      </div>
                      <p className="text-xs text-slate-600">
                        Enables Screen Sharing, highlights exact UI buttons step-by-step, pauses safely at OTP, and answers back-and-forth questions with full screen context.
                      </p>
                    </div>
                    <Compass className="w-5 h-5 text-emerald-700 shrink-0 mt-1" />
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => handleLaunchHackathonDemo('instagram_hampi')}
                    className="font-semibold text-amber-700 hover:underline"
                  >
                    Try Quirky Hampi Instagram Caption
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchHackathonDemo('hospital_navigate')}
                    className="font-semibold text-teal-800 hover:underline"
                  >
                    Test Unfamiliar Hospital Portal
                  </button>
                </div>
              </section>

              {/* Collapsible Live Screen Intelligence Inspector */}
              <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowInspector((s) => !s)}
                  className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      Under the Hood · Live Screen Context & Accessibility Tree
                    </div>
                    <div className="text-xs text-slate-500">
                      {inspectedNodes.length} UI nodes extracted from active screen · Sensitive fields masked
                    </div>
                  </div>
                  {showInspector ? (
                    <ChevronUp className="w-4 h-4 text-slate-600" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-600" />
                  )}
                </button>

                {showInspector && (
                  <div className="px-6 pb-6 pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                    <div className="sm:col-span-4 space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-600">
                        Captured Screen Snapshot
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-100 overflow-hidden aspect-[9/15] flex items-center justify-center">
                        {inspectedScreenshot ? (
                          <img
                            src={inspectedScreenshot}
                            alt="Extracted screen snapshot sent to Gemini"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <span className="text-[11px] text-slate-500 p-3 text-center">
                            No snapshot captured yet
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="sm:col-span-8 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                        <span>Extracted Accessibility Nodes</span>
                        <span className="tabular-nums">{inspectedNodes.length} nodes</span>
                      </div>
                      <div className="bg-slate-950 text-slate-100 rounded-xl p-3 font-mono text-[11px] leading-relaxed max-h-[240px] overflow-y-auto">
                        <pre>{JSON.stringify(inspectedNodes.slice(0, 10), null, 2)}</pre>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-emerald-800 pt-1">
                        <ShieldCheck className="w-4 h-4 text-emerald-700" />
                        <span>Password, Aadhaar, and OTP inputs are masked before AI calls.</span>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {topTab === 'live_screen' && (
          <ExternalScreenLab language={language} onChangeLanguage={setLanguage} />
        )}

        {topTab === 'android_code' && <AndroidCodeBrowser />}

        {topTab === 'architecture' && <ArchitectureView />}
      </main>
    </div>
  );
}
