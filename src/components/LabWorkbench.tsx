import React, { useCallback, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  CheckCircle2,
  Download,
  FileText,
  FlaskConical,
  HelpCircle,
  Send,
  Video,
} from 'lucide-react';
import type {
  ExperimentSpec,
  LabLanguage,
  SimulationSnapshot,
  StructuredLabReport,
} from '../types/lab';
import { BilingualText, pickLabel } from './BilingualText';
import { SimulationStage } from './simulations/SimulationStage';
import { YoutubeLecturePlayer } from './YoutubeLecturePlayer';

interface LabWorkbenchProps {
  experiment: ExperimentSpec;
  language: LabLanguage;
  onLanguageChange: (lang: LabLanguage) => void;
  authToken: string;
  isCompleted: boolean;
  initialTab?: 'sim' | 'video' | 'manual';
  onBack: () => void;
  onMarkCompleted: (
    experimentId: string,
    notes: string,
    readings: Record<string, string | number>
  ) => Promise<void>;
}

interface TutorMessage {
  role: 'user' | 'assistant';
  content: string;
}

export const LabWorkbench: React.FC<LabWorkbenchProps> = ({
  experiment,
  language,
  onLanguageChange,
  authToken,
  isCompleted,
  initialTab = 'sim',
  onBack,
  onMarkCompleted,
}) => {
  const [stageTab, setStageTab] = useState<'sim' | 'video' | 'manual'>(initialTab);
  const [snapshot, setSnapshot] = useState<SimulationSnapshot>({
    parameters: {},
    measurements: {},
  });

  // AI Tutor State
  const [messages, setMessages] = useState<TutorMessage[]>([
    {
      role: 'assistant',
      content:
        language === 'ur'
          ? `خوش آمدید! میں "${experiment.titleUrdu}" تجربے میں آپ کی مدد کے لیے موجود ہوں۔ کوئی بھی سوال پوچھیں یا موجودہ پیمائش کی وضاحت حاصل کریں۔`
          : `Welcome to ${experiment.title}! Adjust the lab controls on the left, or ask me to explain the formula, live readings, or Urdu concepts.`,
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [hintMode, setHintMode] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Report State
  const [studentNotes, setStudentNotes] = useState('');
  const [reportLoading, setReportLoading] = useState(false);
  const [report, setReport] = useState<StructuredLabReport | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [savingDone, setSavingDone] = useState(false);

  const handleSnapshotChange = useCallback((next: SimulationSnapshot) => {
    setSnapshot(next);
  }, []);

  const sendTutorMessage = async (textToSend?: string) => {
    const content = (textToSend ?? chatInput).trim();
    if (!content || aiLoading) return;

    const nextMessages: TutorMessage[] = [...messages, { role: 'user', content }];
    setMessages(nextMessages);
    if (!textToSend) setChatInput('');
    setAiLoading(true);
    setAiError(null);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          messages: nextMessages,
          hintMode,
          language,
          context: {
            title: experiment.title,
            titleUrdu: experiment.titleUrdu,
            subject: experiment.subject,
            parameters: snapshot.parameters,
            measurements: snapshot.measurements,
          },
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'AI Tutor failed to respond.');
      }
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply! }]);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach Groq AI Tutor.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleExplainReadings = async () => {
    if (aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    const userPrompt = pickLabel(
      'Explain my current simulation readings and parameters.',
      'میری موجودہ تجرباتی ریڈنگز اور پیمائش کی وضاحت کریں۔',
      language
    );
    setMessages((prev) => [...prev, { role: 'user', content: userPrompt }]);

    try {
      const res = await fetch('/api/ai/explain-result', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          experimentTitle: experiment.title,
          subject: experiment.subject,
          parameters: snapshot.parameters,
          measurements: snapshot.measurements,
          language,
        }),
      });
      const data = (await res.json()) as { explanation?: string; error?: string };
      if (!res.ok || !data.explanation) {
        throw new Error(data.error || 'Failed to explain readings.');
      }
      setMessages((prev) => [...prev, { role: 'assistant', content: data.explanation! }]);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to explain live readings.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleGenerateReport = async () => {
    if (reportLoading) return;
    setReportLoading(true);
    setReportError(null);
    try {
      const res = await fetch('/api/ai/report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          experimentTitle: experiment.title,
          subject: experiment.subject,
          materials: experiment.materials,
          steps: experiment.steps,
          parameters: snapshot.parameters,
          measurements: snapshot.measurements,
          studentNotes,
          language: language === 'ur' ? 'en' : language, // PDF jsPDF uses Latin font reliably; Urdu shown in UI
        }),
      });
      const data = (await res.json()) as { report?: StructuredLabReport; error?: string };
      if (!res.ok || !data.report) {
        throw new Error(data.error || 'Failed to generate lab report.');
      }
      setReport(data.report);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Unable to generate report.');
    } finally {
      setReportLoading(false);
    }
  };

  const downloadPdf = () => {
    if (!report) return;
    const doc = new jsPDF();
    let y = 18;
    const writeSection = (heading: string, body: string | string[]) => {
      if (y > 265) {
        doc.addPage();
        y = 18;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(heading, 14, y);
      y += 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      const text = Array.isArray(body) ? body.map((line, i) => `${i + 1}. ${line}`).join('\n') : body;
      const split = doc.splitTextToSize(text, 180) as string[];
      doc.text(split, 14, y);
      y += split.length * 5 + 5;
    };

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(`AI LabX Report: ${report.title}`, 14, y);
    y += 7;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Subject: ${report.subject} · Generated ${new Date().toLocaleDateString()}`, 14, y);
    y += 10;

    writeSection('Aim', report.aim);
    writeSection('Materials', report.materials);
    writeSection('Procedure', report.procedure);
    writeSection('Observations', report.observations);
    writeSection('Results', report.results);
    writeSection('Scientific Explanation', report.scientificExplanation);
    writeSection('Conclusion', report.conclusion);

    doc.save(`${experiment.id}-lab-report.pdf`);
  };

  const handleSaveCompletion = async () => {
    setSavingDone(true);
    try {
      await onMarkCompleted(experiment.id, studentNotes, snapshot.measurements);
    } finally {
      setSavingDone(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Workbench Header Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-4 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="mt-0.5 p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors shrink-0"
            aria-label="Back to Experiments"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0 space-y-1">
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span className="font-semibold text-sky-700">
                {pickLabel(experiment.subject, experiment.subjectUrdu, language)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{pickLabel(experiment.difficulty, experiment.difficultyUrdu, language)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-700">{experiment.formula}</span>
            </div>
            <BilingualText
              en={experiment.title}
              ur={experiment.titleUrdu}
              language={language}
              as="h1"
              className="text-xl sm:text-2xl font-bold text-slate-900"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Language Switcher */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {([
              { id: 'en', label: 'EN' },
              { id: 'ur', label: 'اردو' },
              { id: 'bilingual', label: 'EN + اردو' },
            ] as const).map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => onLanguageChange(lang.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  language === lang.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={savingDone}
            onClick={handleSaveCompletion}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              isCompleted
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {isCompleted
                ? pickLabel('Completed (Update)', 'مکمل شدہ (اپ ڈیٹ کریں)', language)
                : pickLabel('Mark Lab Completed', 'لیب مکمل محفوظ کریں', language)}
            </span>
          </button>
        </div>
      </div>

      {/* Two-Zone Workbench Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Stage (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Stage Mode Switcher */}
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setStageTab('sim')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                stageTab === 'sim' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>{pickLabel('Virtual Simulation', 'ورچوئل تجربہ', language)}</span>
            </button>

            <button
              type="button"
              onClick={() => setStageTab('video')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                stageTab === 'video' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>{pickLabel('YouTube Lectures', 'یوٹیوب لیکچرز', language)}</span>
            </button>

            <button
              type="button"
              onClick={() => setStageTab('manual')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                stageTab === 'manual' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{pickLabel('Lab Manual (EN/اردو)', 'لیب مینوئل', language)}</span>
            </button>
          </div>

          {stageTab === 'sim' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <SimulationStage
                experimentId={experiment.id}
                language={language}
                onSnapshotChange={handleSnapshotChange}
              />

              {/* Compact Bilingual Quick Aim */}
              <div className="border-t border-slate-100 pt-4 space-y-1.5">
                <div className="text-xs font-semibold text-slate-500">
                  {pickLabel('Experiment Objective', 'تجربے کا مقصد', language)}
                </div>
                <BilingualText
                  en={experiment.aim}
                  ur={experiment.aimUrdu}
                  language={language}
                  className="text-sm text-slate-700"
                />
              </div>
            </div>
          )}

          {stageTab === 'video' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <YoutubeLecturePlayer experiment={experiment} language={language} />
            </div>
          )}

          {stageTab === 'manual' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-900">
                  {pickLabel('Aim / Objective', 'مقصد', language)}
                </h3>
                <BilingualText en={experiment.aim} ur={experiment.aimUrdu} language={language} className="text-sm text-slate-700" />
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-2">
                <h3 className="text-sm font-bold text-slate-900">
                  {pickLabel('Scientific Theory & Formula', 'سائنسی نظریہ اور فارمولا', language)}
                </h3>
                <div className="px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-sm font-semibold text-sky-800">
                  {experiment.formula}
                </div>
                <BilingualText en={experiment.theory} ur={experiment.theoryUrdu} language={language} className="text-sm text-slate-700 leading-relaxed" />
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-2">
                <h3 className="text-sm font-bold text-slate-900">
                  {pickLabel('Apparatus & Materials', 'ضروری آلات اور سامان', language)}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {experiment.materials.map((mat, idx) => (
                    <div key={idx} className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800">
                      <BilingualText
                        en={mat}
                        ur={experiment.materialsUrdu[idx] || mat}
                        language={language}
                        className="font-medium"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  {pickLabel('Step-by-Step Procedure', 'تجربے کا طریقہ کار', language)}
                </h3>
                <div className="space-y-2.5">
                  {experiment.steps.map((step, idx) => (
                    <div key={idx} className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-md bg-sky-50 text-sky-700 font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <BilingualText
                        en={step}
                        ur={experiment.stepsUrdu[idx] || step}
                        language={language}
                        className="text-sm text-slate-700"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-2">
                <h3 className="text-sm font-bold text-slate-900">
                  {pickLabel('Safety & Precautions', 'احتیاطی تدابیر', language)}
                </h3>
                <ul className="space-y-2">
                  {experiment.precautions.map((p, idx) => (
                    <li key={idx} className="text-sm text-slate-700 flex items-start gap-2">
                      <span className="text-amber-600 font-bold">•</span>
                      <BilingualText
                        en={p}
                        ur={experiment.precautionsUrdu[idx] || p}
                        language={language}
                        className="text-sm text-slate-700"
                      />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Right AI Tutor + Report Deck (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Groq AI Lab Assistant */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center">
                  <Bot className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {pickLabel('AI Lab Assistant', 'اے آئی لیب اسسٹنٹ', language)}
                  </h3>
                  <div className="text-[11px] text-slate-500">Groq-Powered Bilingual Tutor</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setHintMode((h) => !h)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  hintMode
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>{hintMode ? 'Hint Mode ON' : 'Hint Mode'}</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={aiLoading}
                onClick={handleExplainReadings}
                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
              >
                {pickLabel('Explain Live Readings', 'موجودہ ریڈنگز سمجھائیں', language)}
              </button>
              <button
                type="button"
                disabled={aiLoading}
                onClick={() =>
                  sendTutorMessage(
                    language === 'ur'
                      ? 'اس تجربے کو آسان اردو میں مثال کے ساتھ سمجھائیں۔'
                      : 'Explain this experiment in simple terms with a real-world example.'
                  )
                }
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-medium"
              >
                {pickLabel('Real-World Example', 'عملی مثال', language)}
              </button>
            </div>

            {/* Chat History */}
            <div className="max-h-72 overflow-y-auto space-y-3 pr-1">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-xl text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-sky-600 text-white ml-6'
                      : 'bg-slate-50 border border-slate-200 text-slate-800 mr-4'
                  }`}
                >
                  {m.content}
                </div>
              ))}
              {aiLoading && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                  {pickLabel('Analyzing experiment...', 'تجربے کا تجزیہ ہو رہا ہے...', language)}
                </div>
              )}
            </div>

            {aiError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {aiError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendTutorMessage();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={
                  language === 'ur'
                    ? 'سوال لکھیں (اردو یا انگریزی میں)...'
                    : 'Ask in English or Urdu...'
                }
                className="flex-1 min-w-0 px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                disabled={aiLoading || !chatInput.trim()}
                className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white transition-colors shrink-0"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* AI Lab Report Generator */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-sky-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  {pickLabel('Lab Notes & AI PDF Report', 'لیب نوٹس اور پی ڈی ایف رپورٹ', language)}
                </h3>
              </div>
              {report && (
                <button
                  type="button"
                  onClick={downloadPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
              )}
            </div>

            <textarea
              rows={2}
              value={studentNotes}
              onChange={(e) => setStudentNotes(e.target.value)}
              placeholder={pickLabel(
                'Add your own observation notes before generating report...',
                'رپورٹ بنانے سے پہلے اپنے مشاہدات یہاں لکھیں...',
                language
              )}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />

            <button
              type="button"
              disabled={reportLoading}
              onClick={handleGenerateReport}
              className="w-full py-2 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
            >
              {reportLoading
                ? pickLabel('Generating Lab Report...', 'رپورٹ تیار ہو رہی ہے...', language)
                : pickLabel('Generate AI Lab Report', 'اے آئی لیب رپورٹ بنائیں', language)}
            </button>

            {reportError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {reportError}
              </div>
            )}

            {report && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-xs text-slate-700 max-h-64 overflow-y-auto">
                <div className="font-bold text-slate-900 text-sm">{report.title}</div>
                <div>
                  <span className="font-semibold text-slate-900">Aim: </span>
                  {report.aim}
                </div>
                <div>
                  <span className="font-semibold text-slate-900">Results: </span>
                  {report.results}
                </div>
                <div>
                  <span className="font-semibold text-slate-900">Conclusion: </span>
                  {report.conclusion}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
