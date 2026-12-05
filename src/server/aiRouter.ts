export type SupportedGeminiModel = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';

export interface ModelHealthState {
  model: SupportedGeminiModel;
  cooldownUntil: number;
  consecutiveFailures: number;
  lastFailureReason: string | null;
  totalRequests: number;
  totalFailures: number;
}

export interface AIRouteMetadata {
  primaryModel: SupportedGeminiModel;
  modelUsed: SupportedGeminiModel;
  rerouted: boolean;
  rerouteReason: string | null;
  attempts: number;
  latencyMs: number;
}

export interface RoutingPlan {
  orderedModels: SupportedGeminiModel[];
  preRerouted: boolean;
  preRerouteReason: string | null;
}

const DEFAULT_MODEL_POOL: SupportedGeminiModel[] = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
];

const COOLDOWN_STEPS_MS = [25_000, 50_000, 90_000, 120_000];

export function normalizeModelId(requested?: string): SupportedGeminiModel {
  if (requested === 'gemini-3.1-flash-lite') return 'gemini-3.1-flash-lite';
  return 'gemini-4-hydrogen';
}

export function isBusyOrTransientError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('busy') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    msg.includes('timed out') ||
    msg.includes('timeout') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout')
  );
}

export function extractShortErrorReason(err: unknown): string {
  const msg = (err instanceof Error ? err.message : String(err ?? 'Unknown error')).toLowerCase();
  if (msg.includes('429') || msg.includes('resource_exhausted') || msg.includes('rate limit') || msg.includes('quota')) {
    return 'Rate limit / high demand (429)';
  }
  if (msg.includes('503') || msg.includes('unavailable') || msg.includes('high demand') || msg.includes('overloaded')) {
    return 'Model busy / unavailable (503)';
  }
  if (msg.includes('timed out') || msg.includes('timeout')) {
    return 'Request timed out';
  }
  return 'Transient upstream error';
}

export class AIModelRouter {
  private health: Record<SupportedGeminiModel, ModelHealthState>;

  constructor() {
    this.health = {
      'gemini-4-hydrogen': {
        model: 'gemini-4-hydrogen',
        cooldownUntil: 0,
        consecutiveFailures: 0,
        lastFailureReason: null,
        totalRequests: 0,
        totalFailures: 0,
      },
      'gemini-3.1-flash-lite': {
        model: 'gemini-3.1-flash-lite',
        cooldownUntil: 0,
        consecutiveFailures: 0,
        lastFailureReason: null,
        totalRequests: 0,
        totalFailures: 0,
      },
    };
  }

  public isCoolingDown(model: SupportedGeminiModel, now = Date.now()): boolean {
    return this.health[model].cooldownUntil > now;
  }

  public buildRoutingPlan(
    preferredModel: SupportedGeminiModel,
    now = Date.now()
  ): RoutingPlan {
    const alternate = DEFAULT_MODEL_POOL.find((m) => m !== preferredModel) ?? 'gemini-3.1-flash-lite';
    const preferredBusy = this.isCoolingDown(preferredModel, now);
    const alternateBusy = this.isCoolingDown(alternate, now);

    if (preferredBusy && !alternateBusy) {
      return {
        orderedModels: [alternate, alternate, preferredModel],
        preRerouted: true,
        preRerouteReason: this.health[preferredModel].lastFailureReason || 'Primary model busy',
      };
    }

    return {
      orderedModels: [preferredModel, alternate, alternate],
      preRerouted: false,
      preRerouteReason: null,
    };
  }

  public recordAttempt(model: SupportedGeminiModel): void {
    this.health[model].totalRequests += 1;
  }

  public recordSuccess(model: SupportedGeminiModel): void {
    this.health[model].cooldownUntil = 0;
    this.health[model].consecutiveFailures = 0;
    this.health[model].lastFailureReason = null;
  }

  public recordFailure(
    model: SupportedGeminiModel,
    reason: string,
    now = Date.now()
  ): void {
    const entry = this.health[model];
    entry.consecutiveFailures += 1;
    entry.totalFailures += 1;
    entry.lastFailureReason = reason;
    const stepIdx = Math.min(COOLDOWN_STEPS_MS.length - 1, entry.consecutiveFailures - 1);
    entry.cooldownUntil = now + COOLDOWN_STEPS_MS[stepIdx];
  }

  public getSnapshot(now = Date.now()): {
    models: Array<ModelHealthState & { status: 'healthy' | 'cooldown' }>;
  } {
    return {
      models: DEFAULT_MODEL_POOL.map((m) => {
        const entry = this.health[m];
        return {
          ...entry,
          status: entry.cooldownUntil > now ? 'cooldown' : 'healthy',
        };
      }),
    };
  }

  public reset(): void {
    for (const m of DEFAULT_MODEL_POOL) {
      this.health[m] = {
        model: m,
        cooldownUntil: 0,
        consecutiveFailures: 0,
        lastFailureReason: null,
        totalRequests: 0,
        totalFailures: 0,
      };
    }
  }
}

export const sharedAIRouter = new AIModelRouter();
