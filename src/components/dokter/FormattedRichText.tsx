import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

interface FormattedRichTextProps {
  text: string;
}

/**
 * Safely renders prose that may contain simple <em>...</em> botanical emphasis tags
 * using native React nodes (never raw HTML injection).
 */
export const FormattedRichText: React.FC<FormattedRichTextProps> = ({ text }) => {
  const tokenRegex = /(<em>.*?<\/em>|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
  const parts = text.split(tokenRegex);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('<em>') && part.endsWith('</em>')) {
          return (
            <em key={idx} className="italic">
              {part.slice(4, -5)}
            </em>
          );
        }
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <strong key={idx} className="font-bold text-[#0F172A]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return (
            <em key={idx} className="italic">
              {part.slice(1, -1)}
            </em>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
};

interface DiagnosticImageProps {
  src: string;
  alt: string;
  className?: string;
}

export const DiagnosticImage: React.FC<DiagnosticImageProps> = ({
  src,
  alt,
  className = 'w-full h-48 object-cover rounded-xl',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className} bg-slate-100 border border-slate-200 flex flex-col items-center justify-center gap-2 p-4 text-center text-slate-500`}
      >
        <ImageOff className="w-6 h-6" aria-hidden="true" />
        <span className="text-xs font-medium">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
