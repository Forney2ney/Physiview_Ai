import type {
  AIRouteInfo,
  ErrorHunterResponse,
  ExplanationLevel,
  PhysicsCalculationResult,
  PhysicsInterpretation,
  PhysicsParameters,
  TutorTurnResponse,
} from '../physics/types';

export interface ApiHealthResponse {
  status: string;
  geminiConfigured: boolean;
  aiRouter?: {
    models: Array<{
      model: string;
      status: 'healthy' | 'cooldown';
      consecutiveFailures: number;
      lastFailureReason: string | null;
    }>;
  };
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function postJson<T>(url: string, payload: unknown, fallbackErr: string): Promise<T> {
  const signal =
    typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(45000)
      : undefined;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  const data = await parseJsonSafe<T & { error?: string }>(res);
  if (!res.ok) {
    throw new Error(data?.error || `${fallbackErr} (HTTP ${res.status})`);
  }
  if (!data) {
    throw new Error('Server returned an invalid empty response.');
  }
  return data;
}

export async function checkApiHealth(): Promise<ApiHealthResponse> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error('Unable to reach backend server.');
  }
  const data = await parseJsonSafe<ApiHealthResponse>(res);
  if (!data) {
    throw new Error('Invalid health response from server.');
  }
  return data;
}

export async function interpretProblemAPI(payload: {
  prompt: string;
  modelId: string;
  explanationLevel: ExplanationLevel;
  defaultGravity: number;
}): Promise<{ interpretation: PhysicsInterpretation; aiMeta?: AIRouteInfo }> {
  const data = await postJson<{ interpretation: PhysicsInterpretation; aiMeta?: AIRouteInfo }>(
    '/api/physics/interpret',
    payload,
    'Failed to interpret problem with Gemini AI.'
  );
  return {
    interpretation: data.interpretation,
    aiMeta: data.aiMeta,
  };
}

export async function askTutorAPI(payload: {
  problemPrompt: string;
  interpretation: PhysicsInterpretation;
  parameters: PhysicsParameters;
  baselineParameters?: PhysicsParameters | null;
  calculation: PhysicsCalculationResult;
  question: string;
  explanationLevel: ExplanationLevel;
  modelId: string;
  activeTab?: string;
  revealFullSolution?: boolean;
  conversationHistory?: Array<{ role: 'student' | 'tutor'; content: string }>;
  recentMistakes?: string[];
}): Promise<TutorTurnResponse> {
  return postJson<TutorTurnResponse>(
    '/api/physics/tutor',
    payload,
    'Socratic tutor request failed.'
  );
}

export async function analyzeErrorHunterAPI(payload: {
  problemPrompt: string;
  interpretation: PhysicsInterpretation;
  parameters: PhysicsParameters;
  calculation: PhysicsCalculationResult;
  studentWork: string;
  modelId: string;
  priorIssues?: string[];
  attemptNumber?: number;
  recentMistakes?: string[];
}): Promise<ErrorHunterResponse> {
  return postJson<ErrorHunterResponse>(
    '/api/physics/error-hunter',
    payload,
    'Error Hunter analysis failed.'
  );
}
