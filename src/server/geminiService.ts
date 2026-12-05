import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  ErrorHunterResponse,
  ExplanationLevel,
  PhysicsCalculationResult,
  PhysicsInterpretation,
  PhysicsParameters,
  TutorTurnResponse,
} from '../physics/types';
import {
  extractShortErrorReason,
  isBusyOrTransientError,
  normalizeModelId,
  sharedAIRouter,
  type AIRouteMetadata,
  type SupportedGeminiModel,
} from './aiRouter';
import {
  validateErrorHunterPayload,
  validateInterpretationPayload,
  validateTutorPayload,
} from './validation';

const MODEL_TYPES_ENUM = [
  'inclined_plane',
  'projectile_motion',
  'newtons_second_law',
  'constant_acceleration',
  'energy_work',
  'momentum_impulse',
  'circular_motion',
  'unsupported',
];

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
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

export function parseJsonSafely<T>(rawText: string, label: string): T {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error(`${label} returned an empty response.`);
  }
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(unfenced) as T;
  } catch {
    const firstBrace = unfenced.indexOf('{');
    const lastBrace = unfenced.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(unfenced.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        // fall through to descriptive error
      }
    }
    throw new Error(`${label} returned malformed JSON that could not be parsed.`);
  }
}

function formatGeminiError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err ?? 'Gemini API error.');
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string; code?: number } };
    if (parsed?.error?.message) {
      return new Error(parsed.error.message);
    }
  } catch {
    // not JSON
  }
  return err instanceof Error ? err : new Error(raw);
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateContentWithAutoReroute(
  ai: GoogleGenAI,
  requestedModel: string | undefined,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>
): Promise<{ response: Awaited<ReturnType<GoogleGenAI['models']['generateContent']>>; aiMeta: AIRouteMetadata }> {
  const primaryModel = normalizeModelId(requestedModel);
  const plan = sharedAIRouter.buildRoutingPlan(primaryModel);
  const startedAt = Date.now();
  let rerouteReason: string | null = plan.preRerouteReason;
  let lastError: unknown;

  for (let i = 0; i < plan.orderedModels.length; i++) {
    const model: SupportedGeminiModel = plan.orderedModels[i];
    sharedAIRouter.recordAttempt(model);

    const configWithThinking =
      model === 'gemini-4-hydrogen'
        ? {
            ...params.config,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          }
        : params.config;
    const timeoutMs = i === plan.orderedModels.length - 1 ? 28_000 : 18_000;

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: params.contents,
          config: configWithThinking,
        }),
        timeoutMs,
        `Gemini (${model})`
      );
      sharedAIRouter.recordSuccess(model);
      return {
        response,
        aiMeta: {
          primaryModel,
          modelUsed: model,
          rerouted: model !== primaryModel || plan.preRerouted,
          rerouteReason,
          attempts: i + 1,
          latencyMs: Date.now() - startedAt,
        },
      };
    } catch (err) {
      lastError = err;
      const busy = isBusyOrTransientError(err);
      const reason = extractShortErrorReason(err);
      if (busy) {
        sharedAIRouter.recordFailure(model, reason);
        if (!rerouteReason) rerouteReason = reason;
      }

      if (!busy || i === plan.orderedModels.length - 1) {
        throw formatGeminiError(err);
      }
      console.warn(
        `[AI Router] ${model} busy (${reason}), auto-rerouting attempt ${i + 2}/${plan.orderedModels.length}`
      );
      await new Promise((r) => setTimeout(r, 350 * (i + 1)));
    }
  }

  throw formatGeminiError(lastError);
}

const INTERPRETATION_SYSTEM_INSTRUCTION = `You are PhysiView AI, an expert Physics modelling assistant for senior secondary and introductory university students.
Your role is strictly to INTERPRET natural-language Physics problems into a structured physical model.
Rules:
1. Use precise Physics terminology, distinguish vectors and scalars, and standardize units to SI (except angles in degrees as 'deg').
2. Supported problemType / physicsModel.type values are ONLY:
   - "inclined_plane" (block/object on a slope with angle theta, mass, optional mu, appliedForce)
   - "projectile_motion" (2D motion under gravity: initialVelocity, angle, initialHeight)
   - "newtons_second_law" (horizontal/angled forces, friction mu, mass, appliedForce, forceAngle)
   - "constant_acceleration" (1D kinematics: initialVelocity, accelerationInput, time)
   - "energy_work" (kinetic/potential energy, work, power: mass, initialVelocity, initialHeight, appliedForce, distance, forceAngle, time)
   - "momentum_impulse" (1D collisions/impulse: mass, initialVelocity, mass2, velocity2, restitution, time)
   - "circular_motion" (uniform circular motion: mass, initialVelocity, radius)
   - "unsupported" (if the problem belongs to optics, circuits/electricity/magnetism, thermodynamics, waves, quantum, etc., or cannot be represented by the 7 mechanics models above)
3. NEVER invent missing essential numerical values. If key values needed to solve the problem are missing (e.g., no incline angle given for an inclined plane, or no launch speed for a projectile), set needsClarification=true and provide a direct clarificationQuestion asking specifically for the missing quantity and unit. If it is an electricity/circuits/E&M problem, set problemType="unsupported" and note in warnings that interactive DC/RC circuits and E&M fields are available in the dedicated Circuit & E&M Labs tab. You may assume Earth gravity g=9.81 m/s^2 if gravity is unspecified.
4. Do NOT output arbitrary code. Do NOT return final calculated answers in the interpretation unless trivially stated as given; our deterministic TypeScript physics engine computes all numerical answers.
5. In physicsModel.parameters, populate ONLY the numeric values explicitly given or implied (e.g., "from rest" -> initialVelocity: 0, "frictionless" -> mu: 0, "lands at launch height" -> initialHeight: 0).
6. Provide 3 to 4 progressive Socratic hints that guide reasoning step-by-step without giving away the numerical final answer.`;

export async function interpretPhysicsProblem(
  prompt: string,
  options: { modelId?: string; explanationLevel?: ExplanationLevel; defaultGravity?: number }
): Promise<{ interpretation: PhysicsInterpretation; aiMeta: AIRouteMetadata }> {
  const ai = getClient();
  const level = options.explanationLevel || 'standard';
  const gravity = options.defaultGravity || 9.81;

  const { response, aiMeta } = await generateContentWithAutoReroute(ai, options.modelId, {
    contents: `Analyze this Physics problem at a "${level}" explanation depth (default g = ${gravity} m/s² if unspecified):\n\n"${prompt}"`,
    config: {
      systemInstruction: INTERPRETATION_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        required: [
          'problemType',
          'topic',
          'title',
          'summary',
          'knownVariables',
          'unknownVariables',
          'physicsModel',
          'needsClarification',
          'hints',
          'insights',
        ],
        properties: {
          problemType: { type: Type.STRING, enum: MODEL_TYPES_ENUM },
          topic: { type: Type.STRING },
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          objects: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                type: { type: Type.STRING },
                label: { type: Type.STRING },
                mass: {
                  type: Type.OBJECT,
                  properties: {
                    value: { type: Type.NUMBER },
                    unit: { type: Type.STRING },
                  },
                },
              },
            },
          },
          knownVariables: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['symbol', 'name', 'value', 'unit'],
              properties: {
                symbol: { type: Type.STRING },
                name: { type: Type.STRING },
                value: { type: Type.NUMBER },
                unit: { type: Type.STRING },
              },
            },
          },
          unknownVariables: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['symbol', 'name', 'unit'],
              properties: {
                symbol: { type: Type.STRING },
                name: { type: Type.STRING },
                unit: { type: Type.STRING },
              },
            },
          },
          relevantEquations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                latex: { type: Type.STRING },
                description: { type: Type.STRING },
              },
            },
          },
          assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
          coordinateSystem: {
            type: Type.OBJECT,
            properties: {
              origin: { type: Type.STRING },
              xAxis: { type: Type.STRING },
              yAxis: { type: Type.STRING },
              angleConvention: { type: Type.STRING },
            },
          },
          physicsModel: {
            type: Type.OBJECT,
            required: ['type', 'parameters'],
            properties: {
              type: { type: Type.STRING, enum: MODEL_TYPES_ENUM },
              parameters: {
                type: Type.OBJECT,
                properties: {
                  mass: { type: Type.NUMBER },
                  mass2: { type: Type.NUMBER },
                  angle: { type: Type.NUMBER },
                  mu: { type: Type.NUMBER },
                  appliedForce: { type: Type.NUMBER },
                  forceAngle: { type: Type.NUMBER },
                  initialVelocity: { type: Type.NUMBER },
                  velocity2: { type: Type.NUMBER },
                  accelerationInput: { type: Type.NUMBER },
                  initialHeight: { type: Type.NUMBER },
                  distance: { type: Type.NUMBER },
                  radius: { type: Type.NUMBER },
                  time: { type: Type.NUMBER },
                  gravity: { type: Type.NUMBER },
                  restitution: { type: Type.NUMBER },
                },
              },
            },
          },
          warnings: { type: Type.ARRAY, items: { type: Type.STRING } },
          needsClarification: { type: Type.BOOLEAN },
          clarificationQuestion: { type: Type.STRING },
          hints: { type: Type.ARRAY, items: { type: Type.STRING } },
          insights: {
            type: Type.OBJECT,
            required: ['physicalSituation', 'whyEquationsApply', 'importantObservations', 'commonMisconceptions'],
            properties: {
              physicalSituation: { type: Type.STRING },
              whyEquationsApply: { type: Type.ARRAY, items: { type: Type.STRING } },
              importantObservations: { type: Type.ARRAY, items: { type: Type.STRING } },
              commonMisconceptions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      },
    },
  });

  const text = response.text?.trim() ?? '';
  const parsed = parseJsonSafely<unknown>(text, 'Gemini');

  const validation = validateInterpretationPayload(parsed);
  if (!validation.valid || !validation.data) {
    throw new Error(validation.error || 'AI interpretation failed validation.');
  }

  return { interpretation: validation.data, aiMeta };
}

export async function askSocraticTutor(payload: {
  problemPrompt: string;
  interpretation: PhysicsInterpretation;
  parameters: PhysicsParameters;
  baselineParameters?: PhysicsParameters | null;
  calculation: PhysicsCalculationResult;
  question: string;
  explanationLevel: ExplanationLevel;
  modelId?: string;
  activeTab?: string;
  revealFullSolution?: boolean;
  conversationHistory?: Array<{ role: 'student' | 'tutor'; content: string }>;
  recentMistakes?: string[];
}): Promise<TutorTurnResponse> {
  const ai = getClient();

  const metricsContext = payload.calculation.metrics
    .map((m) => `${m.label} (${m.symbol}): ${m.formatted}`)
    .join('; ');

  const changedParams: string[] = [];
  if (payload.baselineParameters && payload.baselineParameters.modelType === payload.parameters.modelType) {
    (Object.keys(payload.parameters) as Array<keyof PhysicsParameters>).forEach((key) => {
      if (key === 'modelType') return;
      const cur = payload.parameters[key];
      const base = payload.baselineParameters![key];
      if (typeof cur === 'number' && typeof base === 'number' && Math.abs(cur - base) > 1e-6) {
        changedParams.push(`${key}: ${base} -> ${cur}`);
      }
    });
  }
  const deltaContext =
    changedParams.length > 0
      ? `\nStudent Modified Parameters From Baseline: ${changedParams.join(', ')}`
      : '';

  const historyText =
    payload.conversationHistory && payload.conversationHistory.length > 0
      ? `\nRecent Conversation History:\n${payload.conversationHistory
          .slice(-6)
          .map((m) => `- ${m.role === 'student' ? 'Student' : 'Tutor'}: ${m.content}`)
          .join('\n')}`
      : '';

  const mistakesText =
    payload.recentMistakes && payload.recentMistakes.length > 0
      ? `\nObserved Student Misconceptions in This Session:\n${payload.recentMistakes
          .slice(0, 4)
          .map((m) => `- ${m}`)
          .join('\n')}`
      : '';

  const activeTabText = payload.activeTab ? `\nActive Workspace Tab: ${payload.activeTab}` : '';
  const revealInstruction = payload.revealFullSolution
    ? `\nThe student requested the COMPLETE WORKED SOLUTION after attempting the problem. Populate workedSolution with 3-5 clear step-by-step derivation strings matching the deterministic reference results, and set hintStage=4.`
    : `\nDo NOT dump the final worked solution immediately unless revealFullSolution is requested; advance hintStage progressively (1=Identify Law, 2=Choose Coordinate Axes/Components, 3=Substitute & Solve Check, 4=Full Synthesis) and keep workedSolution empty unless the student already solved/verified their step.`;

  const { response, aiMeta } = await generateContentWithAutoReroute(ai, payload.modelId, {
    contents: `Problem: "${payload.problemPrompt}"
Model Type: ${payload.interpretation.problemType}
Current Parameters: ${JSON.stringify(payload.parameters)}${deltaContext}
Deterministic Reference Results: ${metricsContext}
Student Explanation Level: ${payload.explanationLevel}${activeTabText}${mistakesText}${historyText}
Student Question: "${payload.question}"`,
    config: {
      systemInstruction: `You are an adaptive Socratic Physics tutor inside PhysiView AI.
Never invent numbers that contradict the Deterministic Reference Results above.
If the student modified slider/diagram parameters from the baseline, reference how those exact parameter changes affect forces, kinematics, or energy.
If Observed Student Misconceptions are listed, gently address any recurring pitfall when relevant (e.g., sin vs cos or omitted factor of 1/2).${revealInstruction}
Tailor depth to explanationLevel:
- "simple": intuitive, everyday physical analogies and clear steps.
- "standard": IB/AP/A-Level rigor with vector decomposition and algebra.
- "advanced": university-level rigor, coordinate invariance, and limiting cases.
Always return JSON with "reply" (2-4 concise sentences), "followUpQuestion" (one guiding question), "hintStage" (integer 1-4), and optional "workedSolution" (array of ordered derivation steps when revealFullSolution is true).`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        required: ['reply', 'followUpQuestion', 'hintStage'],
        properties: {
          reply: { type: Type.STRING },
          followUpQuestion: { type: Type.STRING },
          hintStage: { type: Type.INTEGER },
          workedSolution: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
      },
    },
  });

  const text = response.text?.trim() ?? '';
  const parsed = parseJsonSafely<unknown>(text, 'Tutor');
  const validated = validateTutorPayload(parsed);
  if (!validated.valid || !validated.data) {
    throw new Error(validated.error || 'Tutor AI response failed validation.');
  }

  return {
    ...validated.data,
    aiMeta,
  };
}

export async function runErrorHunter(payload: {
  problemPrompt: string;
  interpretation: PhysicsInterpretation;
  parameters: PhysicsParameters;
  calculation: PhysicsCalculationResult;
  studentWork: string;
  modelId?: string;
  priorIssues?: string[];
  attemptNumber?: number;
  recentMistakes?: string[];
}): Promise<ErrorHunterResponse> {
  const ai = getClient();

  const metricsContext = payload.calculation.metrics
    .map((m) => `${m.label} (${m.symbol}): ${m.formatted}`)
    .join('; ');

  const attemptNum = Math.max(1, Math.min(20, Math.round(payload.attemptNumber || 1)));
  const priorContext =
    payload.priorIssues && payload.priorIssues.length > 0
      ? `\nPreviously Flagged Mistakes (Revision Attempt #${attemptNum}):\n${payload.priorIssues
          .slice(0, 6)
          .map((p, idx) => `${idx + 1}. ${p}`)
          .join('\n')}\nEvaluate whether the revised student work resolves each previously flagged mistake; list any corrected ones in "resolvedIssues".`
      : '';

  const mistakesContext =
    payload.recentMistakes && payload.recentMistakes.length > 0
      ? `\nStudent's Recent Mistake History:\n${payload.recentMistakes
          .slice(0, 4)
          .map((m) => `- ${m}`)
          .join('\n')}`
      : '';

  const { response, aiMeta } = await generateContentWithAutoReroute(ai, payload.modelId, {
    contents: `Problem: "${payload.problemPrompt}"
Model Type: ${payload.interpretation.problemType}
Coordinate System: ${JSON.stringify(payload.interpretation.coordinateSystem)}
Parameters: ${JSON.stringify(payload.parameters)}
Deterministic Reference Results: ${metricsContext}${priorContext}${mistakesContext}

Student's Submitted Work / Equations / Reasoning:
"""
${payload.studentWork}
"""`,
    config: {
      systemInstruction: `You are Physics Error Hunter 2.0 inside PhysiView AI.
Inspect the student's equations, working, numerical values, units, and force diagram reasoning against the Deterministic Reference Results.
Classify each issue with "category" in ["sign", "trig", "unit", "formula", "algebra", "concept", "other"].
Detect: incorrect force directions, missing forces, wrong trig components (e.g., sin vs cos), unit conversion errors, sign errors, algebraic mistakes, or omitted coefficients (e.g. 1/2 in 1/2 mv^2 or 1/2 at^2).
Allow reasonable numerical rounding (~2-3% tolerance) when evaluating numeric answers.
CRITICAL RULE: Do NOT flag valid alternative coordinate conventions (e.g., choosing up-the-slope as +x or downward as +y) as errors if the student's signs and equations are internally consistent!
If the student's work is physically and mathematically sound, set isValidApproach=true, issues=[], and populate verifiedResultSummary confirming the correct reasoning.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        required: ['overallAssessment', 'isValidApproach', 'issues'],
        properties: {
          overallAssessment: { type: Type.STRING },
          isValidApproach: { type: Type.BOOLEAN },
          verifiedResultSummary: { type: Type.STRING },
          resolvedIssues: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          issues: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['category', 'possibleMistake', 'whyIncorrect', 'relevantPrinciple', 'suggestedCorrection', 'learningHint'],
              properties: {
                category: {
                  type: Type.STRING,
                  enum: ['sign', 'trig', 'unit', 'formula', 'algebra', 'concept', 'other'],
                },
                possibleMistake: { type: Type.STRING },
                whyIncorrect: { type: Type.STRING },
                relevantPrinciple: { type: Type.STRING },
                suggestedCorrection: { type: Type.STRING },
                learningHint: { type: Type.STRING },
              },
            },
          },
        },
      },
    },
  });

  const text = response.text?.trim() ?? '';
  const parsed = parseJsonSafely<unknown>(text, 'Error Hunter');
  const validated = validateErrorHunterPayload(parsed);
  if (!validated.valid || !validated.data) {
    throw new Error(validated.error || 'Error Hunter response failed validation.');
  }

  return {
    ...validated.data,
    attemptNumber: attemptNum,
    aiMeta,
  };
}
