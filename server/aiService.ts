import { GoogleGenAI } from '@google/genai';

export type ScienceSubject = 'Physics' | 'Chemistry' | 'Biology';
export type QuizDifficulty = 'Easy' | 'Medium' | 'Hard';
export type LabLanguage = 'en' | 'ur' | 'bilingual';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface LabContextPayload {
  title?: string;
  titleUrdu?: string;
  subject?: string;
  parameters?: Record<string, string | number | boolean>;
  measurements?: Record<string, string | number>;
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

interface AiTextResult {
  text: string;
  provider: 'groq' | 'gemini';
  model: string;
}

interface AiJsonResult<T> {
  data: T;
  provider: 'groq' | 'gemini';
  model: string;
}

const DEFAULT_GROQ_MODEL = process.env.GROQ_MODEL?.trim() || 'llama-3.3-70b-versatile';
const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

export function getAiStatus() {
  const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  return {
    configured: hasGroq || hasGemini,
    provider: hasGroq ? 'groq' : hasGemini ? 'gemini' : null,
    model: hasGroq ? DEFAULT_GROQ_MODEL : hasGemini ? DEFAULT_GEMINI_MODEL : null,
  };
}

function getLanguageDirective(language: LabLanguage = 'en'): string {
  if (language === 'ur') {
    return 'Respond in clear, natural Urdu script (اردو). Keep standard scientific formulas, symbols, and units (e.g. V = I × R, pH, H₂O) in standard mathematical/chemical notation alongside Urdu explanations.';
  }
  if (language === 'bilingual') {
    return 'Respond bilingually: first provide a clear, concise explanation in English, then provide a matching "اردو خلاصہ:" section in clear Urdu script (اردو) so students can learn in both languages.';
  }
  return 'Respond in clear, encouraging English suitable for high school and early university science students.';
}

async function callGroq(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  options?: { jsonMode?: boolean; temperature?: number; maxTokens?: number }
): Promise<AiTextResult> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured.');
  }

  const model = process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: options?.temperature ?? 0.45,
      max_tokens: options?.maxTokens ?? 1600,
      ...(options?.jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq API error (${response.status}): ${errText.slice(0, 240)}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const text = payload.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error('Groq API returned an empty response.');
  }

  return { text, provider: 'groq', model };
}

async function callGemini(
  systemInstruction: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  options?: { jsonMode?: boolean; temperature?: number }
): Promise<AiTextResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }

  const ai = new GoogleGenAI({ apiKey });
  const promptText = messages
    .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.content}`)
    .join('\n\n');

  const response = await ai.models.generateContent({
    model: DEFAULT_GEMINI_MODEL,
    contents: promptText,
    config: {
      systemInstruction,
      temperature: options?.temperature ?? 0.45,
      ...(options?.jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error('Gemini API returned an empty response.');
  }

  return { text, provider: 'gemini', model: DEFAULT_GEMINI_MODEL };
}

async function executeAiPrompt(
  systemPrompt: string,
  messages: ChatTurn[],
  options?: { jsonMode?: boolean; temperature?: number; maxTokens?: number }
): Promise<AiTextResult> {
  const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());

  if (!hasGroq && !hasGemini) {
    throw new Error(
      'AI provider is not configured. Please add GROQ_API_KEY (or GEMINI_API_KEY) in Settings -> Secrets.'
    );
  }

  if (hasGroq) {
    try {
      return await callGroq(
        [{ role: 'system', content: systemPrompt }, ...messages],
        options
      );
    } catch (groqErr) {
      if (hasGemini) {
        return await callGemini(systemPrompt, messages, options);
      }
      throw groqErr;
    }
  }

  return await callGemini(systemPrompt, messages, options);
}

function safeParseJson<T>(raw: string): T {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1)) as T;
    }
    throw new Error('AI returned malformed JSON.');
  }
}

export async function generateTutorReply(
  messages: ChatTurn[],
  context?: LabContextPayload,
  hintMode = false,
  language: LabLanguage = 'en'
): Promise<AiTextResult> {
  const contextLines: string[] = [];
  if (context?.title) {
    contextLines.push(`Active Experiment: ${context.title}${context.titleUrdu ? ` (${context.titleUrdu})` : ''}`);
  }
  if (context?.subject) {
    contextLines.push(`Subject: ${context.subject}`);
  }
  if (context?.parameters && Object.keys(context.parameters).length > 0) {
    contextLines.push(`Current Parameters: ${JSON.stringify(context.parameters)}`);
  }
  if (context?.measurements && Object.keys(context.measurements).length > 0) {
    contextLines.push(`Live Measurements: ${JSON.stringify(context.measurements)}`);
  }

  const hintInstruction = hintMode
    ? 'HINT MODE IS ON: Guide the student with Socratic clues, physical intuition, and formula hints instead of giving away direct final homework/quiz answers.'
    : 'Explain clearly with formulas, units, and real-world connections.';

  const systemPrompt = [
    'You are AI LabX Assistant, an expert Physics, Chemistry, and Biology virtual lab tutor.',
    getLanguageDirective(language),
    hintInstruction,
    'Keep explanations structured, concise, and scientifically accurate. Reference live measurements when provided.',
    contextLines.length > 0 ? `\nLab Context:\n${contextLines.join('\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return executeAiPrompt(systemPrompt, messages, { temperature: 0.45, maxTokens: 1200 });
}

export async function explainSimulationResult(input: {
  experimentTitle: string;
  subject: string;
  parameters: Record<string, string | number | boolean>;
  measurements: Record<string, string | number>;
  language?: LabLanguage;
}): Promise<AiTextResult> {
  const systemPrompt = [
    'You are AI LabX Assistant analyzing a student virtual science experiment snapshot.',
    getLanguageDirective(input.language ?? 'en'),
    'Explain: (1) What the current measurements demonstrate scientifically, (2) Why changing these parameters produced this outcome, and (3) One quick experiment variation the student should try next.',
  ].join('\n');

  const userMessage: ChatTurn = {
    role: 'user',
    content: `Experiment: ${input.experimentTitle} (${input.subject})\nParameters: ${JSON.stringify(
      input.parameters
    )}\nLive Measurements: ${JSON.stringify(input.measurements)}`,
  };

  return executeAiPrompt(systemPrompt, [userMessage], { temperature: 0.35, maxTokens: 900 });
}

export async function generateLabReport(input: {
  experimentTitle: string;
  subject: string;
  materials: string[];
  steps: string[];
  parameters: Record<string, string | number | boolean>;
  measurements: Record<string, string | number>;
  studentNotes?: string;
  language?: LabLanguage;
}): Promise<AiJsonResult<StructuredLabReport>> {
  const langNote =
    input.language === 'ur'
      ? 'Write the narrative fields (title, aim, materials, procedure, observations, results, scientificExplanation, conclusion) in clear Urdu script (اردو), keeping standard chemical/math symbols intact.'
      : input.language === 'bilingual'
      ? 'Write clear English and include a concise Urdu translation in parentheses or second sentence in each section.'
      : 'Write in crisp academic English suitable for a school/college science lab report.';

  const systemPrompt = `You are a science laboratory report generator. Return ONLY valid JSON matching this exact schema:
{
  "title": "string",
  "subject": "string",
  "aim": "string",
  "materials": ["string"],
  "procedure": ["string"],
  "observations": ["string"],
  "results": "string",
  "scientificExplanation": "string",
  "conclusion": "string"
}
${langNote}`;

  const userPrompt = `Generate a structured lab report using these exact experimental details:
Experiment: ${input.experimentTitle}
Subject: ${input.subject}
Materials: ${input.materials.join(', ')}
Procedure Steps: ${input.steps.join(' | ')}
Parameters: ${JSON.stringify(input.parameters)}
Measurements: ${JSON.stringify(input.measurements)}
${input.studentNotes ? `Student Notes: ${input.studentNotes}` : ''}`;

  const result = await executeAiPrompt(
    systemPrompt,
    [{ role: 'user', content: userPrompt }],
    { jsonMode: true, temperature: 0.3, maxTokens: 1600 }
  );

  const parsed = safeParseJson<StructuredLabReport>(result.text);
  return { data: parsed, provider: result.provider, model: result.model };
}

export async function generateQuiz(input: {
  subject: ScienceSubject;
  difficulty: QuizDifficulty;
  topic?: string;
  count: number;
  language?: LabLanguage;
}): Promise<AiJsonResult<{ questions: QuizQuestionItem[] }>> {
  const langNote =
    input.language === 'ur'
      ? 'Write questions, options, hints, and explanations in clear Urdu script (اردو), keeping scientific symbols/formulas standard.'
      : input.language === 'bilingual'
      ? 'Write questions and options clearly in English with key Urdu scientific translation/notes in the explanation.'
      : 'Write clear, rigorous questions in English.';

  const systemPrompt = `You are an expert science assessment author. Return ONLY valid JSON matching this exact schema:
{
  "questions": [
    {
      "id": "q1",
      "question": "string",
      "options": ["option A", "option B", "option C", "option D"],
      "correctIndex": 0,
      "explanation": "string",
      "hint": "string",
      "topic": "string"
    }
  ]
}
Requirements:
- Generate exactly ${input.count} multiple-choice questions for ${input.subject} at ${input.difficulty} difficulty.
- Each question must have 4 distinct options and a valid correctIndex (0-3).
- ${langNote}`;

  const userPrompt = input.topic
    ? `Create ${input.count} ${input.difficulty} ${input.subject} MCQs focused on: ${input.topic}.`
    : `Create ${input.count} ${input.difficulty} ${input.subject} MCQs covering virtual laboratory concepts.`;

  const result = await executeAiPrompt(
    systemPrompt,
    [{ role: 'user', content: userPrompt }],
    { jsonMode: true, temperature: 0.5, maxTokens: 1800 }
  );

  const parsed = safeParseJson<{ questions: QuizQuestionItem[] }>(result.text);
  return { data: parsed, provider: result.provider, model: result.model };
}
