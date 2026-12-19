import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { LabLanguage, QuizDifficulty, ScienceSubject } from './aiService.ts';

export interface QuizAttemptRecord {
  id: string;
  subject: ScienceSubject;
  difficulty: QuizDifficulty;
  topic?: string;
  score: number;
  total: number;
  createdAt: string;
}

export interface ExperimentProgressRecord {
  experimentId: string;
  completedAt: string;
  notes?: string;
  lastReadings?: Record<string, string | number>;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  gradeLevel: string;
  preferredLanguage: LabLanguage;
  isDemo: boolean;
  createdAt: string;
  completedExperiments: Record<string, ExperimentProgressRecord>;
  quizHistory: QuizAttemptRecord[];
}

interface StoredUser extends PublicUser {
  passwordSalt: string;
  passwordHash: string;
}

interface StoreFileShape {
  users: StoredUser[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'labx-users.json');

// Ephemeral fallback secret if SESSION_SECRET is not provided in environment
const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const revokedTokenIds = new Set<string>();

function ensureStoreFile(): StoreFileShape {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreFileShape = { users: [] };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as StoreFileShape;
    return { users: Array.isArray(parsed.users) ? parsed.users : [] };
  } catch {
    return { users: [] };
  }
}

function writeStoreFile(store: StoreFileShape): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (derived.length !== storedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, storedBuf);
}

function toPublicUser(user: StoredUser): PublicUser {
  const { passwordSalt: _salt, passwordHash: _hash, ...rest } = user;
  return rest;
}

export function issueSessionToken(userId: string): string {
  const payload = {
    sub: userId,
    jti: crypto.randomUUID(),
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      sub?: string;
      jti?: string;
      exp?: number;
    };
    if (!payload.sub || !payload.jti || typeof payload.exp !== 'number') return null;
    if (Date.now() > payload.exp) return null;
    if (revokedTokenIds.has(payload.jti)) return null;
    return payload.sub;
  } catch {
    return null;
  }
}

export function revokeSessionToken(token: string): void {
  const parts = token.split('.');
  if (parts.length !== 2) return;
  try {
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
      jti?: string;
    };
    if (payload.jti) {
      revokedTokenIds.add(payload.jti);
    }
  } catch {
    // ignore malformed token
  }
}

export function registerStudent(input: {
  name: string;
  email: string;
  password: string;
  gradeLevel?: string;
  preferredLanguage?: LabLanguage;
}): { user: PublicUser; token: string } {
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanName = input.name.trim();

  if (cleanName.length < 2) {
    throw new Error('Please enter your full name (at least 2 characters).');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (input.password.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }

  const store = ensureStoreFile();
  if (store.users.some((u) => u.email === cleanEmail)) {
    throw new Error('An account with this email already exists. Please sign in.');
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const newUser: StoredUser = {
    id: crypto.randomUUID(),
    name: cleanName.slice(0, 80),
    email: cleanEmail,
    gradeLevel: (input.gradeLevel || 'Grade 10 / FSc').slice(0, 40),
    preferredLanguage: input.preferredLanguage || 'bilingual',
    isDemo: false,
    createdAt: new Date().toISOString(),
    completedExperiments: {},
    quizHistory: [],
    passwordSalt: salt,
    passwordHash: hashPassword(input.password, salt),
  };

  store.users.push(newUser);
  writeStoreFile(store);

  const token = issueSessionToken(newUser.id);
  return { user: toPublicUser(newUser), token };
}

export function loginStudent(input: {
  email: string;
  password: string;
}): { user: PublicUser; token: string } {
  const cleanEmail = input.email.trim().toLowerCase();
  const store = ensureStoreFile();
  const found = store.users.find((u) => u.email === cleanEmail);

  if (!found || found.isDemo || !verifyPassword(input.password, found.passwordSalt, found.passwordHash)) {
    throw new Error('Invalid email or password.');
  }

  const token = issueSessionToken(found.id);
  return { user: toPublicUser(found), token };
}

export function loginDemoStudent(preferredLanguage: LabLanguage = 'bilingual'): {
  user: PublicUser;
  token: string;
} {
  const store = ensureStoreFile();
  const demoEmail = 'student@ailabx.edu';
  let demo = store.users.find((u) => u.email === demoEmail);

  if (!demo) {
    const salt = crypto.randomBytes(16).toString('hex');
    demo = {
      id: 'demo-student-ailabx',
      name: 'Ayesha Khan (Demo Student)',
      email: demoEmail,
      gradeLevel: 'Grade 10 · Science Lab',
      preferredLanguage,
      isDemo: true,
      createdAt: new Date().toISOString(),
      completedExperiments: {
        'simple-pendulum': {
          experimentId: 'simple-pendulum',
          completedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
          notes: 'Observed that period depends on length, not bob mass.',
          lastReadings: { 'Time Period (T)': '2.01 s', Frequency: '0.50 Hz' },
        },
        'ph-scale': {
          experimentId: 'ph-scale',
          completedAt: new Date(Date.now() - 86400000).toISOString(),
          notes: 'Tested lemon juice (acidic) and baking soda (basic).',
          lastReadings: { 'pH Value': '2.4', Classification: 'Strong Acid' },
        },
      },
      quizHistory: [
        {
          id: 'demo-quiz-1',
          subject: 'Physics',
          difficulty: 'Medium',
          topic: 'Simple Pendulum & Oscillations',
          score: 4,
          total: 5,
          createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        },
        {
          id: 'demo-quiz-2',
          subject: 'Chemistry',
          difficulty: 'Easy',
          topic: 'Acids, Bases & pH Scale',
          score: 5,
          total: 5,
          createdAt: new Date(Date.now() - 86400000).toISOString(),
        },
      ],
      passwordSalt: salt,
      passwordHash: hashPassword(crypto.randomBytes(24).toString('hex'), salt),
    };
    store.users.push(demo);
    writeStoreFile(store);
  }

  const token = issueSessionToken(demo.id);
  return { user: toPublicUser(demo), token };
}

export function getUserById(userId: string): PublicUser | null {
  const store = ensureStoreFile();
  const found = store.users.find((u) => u.id === userId);
  return found ? toPublicUser(found) : null;
}

export function updateUserLanguage(userId: string, language: LabLanguage): PublicUser | null {
  const store = ensureStoreFile();
  const idx = store.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  store.users[idx].preferredLanguage = language;
  writeStoreFile(store);
  return toPublicUser(store.users[idx]);
}

export function saveExperimentProgress(
  userId: string,
  record: {
    experimentId: string;
    notes?: string;
    lastReadings?: Record<string, string | number>;
  }
): PublicUser | null {
  const store = ensureStoreFile();
  const idx = store.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;

  store.users[idx].completedExperiments[record.experimentId] = {
    experimentId: record.experimentId,
    completedAt: new Date().toISOString(),
    notes: record.notes?.slice(0, 1000),
    lastReadings: record.lastReadings,
  };
  writeStoreFile(store);
  return toPublicUser(store.users[idx]);
}

export function saveQuizAttempt(
  userId: string,
  attempt: Omit<QuizAttemptRecord, 'id' | 'createdAt'>
): PublicUser | null {
  const store = ensureStoreFile();
  const idx = store.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;

  store.users[idx].quizHistory.unshift({
    id: crypto.randomUUID(),
    subject: attempt.subject,
    difficulty: attempt.difficulty,
    topic: attempt.topic?.slice(0, 100),
    score: attempt.score,
    total: attempt.total,
    createdAt: new Date().toISOString(),
  });
  store.users[idx].quizHistory = store.users[idx].quizHistory.slice(0, 40);
  writeStoreFile(store);
  return toPublicUser(store.users[idx]);
}
