export type ScienceSubject = 'Physics' | 'Chemistry' | 'Biology';
export type QuizDifficulty = 'Easy' | 'Medium' | 'Hard';
export type LabLanguage = 'en' | 'ur' | 'bilingual';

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

export interface YoutubeLectureItem {
  id: string;
  videoId: string;
  title: string;
  titleUrdu: string;
  channel: string;
  duration: string;
  summary: string;
  summaryUrdu: string;
  keyTakeaways: string[];
  keyTakeawaysUrdu: string[];
}

export interface ExperimentSpec {
  id: string;
  subject: ScienceSubject;
  subjectUrdu: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  difficultyUrdu: string;
  duration: string;
  title: string;
  titleUrdu: string;
  shortDesc: string;
  shortDescUrdu: string;
  aim: string;
  aimUrdu: string;
  theory: string;
  theoryUrdu: string;
  formula: string;
  materials: string[];
  materialsUrdu: string[];
  steps: string[];
  stepsUrdu: string[];
  precautions: string[];
  precautionsUrdu: string[];
  youtubeSearchQueryUrdu: string;
  lectures: YoutubeLectureItem[];
}

export interface StructuredLabReport {
  title: string;
  subject: string;
  aim: string;
  materials: string[];
  procedure: string[];
  observations: string[];
  results: string;
  scientificExplanation: string;
  conclusion: string;
}

export interface QuizQuestionItem {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  hint: string;
  topic: string;
}

export interface SimulationSnapshot {
  parameters: Record<string, string | number | boolean>;
  measurements: Record<string, string | number>;
}
