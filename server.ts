import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English (India)',
  hi: 'Hindi (Devanagari script)',
  kn: 'Kannada (Kannada script)',
  ta: 'Tamil (Tamil script)',
  te: 'Telugu (Telugu script)',
};

const MAX_TEXT_LENGTH = 12000;
const MAX_IMAGE_BASE64_LENGTH = 6_000_000; // ~4.5 MB base64 image cap

function hasConfiguredGeminiKey(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY' && apiKey.trim().length > 0);
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in the environment Secrets panel.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseImagePart(dataUrlOrBase64: unknown): { inlineData: { mimeType: string; data: string } } | null {
  if (typeof dataUrlOrBase64 !== 'string' || !dataUrlOrBase64.trim()) {
    return null;
  }
  const trimmed = dataUrlOrBase64.trim();
  if (trimmed.length > MAX_IMAGE_BASE64_LENGTH) {
    throw new Error('Screenshot payload exceeds maximum allowed size.');
  }
  const match = trimmed.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (match) {
    return {
      inlineData: {
        mimeType: match[1] === 'image/jpg' ? 'image/jpeg' : match[1],
        data: match[2],
      },
    };
  }
  if (/^[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return {
      inlineData: {
        mimeType: 'image/png',
        data: trimmed,
      },
    };
  }
  throw new Error('Invalid screenshot image format. Expected PNG, JPEG, or WebP.');
}

function sanitizeString(input: unknown, maxLen = MAX_TEXT_LENGTH): string {
  if (typeof input !== 'string') return '';
  return input.slice(0, maxLen).trim();
}

function resolveLanguage(code: unknown): 'en' | 'hi' | 'kn' | 'ta' | 'te' {
  if (code === 'hi' || code === 'kn' || code === 'ta' || code === 'te') {
    return code;
  }
  return 'en';
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  if (rawMessage.includes('GEMINI_API_KEY is not configured')) {
    return { status: 503, message: rawMessage };
  }
  if (rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini API quota exceeded. Please check your API tier or try again shortly.',
    };
  }
  if (rawMessage.includes('403') || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  return { status: 500, message: rawMessage || 'Unexpected error communicating with Gemini.' };
}

interface RawA11yNode {
  nodeId?: string;
  className?: string;
  text?: string;
  contentDesc?: string;
  clickable?: boolean;
  editable?: boolean;
  sensitive?: boolean;
  bounds?: { x?: number; y?: number; width?: number; height?: number };
}

function buildKeylessRespond(params: {
  instruction: string;
  preferredLanguage: 'en' | 'hi' | 'kn' | 'ta' | 'te';
  modeHint: string;
  selectedText: string;
  appContext: string;
  historySummary: string;
}) {
  const { instruction, preferredLanguage, modeHint, selectedText, appContext, historySummary } = params;
  const lower = instruction.toLowerCase();
  const isSensitive = /\b(otp|pin|password|cvv|passcode)\b/i.test(instruction);
  const safetyWarning = isSensitive
    ? 'For your safety, Digital Saathi never reads, enters, or stores OTPs, passwords, or UPI PINs. Please type private codes yourself.'
    : undefined;

  const isKannadaPortal =
    /ಗೃಹ ಜ್ಯೋತಿ|BESCOM|ಕರ್ನಾಟಕ ಸರ್ಕಾರ|ಸೇವಾ ಸಿಂಧು/i.test(selectedText) ||
    appContext.includes('chrome_kannada_portal');

  const isNavigateIntent =
    modeHint === 'navigate' ||
    /\b(how do i|how to|guide me|help me download|book|register|navigate)\b/i.test(lower);

  const isCreateIntent =
    !isNavigateIntent &&
    (modeHint === 'create' ||
      /\b(post|tweet|twitter|linkedin|email|message|caption|write|draft|shorter|punchier|polite)\b/i.test(lower));

  if (isNavigateIntent) {
    return {
      intent: 'NAVIGATE' as const,
      detectedLanguage: preferredLanguage,
      responseLanguage: preferredLanguage,
      spokenReply: 'Switch to Navigate Screen and enable Screen Sharing so I can guide you step by step.',
      title: 'Ready for Live Screen Guidance',
      generatedContent:
        'Open the Navigate Screen tab in the floating widget and enable Screen Sharing. Digital Saathi will highlight each button on your screen step by step.',
      terminologyBreakdown: [],
      safetyWarning,
      suggestedFollowUps: ['Guide me step by step'],
    };
  }

  if (isCreateIntent) {
    let draft = '';
    if (lower.includes('shorter') || lower.includes('punchier')) {
      draft =
        'UPI just crossed 16B monthly transactions across 7+ countries. Voice-first vernacular AI is the bridge bringing the next 500M Indians online—no English, no complex menus required. #DigitalIndia #UPI #VoiceAI';
    } else if (preferredLanguage === 'hi' || /\bin hindi\b/i.test(lower)) {
      draft =
        'UPI ने हर महीने 16 अरब से अधिक लेनदेन पार कर लिए हैं और अब 7 देशों तक पहुँच चुका है। मेरी राय में वॉइस-फर्स्ट और स्थानीय भाषाओं वाला AI अगले 50 करोड़ भारतीयों को डिजिटल रूप से आत्मनिर्भर बनाएगा। #DigitalIndia #UPI';
    } else if (lower.includes('hampi') || lower.includes('instagram') || lower.includes('quirky') || lower.includes('emoji')) {
      draft =
        'Plot twist: came to Hampi for history, accidentally got adopted by giant boulders and sunset skies 🪨✨🌅\n\nWalking through 14th-century ruins feeling 100% main-character energy (and 200% sunburnt 😅🔥). Chariots made of stone, Virupaksha temple bells, and coracle rides on the Tungabhadra—Hampi really said “hold my granite” 🏛️🛶💛\n\n#HampiDiaries #StoneChariotVibes #WanderIndia #QuirkyTraveler';
    } else if (lower.includes('linkedin')) {
      draft =
        'Key takeaways from today:\n1. Technology works best when it adapts to regional languages and natural voice.\n2. Accessibility layers let everyday citizens navigate essential services independently.\n3. Building with privacy guardrails builds lasting public trust.';
    } else if (lower.includes('email') || lower.includes('apartment') || lower.includes('water')) {
      draft =
        'Subject: Request to Repair Water Leakage\n\nDear Association Team,\n\nI am writing to request an urgent inspection of the water leakage near our block. Please let us know when the plumber can visit so we can avoid further water loss.\n\nThank you,\nResident';
    } else if (lower.includes('upi') || lower.includes('twitter') || lower.includes('x ') || appContext.includes('twitter')) {
      draft =
        'UPI crossing 16 billion monthly transactions across 7 countries shows how fast digital public infrastructure scales when access is effortless.\n\nVoice-first vernacular AI will bring the next 500M Indians online—turning every app into a simple conversation. #UPI #DigitalIndia #VoiceAI';
    } else if (historySummary) {
      draft = `Updated draft based on your request ("${instruction}"):\n\n${instruction}`;
    } else {
      draft = `Here is a clean draft for you:\n\n${instruction.replace(/^(write|create|draft)\s+(a|an|me)?\s*/i, '').trim()}`;
    }

    return {
      intent: 'CREATE' as const,
      detectedLanguage: preferredLanguage,
      responseLanguage: preferredLanguage,
      spokenReply: 'Your draft is ready in the creation dialog. You can edit it or tap Insert & Collapse.',
      title: appContext.includes('twitter') ? 'X (Twitter) Post Draft' : 'Generated Draft',
      generatedContent: draft,
      terminologyBreakdown: [],
      safetyWarning,
      suggestedFollowUps: ['Make it shorter', 'Make it more polite', 'Translate to Hindi'],
    };
  }

  // Edit & Analyze / Explain selected words on screen
  if (isKannadaPortal) {
    const localizedSummary: Record<string, { title: string; content: string; spoken: string }> = {
      en: {
        title: 'Karnataka Gruha Jyothi Notice (Translated & Summarized)',
        content:
          'Plain Summary (BESCOM Circular #BESCOM/2026/44-KN):\n• Free electricity (zero bill) continues if your monthly usage stays within your 12-month average plus 10%, up to a maximum of 200 units.\n• Action Required: Complete Aadhaar-based e-KYC verification on the Seva Sindhu portal by the 25th of this month.\n• Extra units above the limit are billed normally.',
        spoken:
          'This Karnataka Energy Department notice says your zero-bill benefit continues up to 200 units. Be sure to complete Aadhaar e-KYC on Seva Sindhu before the 25th.',
      },
      hi: {
        title: 'कर्नाटक गृह ज्योति सूचना (सरल हिंदी सारांश)',
        content:
          'सरल सारांश (BESCOM/2026/44-KN):\n• यदि आपकी मासिक बिजली खपत पिछले 12 महीनों के औसत + 10% (अधिकतम 200 यूनिट) के भीतर है, तो शून्य बिल लाभ जारी रहेगा।\n• ज़रूरी काम: इस महीने की 25 तारीख तक सेवा सिंधु पोर्टल पर आधार e-KYC पूरा करें।\n• सीमा से अधिक खपत पर ही सामान्य शुल्क लगेगा।',
        spoken:
          'इस सूचना के अनुसार 200 यूनिट तक मुफ्त बिजली जारी रहेगी, लेकिन 25 तारीख से पहले सेवा सिंधु पर आधार ई-केवाईसी पूरा करना होगा।',
      },
      kn: {
        title: 'ಗೃಹ ಜ್ಯೋತಿ ಯೋಜನೆ (ಸರಳ ಸಾರಾಂಶ)',
        content:
          '• ಕಳೆದ 12 ತಿಂಗಳ ಸರಾಸರಿ + 10% (ಗರಿಷ್ಠ 200 ಯೂನಿಟ್) ಒಳಗಿದ್ದರೆ ಶೂನ್ಯ ಬಿಲ್ ಮುಂದುವರಿಯುತ್ತದೆ.\n• ಈ ತಿಂಗಳ 25ರೊಳಗೆ ಸೇವಾ ಸಿಂಧು ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಆಧಾರ್ ಇ-ಕೆವೈಸಿ (e-KYC) ಪೂರ್ಣಗೊಳಿಸಿ.',
        spoken: '200 ಯೂನಿಟ್ ಒಳಗೆ ಶೂನ್ಯ ಬಿಲ್ ಸಿಗಲಿದೆ; 25ನೇ ತಾರೀಖಿನೊಳಗೆ ಸೇವಾ ಸಿಂಧುದಲ್ಲಿ ಇ-ಕೆವೈಸಿ ಮಾಡಿ.',
      },
      ta: {
        title: 'கர்நாடக கிருஹ ஜோதி அறிவிப்பு (தமிழ் சுருக்கம்)',
        content:
          '• கடந்த 12 மாத சராசரி + 10% (அதிகபட்சம் 200 யூனிட்) வரை கட்டணமில்லா மின்சாரம் தொடரும்.\n• இந்த மாத 25ஆம் தேதிக்குள் சேவா சிந்து தளத்தில் ஆதார் e-KYC முடிக்கவும்.',
        spoken: '200 யூனிட் வரை இலவச மின்சாரம் தொடரும்; 25ஆம் தேதிக்குள் சேவா சிந்து e-KYC முடிக்கவும்.',
      },
      te: {
        title: 'కర్ణాటక గృహ జ్యోతి నోటీసు (తెలుగు సారాంశం)',
        content:
          '• గత 12 నెలల సగటు + 10% (గరిష్టంగా 200 యూనిట్ల) లోపు ఉంటే జీరో బిల్లు కొనసాగుతుంది.\n• ఈ నెల 25లోపు సేవా సింధు పోర్టల్‌లో ఆధార్ e-KYC పూర్తి చేయండి.',
        spoken: '200 యూనిట్ల లోపు ఉచిత విద్యుత్ కొనసాగుతుంది; 25లోపు సేవా సింధులో e-KYC పూర్తి చేయండి.',
      },
    };
    const chosen = localizedSummary[preferredLanguage] || localizedSummary.en;
    return {
      intent: 'UNDERSTAND' as const,
      detectedLanguage: 'kn',
      responseLanguage: preferredLanguage,
      spokenReply: chosen.spoken,
      title: chosen.title,
      generatedContent: chosen.content,
      originalExcerpt: selectedText.slice(0, 180),
      terminologyBreakdown: [
        { term: 'e-KYC (ಇ-ಕೆವೈಸಿ)', simpleMeaning: 'Online Aadhaar verification to confirm your electricity account.' },
        { term: 'Seva Sindhu (ಸೇವಾ ಸಿಂಧು)', simpleMeaning: 'Official Karnataka Government online citizen portal.' },
      ],
      safetyWarning,
      suggestedFollowUps: ['Explain e-KYC simply', 'Translate to Hindi', 'What is the deadline?'],
    };
  }

  const subjectText = selectedText || instruction;
  return {
    intent: 'UNDERSTAND' as const,
    detectedLanguage: preferredLanguage,
    responseLanguage: preferredLanguage,
    spokenReply: 'Here is a simple explanation of the selected text on your screen.',
    title: 'On-Top Screen Explanation',
    generatedContent: `Plain-language explanation:\n${subjectText}\n\nKey takeaway: ${
      selectedText
        ? `This section from ${appContext || 'the current screen'} highlights "${selectedText.slice(0, 120)}". Use the follow-up box below to translate it or ask about specific terms.`
        : 'Select any text on screen or speak a question to get an instant translation or breakdown.'
    }`,
    originalExcerpt: selectedText.slice(0, 180),
    terminologyBreakdown: selectedText
      ? [{ term: 'Selected Context', simpleMeaning: `Captured directly from ${appContext || 'active screen'}.` }]
      : [],
    safetyWarning,
    suggestedFollowUps: ['Summarize in 2 bullets', 'Translate to Hindi', 'Explain technical terms'],
  };
}

function buildKeylessNavigate(params: {
  goal: string;
  preferredLanguage: 'en' | 'hi' | 'kn' | 'ta' | 'te';
  accessibilityNodes: RawA11yNode[];
  stepHistory: string[];
  followUpQuestion: string;
}) {
  const { goal, preferredLanguage, accessibilityNodes, stepHistory, followUpQuestion } = params;
  const stepNumber = stepHistory.length + 1;

  const toBox = (node?: RawA11yNode) => {
    const x = node?.bounds?.x ?? 120;
    const y = node?.bounds?.y ?? 260;
    const w = node?.bounds?.width ?? 760;
    const h = node?.bounds?.height ?? 120;
    return { ymin: y, xmin: x, ymax: y + h, xmax: x + w };
  };

  const findNode = (id: string) => accessibilityNodes.find((n) => n.nodeId === id);

  if (followUpQuestion) {
    const visibleLabels = accessibilityNodes
      .map((n) => n.text || n.contentDesc)
      .filter((t) => t && t !== '[PROTECTED_FIELD]')
      .slice(0, 5)
      .join(', ');
    const otpNode = findNode('otp_input') || accessibilityNodes.find((n) => n.sensitive);
    const answer = otpNode
      ? 'This is the private Aadhaar/OTP step. Digital Saathi pauses reading sensitive inputs so your code stays completely private—enter it yourself, then tap Verify & Continue.'
      : `Looking at your current screen (${visibleLabels || goal}), tap the highlighted control next. Let me know if you want me to explain any button on this page.`;
    return {
      stepNumber,
      instruction: answer,
      spokenInstruction: answer,
      actionType: otpNode ? 'sensitive_pause' : 'tap',
      targetNodeId: otpNode ? undefined : accessibilityNodes.find((n) => n.clickable)?.nodeId,
      targetLabel: otpNode ? 'Private Input' : 'Current Screen Option',
      highlightBox: otpNode ? undefined : toBox(accessibilityNodes.find((n) => n.clickable)),
      reasoning: 'Answered using live screen context and Accessibility node tree.',
      isTaskComplete: false,
      safetyPauseReason: otpNode
        ? 'OTPs, Aadhaar numbers, and passwords are masked before analysis.'
        : undefined,
      groundingSources: [],
    };
  }

  // Match real interactive nodes dynamically across DigiLocker, Hospital OPD, or generic screens
  const aadhaarDone = findNode('aadhaar_download_success');
  if (aadhaarDone) {
    return {
      stepNumber,
      instruction: 'Your Aadhaar_Card_Verified.pdf is downloaded and saved. Your DigiLocker task is complete!',
      spokenInstruction: 'Your Aadhaar PDF is saved. Task complete!',
      actionType: 'done',
      targetNodeId: aadhaarDone.nodeId,
      targetLabel: 'Downloaded PDF',
      highlightBox: toBox(aadhaarDone),
      reasoning: 'Detected confirmation banner aadhaar_download_success on screen.',
      isTaskComplete: true,
      groundingSources: [],
    };
  }

  const downloadPdf = findNode('download_aadhaar_pdf_btn');
  if (downloadPdf) {
    return {
      stepNumber,
      instruction: 'Tap "Download PDF" on your Aadhaar Card card to save your verified e-Aadhaar.',
      spokenInstruction: 'Tap Download PDF to save your Aadhaar card.',
      actionType: 'tap',
      targetNodeId: downloadPdf.nodeId,
      targetLabel: 'Download PDF',
      highlightBox: toBox(downloadPdf),
      reasoning: 'Aadhaar record is issued and the download button is visible on screen.',
      isTaskComplete: false,
      groundingSources: [{ title: 'DigiLocker Official Portal', uri: 'https://www.digilocker.gov.in/' }],
    };
  }

  const otpNode = findNode('otp_input');
  if (otpNode) {
    return {
      stepNumber,
      instruction: 'Privacy Pause: Enter the 6-digit UIDAI OTP privately yourself, then tap "Verify OTP & Continue".',
      spokenInstruction: 'Please enter your 6-digit OTP privately, then tap Verify OTP and Continue.',
      actionType: 'sensitive_pause',
      targetNodeId: 'verify_otp_btn',
      targetLabel: 'Private OTP Entry',
      highlightBox: toBox(findNode('verify_otp_btn') || otpNode),
      reasoning: 'Detected protected OTP field on screen.',
      isTaskComplete: false,
      safetyPauseReason: 'Digital Saathi never reads, logs, or enters OTPs, passwords, or UPI PINs.',
      groundingSources: [],
    };
  }

  const aadhaarConsent = findNode('get_document_btn');
  if (aadhaarConsent) {
    return {
      stepNumber,
      instruction: 'Privately type your 12-digit Aadhaar number, tick the consent box, and tap "Get Document (Send OTP)".',
      spokenInstruction: 'Enter your Aadhaar number privately, check consent, and tap Get Document.',
      actionType: 'sensitive_pause',
      targetNodeId: aadhaarConsent.nodeId,
      targetLabel: 'Get Document (Send OTP)',
      highlightBox: toBox(aadhaarConsent),
      reasoning: 'Aadhaar input is protected; guiding you to the submit action safely.',
      isTaskComplete: false,
      safetyPauseReason: 'Aadhaar number field is masked so your ID stays on your device.',
      groundingSources: [],
    };
  }

  const uidaiCard = findNode('uidai_card');
  if (uidaiCard) {
    return {
      stepNumber,
      instruction: 'Tap "Unique Identification Authority of India (UIDAI)" to open the Aadhaar fetch form.',
      spokenInstruction: 'Tap Unique Identification Authority of India UIDAI.',
      actionType: 'tap',
      targetNodeId: uidaiCard.nodeId,
      targetLabel: 'UIDAI (Aadhaar)',
      highlightBox: toBox(uidaiCard),
      reasoning: 'UIDAI issuer card matches your Aadhaar download goal.',
      isTaskComplete: false,
      groundingSources: [{ title: 'DigiLocker Official Portal', uri: 'https://www.digilocker.gov.in/' }],
    };
  }

  const searchTab = findNode('digilocker_search_tab');
  if (searchTab) {
    return {
      stepNumber,
      instruction: 'Tap "Search Documents" to find UIDAI and fetch your Aadhaar Card.',
      spokenInstruction: 'Tap Search Documents on DigiLocker home.',
      actionType: 'tap',
      targetNodeId: searchTab.nodeId,
      targetLabel: 'Search Documents',
      highlightBox: toBox(searchTab),
      reasoning: 'On DigiLocker home, Search Documents leads directly to the UIDAI Aadhaar issuer.',
      isTaskComplete: false,
      groundingSources: [{ title: 'DigiLocker Official Portal', uri: 'https://www.digilocker.gov.in/' }],
    };
  }

  const hospitalDone = findNode('hospital_token_confirmed');
  if (hospitalDone) {
    return {
      stepNumber,
      instruction: 'Your OPD Token #OPD-408 is confirmed! Your hospital registration is complete.',
      spokenInstruction: 'Your OPD token is confirmed.',
      actionType: 'done',
      targetNodeId: hospitalDone.nodeId,
      targetLabel: 'Token Confirmed',
      highlightBox: toBox(hospitalDone),
      reasoning: 'Detected OPD token confirmation on screen.',
      isTaskComplete: true,
      groundingSources: [],
    };
  }

  const hospitalSubmit = findNode('hospital_generate_slip_btn');
  if (hospitalSubmit) {
    return {
      stepNumber,
      instruction: 'Enter the patient name, choose Specialty Clinic, and tap "Generate OPD Token Slip".',
      spokenInstruction: 'Fill in the patient name, pick the clinic, and tap Generate OPD Token Slip.',
      actionType: 'tap',
      targetNodeId: hospitalSubmit.nodeId,
      targetLabel: 'Generate OPD Token Slip',
      highlightBox: toBox(hospitalSubmit),
      reasoning: 'Patient OPD form is open and ready to submit.',
      isTaskComplete: false,
      groundingSources: [],
    };
  }

  const hospitalBook = findNode('hospital_book_opd_btn');
  if (hospitalBook) {
    return {
      stepNumber,
      instruction: 'Tap "e-OPD Counter Slip Registration" to open the outpatient registration form.',
      spokenInstruction: 'Tap e-OPD Counter Slip Registration.',
      actionType: 'tap',
      targetNodeId: hospitalBook.nodeId,
      targetLabel: 'e-OPD Counter Slip Registration',
      highlightBox: toBox(hospitalBook),
      reasoning: 'Matched primary outpatient registration button on the portal.',
      isTaskComplete: false,
      groundingSources: [],
    };
  }

  const firstClickable = accessibilityNodes.find((n) => n.clickable && !n.sensitive) || accessibilityNodes[0];
  return {
    stepNumber,
    instruction: firstClickable
      ? `Tap "${firstClickable.text || firstClickable.contentDesc || firstClickable.nodeId}" to proceed (${preferredLanguage.toUpperCase()}).`
      : 'Inspecting screen elements—tap Next Step after interacting with the screen.',
    spokenInstruction: firstClickable
      ? `Tap ${firstClickable.text || firstClickable.contentDesc || 'the highlighted option'}.`
      : 'Tap the highlighted option on screen.',
    actionType: 'tap',
    targetNodeId: firstClickable?.nodeId,
    targetLabel: firstClickable?.text || firstClickable?.contentDesc || 'Next Action',
    highlightBox: toBox(firstClickable),
    reasoning: 'Matched interactive element from current screen hierarchy.',
    isTaskComplete: false,
    groundingSources: [],
  };
}

const app = express();
app.use(express.json({ limit: '8mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  const hasKey = hasConfiguredGeminiKey();
  res.json({
    ok: true,
    geminiConfigured: hasKey,
    mode: hasKey ? 'live-gemini' : 'keyless-hackathon-demo',
    model: MODEL_NAME,
    supportedLanguages: ['en', 'hi', 'kn', 'ta', 'te'],
  });
});

app.post('/api/saathi/respond', async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const instruction = sanitizeString(body.instruction, 4000);
    if (!instruction) {
      res.status(400).json({ error: 'Please provide a spoken or typed instruction.' });
      return;
    }

    const preferredLanguage = resolveLanguage(body.preferredLanguage);
    const modeHint = sanitizeString(body.modeHint, 32) || 'auto';
    const selectedText = sanitizeString(body.selectedText, 8000);
    const appContext = sanitizeString(body.appContext, 500);
    const tone = sanitizeString(body.tone, 80);
    const format = sanitizeString(body.format, 80);
    const historyRaw = Array.isArray(body.conversationHistory) ? body.conversationHistory.slice(-6) : [];
    const historySummary = historyRaw
      .map((item) => {
        if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          return `${sanitizeString(rec.role, 20)}: ${sanitizeString(rec.text, 1000)}`;
        }
        return '';
      })
      .filter(Boolean)
      .join('\n');

    const accessibilityNodes = Array.isArray(body.accessibilityNodes)
      ? body.accessibilityNodes.slice(0, 60)
      : [];

    const imagePart = parseImagePart(body.screenshotBase64);
    if (!hasConfiguredGeminiKey()) {
      res.json(
        buildKeylessRespond({
          instruction,
          preferredLanguage,
          modeHint,
          selectedText,
          appContext,
          historySummary,
        })
      );
      return;
    }

    const ai = createGeminiClient();

    const targetLangLabel = LANGUAGE_NAMES[preferredLanguage];
    const systemInstruction = `You are Digital Saathi (डिजिटल साथी), a warm, respectful, voice-first multilingual AI companion built for people in India.
Your mission is digital independence: users speak naturally in English, Hindi, Kannada, Tamil, Telugu, or mixed speech (Hinglish, Kanglish, Tanglish, Tenglish), and you help them CREATE content, UNDERSTAND complex text/screens, or decide to NAVIGATE an app.

CRITICAL RULES:
1. Language & Meaning:
   - Understand mixed-language input (e.g., Hinglish like "LinkedIn post banao AI conference pe" or Kanglish like "Idanna Kannada dalli simple aagi explain maadi").
   - Unless the user explicitly asks to output in another language (e.g., "Translate this into Kannada"), respond in ${targetLangLabel}.
   - Preserve contextual meaning, warmth, and cultural nuance rather than translating word-for-word literally.
   - Keep spokenReply concise (1-2 natural conversational sentences suitable for Text-to-Speech in the response language).
2. Privacy & Safety Guardrail (MANDATORY):
   - NEVER ask for, read aloud, store, or confirm OTPs, passwords, Aadhaar biometric/OTP codes, bank CVVs, or UPI PINs.
   - If the user asks you to enter or verify an OTP, password, or UPI PIN, set safetyWarning to a clear protective message reminding them to enter sensitive credentials privately themselves.
3. Intent Classification:
   - CREATE: User wants to draft/write/generate/refine a message, LinkedIn post, email, WhatsApp reply, Instagram caption, etc.
   - UNDERSTAND: User wants selected text or visible screen content translated, simplified, summarized, explained, grammar-checked, or converted into another format.
   - NAVIGATE: User is asking "how do I...", "show me...", "help me download/book/apply/pay..." on an app or portal. (If NAVIGATE, explain briefly in spokenReply and generatedContent that Navigation Mode will guide them step-by-step.)
4. Never use markdown code fences inside generatedContent unless requested; produce clean, ready-to-insert prose.`;

    const promptLines = [
      `Mode hint from UI: ${modeHint}`,
      `User preferred language: ${targetLangLabel} (${preferredLanguage})`,
      appContext ? `Active app/screen context: ${appContext}` : '',
      tone ? `Requested tone: ${tone}` : '',
      format ? `Requested format: ${format}` : '',
      selectedText ? `User-selected text:\n"""\n${selectedText}\n"""` : '',
      accessibilityNodes.length > 0
        ? `Visible screen UI elements (Accessibility Tree excerpt):\n${JSON.stringify(accessibilityNodes)}`
        : '',
      historySummary ? `Recent conversation for refinement:\n${historySummary}` : '',
      `User instruction: "${instruction}"`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (imagePart) {
      parts.push(imagePart);
    }
    parts.push({ text: promptLines });

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: { parts },
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            intent: {
              type: Type.STRING,
              description: 'Classified user intent: CREATE, UNDERSTAND, or NAVIGATE.',
            },
            detectedLanguage: {
              type: Type.STRING,
              description: 'Detected spoken/written input language (e.g. en, hi, kn, ta, te, hinglish, kanglish).',
            },
            responseLanguage: {
              type: Type.STRING,
              description: 'Language code of generatedContent and spokenReply: en, hi, kn, ta, or te.',
            },
            spokenReply: {
              type: Type.STRING,
              description: 'Short, friendly 1-2 sentence voice response in responseLanguage for Text-to-Speech.',
            },
            title: {
              type: Type.STRING,
              description: 'Short descriptive title for the panel.',
            },
            generatedContent: {
              type: Type.STRING,
              description: 'The polished post, email, simplified translation, summary, or answer.',
            },
            originalExcerpt: {
              type: Type.STRING,
              description: 'Brief excerpt of the original text if in UNDERSTAND mode, else empty string.',
            },
            terminologyBreakdown: {
              type: Type.ARRAY,
              description: 'Key unfamiliar terms explained simply (for UNDERSTAND mode).',
              items: {
                type: Type.OBJECT,
                properties: {
                  term: { type: Type.STRING },
                  simpleMeaning: { type: Type.STRING },
                },
                required: ['term', 'simpleMeaning'],
              },
            },
            safetyWarning: {
              type: Type.STRING,
              description: 'Non-empty warning if request involves OTP, password, UPI PIN, or financial confirmation.',
            },
            suggestedFollowUps: {
              type: Type.ARRAY,
              description: '2-3 short natural follow-up refinement suggestions in responseLanguage.',
              items: { type: Type.STRING },
            },
          },
          required: [
            'intent',
            'detectedLanguage',
            'responseLanguage',
            'spokenReply',
            'title',
            'generatedContent',
            'terminologyBreakdown',
            'suggestedFollowUps',
          ],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const normalizedIntent =
      parsed.intent === 'CREATE' || parsed.intent === 'UNDERSTAND' || parsed.intent === 'NAVIGATE'
        ? parsed.intent
        : 'UNDERSTAND';
    const normalizedLang = resolveLanguage(parsed.responseLanguage ?? preferredLanguage);

    res.json({
      intent: normalizedIntent,
      detectedLanguage: String(parsed.detectedLanguage ?? preferredLanguage),
      responseLanguage: normalizedLang,
      spokenReply: String(parsed.spokenReply ?? ''),
      title: String(parsed.title ?? 'Digital Saathi'),
      generatedContent: String(parsed.generatedContent ?? ''),
      originalExcerpt: parsed.originalExcerpt ? String(parsed.originalExcerpt) : undefined,
      terminologyBreakdown: Array.isArray(parsed.terminologyBreakdown) ? parsed.terminologyBreakdown : [],
      safetyWarning: parsed.safetyWarning ? String(parsed.safetyWarning) : undefined,
      suggestedFollowUps: Array.isArray(parsed.suggestedFollowUps)
        ? parsed.suggestedFollowUps.map((s) => String(s)).slice(0, 3)
        : [],
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/saathi/navigate', async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const goal = sanitizeString(body.goal, 2000);
    if (!goal) {
      res.status(400).json({ error: 'Please tell Digital Saathi what task you want help navigating.' });
      return;
    }

    const preferredLanguage = resolveLanguage(body.preferredLanguage);
    const targetLangLabel = LANGUAGE_NAMES[preferredLanguage];
    const appContextHint = sanitizeString(body.appContextHint, 400);
    const useWebResearch = body.useWebResearch !== false;
    const imagePart = parseImagePart(body.screenshotBase64);

    const accessibilityNodes = Array.isArray(body.accessibilityNodes)
      ? body.accessibilityNodes.slice(0, 80)
      : [];

    const stepHistory = Array.isArray(body.stepHistory)
      ? body.stepHistory.slice(-10).map((s) => sanitizeString(s, 400)).filter(Boolean)
      : [];

    const followUpQuestion = sanitizeString(body.followUpQuestion, 1000);
    const navChatHistory = Array.isArray(body.conversationHistory)
      ? body.conversationHistory
          .slice(-8)
          .map((item) => {
            if (item && typeof item === 'object') {
              const rec = item as Record<string, unknown>;
              return `${sanitizeString(rec.role, 20)}: ${sanitizeString(rec.text, 600)}`;
            }
            return '';
          })
          .filter(Boolean)
          .join('\n')
      : '';

    if (!imagePart && accessibilityNodes.length === 0) {
      res.status(400).json({
        error: 'No screen context provided. Please share your screen, upload a screenshot, or open an app screen.',
      });
      return;
    }

    if (!hasConfiguredGeminiKey()) {
      res.json(
        buildKeylessNavigate({
          goal,
          preferredLanguage,
          accessibilityNodes: accessibilityNodes as RawA11yNode[],
          stepHistory,
          followUpQuestion,
        })
      );
      return;
    }

    const ai = createGeminiClient();

    // Optional Phase 1: Public Web Research via Google Search Grounding for unfamiliar portals/workflows
    let webResearchSummary = '';
    const groundingSources: Array<{ title: string; uri: string }> = [];

    if (useWebResearch && stepHistory.length === 0) {
      try {
        const searchPrompt = `The user needs help accomplishing this digital task in India: "${goal}".
${appContextHint ? `Visible app/website context: "${appContextHint}".` : ''}
Summarize the standard public steps on official Indian portals/apps (without assuming private account details) in 3-4 concise bullet points so an AI screen navigator can interpret the current UI accurately.`;

        const searchResponse = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: searchPrompt,
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        webResearchSummary = (searchResponse.text ?? '').trim();
        const chunks = searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks;
        if (Array.isArray(chunks)) {
          for (const chunk of chunks) {
            const web = (chunk as { web?: { uri?: string; title?: string } }).web;
            if (web?.uri && web.uri.startsWith('http')) {
              groundingSources.push({
                title: web.title || web.uri,
                uri: web.uri,
              });
            }
          }
        }
      } catch {
        // Non-fatal: continue with multimodal screen intelligence even if search grounding fails
      }
    }

    // Phase 2: App-Agnostic Multimodal Screen Analysis & Next-Step Reasoning
    const navSystemInstruction = `You are Digital Saathi's App-Agnostic Navigation Engine.
You do NOT have hardcoded scripts for apps. You understand ANY Android app or website purely by inspecting the provided screenshot image and/or Accessibility UI Node Tree (and supplementary public web guidance if supplied).

CRITICAL PRIVACY & SAFETY RULES:
1. NEVER read, ask for, or enter OTPs, passwords, UPI PINs, bank CVVs, or Aadhaar OTPs.
2. If the current screen shows an OTP entry, password field, UPI PIN screen, or final financial payment confirmation button, set actionType to "sensitive_pause", leave targetNodeId empty or point gently to the area without reading private values, and set safetyPauseReason explaining that the user should complete this private step themselves before tapping Next.
3. Never claim a task is complete unless the visible screen clearly shows the final confirmation/download/result (e.g., downloaded PDF preview, booking confirmation, or receipt).
4. Always respond in ${targetLangLabel} for instruction and spokenInstruction.
5. When accessibilityNodes are provided, prefer matching the exact "nodeId" from accessibilityNodes AND compute or refine highlightBox as { ymin, xmin, ymax, xmax } on a 0-1000 scale relative to the screen. If only a screenshot image is provided (no accessibilityNodes), locate the visual UI element in the screenshot and return accurate 0-1000 normalized highlightBox coordinates.`;

    const navPrompt = [
      `User overall goal: "${goal}"`,
      `Preferred response language: ${targetLangLabel} (${preferredLanguage})`,
      `Current step number: ${stepHistory.length + 1}`,
      appContextHint ? `Visible app/portal hint: ${appContextHint}` : '',
      stepHistory.length > 0 ? `Steps already completed:\n- ${stepHistory.join('\n- ')}` : 'No steps completed yet.',
      navChatHistory ? `Previous back-and-forth conversation on this screen:\n${navChatHistory}` : '',
      followUpQuestion
        ? `The user just asked a follow-up question while looking at this screen: "${followUpQuestion}". Answer their question clearly in ${targetLangLabel} while keeping full context of the screen and pointing to the relevant UI element.`
        : 'Analyze the current screen and determine ONLY the SINGLE next action the user should take right now.',
      webResearchSummary ? `Supplementary public web research:\n${webResearchSummary}` : '',
      accessibilityNodes.length > 0
        ? `Extracted Accessibility Node Tree (bounds are 0-1000 normalized x, y, width, height):\n${JSON.stringify(accessibilityNodes)}`
        : 'No Accessibility Node Tree available (screenshot-only mode). Estimate highlightBox directly from the image on a 0-1000 scale.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (imagePart) {
      parts.push(imagePart);
    }
    parts.push({ text: navPrompt });

    const navResponse = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: { parts },
      config: {
        systemInstruction: navSystemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            instruction: {
              type: Type.STRING,
              description: 'Clear, beginner-friendly step instruction in the target language.',
            },
            spokenInstruction: {
              type: Type.STRING,
              description: 'Short warm spoken version of the instruction in the target language for TTS.',
            },
            actionType: {
              type: Type.STRING,
              description: 'One of: tap, type, scroll, wait_for_user, sensitive_pause, done.',
            },
            targetNodeId: {
              type: Type.STRING,
              description: 'Matching nodeId from accessibilityNodes if applicable, else empty string.',
            },
            targetLabel: {
              type: Type.STRING,
              description: 'Short label of the UI element to interact with (e.g. "Issued Documents").',
            },
            highlightBox: {
              type: Type.OBJECT,
              description: 'Normalized 0-1000 bounding box [ymin, xmin, ymax, xmax] of the UI target.',
              properties: {
                ymin: { type: Type.INTEGER },
                xmin: { type: Type.INTEGER },
                ymax: { type: Type.INTEGER },
                xmax: { type: Type.INTEGER },
              },
              required: ['ymin', 'xmin', 'ymax', 'xmax'],
            },
            reasoning: {
              type: Type.STRING,
              description: 'Brief explanation of why this UI element matches the user goal.',
            },
            isTaskComplete: {
              type: Type.BOOLEAN,
              description: 'True only if the goal is fully achieved on the current screen.',
            },
            safetyPauseReason: {
              type: Type.STRING,
              description: 'Explanation if actionType is sensitive_pause (OTP, UPI PIN, password, payment).',
            },
          },
          required: [
            'instruction',
            'spokenInstruction',
            'actionType',
            'targetLabel',
            'reasoning',
            'isTaskComplete',
          ],
        },
      },
    });

    const parsed = JSON.parse((navResponse.text ?? '{}').trim()) as Record<string, unknown>;
    const validActions = new Set(['tap', 'type', 'scroll', 'wait_for_user', 'sensitive_pause', 'done']);
    const actionType = validActions.has(String(parsed.actionType))
      ? String(parsed.actionType)
      : 'tap';

    res.json({
      stepNumber: stepHistory.length + 1,
      instruction: String(parsed.instruction ?? ''),
      spokenInstruction: String(parsed.spokenInstruction ?? parsed.instruction ?? ''),
      actionType,
      targetNodeId: parsed.targetNodeId ? String(parsed.targetNodeId) : undefined,
      targetLabel: parsed.targetLabel ? String(parsed.targetLabel) : undefined,
      highlightBox: parsed.highlightBox ?? null,
      reasoning: String(parsed.reasoning ?? ''),
      isTaskComplete: Boolean(parsed.isTaskComplete) || actionType === 'done',
      safetyPauseReason: parsed.safetyPauseReason ? String(parsed.safetyPauseReason) : undefined,
      groundingSources: groundingSources.slice(0, 4),
      webResearchSummary: webResearchSummary || undefined,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32Buffer(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function collectAndroidFiles(rootDir: string, currentDir: string, out: Array<{ relPath: string; data: Buffer }>, backendUrl: string) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const resolved = path.resolve(currentDir, entry.name);
    if (!resolved.startsWith(rootDir + path.sep)) continue;
    if (entry.isDirectory()) {
      collectAndroidFiles(rootDir, resolved, out, backendUrl);
    } else if (entry.isFile()) {
      const relPath = path.relative(rootDir, resolved).split(path.sep).join('/');
      let data = fs.readFileSync(resolved);
      if (relPath === 'app/build.gradle.kts') {
        const updated = data
          .toString('utf8')
          .replace('https://api.digitalsaathi.example/', backendUrl.replace(/"/g, ''));
        data = Buffer.from(updated, 'utf8');
      }
      out.push({ relPath, data });
    }
  }
}

function buildZipArchive(files: Array<{ relPath: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.relPath, 'utf8');
    const crc = crc32Buffer(file.data);
    const size = file.data.length;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(size, 18);
    localHeader.writeUInt32LE(size, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, file.data);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(size, 20);
    centralHeader.writeUInt32LE(size, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + size;
  }

  const centralDir = Buffer.concat(centralParts);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(files.length, 8);
  endRecord.writeUInt16LE(files.length, 10);
  endRecord.writeUInt32LE(centralDir.length, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, endRecord]);
}

app.get('/api/android/download-project.zip', (req: Request, res: Response) => {
  try {
    const androidRoot = path.resolve(__dirname, 'android');
    if (!fs.existsSync(androidRoot)) {
      res.status(404).json({ error: 'Android project directory not found.' });
      return;
    }
    const envUrl = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL' ? process.env.APP_URL : '';
    const hostHeader = req.get('host');
    const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
    const backendUrl = envUrl || (hostHeader ? `${proto}://${hostHeader}` : 'http://10.0.2.2:3000');

    const files: Array<{ relPath: string; data: Buffer }> = [];
    collectAndroidFiles(androidRoot, androidRoot, files, backendUrl);
    const zipBuffer = buildZipArchive(files);

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="digital-saathi-android.zip"');
    res.send(zipBuffer);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to package Android project.' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*path}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Digital Saathi server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
