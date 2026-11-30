import React, { useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  Lock,
  Mic,
  MicOff,
  Minimize2,
  RefreshCw,
  Replace,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LANGUAGE_LIST, SUPPORTED_LANGUAGES } from '../data/languages';
import type {
  HighlightBox,
  NavigationStepResult,
  SaathiResponse,
  SupportedLanguageCode,
} from '../types/saathi';

export interface LiveTextSelection {
  text: string;
  isEditable: boolean;
  start?: number;
  end?: number;
  appName: string;
}

export type WidgetVertical = 'understand' | 'create' | 'navigate';

interface FloatingSaathiOverlayProps {
  visible: boolean;
  expanded: boolean;
  onToggleExpand: (open: boolean) => void;
  language: SupportedLanguageCode;
  onChangeLanguage: (lang: SupportedLanguageCode) => void;
  modeHint: WidgetVertical;
  onChangeModeHint: (mode: WidgetVertical) => void;
  promptText: string;
  liveSelection: LiveTextSelection | null;
  onClearSelection: () => void;
  isListening: boolean;
  onToggleVoice: () => void;
  isLoading: boolean;
  errorMessage: string | null;
  screenSharingActive: boolean;
  onToggleScreenSharing: (enabled: boolean) => void;
  aiResponse: SaathiResponse | null;
  editedContent: string;
  onChangeEditedContent: (text: string) => void;
  onSubmitPrompt: (overridePrompt?: string) => void;
  onRegenerate: () => void;
  onInsertOrReplaceInApp: (text: string) => void;
  canInsertIntoApp: boolean;
  navStep: NavigationStepResult | null;
  navChatHistory: Array<{ role: 'user' | 'assistant'; text: string }>;
  navHistoryCount: number;
  onNextNavStep: () => void;
  onPrevNavStep: () => void;
  onDoneNav: () => void;
  isSpeaking: boolean;
  ttsFallbackNote?: string;
  onSpeakText: (text: string, lang: SupportedLanguageCode) => void;
  onStopSpeaking: () => void;
}

export const FloatingSaathiOverlay: React.FC<FloatingSaathiOverlayProps> = ({
  visible,
  expanded,
  onToggleExpand,
  language,
  onChangeLanguage,
  modeHint,
  onChangeModeHint,
  promptText,
  liveSelection,
  onClearSelection,
  isListening,
  onToggleVoice,
  isLoading,
  errorMessage,
  screenSharingActive,
  onToggleScreenSharing,
  aiResponse,
  editedContent,
  onChangeEditedContent,
  onSubmitPrompt,
  onRegenerate,
  onInsertOrReplaceInApp,
  canInsertIntoApp,
  navStep,
  navChatHistory,
  navHistoryCount,
  onNextNavStep,
  onPrevNavStep,
  onDoneNav,
  isSpeaking,
  ttsFallbackNote,
  onSpeakText,
  onStopSpeaking,
}) => {
  const [bubblePos, setBubblePos] = useState({ x: 296, y: 500 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(
    null
  );
  const [copied, setCopied] = useState(false);

  if (!visible) return null;

  const langMeta = SUPPORTED_LANGUAGES[language];

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: bubblePos.x,
      origY: bubblePos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    setBubblePos({
      x: Math.max(10, Math.min(308, dragRef.current.origX + dx)),
      y: Math.max(44, Math.min(542, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    const moved = dragRef.current?.moved;
    dragRef.current = null;
    if (!moved) {
      onToggleExpand(true);
    }
  };

  const handleCopy = async () => {
    const textToCopy = editedContent || aiResponse?.generatedContent || '';
    if (!textToCopy) return;
    await navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const quickSelectionActions = [
    `Explain & translate to ${langMeta.name}`,
    'Summarize key points simply',
    'What does this mean for me?',
  ];

  const isCreationDialog = aiResponse?.intent === 'CREATE' && !navStep;

  return (
    <>
      {/* Persistent Floating Bubble */}
      {!expanded && (
        <div
          data-saathi-overlay="true"
          style={{ transform: `translate3d(${bubblePos.x}px, ${bubblePos.y}px, 0)` }}
          className="absolute top-0 left-0 z-30 flex items-center"
        >
          {liveSelection && (
            <button
              type="button"
              onClick={() => onToggleExpand(true)}
              className="absolute right-16 whitespace-nowrap px-2.5 py-1 rounded-xl bg-slate-900 text-white text-[11px] font-semibold shadow-lg border border-amber-400/70"
            >
              Text ready · Tap bubble
            </button>
          )}
          <button
            type="button"
            aria-label="Open Digital Saathi floating bubble"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className={`relative w-14 h-14 rounded-full shadow-xl border-2 border-white flex items-center justify-center cursor-grab active:cursor-grabbing transition-colors ${
              isListening
                ? 'bg-red-600 text-white animate-pulse'
                : liveSelection
                ? 'bg-slate-900 hover:bg-slate-800 text-amber-400'
                : 'bg-amber-600 hover:bg-amber-700 text-white'
            }`}
          >
            <Mic className="w-6 h-6" />
            {liveSelection && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-white" />
            )}
          </button>
        </div>
      )}

      {/* Voice-First Floating Assistant Panel (No Text Input Bar) */}
      {expanded && (
        <div
          data-saathi-overlay="true"
          className="absolute inset-0 z-40 flex flex-col justify-end pointer-events-none"
        >
          {/* Tap dimmed top space to collapse right back into floating bubble */}
          <button
            type="button"
            aria-label="Collapse panel back to floating bubble"
            onClick={() => onToggleExpand(false)}
            className="flex-1 w-full bg-slate-950/25 pointer-events-auto cursor-default"
          />

          <div className="mx-2 mb-2 max-h-[82%] flex flex-col bg-white border border-slate-300 rounded-3xl shadow-2xl overflow-hidden pointer-events-auto">
            {/* Header */}
            <div className="px-3.5 py-2.5 bg-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">Digital Saathi</div>
                <div className="text-[11px] text-slate-300 truncate">
                  {langMeta.nativeName} · Voice-first over active app
                </div>
              </div>
              <button
                type="button"
                aria-label="Collapse to floating bubble"
                onClick={() => onToggleExpand(false)}
                className="min-h-[34px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-semibold flex items-center gap-1 shrink-0"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Bubble</span>
              </button>
            </div>

            {/* 3 Options: Edit | Create | Navigate */}
            <div className="px-3 py-2 border-b border-slate-100 bg-slate-50 space-y-2 shrink-0">
              <div className="grid grid-cols-3 gap-1 bg-slate-200/80 p-0.5 rounded-xl">
                {(
                  [
                    { id: 'understand', label: 'Edit' },
                    { id: 'create', label: 'Create' },
                    { id: 'navigate', label: 'Navigate' },
                  ] as const
                ).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onChangeModeHint(v.id)}
                    className={`min-h-[36px] px-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                      modeHint === v.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 overflow-x-auto">
                {LANGUAGE_LIST.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => onChangeLanguage(l.code)}
                    className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      language === l.code
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {l.nativeName}
                  </button>
                ))}
              </div>
            </div>

            {/* Screen Sharing Option (Visible when Navigate is selected) */}
            {modeHint === 'navigate' && (
              <div
                className={`px-3.5 py-2 border-b flex items-center justify-between gap-2 shrink-0 ${
                  screenSharingActive
                    ? 'bg-amber-50 border-amber-200 text-amber-950'
                    : 'bg-slate-100 border-slate-200 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                  <Eye className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span>{screenSharingActive ? 'Screen Sharing Active' : 'Screen Sharing Off'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleScreenSharing(!screenSharingActive)}
                  className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-bold transition-colors ${
                    screenSharingActive
                      ? 'bg-white border border-amber-300 text-amber-900'
                      : 'bg-amber-600 text-white hover:bg-amber-700'
                  }`}
                >
                  {screenSharingActive ? 'Stop Sharing' : 'Share Screen'}
                </button>
              </div>
            )}

            {/* Scrollable Body */}
            <div className="p-3.5 overflow-y-auto space-y-3 flex-1">
              {/* Real-Time Voice Listener (Automatically invoked — zero text input bar) */}
              <div
                className={`rounded-2xl border p-3 flex items-center gap-3 transition-colors ${
                  isListening
                    ? 'bg-amber-50 border-amber-300'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <button
                  type="button"
                  aria-label={isListening ? 'Stop voice listening' : 'Speak to Digital Saathi'}
                  onClick={onToggleVoice}
                  className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                    isListening
                      ? 'bg-red-600 text-white animate-pulse'
                      : 'bg-amber-600 hover:bg-amber-700 text-white'
                  }`}
                >
                  {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-900">
                    {isListening
                      ? langMeta.listeningLabel
                      : navStep
                      ? 'Tap Mic to ask about this screen'
                      : modeHint === 'create'
                      ? 'Tap Mic & speak what to create'
                      : modeHint === 'understand'
                      ? 'Tap Mic & ask about selected text'
                      : 'Tap Mic & say where to navigate'}
                  </div>
                  <div className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">
                    {promptText
                      ? `"${promptText}"`
                      : isListening
                      ? 'Speak naturally in English, Hindi, Kannada, Tamil, or Telugu'
                      : 'Already voice-ready over your active app'}
                  </div>
                </div>
              </div>

              {/* Selected Screen Text Card (Edit & Analyze on top of Chrome / any app) */}
              {liveSelection && modeHint !== 'navigate' && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-amber-900">
                      Selected in {liveSelection.appName}
                    </span>
                    <button
                      type="button"
                      onClick={onClearSelection}
                      className="text-[11px] font-semibold text-amber-800 hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-800 line-clamp-2 italic">
                    "{liveSelection.text}"
                  </p>
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {quickSelectionActions.map((act) => (
                      <button
                        key={act}
                        type="button"
                        disabled={isLoading}
                        onClick={() => onSubmitPrompt(act)}
                        className="min-h-[30px] px-2.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-[11px] font-semibold text-slate-900 whitespace-nowrap shrink-0"
                      >
                        {act}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isLoading && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700 flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-amber-600 shrink-0" />
                  <span>Digital Saathi is thinking...</span>
                </div>
              )}

              {errorMessage && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-900">
                  {errorMessage}
                </div>
              )}

              {ttsFallbackNote && (
                <div className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                  {ttsFallbackNote}
                </div>
              )}

              {/* NAVIGATE SCREEN + VOICE Q&A */}
              {navStep && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-800">
                      Step {navStep.stepNumber} · {navStep.targetLabel || 'Screen Guidance'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        isSpeaking
                          ? onStopSpeaking()
                          : onSpeakText(navStep.spokenInstruction, language)
                      }
                      className="min-h-[32px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold flex items-center gap-1"
                    >
                      {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      {isSpeaking ? 'Stop' : 'Listen'}
                    </button>
                  </div>

                  {navStep.actionType === 'sensitive_pause' && (
                    <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                        <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                        <span>Privacy Pause (OTP / PIN Protected)</span>
                      </div>
                      <p className="text-[11px] text-amber-900 leading-relaxed">
                        {navStep.safetyPauseReason ||
                          'Digital Saathi never reads or enters OTPs, passwords, or UPI PINs. Complete this step privately, then tap Next.'}
                      </p>
                    </div>
                  )}

                  <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 space-y-1.5">
                    <p className="text-xs font-semibold text-slate-900 leading-relaxed">
                      {navStep.instruction}
                    </p>
                    <p className="text-[11px] text-slate-600">{navStep.reasoning}</p>
                  </div>

                  {navChatHistory.length > 0 && (
                    <div className="space-y-1.5 max-h-28 overflow-y-auto bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                      {navChatHistory.slice(-4).map((msg, i) => (
                        <div key={i} className="text-[11px] leading-snug text-slate-800">
                          <span className="font-bold text-slate-900">
                            {msg.role === 'user' ? 'You: ' : 'Saathi: '}
                          </span>
                          <span>{msg.text}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {navStep.groundingSources.length > 0 && (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-1">
                      <div className="text-[11px] font-semibold text-slate-700">
                        Verified Public Web References
                      </div>
                      {navStep.groundingSources.map((src) => (
                        <a
                          key={src.uri}
                          href={src.uri}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 text-[11px] text-indigo-700 hover:underline truncate"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{src.title}</span>
                        </a>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={navHistoryCount === 0 || isLoading}
                      onClick={onPrevNavStep}
                      className="min-h-[40px] px-3 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 disabled:opacity-40 flex items-center gap-1"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Back
                    </button>
                    {!navStep.isTaskComplete ? (
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={onNextNavStep}
                        className="flex-1 min-h-[40px] px-3 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold flex items-center justify-center gap-1"
                      >
                        <span>I did this · Next Step</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onDoneNav}
                        className="flex-1 min-h-[40px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                      >
                        Done · Collapse to Bubble
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* CREATE: GENERATED TEXT DIALOG BOX */}
              {aiResponse && isCreationDialog && (
                <div className="bg-amber-50/50 border-2 border-amber-300 rounded-2xl p-3 space-y-2.5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          Creation Dialog · {aiResponse.title}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Edit generated text, then insert or copy
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        isSpeaking
                          ? onStopSpeaking()
                          : onSpeakText(aiResponse.spokenReply || editedContent, aiResponse.responseLanguage)
                      }
                      className="min-h-[32px] px-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-[11px] font-semibold flex items-center gap-1 shrink-0"
                    >
                      {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      {isSpeaking ? 'Stop' : 'Listen'}
                    </button>
                  </div>

                  {aiResponse.safetyWarning && (
                    <div className="bg-amber-50 border border-amber-300 rounded-xl p-2.5 flex items-start gap-2 text-[11px] text-amber-900">
                      <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span>{aiResponse.safetyWarning}</span>
                    </div>
                  )}

                  <textarea
                    aria-label="Generated text dialog box"
                    value={editedContent}
                    onChange={(e) => onChangeEditedContent(e.target.value)}
                    rows={5}
                    className="w-full p-2.5 rounded-xl border border-amber-300 bg-white text-xs text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-1"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={onRegenerate}
                      className="min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Regenerate
                    </button>
                    {canInsertIntoApp && (
                      <button
                        type="button"
                        onClick={() => onInsertOrReplaceInApp(editedContent)}
                        className="flex-1 min-h-[40px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center justify-center gap-1"
                      >
                        <Replace className="w-3.5 h-3.5" />
                        <span>Insert & Collapse</span>
                      </button>
                    )}
                  </div>

                  {aiResponse.suggestedFollowUps.length > 0 && (
                    <div className="pt-1 border-t border-amber-200/70 flex items-center gap-1.5 overflow-x-auto">
                      {aiResponse.suggestedFollowUps.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => onSubmitPrompt(chip)}
                          className="min-h-[30px] px-2.5 rounded-lg bg-white border border-amber-200 hover:bg-amber-100 text-[11px] font-medium text-slate-800 whitespace-nowrap shrink-0"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* EDIT & ANALYZE: ON-TOP SUMMARY & WORD EXPLANATION */}
              {aiResponse && !isCreationDialog && !navStep && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{aiResponse.title}</div>
                      <div className="text-[11px] text-slate-500">
                        On-Top Summary · Detected: {aiResponse.detectedLanguage}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        isSpeaking
                          ? onStopSpeaking()
                          : onSpeakText(aiResponse.spokenReply || editedContent, aiResponse.responseLanguage)
                      }
                      className="min-h-[34px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold flex items-center gap-1 shrink-0"
                    >
                      {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      {isSpeaking ? 'Stop' : 'Listen'}
                    </button>
                  </div>

                  {aiResponse.safetyWarning && (
                    <div className="bg-amber-50 border border-amber-300 rounded-xl p-2.5 flex items-start gap-2 text-[11px] text-amber-900">
                      <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span>{aiResponse.safetyWarning}</span>
                    </div>
                  )}

                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 leading-relaxed whitespace-pre-line">
                    {editedContent}
                  </div>

                  {aiResponse.terminologyBreakdown.length > 0 && (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-700">Words & Terms Explained</div>
                      {aiResponse.terminologyBreakdown.map((item, idx) => (
                        <div key={idx} className="text-[11px] text-slate-700">
                          <span className="font-semibold text-slate-900">{item.term}:</span> {item.simpleMeaning}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="min-h-[38px] px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-1"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    {liveSelection?.isEditable && (
                      <button
                        type="button"
                        onClick={() => onInsertOrReplaceInApp(editedContent)}
                        className="flex-1 min-h-[38px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center justify-center gap-1"
                      >
                        <Replace className="w-3.5 h-3.5" />
                        <span>Replace in App</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleExpand(false)}
                      className="flex-1 min-h-[38px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                    >
                      Collapse to Bubble
                    </button>
                  </div>

                  {aiResponse.suggestedFollowUps.length > 0 && (
                    <div className="pt-1 border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto">
                      {aiResponse.suggestedFollowUps.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => onSubmitPrompt(chip)}
                          className="min-h-[30px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-medium text-slate-800 whitespace-nowrap shrink-0"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

interface ScreenHighlightOverlayProps {
  box: HighlightBox | null | undefined;
  label?: string;
}

export const ScreenHighlightOverlay: React.FC<ScreenHighlightOverlayProps> = ({ box, label }) => {
  if (!box) return null;
  const top = Math.max(0, Math.min(95, box.ymin / 10));
  const left = Math.max(0, Math.min(95, box.xmin / 10));
  const width = Math.max(6, Math.min(100 - left, (box.xmax - box.xmin) / 10));
  const height = Math.max(4, Math.min(100 - top, (box.ymax - box.ymin) / 10));

  return (
    <div
      aria-hidden="true"
      style={{ top: `${top}%`, left: `${left}%`, width: `${width}%`, height: `${height}%` }}
      className="absolute z-20 pointer-events-none border-2 border-amber-500 bg-amber-400/15 rounded-xl shadow-[0_0_0_2px_rgba(255,255,255,0.8)] transition-all duration-200"
    >
      {label && (
        <span className="absolute -top-6 left-0 px-2 py-0.5 rounded-md bg-amber-600 text-white text-[10px] font-bold whitespace-nowrap shadow">
          Tap: {label}
        </span>
      )}
    </div>
  );
};
