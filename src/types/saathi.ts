export type SupportedLanguageCode = 'en' | 'hi' | 'kn' | 'ta' | 'te';

export interface LanguageConfig {
  code: SupportedLanguageCode;
  name: string;
  nativeName: string;
  bcp47: string;
  ttsFallbackCodes: string[];
  mixedSpeechHint: string;
  greeting: string;
  tapToSpeak: string;
  listeningLabel: string;
  onboardingTitle: string;
  onboardingSubtitle: string;
  createLabel: string;
  understandLabel: string;
  navigateLabel: string;
}

export interface NormalizedBounds {
  x: number; // 0..1000
  y: number; // 0..1000
  width: number; // 0..1000
  height: number; // 0..1000
}

export interface AccessibilityNode {
  nodeId: string;
  className: string;
  text: string;
  contentDesc: string;
  hint?: string;
  clickable: boolean;
  editable: boolean;
  scrollable?: boolean;
  sensitive?: boolean;
  bounds: NormalizedBounds;
}

export type SaathiIntent = 'CREATE' | 'UNDERSTAND' | 'NAVIGATE';

export interface TerminologyItem {
  term: string;
  simpleMeaning: string;
}

export interface SaathiResponse {
  intent: SaathiIntent;
  detectedLanguage: string;
  responseLanguage: SupportedLanguageCode;
  spokenReply: string;
  title: string;
  generatedContent: string;
  originalExcerpt?: string;
  terminologyBreakdown: TerminologyItem[];
  safetyWarning?: string;
  suggestedFollowUps: string[];
}

export type NavigationActionType =
  | 'tap'
  | 'type'
  | 'scroll'
  | 'wait_for_user'
  | 'sensitive_pause'
  | 'done';

export interface HighlightBox {
  ymin: number; // 0..1000
  xmin: number; // 0..1000
  ymax: number; // 0..1000
  xmax: number; // 0..1000
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface NavigationStepResult {
  stepNumber: number;
  instruction: string;
  spokenInstruction: string;
  actionType: NavigationActionType;
  targetNodeId?: string;
  targetLabel?: string;
  highlightBox?: HighlightBox | null;
  reasoning: string;
  isTaskComplete: boolean;
  safetyPauseReason?: string;
  groundingSources: GroundingSource[];
  webResearchSummary?: string;
}

export interface InteractionRecord {
  id: string;
  timestamp: number;
  intent: SaathiIntent;
  language: SupportedLanguageCode;
  prompt: string;
  summary: string;
  appContext: string;
}

export type SandboxAppId =
  | 'android_home'
  | 'saathi_home'
  | 'twitter_composer'
  | 'chrome_kannada_portal'
  | 'digilocker'
  | 'hospital_portal';

export interface PermissionState {
  microphone: boolean;
  accessibility: boolean;
  overlay: boolean;
  screenCapture: boolean;
}
