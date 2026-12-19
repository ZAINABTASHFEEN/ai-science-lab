import React from 'react';
import type { LabLanguage } from '../types/lab';

interface BilingualTextProps {
  en: string;
  ur: string;
  language: LabLanguage;
  className?: string;
  urduClassName?: string;
  as?: 'p' | 'span' | 'div' | 'h1' | 'h2' | 'h3';
}

export const BilingualText: React.FC<BilingualTextProps> = ({
  en,
  ur,
  language,
  className = '',
  urduClassName = '',
  as = 'div',
}) => {
  const Tag = as;

  if (language === 'en') {
    return <Tag className={className}>{en}</Tag>;
  }

  if (language === 'ur') {
    return (
      <Tag dir="rtl" className={`font-urdu text-right ${className} ${urduClassName}`}>
        {ur}
      </Tag>
    );
  }

  return (
    <div className="space-y-1">
      <Tag className={className}>{en}</Tag>
      <p dir="rtl" className={`font-urdu text-right text-slate-600 text-sm ${urduClassName}`}>
        {ur}
      </p>
    </div>
  );
};

export function pickLabel(en: string, ur: string, language: LabLanguage): string {
  if (language === 'ur') return ur;
  if (language === 'bilingual') return `${en} / ${ur}`;
  return en;
}
