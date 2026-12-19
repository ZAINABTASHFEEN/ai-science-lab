import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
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
  type LabLanguage,
  type QuizDifficulty,
  type ScienceSubject,
} from './server/aiService.ts';
import {
  getUserById,
  loginDemoStudent,
  loginStudent,
  registerStudent,
  revokeSessionToken,
  saveExperimentProgress,
  saveQuizAttempt,
  updateUserLanguage,
  verifySessionToken,
} from './server/authStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface AuthenticatedRequest extends Request {
  userId?: string;
  authToken?: string;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  const userId = verifySessionToken(token);
  if (!userId) {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
  const user = getUserById(userId);
  if (!user) {
    return res.status(401).json({ error: 'User account not found.' });
  }
  req.userId = userId;
  req.authToken = token;
  return next();
}

function sanitizeLanguage(lang: unknown): LabLanguage {
  if (lang === 'ur' || lang === 'bilingual') return lang;
  return 'en';
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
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

  // Authentication Routes
  app.post('/api/auth/register', (req, res) => {
    try {
      const { name, email, password, gradeLevel, preferredLanguage } = req.body as {
        name?: string;
        email?: string;
        password?: string;
        gradeLevel?: string;
        preferredLanguage?: LabLanguage;
      };

      if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
        return res.status(400).json({ error: 'Name, email, and password are required.' });
      }

      const session = registerStudent({
        name,
        email,
        password,
        gradeLevel: typeof gradeLevel === 'string' ? gradeLevel : undefined,
        preferredLanguage: sanitizeLanguage(preferredLanguage),
      });

      return res.status(201).json(session);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to register account.';
      return res.status(400).json({ error: msg });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const { email, password } = req.body as { email?: string; password?: string };
      if (typeof email !== 'string' || typeof password !== 'string') {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const session = loginStudent({ email, password });
      return res.json(session);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Invalid credentials.';
      return res.status(401).json({ error: msg });
    }
  });

  app.post('/api/auth/demo', (req, res) => {
    try {
      const { preferredLanguage } = (req.body || {}) as { preferredLanguage?: LabLanguage };
      const session = loginDemoStudent(sanitizeLanguage(preferredLanguage));
      return res.json(session);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to start demo session.';
      return res.status(500).json({ error: msg });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = getUserById(req.userId!);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ user });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authToken) {
      revokeSessionToken(req.authToken);
    }
    return res.json({ ok: true });
  });

  app.patch('/api/auth/language', requireAuth, (req: AuthenticatedRequest, res) => {
    const { preferredLanguage } = req.body as { preferredLanguage?: LabLanguage };
    const updated = updateUserLanguage(req.userId!, sanitizeLanguage(preferredLanguage));
    if (!updated) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ user: updated });
  });

  // Student Progress Routes
  app.post('/api/progress/experiment', requireAuth, (req: AuthenticatedRequest, res) => {
    const { experimentId, notes, lastReadings } = req.body as {
      experimentId?: string;
      notes?: string;
      lastReadings?: Record<string, string | number>;
    };

    if (typeof experimentId !== 'string' || !experimentId.trim()) {
      return res.status(400).json({ error: 'experimentId is required.' });
    }

    const updated = saveExperimentProgress(req.userId!, {
      experimentId: experimentId.trim().slice(0, 80),
      notes: typeof notes === 'string' ? notes : undefined,
      lastReadings: lastReadings && typeof lastReadings === 'object' ? lastReadings : undefined,
    });

    if (!updated) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ user: updated });
  });

  app.post('/api/progress/quiz', requireAuth, (req: AuthenticatedRequest, res) => {
    const { subject, difficulty, topic, score, total } = req.body as {
      subject?: ScienceSubject;
      difficulty?: QuizDifficulty;
      topic?: string;
      score?: number;
      total?: number;
    };

    const validSubjects: ScienceSubject[] = ['Physics', 'Chemistry', 'Biology'];
    const validDifficulties: QuizDifficulty[] = ['Easy', 'Medium', 'Hard'];

    if (!subject || !validSubjects.includes(subject)) {
      return res.status(400).json({ error: 'Valid subject is required.' });
    }
    if (!difficulty || !validDifficulties.includes(difficulty)) {
      return res.status(400).json({ error: 'Valid difficulty is required.' });
    }

    const updated = saveQuizAttempt(req.userId!, {
      subject,
      difficulty,
      topic: typeof topic === 'string' ? topic : undefined,
      score: Math.max(0, Number(score) || 0),
      total: Math.max(1, Number(total) || 1),
    });

    if (!updated) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ user: updated });
  });

  // Protected Groq / Gemini AI Lab Endpoints
  app.post('/api/ai/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { messages, context, hintMode, language } = req.body as {
        messages?: ChatTurn[];
        context?: {
          title?: string;
          titleUrdu?: string;
          subject?: string;
          parameters?: Record<string, string | number | boolean>;
          measurements?: Record<string, string | number>;
        };
        hintMode?: boolean;
        language?: LabLanguage;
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

      const result = await generateTutorReply(
        sanitizedMessages,
        context,
        Boolean(hintMode),
        sanitizeLanguage(language)
      );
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

  app.post('/api/ai/explain-result', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { experimentTitle, subject, parameters, measurements, language } = req.body as {
        experimentTitle?: string;
        subject?: string;
        parameters?: Record<string, string | number | boolean>;
        measurements?: Record<string, string | number>;
        language?: LabLanguage;
      };

      if (!experimentTitle || !subject) {
        return res.status(400).json({ error: 'Experiment title and subject are required.' });
      }

      const result = await explainSimulationResult({
        experimentTitle: String(experimentTitle).slice(0, 120),
        subject: String(subject).slice(0, 40),
        parameters: parameters ?? {},
        measurements: measurements ?? {},
        language: sanitizeLanguage(language),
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

  app.post('/api/ai/report', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const {
        experimentTitle,
        subject,
        materials,
        steps,
        parameters,
        measurements,
        studentNotes,
        language,
      } = req.body as {
        experimentTitle?: string;
        subject?: string;
        materials?: string[];
        steps?: string[];
        parameters?: Record<string, string | number | boolean>;
        measurements?: Record<string, string | number>;
        studentNotes?: string;
        language?: LabLanguage;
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
        language: sanitizeLanguage(language),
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

  app.post('/api/ai/quiz', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { subject, difficulty, topic, count, language } = req.body as {
        subject?: ScienceSubject;
        difficulty?: QuizDifficulty;
        topic?: string;
        count?: number;
        language?: LabLanguage;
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
        language: sanitizeLanguage(language),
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
