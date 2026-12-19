import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FlaskConical,
  LogOut,
  Play,
  Search,
  Video,
} from 'lucide-react';
import { BilingualText, pickLabel } from './components/BilingualText';
import { LabWorkbench } from './components/LabWorkbench';
import { LoginPage } from './components/LoginPage';
import { QuizArena } from './components/QuizArena';
import { StudentDashboard } from './components/StudentDashboard';
import { VideoLibraryView } from './components/VideoLibraryView';
import { EXPERIMENTS } from './data/experiments';
import type {
  LabLanguage,
  PublicUser,
  QuizDifficulty,
  ScienceSubject,
} from './types/lab';

type AppTab = 'experiments' | 'videos' | 'quiz' | 'dashboard';

export default function App() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [language, setLanguage] = useState<LabLanguage>('bilingual');

  const [activeTab, setActiveTab] = useState<AppTab>('experiments');
  const [selectedExperimentId, setSelectedExperimentId] = useState<string | null>(null);
  const [workbenchInitialTab, setWorkbenchInitialTab] = useState<'sim' | 'video' | 'manual'>('sim');

  const [subjectFilter, setSubjectFilter] = useState<'All' | ScienceSubject>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const handleAuthSuccess = (loggedInUser: PublicUser, token: string) => {
    setUser(loggedInUser);
    setAuthToken(token);
    setLanguage(loggedInUser.preferredLanguage || 'bilingual');
    setActiveTab('experiments');
    setSelectedExperimentId(null);
  };

  const handleSignOut = async () => {
    if (authToken) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        });
      } catch {
        // Proceed with local session clear even if server unreachable
      }
    }
    setUser(null);
    setAuthToken(null);
    setSelectedExperimentId(null);
  };

  const handleLanguageChange = async (nextLang: LabLanguage) => {
    setLanguage(nextLang);
    if (!authToken) return;
    try {
      const res = await fetch('/api/auth/language', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ preferredLanguage: nextLang }),
      });
      if (res.ok) {
        const data = (await res.json()) as { user?: PublicUser };
        if (data.user) setUser(data.user);
      }
    } catch {
      // Keep UI preference responsive
    }
  };

  const handleMarkCompleted = async (
    experimentId: string,
    notes: string,
    readings: Record<string, string | number>
  ) => {
    if (!authToken) return;
    const res = await fetch('/api/progress/experiment', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        experimentId,
        notes,
        lastReadings: readings,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { user?: PublicUser };
      if (data.user) setUser(data.user);
    }
  };

  const handleQuizCompleted = async (attempt: {
    subject: ScienceSubject;
    difficulty: QuizDifficulty;
    topic?: string;
    score: number;
    total: number;
  }) => {
    if (!authToken) return;
    const res = await fetch('/api/progress/quiz', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(attempt),
    });
    if (res.ok) {
      const data = (await res.json()) as { user?: PublicUser };
      if (data.user) setUser(data.user);
    }
  };

  const openExperiment = (experimentId: string, initialTab: 'sim' | 'video' | 'manual' = 'sim') => {
    setSelectedExperimentId(experimentId);
    setWorkbenchInitialTab(initialTab);
    setActiveTab('experiments');
  };

  const filteredExperiments = useMemo(() => {
    return EXPERIMENTS.filter((exp) => {
      if (subjectFilter !== 'All' && exp.subject !== subjectFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        exp.title.toLowerCase().includes(q) ||
        exp.titleUrdu.includes(searchQuery) ||
        exp.shortDesc.toLowerCase().includes(q) ||
        exp.formula.toLowerCase().includes(q)
      );
    });
  }, [subjectFilter, searchQuery]);

  const activeExperiment = useMemo(
    () => EXPERIMENTS.find((e) => e.id === selectedExperimentId) || null,
    [selectedExperimentId]
  );

  if (!user || !authToken) {
    return <LoginPage onAuthSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Wordmark */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('experiments');
              setSelectedExperimentId(null);
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left"
          >
            <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center">
              <FlaskConical className="w-4 h-4" />
            </div>
            <span className="text-lg font-bold tracking-tight font-display text-slate-900">
              AI LabX
            </span>
          </button>

          {/* Zone 2: Single-Line Navigation */}
          <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar">
            {([
              { id: 'experiments', labelEn: 'Experiments', labelUr: 'تجربات' },
              { id: 'videos', labelEn: 'Video Library', labelUr: 'ویڈیو لیکچرز' },
              { id: 'quiz', labelEn: 'AI Quiz', labelUr: 'اے آئی کوئز' },
              { id: 'dashboard', labelEn: 'Dashboard', labelUr: 'ڈیش بورڈ' },
            ] as const).map((item) => {
              const isCurrent = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    if (item.id !== 'experiments') {
                      setSelectedExperimentId(null);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                    isCurrent
                      ? 'bg-sky-50 text-sky-700 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {language === 'ur' ? item.labelUr : item.labelEn}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Sign Out Primary Action */}
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{language === 'ur' ? 'لاگ آؤٹ' : 'Sign Out'}</span>
          </button>
        </div>
      </header>

      {/* Workspace Toolbar (Language & Context) */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-600 flex items-center gap-2">
            <span className="font-semibold text-slate-900">{user.name}</span>
            <span aria-hidden="true">·</span>
            <span>{user.gradeLevel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {Object.keys(user.completedExperiments || {}).length}/{EXPERIMENTS.length}{' '}
              {pickLabel('Labs Completed', 'لیبز مکمل', language)}
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {([
              { id: 'en', label: 'EN' },
              { id: 'ur', label: 'اردو' },
              { id: 'bilingual', label: 'EN + اردو' },
            ] as const).map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => void handleLanguageChange(lang.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  language === lang.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'experiments' && activeExperiment && (
          <LabWorkbench
            key={`${activeExperiment.id}-${workbenchInitialTab}`}
            experiment={activeExperiment}
            language={language}
            onLanguageChange={(next) => void handleLanguageChange(next)}
            authToken={authToken}
            isCompleted={Boolean(user.completedExperiments[activeExperiment.id])}
            initialTab={workbenchInitialTab}
            onBack={() => setSelectedExperimentId(null)}
            onMarkCompleted={handleMarkCompleted}
          />
        )}

        {activeTab === 'experiments' && !activeExperiment && (
          <div className="space-y-6">
            {/* Catalog Filter Header */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
                  {pickLabel('Virtual Science Laboratory', 'ورچوئل سائنس لیبارٹری', language)}
                </h1>
                <p className="text-sm text-slate-600">
                  {pickLabel(
                    'Select an experiment to run live simulations, watch YouTube lectures, and practice in English & Urdu.',
                    'لائیو تجربات کرنے، یوٹیوب لیکچرز دیکھنے اور اردو و انگریزی میں سیکھنے کے لیے کوئی تجربہ منتخب کریں۔',
                    language
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={pickLabel('Search labs...', 'تجربہ تلاش کریں...', language)}
                    className="pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
                  {(['All', 'Physics', 'Chemistry', 'Biology'] as const).map((sub) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setSubjectFilter(sub)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        subjectFilter === sub
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Experiment Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredExperiments.map((exp) => {
                const isDone = Boolean(user.completedExperiments[exp.id]);
                return (
                  <div
                    key={exp.id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-all"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="text-slate-500 font-medium">
                          <span className="font-semibold text-sky-700">
                            {pickLabel(exp.subject, exp.subjectUrdu, language)}
                          </span>
                          {' · '}
                          <span>{pickLabel(exp.difficulty, exp.difficultyUrdu, language)}</span>
                          {' · '}
                          <span className="tabular-nums">{exp.duration}</span>
                        </div>
                        {isDone && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold shrink-0">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{language === 'ur' ? 'مکمل' : 'Done'}</span>
                          </span>
                        )}
                      </div>

                      <BilingualText
                        en={exp.title}
                        ur={exp.titleUrdu}
                        language={language}
                        as="h2"
                        className="text-lg font-bold text-slate-900 leading-snug"
                      />

                      <BilingualText
                        en={exp.shortDesc}
                        ur={exp.shortDescUrdu}
                        language={language}
                        className="text-xs sm:text-sm text-slate-600 leading-relaxed"
                      />
                    </div>

                    <div className="space-y-3 pt-3 border-t border-slate-100">
                      <div className="font-mono text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 truncate">
                        {exp.formula}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => openExperiment(exp.id, 'sim')}
                          className="py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{pickLabel('Launch Lab', 'لیب کھولیں', language)}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openExperiment(exp.id, 'video')}
                          className="py-2 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Video className="w-3.5 h-3.5 text-sky-600" />
                          <span>{pickLabel('Lecture', 'لیکچر', language)}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'videos' && (
          <VideoLibraryView
            language={language}
            onOpenExperiment={(id) => openExperiment(id, 'sim')}
          />
        )}

        {activeTab === 'quiz' && (
          <QuizArena
            language={language}
            authToken={authToken}
            onQuizCompleted={handleQuizCompleted}
          />
        )}

        {activeTab === 'dashboard' && (
          <StudentDashboard
            user={user}
            language={language}
            onOpenExperiment={(id) => openExperiment(id, 'sim')}
            onStartQuiz={() => setActiveTab('quiz')}
            onOpenVideos={() => setActiveTab('videos')}
          />
        )}
      </main>
    </div>
  );
}
