import React, { useRef, useState } from 'react';
import {
  Camera,
  ExternalLink,
  EyeOff,
  Lock,
  Mic,
  MicOff,
  Monitor,
  RefreshCw,
  Send,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LANGUAGE_LIST } from '../data/languages';
import { captureVideoFrameAsPng } from '../utils/accessibilityExtractor';
import { speakMultilingualText, startVoiceRecognition, stopSpeaking } from '../utils/speechManager';
import type { NavigationStepResult, SaathiResponse, SupportedLanguageCode } from '../types/saathi';
import { ScreenHighlightOverlay } from './FloatingSaathiOverlay';

interface ExternalScreenLabProps {
  language: SupportedLanguageCode;
  onChangeLanguage: (lang: SupportedLanguageCode) => void;
}

export const ExternalScreenLab: React.FC<ExternalScreenLabProps> = ({
  language,
  onChangeLanguage,
}) => {
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [imageLabel, setImageLabel] = useState<string>('');
  const [goal, setGoal] = useState<string>('');
  const [mode, setMode] = useState<'navigate' | 'understand'>('navigate');
  const [isListening, setIsListening] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [navResult, setNavResult] = useState<NavigationStepResult | null>(null);
  const [understandResult, setUnderstandResult] = useState<SaathiResponse | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [streamActive, setStreamActive] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stopVoiceRef = useRef<(() => void) | null>(null);

  const handleStartScreenShare = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError('Live screen capture is unavailable in this browser/iframe. Please upload a screenshot image instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      streamRef.current = stream;
      setStreamActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setStreamActive(false);
        streamRef.current = null;
      });
    } catch {
      setError('Screen share permission was cancelled or blocked by the browser. You can upload any screenshot PNG/JPG instead.');
    }
  };

  const handleStopScreenShare = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStreamActive(false);
  };

  const handleSnapFrame = () => {
    if (!videoRef.current) return;
    const png = captureVideoFrameAsPng(videoRef.current);
    if (png) {
      setImageDataUrl(png);
      setImageLabel('Captured Live Screen Frame');
      setNavResult(null);
      setUnderstandResult(null);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setImageLabel(file.name);
        setNavResult(null);
        setUnderstandResult(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleToggleVoice = () => {
    if (isListening) {
      stopVoiceRef.current?.();
      setIsListening(false);
      return;
    }
    setError(null);
    setIsListening(true);
    stopVoiceRef.current = startVoiceRecognition({
      language,
      onInterim: (txt) => setGoal(txt),
      onFinal: (txt) => setGoal(txt),
      onError: (msg) => setError(msg),
      onEnd: () => setIsListening(false),
    });
  };

  const handleAnalyzeScreenshot = async () => {
    if (!imageDataUrl) {
      setError('Upload a screenshot or capture a live screen frame first.');
      return;
    }
    if (!goal.trim()) {
      setError('Tell Digital Saathi what you want to do or understand on this screenshot.');
      return;
    }

    setError(null);
    setIsLoading(true);
    setNavResult(null);
    setUnderstandResult(null);

    try {
      if (mode === 'navigate') {
        const res = await fetch('/api/saathi/navigate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            goal: goal.trim(),
            preferredLanguage: language,
            screenshotBase64: imageDataUrl,
            accessibilityNodes: [],
            appContextHint: imageLabel || 'External uploaded screenshot',
            useWebResearch: true,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to analyze screenshot.');
        setNavResult(data);
        if (data.spokenInstruction) {
          speakMultilingualText(data.spokenInstruction, language, (s) => setIsSpeaking(s.speaking));
        }
      } else {
        const res = await fetch('/api/saathi/respond', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            instruction: goal.trim(),
            preferredLanguage: language,
            modeHint: 'understand',
            screenshotBase64: imageDataUrl,
            appContext: imageLabel || 'External uploaded screenshot',
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to analyze screenshot.');
        setUnderstandResult(data);
        if (data.spokenReply) {
          speakMultilingualText(data.spokenReply, data.responseLanguage, (s) =>
            setIsSpeaking(s.speaking)
          );
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left: Screen / Screenshot Capture Area */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Real Screen & Screenshot Analyzer</h2>
            <p className="text-xs text-slate-500">
              Share any browser tab or upload any phone screenshot for app-agnostic Gemini Vision guidance.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!streamActive ? (
              <button
                type="button"
                onClick={handleStartScreenShare}
                className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Monitor className="w-3.5 h-3.5" />
                Share Screen
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleSnapFrame}
                  className="min-h-[40px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Capture Frame
                </button>
                <button
                  type="button"
                  onClick={handleStopScreenShare}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 flex items-center gap-1.5"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  Stop
                </button>
              </>
            )}

            <label className="min-h-[40px] px-3.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Image</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
        </div>

        {streamActive && (
          <div className="rounded-xl overflow-hidden border border-amber-300 bg-slate-950">
            <div className="px-3 py-1.5 bg-amber-50 text-amber-900 text-[11px] font-semibold">
              Live screen capture active — click "Capture Frame" whenever you want Saathi to inspect a view.
            </div>
            <video ref={videoRef} muted playsInline className="w-full max-h-64 object-contain" />
          </div>
        )}

        <div className="relative min-h-[360px] rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center overflow-hidden">
          {imageDataUrl ? (
            <div className="relative w-full">
              <img
                src={imageDataUrl}
                alt="Captured screen for Digital Saathi analysis"
                className="w-full h-auto block"
              />
              {navResult?.highlightBox && (
                <ScreenHighlightOverlay box={navResult.highlightBox} label={navResult.targetLabel} />
              )}
            </div>
          ) : (
            <div className="text-center p-8 max-w-sm space-y-2">
              <Upload className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">No screenshot loaded yet</p>
              <p className="text-xs text-slate-500">
                Upload a screenshot of IRCTC, Amazon, a bank form, or click Share Screen to capture a live window.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Right: Multilingual Query & Result Panel */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-700">Response Language</label>
          <div className="flex flex-wrap gap-1.5">
            {LANGUAGE_LIST.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => onChangeLanguage(l.code)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                  language === l.code
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {l.nativeName}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setMode('navigate')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold ${
              mode === 'navigate' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Navigate & Highlight
          </button>
          <button
            type="button"
            onClick={() => setMode('understand')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold ${
              mode === 'understand' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Translate & Explain
          </button>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-700">Ask Digital Saathi</label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleVoice}
              className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center shrink-0 ${
                isListening ? 'bg-red-600 text-white animate-pulse' : 'bg-amber-600 text-white'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !isLoading) handleAnalyzeScreenshot();
              }}
              placeholder={
                mode === 'navigate'
                  ? 'e.g. Find the return policy on this Amazon page'
                  : 'e.g. Translate and simplify this screen in Kannada'
              }
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-300 text-xs"
            />
            <button
              type="button"
              disabled={isLoading}
              onClick={handleAnalyzeScreenshot}
              className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>Ask</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-900">
            {error}
          </div>
        )}

        {navResult && (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-800">
                Highlighted Target: {navResult.targetLabel}
              </span>
              <button
                type="button"
                onClick={() =>
                  isSpeaking
                    ? (stopSpeaking(), setIsSpeaking(false))
                    : speakMultilingualText(navResult.spokenInstruction, language, (s) =>
                        setIsSpeaking(s.speaking)
                      )
                }
                className="min-h-[34px] px-2.5 rounded-lg bg-slate-100 text-xs font-semibold flex items-center gap-1"
              >
                {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                {isSpeaking ? 'Stop' : 'Speak'}
              </button>
            </div>

            {navResult.actionType === 'sensitive_pause' && (
              <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs text-amber-900 flex items-start gap-2">
                <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>{navResult.safetyPauseReason}</span>
              </div>
            )}

            <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3.5 space-y-1.5">
              <p className="text-sm font-semibold text-slate-900">{navResult.instruction}</p>
              <p className="text-xs text-slate-600">{navResult.reasoning}</p>
            </div>

            {navResult.groundingSources.length > 0 && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
                <div className="text-xs font-semibold text-slate-700">Public Web Grounding</div>
                {navResult.groundingSources.map((s) => (
                  <a
                    key={s.uri}
                    href={s.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 text-xs text-indigo-700 hover:underline truncate"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{s.title}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {understandResult && (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">{understandResult.title}</span>
              <button
                type="button"
                onClick={() =>
                  isSpeaking
                    ? (stopSpeaking(), setIsSpeaking(false))
                    : speakMultilingualText(
                        understandResult.spokenReply,
                        understandResult.responseLanguage,
                        (s) => setIsSpeaking(s.speaking)
                      )
                }
                className="min-h-[34px] px-2.5 rounded-lg bg-slate-100 text-xs font-semibold flex items-center gap-1"
              >
                {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                {isSpeaking ? 'Stop' : 'Speak'}
              </button>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-900 whitespace-pre-wrap leading-relaxed">
              {understandResult.generatedContent}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
