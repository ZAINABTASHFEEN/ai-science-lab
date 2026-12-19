import React, { useState } from 'react';
import { ArrowRight, Atom, Eye, EyeOff, FlaskConical, Globe, Lock, Mail, User, Video } from 'lucide-react';
import type { LabLanguage, PublicUser } from '../types/lab';
import { pickLabel } from './BilingualText';

interface LoginPageProps {
  onAuthSuccess: (user: PublicUser, token: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onAuthSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [language, setLanguage] = useState<LabLanguage>('bilingual');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [gradeLevel, setGradeLevel] = useState('Grade 10 / Matric');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : { name, email, password, gradeLevel, preferredLanguage: language };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { user?: PublicUser; token?: string; error?: string };
      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || 'Authentication failed.');
      }
      onAuthSuccess(data.user, data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setDemoLoading(true);
    try {
      const res = await fetch('/api/auth/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferredLanguage: language }),
      });
      const data = (await res.json()) as { user?: PublicUser; token?: string; error?: string };
      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || 'Could not start demo session.');
      }
      onAuthSuccess(data.user, data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Clean Minimal Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center">
              <FlaskConical className="w-4 h-4" />
            </div>
            <span className="text-lg font-bold tracking-tight font-display text-slate-900">
              AI LabX
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
            {([
              { id: 'en', label: 'English' },
              { id: 'ur', label: 'اردو' },
              { id: 'bilingual', label: 'EN + اردو' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLanguage(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  language === item.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main 2-Column Editorial Split */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        {/* Left Showcase Column */}
        <section className="lg:col-span-7 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="text-xs font-medium text-sky-700">
              {pickLabel(
                'Smart Virtual Science Laboratory · Physics, Chemistry & Biology',
                'اسمارٹ ورچوئل سائنس لیبارٹری · طبیعیات، کیمیا اور حیاتیات',
                language
              )}
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.15] text-balance max-w-2xl">
              {language === 'ur'
                ? 'انٹرایکٹو لیبز، یوٹیوب لیکچرز اور اے آئی ٹیوٹر کے ساتھ سائنس سیکھیں'
                : 'Explore Science Beyond the Classroom'}
            </h1>

            {language !== 'en' && (
              <p dir="rtl" className="font-urdu text-right text-lg text-slate-700 max-w-2xl">
                ورچوئل تجربات، اردو اور انگریزی رہنمائی، اور ویڈیو لیکچرز کے ساتھ عملی سائنس سیکھیں۔
              </p>
            )}

            {language !== 'ur' && (
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Perform 12 interactive simulations, watch curated YouTube lectures right inside each experiment, and get bilingual English & Urdu explanations powered by Groq AI.
              </p>
            )}
          </div>

          {/* High-Fidelity Lab Visual */}
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 aspect-[16/10]">
            {!imgError ? (
              <img
                src="/src/assets/images/login_science_lab_1797475072760.jpg"
                alt="AI LabX virtual physics, chemistry, and biology laboratory apparatus"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-slate-900 via-sky-950 to-slate-900 flex flex-col items-center justify-center p-8 text-white">
                <Atom className="w-14 h-14 text-sky-400 mb-3" />
                <div className="text-lg font-semibold">AI LabX Virtual Workbench</div>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent p-5 text-white">
              <div className="grid grid-cols-3 gap-4 text-xs">
                <div className="space-y-0.5">
                  <div className="font-semibold text-sky-300 flex items-center gap-1.5">
                    <Atom className="w-3.5 h-3.5" />
                    <span>12 Virtual Labs</span>
                  </div>
                  <div className="text-slate-300">Physics · Chem · Bio</div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5" />
                    <span>YouTube Lectures</span>
                  </div>
                  <div className="text-slate-300">Play & Learn Inline</div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5" />
                    <span>English + اردو</span>
                  </div>
                  <div className="text-slate-300">Full Bilingual Support</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right Auth Card Column */}
        <section className="lg:col-span-5 flex flex-col justify-center">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-bold text-slate-900">
                {mode === 'login'
                  ? pickLabel('Student Sign In', 'طالب علم لاگ اِن', language)
                  : pickLabel('Create Student Account', 'نیا اکاؤنٹ بنائیں', language)}
              </h2>
              <p className="text-sm text-slate-500">
                {mode === 'login'
                  ? pickLabel(
                      'Access your saved virtual labs, video lectures, and AI reports.',
                      'اپنی محفوظ کردہ لیبز، ویڈیو لیکچرز اور رپورٹس تک رسائی حاصل کریں۔',
                      language
                    )
                  : pickLabel(
                      'Register to track completed experiments, quizzes, and lab reports.',
                      'تجربات اور کوئز کا ریکارڈ محفوظ کرنے کے لیے رجسٹر کریں۔',
                      language
                    )}
              </p>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {pickLabel('Sign In', 'لاگ اِن', language)}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {pickLabel('Create Account', 'اکاؤنٹ بنائیں', language)}
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div className="space-y-1.5">
                    <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700">
                      {pickLabel('Full Name', 'پورا نام', language)}
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Zainab Ali"
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="auth-grade" className="block text-xs font-semibold text-slate-700">
                      {pickLabel('Class / Grade Level', 'جماعت / کلاس', language)}
                    </label>
                    <select
                      id="auth-grade"
                      value={gradeLevel}
                      onChange={(e) => setGradeLevel(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="Grade 9 / Matric">Grade 9 / Matric</option>
                      <option value="Grade 10 / Matric">Grade 10 / Matric</option>
                      <option value="Grade 11 / FSc Part-1">Grade 11 / FSc Part-1</option>
                      <option value="Grade 12 / FSc Part-2">Grade 12 / FSc Part-2</option>
                      <option value="University / Undergraduate">University / Undergraduate</option>
                    </select>
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700">
                  {pickLabel('Email Address', 'ای میل پتہ', language)}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@school.edu"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700">
                  {pickLabel('Password', 'پاس ورڈ', language)}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || demoLoading}
                className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <span>
                  {loading
                    ? pickLabel('Please wait...', 'انتظار کریں...', language)
                    : mode === 'login'
                    ? pickLabel('Sign In to Laboratory', 'لیب میں داخل ہوں', language)
                    : pickLabel('Create Account & Enter Lab', 'اکاؤنٹ بنائیں اور شروع کریں', language)}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-white px-3 text-slate-400">
                  {pickLabel('Or explore instantly', 'یا فوری آزمائیں', language)}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={loading || demoLoading}
              onClick={handleDemoLogin}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold transition-colors"
            >
              {demoLoading
                ? pickLabel('Opening Demo Session...', 'ڈیمو سیشن کھل رہا ہے...', language)
                : pickLabel('Continue with Demo Student Account', 'ڈیمو اسٹوڈنٹ اکاؤنٹ سے داخل ہوں', language)}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};
