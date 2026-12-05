import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { askSocraticTutor, interpretPhysicsProblem, runErrorHunter } from './src/server/geminiService';
import { sharedAIRouter } from './src/server/aiRouter';
import type { ExplanationLevel } from './src/physics/types';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const hasKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
    res.json({
      status: 'ok',
      geminiConfigured: hasKey,
      aiRouter: sharedAIRouter.getSnapshot(),
    });
  });

  app.post('/api/physics/interpret', async (req, res) => {
    try {
      const { prompt, modelId, explanationLevel, defaultGravity } = req.body ?? {};
      if (typeof prompt !== 'string' || prompt.trim().length < 8) {
        res.status(400).json({
          error: 'Please enter a complete Physics problem statement (at least 8 characters).',
        });
        return;
      }
      if (prompt.length > 3000) {
        res.status(400).json({
          error: 'Problem statement exceeds the 3,000-character limit.',
        });
        return;
      }

      const { interpretation, aiMeta } = await interpretPhysicsProblem(prompt.trim(), {
        modelId: typeof modelId === 'string' ? modelId : undefined,
        explanationLevel: explanationLevel as ExplanationLevel | undefined,
        defaultGravity: typeof defaultGravity === 'number' ? defaultGravity : undefined,
      });

      res.json({ interpretation, aiMeta });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to interpret physics problem.';
      const status = message.includes('not configured') ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/physics/tutor', async (req, res) => {
    try {
      const {
        problemPrompt,
        interpretation,
        parameters,
        baselineParameters,
        calculation,
        question,
        explanationLevel,
        modelId,
        activeTab,
        revealFullSolution,
        conversationHistory,
        recentMistakes,
      } = req.body ?? {};

      if (typeof question !== 'string' || question.trim().length < 2) {
        res.status(400).json({ error: 'Please enter a follow-up question for the tutor.' });
        return;
      }
      if (question.length > 2000) {
        res.status(400).json({ error: 'Tutor question exceeds the 2,000-character limit.' });
        return;
      }
      if (
        !interpretation ||
        typeof interpretation !== 'object' ||
        !parameters ||
        typeof parameters !== 'object' ||
        !calculation ||
        typeof calculation !== 'object' ||
        !Array.isArray((calculation as { metrics?: unknown }).metrics)
      ) {
        res.status(400).json({ error: 'Valid active physics model context is required.' });
        return;
      }

      const safeHistory = Array.isArray(conversationHistory)
        ? conversationHistory
            .slice(-8)
            .filter(
              (m): m is { role: 'student' | 'tutor'; content: string } =>
                Boolean(
                  m &&
                    typeof m === 'object' &&
                    (m.role === 'student' || m.role === 'tutor') &&
                    typeof m.content === 'string'
                )
            )
            .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 800) }))
            .filter((m) => m.content.length > 0)
        : undefined;

      const safeMistakes = Array.isArray(recentMistakes)
        ? recentMistakes
            .slice(0, 5)
            .filter((s): s is string => typeof s === 'string')
            .map((s) => s.trim().slice(0, 240))
            .filter(Boolean)
        : undefined;

      const result = await askSocraticTutor({
        problemPrompt: String(problemPrompt ?? '').slice(0, 3000),
        interpretation,
        parameters,
        baselineParameters: baselineParameters && typeof baselineParameters === 'object' ? baselineParameters : null,
        calculation,
        question: question.trim(),
        explanationLevel: (explanationLevel as ExplanationLevel) || 'standard',
        modelId: typeof modelId === 'string' ? modelId : undefined,
        activeTab: typeof activeTab === 'string' ? activeTab.slice(0, 32) : undefined,
        revealFullSolution: Boolean(revealFullSolution),
        conversationHistory: safeHistory,
        recentMistakes: safeMistakes,
      });

      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Tutor request failed.';
      const status = message.includes('not configured') ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/physics/error-hunter', async (req, res) => {
    try {
      const {
        problemPrompt,
        interpretation,
        parameters,
        calculation,
        studentWork,
        modelId,
        priorIssues,
        attemptNumber,
        recentMistakes,
      } = req.body ?? {};
      if (typeof studentWork !== 'string' || studentWork.trim().length < 3) {
        res.status(400).json({ error: 'Please enter your equations, working, or reasoning to analyze.' });
        return;
      }
      if (studentWork.length > 5000) {
        res.status(400).json({ error: 'Student work exceeds the 5,000-character limit.' });
        return;
      }
      if (
        !interpretation ||
        typeof interpretation !== 'object' ||
        !parameters ||
        typeof parameters !== 'object' ||
        !calculation ||
        typeof calculation !== 'object' ||
        !Array.isArray((calculation as { metrics?: unknown }).metrics)
      ) {
        res.status(400).json({ error: 'Valid active physics model context is required.' });
        return;
      }

      const safePrior = Array.isArray(priorIssues)
        ? priorIssues
            .slice(0, 6)
            .filter((s): s is string => typeof s === 'string')
            .map((s) => s.trim().slice(0, 260))
            .filter(Boolean)
        : undefined;

      const safeMistakes = Array.isArray(recentMistakes)
        ? recentMistakes
            .slice(0, 5)
            .filter((s): s is string => typeof s === 'string')
            .map((s) => s.trim().slice(0, 240))
            .filter(Boolean)
        : undefined;

      const result = await runErrorHunter({
        problemPrompt: String(problemPrompt ?? '').slice(0, 3000),
        interpretation,
        parameters,
        calculation,
        studentWork: studentWork.trim(),
        modelId: typeof modelId === 'string' ? modelId : undefined,
        priorIssues: safePrior,
        attemptNumber: typeof attemptNumber === 'number' && Number.isFinite(attemptNumber) ? attemptNumber : 1,
        recentMistakes: safeMistakes,
      });

      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error Hunter analysis failed.';
      const status = message.includes('not configured') ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PhysiView AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
