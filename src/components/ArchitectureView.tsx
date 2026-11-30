import React from 'react';
import { Eye, Globe, Lock, Mic, ShieldCheck, Smartphone } from 'lucide-react';
import { LANGUAGE_LIST } from '../data/languages';

const ENGINE_STEPS = [
  '01. Receive spoken or typed instruction in English, Hindi, Kannada, Tamil, Telugu, or mixed speech.',
  '02. Confirm explicit user consent before reading screen context or capturing a frame.',
  '03. Extract structural UI hierarchy via AccessibilityService while masking password, OTP, and PIN fields.',
  '04. Capture a single compressed screen frame via MediaProjection when visual layout context is needed.',
  '05. Send instruction, UI nodes, and screen image to the secure backend Gemini multimodal endpoint.',
  '06. Run public Google Search grounding when encountering unfamiliar portals or civic workflows.',
  '07. Classify intent (Create, Understand, or Navigate) and determine the single next safe action.',
  '08. Highlight the target button/field on screen and speak the guidance in the user’s language.',
  '09. Pause automatically at OTP, password, UPI PIN, or payment confirmation steps for user privacy.',
  '10. Wait for explicit user confirmation ("Next") and re-analyze the updated screen until done.',
];

export const ArchitectureView: React.FC = () => {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              App-Agnostic 10-Step Screen Intelligence Loop
            </h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              Digital Saathi contains zero hardcoded app scripts. It adapts dynamically to unfamiliar Android apps and portals by pairing structural accessibility nodes with multimodal vision and public web grounding.
            </p>
          </div>

          <ol className="space-y-2.5">
            {ENGINE_STEPS.map((step) => (
              <li
                key={step}
                className="text-xs text-slate-800 leading-relaxed py-2 border-b last:border-b-0 border-slate-100"
              >
                {step}
              </li>
            ))}
          </ol>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-700" />
              <h3 className="text-base font-bold text-slate-900">Security & Privacy Guardrails</h3>
            </div>
            <ul className="space-y-3 text-xs text-slate-700 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-900">OTP, Password & UPI PIN Exclusion:</strong> Password/OTP nodes are masked at extraction time and Navigation Mode triggers an automatic privacy pause before sensitive inputs or financial confirmations.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Eye className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-900">Visible Consent & Zero Silent Monitoring:</strong> Screen capture runs strictly on demand with an active indicator and one-tap stop control.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-900">Server-Side API Key Isolation:</strong> Gemini API credentials stay exclusively on the Express backend; Android clients authenticate only with the backend URL.
                </span>
              </li>
            </ul>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Globe className="w-5 h-5 text-amber-700" />
              <h3 className="text-base font-bold text-slate-900">Five Initial Languages</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {LANGUAGE_LIST.map((lang) => (
                <div key={lang.code} className="py-2.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {lang.nativeName} · {lang.name}
                    </div>
                    <div className="text-[11px] text-slate-500">{lang.mixedSpeechHint}</div>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-600">
                    <Mic className="w-3.5 h-3.5 text-slate-400" />
                    <span>{lang.bcp47}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
