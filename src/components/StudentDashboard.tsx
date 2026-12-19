import React, { useMemo } from 'react';
import { Award, CheckCircle2, FlaskConical, Play, Video } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EXPERIMENTS } from '../data/experiments';
import type { LabLanguage, PublicUser, ScienceSubject } from '../types/lab';
import { BilingualText, pickLabel } from './BilingualText';

interface StudentDashboardProps {
  user: PublicUser;
  language: LabLanguage;
  onOpenExperiment: (experimentId: string) => void;
  onStartQuiz: () => void;
  onOpenVideos: () => void;
}

const SUBJECT_COLORS: Record<ScienceSubject, string> = {
  Physics: '#0284c7',
  Chemistry: '#10b981',
  Biology: '#f59e0b',
};

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  user,
  language,
  onOpenExperiment,
  onStartQuiz,
  onOpenVideos,
}) => {
  const completedIds = Object.keys(user.completedExperiments || {});
  const totalExperiments = EXPERIMENTS.length;

  const avgScore = useMemo(() => {
    if (!user.quizHistory || user.quizHistory.length === 0) return 0;
    const totalPct = user.quizHistory.reduce(
      (sum, item) => sum + (item.score / Math.max(1, item.total)) * 100,
      0
    );
    return Math.round(totalPct / user.quizHistory.length);
  }, [user.quizHistory]);

  const subjectChartData = useMemo(() => {
    const subjects: ScienceSubject[] = ['Physics', 'Chemistry', 'Biology'];
    return subjects.map((sub) => {
      const expsInSubject = EXPERIMENTS.filter((e) => e.subject === sub);
      const completed = expsInSubject.filter((e) => Boolean(user.completedExperiments[e.id])).length;
      const pct = Math.round((completed / Math.max(1, expsInSubject.length)) * 100);
      return {
        subject: sub,
        completed,
        total: expsInSubject.length,
        percentage: pct,
      };
    });
  }, [user.completedExperiments]);

  const nextRecommended = useMemo(() => {
    return EXPERIMENTS.filter((exp) => !user.completedExperiments[exp.id]).slice(0, 4);
  }, [user.completedExperiments]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-sky-700">
            {user.gradeLevel} · {user.email}
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pickLabel(`Welcome back, ${user.name}`, `خوش آمدید، ${user.name}`, language)}
          </h1>
          <p className="text-sm text-slate-600">
            {pickLabel(
              'Track your virtual lab completions, quiz mastery, and upcoming experiments.',
              'اپنے مکمل شدہ تجربات، کوئز کے نتائج اور اگلی سرگرمیوں کا جائزہ لیں۔',
              language
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenVideos}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold transition-colors"
          >
            <Video className="w-4 h-4 text-sky-600" />
            <span>{pickLabel('Watch Lectures', 'ویڈیو لیکچرز دیکھیں', language)}</span>
          </button>
          <button
            type="button"
            onClick={onStartQuiz}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors"
          >
            <Award className="w-4 h-4" />
            <span>{pickLabel('Take AI Quiz', 'اے آئی کوئز دیں', language)}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
            <FlaskConical className="w-3.5 h-3.5 text-sky-600" />
            <span>{pickLabel('Labs Completed', 'مکمل شدہ لیبز', language)}</span>
          </div>
          <div className="text-3xl font-bold text-slate-900 tabular-nums">
            {completedIds.length} <span className="text-base font-medium text-slate-400">/ {totalExperiments}</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>{pickLabel('Quizzes Attempted', 'حل شدہ کوئز', language)}</span>
          </div>
          <div className="text-3xl font-bold text-slate-900 tabular-nums">
            {user.quizHistory.length}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-amber-600" />
            <span>{pickLabel('Average Quiz Score', 'اوسط کوئز اسکور', language)}</span>
          </div>
          <div className="text-3xl font-bold text-slate-900 tabular-nums">{avgScore}%</div>
        </div>
      </div>

      {/* Chart & Recommended Labs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {pickLabel('Subject Completion (%)', 'مضامین کی تکمیل (%)', language)}
            </h2>
            <p className="text-xs text-slate-500">
              {pickLabel('Progress across 4 labs per subject', 'ہر مضمون کے 4 تجربات میں کارکردگی', language)}
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectChartData} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="subject" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} unit="%" />
                <Tooltip
                  formatter={(value) => [`${value ?? 0}%`, 'Completion']}
                  contentStyle={{ borderRadius: '12px', borderColor: '#e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="percentage" radius={[8, 8, 0, 0]} maxBarSize={56}>
                  {subjectChartData.map((entry) => (
                    <Cell key={entry.subject} fill={SUBJECT_COLORS[entry.subject]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Next Recommended Labs */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {pickLabel('Next Virtual Labs to Try', 'آئندہ کرنے والے تجربات', language)}
            </h2>
            <p className="text-xs text-slate-500">
              {pickLabel('Launch a simulation and watch its lecture video', 'تجربہ شروع کریں اور ویڈیو لیکچر دیکھیں', language)}
            </p>
          </div>

          {nextRecommended.length === 0 ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-900 font-medium">
              {pickLabel(
                'Outstanding! You have completed all 12 virtual science experiments.',
                'شاباش! آپ نے تمام 12 ورچوئل سائنس تجربات مکمل کر لیے ہیں۔',
                language
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {nextRecommended.map((exp) => (
                <div
                  key={exp.id}
                  className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs text-slate-500 font-medium">
                      {pickLabel(exp.subject, exp.subjectUrdu, language)} · {exp.duration}
                    </div>
                    <BilingualText
                      en={exp.title}
                      ur={exp.titleUrdu}
                      language={language}
                      className="text-sm font-semibold text-slate-900 truncate"
                      urduClassName="text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenExperiment(exp.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{pickLabel('Start', 'شروع کریں', language)}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quiz History Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          {pickLabel('Recent Quiz History', 'حالیہ کوئز کا ریکارڈ', language)}
        </h2>
        {user.quizHistory.length === 0 ? (
          <p className="text-xs text-slate-500">
            {pickLabel(
              'No quiz attempts yet. Visit AI Quiz to test your knowledge.',
              'ابھی تک کوئی کوئز حل نہیں کیا گیا۔',
              language
            )}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Subject</th>
                  <th className="py-2.5 pr-4 font-semibold">Difficulty</th>
                  <th className="py-2.5 pr-4 font-semibold">Topic</th>
                  <th className="py-2.5 pr-4 font-semibold">Score</th>
                  <th className="py-2.5 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {user.quizHistory.slice(0, 10).map((attempt) => (
                  <tr key={attempt.id} className="text-slate-700">
                    <td className="py-2.5 pr-4 font-semibold text-slate-900">{attempt.subject}</td>
                    <td className="py-2.5 pr-4">{attempt.difficulty}</td>
                    <td className="py-2.5 pr-4">{attempt.topic || 'General'}</td>
                    <td className="py-2.5 pr-4 font-mono font-semibold tabular-nums text-sky-700">
                      {attempt.score}/{attempt.total} (
                      {Math.round((attempt.score / Math.max(1, attempt.total)) * 100)}%)
                    </td>
                    <td className="py-2.5 text-slate-500 tabular-nums">
                      {new Date(attempt.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
