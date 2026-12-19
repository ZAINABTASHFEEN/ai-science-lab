import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  explainSimulationResult,
  generateLabReport,
  generateQuiz,
  generateTutorReply,
  getAiStatus,
  type ChatTurn,
  type QuizDifficulty,
  type ScienceSubject,
} from './server/aiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const ai = getAiStatus();
    res.json({
      ok: true,
      aiConfigured: ai.configured,
      provider: ai.provider,
      model: ai.model,
    });
  });

  app.post('/api/ai/chat', async (req, res) => {
    try {
      const { messages, context, hintMode } = req.body as {
        messages?: ChatTurn[];
        context?: {
          title?: string;
          subject?: string;
          parameters?: Record<string, string | number | boolean>;
          measurements?: Record<string, string | number>;
        };
        hintMode?: boolean;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: 'Please enter a message before sending.' });
      }

      const sanitizedMessages: ChatTurn[] = messages
        .filter(
          (m): m is ChatTurn =>
            Boolean(m) &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string' &&
            m.content.trim().length > 0
        )
        .map((m) => ({
          role: m.role,
          content: m.content.trim().slice(0, 3000),
        }));

      if (sanitizedMessages.length === 0) {
        return res.status(400).json({ error: 'Message content cannot be empty.' });
      }

      const result = await generateTutorReply(sanitizedMessages, context, Boolean(hintMode));
      return res.json({
        reply: result.text,
        provider: result.provider,
        model: result.model,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate AI response.';
      const statusCode = message.includes('not configured') ? 503 : 500;
      return res.status(statusCode).json({ error: message });
    }
  });

  app.post('/api/ai/explain-result', async (req, res) => {
    try {
      const { experimentTitle, subject, parameters, measurements } = req.body as {
        experimentTitle?: string;
        subject?: string;
        parameters?: Record<string, string | number | boolean>;
        measurements?: Record<string, string | number>;
      };

      if (!experimentTitle || !subject) {
        return res.status(400).json({ error: 'Experiment title and subject are required.' });
      }

      const result = await explainSimulationResult({
        experimentTitle: String(experimentTitle).slice(0, 120),
        subject: String(subject).slice(0, 40),
        parameters: parameters ?? {},
        measurements: measurements ?? {},
      });

      return res.json({
        explanation: result.text,
        provider: result.provider,
        model: result.model,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to explain experiment result.';
      const statusCode = message.includes('not configured') ? 503 : 500;
      return res.status(statusCode).json({ error: message });
    }
  });

  app.post('/api/ai/report', async (req, res) => {
    try {
      const { experimentTitle, subject, materials, steps, parameters, measurements, studentNotes } =
        req.body as {
          experimentTitle?: string;
          subject?: string;
          materials?: string[];
          steps?: string[];
          parameters?: Record<string, string | number | boolean>;
          measurements?: Record<string, string | number>;
          studentNotes?: string;
        };

      if (!experimentTitle || !subject) {
        return res.status(400).json({ error: 'Experiment details are required to generate a report.' });
      }

      const result = await generateLabReport({
        experimentTitle: String(experimentTitle).slice(0, 120),
        subject: String(subject).slice(0, 40),
        materials: Array.isArray(materials) ? materials.slice(0, 15).map(String) : [],
        steps: Array.isArray(steps) ? steps.slice(0, 15).map(String) : [],
        parameters: parameters ?? {},
        measurements: measurements ?? {},
        studentNotes: typeof studentNotes === 'string' ? studentNotes.slice(0, 1000) : undefined,
      });

      return res.json({
        report: result.data,
        provider: result.provider,
        model: result.model,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate lab report.';
      const statusCode = message.includes('not configured') ? 503 : 500;
      return res.status(statusCode).json({ error: message });
    }
  });

  app.post('/api/ai/quiz', async (req, res) => {
    try {
      const { subject, difficulty, topic, count } = req.body as {
        subject?: ScienceSubject;
        difficulty?: QuizDifficulty;
        topic?: string;
        count?: number;
      };

      const validSubjects: ScienceSubject[] = ['Physics', 'Chemistry', 'Biology'];
      const validDifficulties: QuizDifficulty[] = ['Easy', 'Medium', 'Hard'];

      if (!subject || !validSubjects.includes(subject)) {
        return res.status(400).json({ error: 'Please select Physics, Chemistry, or Biology.' });
      }
      if (!difficulty || !validDifficulties.includes(difficulty)) {
        return res.status(400).json({ error: 'Please select Easy, Medium, or Hard difficulty.' });
      }

      const questionCount = Math.min(Math.max(Number(count) || 5, 3), 10);
      const result = await generateQuiz({
        subject,
        difficulty,
        topic: typeof topic === 'string' ? topic.trim().slice(0, 100) : undefined,
        count: questionCount,
      });

      const normalized = (result.data.questions || []).slice(0, questionCount).map((q, idx) => ({
        id: q.id || `${subject.toLowerCase()}-${idx + 1}`,
        question: String(q.question || ''),
        options: (Array.isArray(q.options) && q.options.length === 4
          ? q.options.map(String)
          : ['Option A', 'Option B', 'Option C', 'Option D']) as [string, string, string, string],
        correctIndex:
          typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
            ? q.correctIndex
            : 0,
        explanation: String(q.explanation || ''),
        hint: String(q.hint || 'Review the core principle behind this phenomenon.'),
        topic: String(q.topic || subject),
      }));

      return res.json({
        questions: normalized,
        provider: result.provider,
        model: result.model,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate quiz questions.';
      const statusCode = message.includes('not configured') ? 503 : 500;
      return res.status(statusCode).json({ error: message });
    }
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        return res.sendFile(indexPath);
      }
      return res.status(404).send('Build output not found.');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI LabX server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AI LabX server:', err);
  process.exit(1);
});
