import React, { useMemo, useState } from 'react';
import { ExternalLink, FlaskConical, Play, Search, Video } from 'lucide-react';
import { EXPERIMENTS } from '../data/experiments';
import type { LabLanguage, ScienceSubject } from '../types/lab';
import { BilingualText, pickLabel } from './BilingualText';

interface VideoLibraryViewProps {
  language: LabLanguage;
  onOpenExperiment: (experimentId: string) => void;
}

export const VideoLibraryView: React.FC<VideoLibraryViewProps> = ({
  language,
  onOpenExperiment,
}) => {
  const [subjectFilter, setSubjectFilter] = useState<'All' | ScienceSubject>('All');
  const [search, setSearch] = useState('');

  const allLectures = useMemo(() => {
    return EXPERIMENTS.flatMap((exp) =>
      exp.lectures.map((lec) => ({
        experiment: exp,
        lecture: lec,
      }))
    ).filter(({ experiment, lecture }) => {
      if (subjectFilter !== 'All' && experiment.subject !== subjectFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        lecture.title.toLowerCase().includes(q) ||
        lecture.titleUrdu.includes(search) ||
        experiment.title.toLowerCase().includes(q) ||
        experiment.titleUrdu.includes(search)
      );
    });
  }, [subjectFilter, search]);

  const [activeVideo, setActiveVideo] = useState(allLectures[0]);

  const currentItem = activeVideo || allLectures[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pickLabel('Science Video Lecture Theater', 'سائنس ویڈیو لیکچر لائبریری', language)}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {pickLabel(
              'Watch curated YouTube lectures linked directly to every virtual lab experiment.',
              'ہر ورچوئل لیب کے تجربے سے متعلق منتخب یوٹیوب لیکچرز یہیں دیکھیں اور سیکھیں۔',
              language
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={pickLabel('Search lectures...', 'لیکچر تلاش کریں...', language)}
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

      {/* Active Theater Player */}
      {currentItem && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white border border-slate-200 rounded-2xl p-5">
          <div className="lg:col-span-8 rounded-xl overflow-hidden bg-slate-950 aspect-video">
            <iframe
              key={currentItem.lecture.videoId}
              src={`https://www.youtube-nocookie.com/embed/${currentItem.lecture.videoId}?rel=0&modestbranding=1`}
              title={currentItem.lecture.title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>

          <div className="lg:col-span-4 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="text-xs text-sky-700 font-semibold">
                {currentItem.experiment.subject} · {currentItem.lecture.channel} ·{' '}
                {currentItem.lecture.duration}
              </div>
              <BilingualText
                en={currentItem.lecture.title}
                ur={currentItem.lecture.titleUrdu}
                language={language}
                as="h2"
                className="text-lg font-bold text-slate-900"
              />
              <BilingualText
                en={currentItem.lecture.summary}
                ur={currentItem.lecture.summaryUrdu}
                language={language}
                className="text-sm text-slate-600 leading-relaxed"
              />
            </div>

            <div className="space-y-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onOpenExperiment(currentItem.experiment.id)}
                className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <FlaskConical className="w-4 h-4" />
                <span>
                  {pickLabel('Open Matching Virtual Lab', 'اس تجربے کی ورچوئل لیب کھولیں', language)}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <a
                  href={`https://www.youtube.com/watch?v=${currentItem.lecture.videoId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>YouTube</span>
                </a>
                <a
                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                    currentItem.experiment.youtubeSearchQueryUrdu
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>Urdu Lectures</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lecture Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {allLectures.map(({ experiment, lecture }) => {
          const isCurrent = currentItem?.lecture.id === lecture.id;
          return (
            <button
              key={lecture.id}
              type="button"
              onClick={() => setActiveVideo({ experiment, lecture })}
              className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                isCurrent
                  ? 'bg-sky-50 border-sky-300 shadow-xs'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold text-sky-700">
                    {pickLabel(experiment.subject, experiment.subjectUrdu, language)}
                  </span>
                  <span className="font-mono">{lecture.duration}</span>
                </div>
                <BilingualText
                  en={lecture.title}
                  ur={lecture.titleUrdu}
                  language={language}
                  className="text-sm font-bold text-slate-900"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <span className="text-slate-500 truncate">{lecture.channel}</span>
                <span className="inline-flex items-center gap-1 font-semibold text-sky-700 shrink-0">
                  <Play className="w-3.5 h-3.5" />
                  <span>{pickLabel('Play', 'چلائیں', language)}</span>
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
