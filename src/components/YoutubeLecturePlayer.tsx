import React, { useMemo, useState } from 'react';
import { ExternalLink, Play, Search, Video } from 'lucide-react';
import type { ExperimentSpec, LabLanguage } from '../types/lab';
import { BilingualText, pickLabel } from './BilingualText';

interface YoutubeLecturePlayerProps {
  experiment: ExperimentSpec;
  language: LabLanguage;
}

function extractYoutubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes('youtu.be')) {
      const id = url.pathname.replace('/', '').slice(0, 11);
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    const v = url.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const parts = url.pathname.split('/');
    const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts');
    if (embedIdx !== -1 && parts[embedIdx + 1]) {
      const id = parts[embedIdx + 1].slice(0, 11);
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
  } catch {
    return null;
  }
  return null;
}

export const YoutubeLecturePlayer: React.FC<YoutubeLecturePlayerProps> = ({
  experiment,
  language,
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [customUrl, setCustomUrl] = useState('');
  const [customVideoId, setCustomVideoId] = useState<string | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);

  const activeLecture = experiment.lectures[selectedIndex] || experiment.lectures[0];
  const activeVideoId = customVideoId || activeLecture.videoId;

  const embedUrl = useMemo(() => {
    return `https://www.youtube-nocookie.com/embed/${activeVideoId}?rel=0&modestbranding=1`;
  }, [activeVideoId]);

  const watchUrl = `https://www.youtube.com/watch?v=${activeVideoId}`;
  const urduSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    experiment.youtubeSearchQueryUrdu
  )}`;

  const handleLoadCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractYoutubeId(customUrl);
    if (!id) {
      setUrlError(
        language === 'ur'
          ? 'درست یوٹیوب لنک یا 11 حروف کا ویڈیو آئی ڈی درج کریں۔'
          : 'Please paste a valid YouTube link or 11-character video ID.'
      );
      return;
    }
    setUrlError(null);
    setCustomVideoId(id);
  };

  return (
    <div className="space-y-5">
      {/* Main Video Player Stage */}
      <div className="rounded-xl border border-slate-200 bg-slate-950 overflow-hidden">
        <div className="aspect-video w-full bg-slate-950">
          <iframe
            key={activeVideoId}
            src={embedUrl}
            title={activeLecture.title}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
        <div className="bg-slate-900 text-slate-100 px-5 py-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800">
          <div className="space-y-1 min-w-0">
            <div className="text-xs text-sky-400 font-medium">
              {customVideoId ? 'Custom YouTube Lecture' : `${activeLecture.channel} · ${activeLecture.duration}`}
            </div>
            <h3 className="text-base font-semibold text-white truncate">
              {customVideoId
                ? pickLabel('Custom Lab Lecture Video', 'منتخب کردہ ویڈیو لیکچر', language)
                : pickLabel(activeLecture.title, activeLecture.titleUrdu, language)}
            </h3>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <a
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{pickLabel('Open on YouTube', 'یوٹیوب پر کھولیں', language)}</span>
            </a>
            <a
              href={urduSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-medium text-white transition-colors whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{pickLabel('More Urdu Lectures', 'مزید اردو لیکچرز', language)}</span>
            </a>
          </div>
        </div>
      </div>

      {/* Curated Lecture Selector + Takeaways */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-3">
          <h4 className="text-sm font-semibold text-slate-900">
            {pickLabel('Curated Video Lectures', 'منتخب ویڈیو لیکچرز', language)}
          </h4>
          <div className="space-y-2.5">
            {experiment.lectures.map((lec, idx) => {
              const isSelected = !customVideoId && idx === selectedIndex;
              return (
                <button
                  key={lec.id}
                  type="button"
                  onClick={() => {
                    setCustomVideoId(null);
                    setSelectedIndex(idx);
                    setUrlError(null);
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 ${
                    isSelected
                      ? 'bg-sky-50 border-sky-300 shadow-xs'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Play className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <BilingualText
                      en={lec.title}
                      ur={lec.titleUrdu}
                      language={language}
                      className="text-sm font-semibold text-slate-900 leading-snug"
                      urduClassName="text-xs"
                    />
                    <div className="text-xs text-slate-500">
                      {lec.channel} · {lec.duration}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Custom YouTube URL Input */}
          <form onSubmit={handleLoadCustom} className="pt-2 space-y-2">
            <label className="block text-xs font-medium text-slate-600">
              {pickLabel(
                'Play your own YouTube lecture (Urdu / English link)',
                'اپنا پسندیدہ یوٹیوب لیکچر لنک چلائیں',
                language
              )}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                {pickLabel('Load', 'چلائیں', language)}
              </button>
            </div>
            {urlError && <p className="text-xs text-rose-600">{urlError}</p>}
          </form>
        </div>

        {/* Key Takeaways */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-slate-900">
            <Video className="w-4 h-4 text-sky-600 shrink-0" />
            <h4 className="text-sm font-semibold">
              {pickLabel('Lecture Summary & Key Takeaways', 'لیکچر کا خلاصہ اور اہم نکات', language)}
            </h4>
          </div>

          <BilingualText
            en={activeLecture.summary}
            ur={activeLecture.summaryUrdu}
            language={language}
            className="text-sm text-slate-600 leading-relaxed"
          />

          <div className="border-t border-slate-100 pt-3 space-y-2.5">
            {activeLecture.keyTakeaways.map((item, i) => (
              <div key={i} className="flex items-start gap-2.5 text-sm text-slate-700">
                <span className="w-5 h-5 rounded-md bg-sky-50 text-sky-700 font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <BilingualText
                  en={item}
                  ur={activeLecture.keyTakeawaysUrdu[i] || item}
                  language={language}
                  className="text-sm text-slate-700"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
