import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  HelpCircle,
  Loader2,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  LabLanguage,
  QuizDifficulty,
  QuizQuestionItem,
  ScienceSubject,
} from '../types/lab';
import { pickLabel } from './BilingualText';

interface QuizArenaProps {
  language: LabLanguage;
  authToken: string;
  onQuizCompleted: (attempt: {
    subject: ScienceSubject;
    difficulty: QuizDifficulty;
    topic?: string;
    score: number;
    total: number;
  }) => Promise<void>;
}

const QUICK_TOPICS: Record<ScienceSubject, string[]> = {
  Physics: ["Ohm's Law", 'Simple Pendulum', 'Projectile Motion', 'Refraction of Light'],
  Chemistry: ['Acid-Base Titration', 'Ideal Gas Law', 'Chemical Equilibrium', 'Electrolysis'],
  Biology: ['Enzyme Catalysis', 'Photosynthesis', 'Osmosis', 'Cell Division (Mitosis)'],
};

export const QuizArena: React.FC<QuizArenaProps> = ({
  language,
  authToken,
  onQuizCompleted,
}) => {
  const [subject, setSubject] = useState<ScienceSubject>('Physics');
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('Medium');
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState<number>(5);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuizQuestionItem[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [savingScore, setSavingScore] = useState(false);
  const [savedScore, setSavedScore] = useState(false);

  const isUrduPrimary = language === 'ur';

  const handleGenerateQuiz = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError(null);
    setQuestions([]);
    setSelectedAnswers({});
    setRevealedHints({});
    setSubmitted(false);
    setSavedScore(false);

    try {
      const res = await fetch('/api/ai/quiz', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          subject,
          difficulty,
          topic: topic.trim() || undefined,
          count,
          language,
        }),
      });
      const data = (await res.json()) as { questions?: QuizQuestionItem[]; error?: string };
      if (!res.ok || !data.questions || data.questions.length === 0) {
        throw new Error(data.error || 'Could not generate quiz questions.');
      }
      setQuestions(data.questions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate quiz.');
    } finally {
      setLoading(false);
    }
  };

  const answeredCount = questions.filter((q) => typeof selectedAnswers[q.id] === 'number').length;
  const correctCount = questions.filter((q) => selectedAnswers[q.id] === q.correctIndex).length;

  const handleSubmitQuiz = async () => {
    if (questions.length === 0) return;
    setSubmitted(true);
    setSavingScore(true);
    try {
      await onQuizCompleted({
        subject,
        difficulty,
        topic: topic.trim() || undefined,
        score: correctCount,
        total: questions.length,
      });
      setSavedScore(true);
    } finally {
      setSavingScore(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Configuration Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-slate-900">
              {pickLabel('AI Science Quiz Arena', 'اے آئی سائنس کوئز ایرینا', language)}
            </h1>
            <p className="text-sm text-slate-600">
              {pickLabel(
                'Generate tailored Physics, Chemistry, and Biology MCQs in English or Urdu with instant explanations.',
                'طبیعیات، کیمیا اور حیاتیات کے اردو یا انگریزی ایم سی کیوز حل کریں اور فوری وضاحت حاصل کریں۔',
                language
              )}
            </p>
          </div>
          {questions.length > 0 && (
            <div className="text-xs font-semibold text-slate-600 tabular-nums">
              {answeredCount}/{questions.length}{' '}
              {pickLabel('Answered', 'جواب دیے گئے', language)}
            </div>
          )}
        </div>

        <form onSubmit={handleGenerateQuiz} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-3 space-y-1.5">
            <label htmlFor="quiz-subject" className="block text-xs font-semibold text-slate-700">
              {pickLabel('Subject', 'مضمون', language)}
            </label>
            <select
              id="quiz-subject"
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value as ScienceSubject);
                setTopic('');
              }}
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="Physics">Physics / طبیعیات</option>
              <option value="Chemistry">Chemistry / کیمیا</option>
              <option value="Biology">Biology / حیاتیات</option>
            </select>
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label htmlFor="quiz-difficulty" className="block text-xs font-semibold text-slate-700">
              {pickLabel('Difficulty', 'سطح', language)}
            </label>
            <select
              id="quiz-difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as QuizDifficulty)}
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="Easy">Easy / آسان</option>
              <option value="Medium">Medium / درمیانہ</option>
              <option value="Hard">Hard / مشکل</option>
            </select>
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label htmlFor="quiz-topic" className="block text-xs font-semibold text-slate-700">
              {pickLabel('Specific Topic (Optional)', 'موضوع (اختیاری)', language)}
            </label>
            <input
              id="quiz-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={pickLabel("e.g. Ohm's Law", 'مثلاً اوہم کا قانون', language)}
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="md:col-span-1 space-y-1.5">
            <label htmlFor="quiz-count" className="block text-xs font-semibold text-slate-700">
              {pickLabel('Count', 'تعداد', language)}
            </label>
            <select
              id="quiz-count"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-full px-2.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 tabular-nums"
            >
              <option value={3}>3</option>
              <option value={5}>5</option>
              <option value={7}>7</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>
                {loading
                  ? pickLabel('Generating...', 'تیار ہو رہا ہے...', language)
                  : pickLabel('Generate Quiz', 'کوئز بنائیں', language)}
              </span>
            </button>
          </div>
        </form>

        {/* Quick Topic Shortcuts */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="text-slate-500 font-medium">
            {pickLabel('Quick Topics:', 'فوری موضوعات:', language)}
          </span>
          {QUICK_TOPICS[subject].map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTopic(item)}
              className={`px-2.5 py-1 rounded-lg border text-xs transition-colors ${
                topic === item
                  ? 'border-sky-300 bg-sky-50 text-sky-800 font-semibold'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
          >
            {error}
          </div>
        )}
      </div>

      {/* Empty State */}
      {!loading && questions.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <Award className="w-10 h-10 text-sky-600 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">
            {pickLabel('Ready to Test Your Concept Mastery', 'اپنے سائنسی تصورات کا امتحان لیں', language)}
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {pickLabel(
              'Select a subject and difficulty above, then click Generate Quiz to start practicing with Groq AI.',
              'اوپر مضمون اور سطح منتخب کریں اور کوئز شروع کرنے کے لیے Generate Quiz پر کلک کریں۔',
              language
            )}
          </p>
        </div>
      )}

      {/* Results Banner when submitted */}
      {submitted && questions.length > 0 && (
        <div className="bg-slate-900 text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-sky-300">
              {subject} · {difficulty}
              {topic ? ` · ${topic}` : ''}
            </div>
            <h2 className="text-2xl font-bold tabular-nums">
              {pickLabel('Final Score:', 'حتمی اسکور:', language)} {correctCount} / {questions.length} (
              {Math.round((correctCount / questions.length) * 100)}%)
            </h2>
            <p className="text-xs text-slate-300">
              {savingScore
                ? pickLabel('Saving result to your dashboard...', 'نتیجہ محفوظ ہو رہا ہے...', language)
                : savedScore
                ? pickLabel('Saved to your student dashboard.', 'آپ کے ڈیش بورڈ میں محفوظ کر دیا گیا۔', language)
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleGenerateQuiz()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{pickLabel('Try New Questions', 'نئے سوالات حل کریں', language)}</span>
          </button>
        </div>
      )}

      {/* Questions List */}
      {questions.length > 0 && (
        <div className="space-y-4">
          {questions.map((q, idx) => {
            const chosen = selectedAnswers[q.id];
            const isCorrect = chosen === q.correctIndex;
            const showHint = Boolean(revealedHints[q.id]);

            return (
              <div
                key={q.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="text-xs text-slate-500 font-medium tabular-nums">
                      Q{idx + 1} · {q.topic}
                    </div>
                    <h3
                      dir={isUrduPrimary ? 'rtl' : 'auto'}
                      className={`text-base font-bold text-slate-900 leading-relaxed ${
                        isUrduPrimary ? 'font-urdu text-right' : ''
                      }`}
                    >
                      {q.question}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setRevealedHints((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 shrink-0"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-amber-600" />
                    <span>{pickLabel('Hint', 'اشارہ', language)}</span>
                  </button>
                </div>

                {showHint && (
                  <div
                    dir={isUrduPrimary ? 'rtl' : 'auto'}
                    className={`rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 ${
                      isUrduPrimary ? 'font-urdu text-right' : ''
                    }`}
                  >
                    {q.hint}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = chosen === optIdx;
                    const isRightAnswer = q.correctIndex === optIdx;

                    let optionStyle =
                      'border-slate-200 bg-white hover:border-slate-300 text-slate-800';
                    if (submitted) {
                      if (isRightAnswer) {
                        optionStyle = 'border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold';
                      } else if (isSelected && !isRightAnswer) {
                        optionStyle = 'border-rose-300 bg-rose-50 text-rose-900';
                      } else {
                        optionStyle = 'border-slate-200 bg-slate-50 text-slate-500';
                      }
                    } else if (isSelected) {
                      optionStyle = 'border-sky-500 bg-sky-50 text-sky-950 font-semibold';
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={submitted}
                        onClick={() =>
                          setSelectedAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                        dir={isUrduPrimary ? 'rtl' : 'auto'}
                        className={`text-left p-3.5 rounded-xl border text-xs sm:text-sm transition-all flex items-center justify-between gap-3 ${optionStyle} ${
                          isUrduPrimary ? 'font-urdu text-right' : ''
                        }`}
                      >
                        <span>
                          <span className="font-mono font-bold mr-2 opacity-70">
                            {String.fromCharCode(65 + optIdx)}.
                          </span>
                          {opt}
                        </span>
                        {submitted && isRightAnswer && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        {submitted && isSelected && !isRightAnswer && (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {submitted && (
                  <div
                    dir={isUrduPrimary ? 'rtl' : 'auto'}
                    className={`rounded-xl px-4 py-3 text-xs leading-relaxed border ${
                      isCorrect
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    } ${isUrduPrimary ? 'font-urdu text-right' : ''}`}
                  >
                    <span className="font-bold">
                      {pickLabel('Explanation: ', 'وضاحت: ', language)}
                    </span>
                    {q.explanation}
                  </div>
                )}
              </div>
            );
          })}

          {!submitted && (
            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={answeredCount === 0 || savingScore}
                onClick={() => void handleSubmitQuiz()}
                className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
              >
                {pickLabel('Submit Quiz & Grade', 'کوئز جمع کرائیں اور رزلٹ دیکھیں', language)} (
                {answeredCount}/{questions.length})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
