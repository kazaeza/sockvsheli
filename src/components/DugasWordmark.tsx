import React from 'react';

const GLYPH_PATHS: Record<string, string> = {
  О: 'M10,0 L40,0 L50,10 L50,226 L40,236 L10,236 L0,226 L0,10 Z M17,16 L33,16 L33,220 L17,220 Z',
  П: 'M0,0 L50,0 L50,236 L33,236 L33,16 L17,16 L17,236 L0,236 Z',
  Я: 'M10,0 L50,0 L50,236 L33,236 L33,120 L26,120 L17,138 L17,236 L0,236 L0,138 L10,120 L0,110 L0,10 Z M17,16 L33,16 L33,104 L17,104 Z',
  Т: 'M0,0 L50,0 L50,16 L33.5,16 L33.5,236 L16.5,236 L16.5,16 L0,16 Z',
  Ь: 'M0,0 L17,0 L17,112 L40,112 L50,122 L50,226 L40,236 L0,236 Z M17,128 L33,128 L33,220 L17,220 Z',
  Н: 'M0,0 L17,0 L17,110 L33,110 L33,0 L50,0 L50,236 L33,236 L33,126 L17,126 L17,236 L0,236 Z',
  С: 'M10,0 L40,0 L50,10 L50,66 L33,66 L33,16 L17,16 L17,220 L33,220 L33,170 L50,170 L50,226 L40,236 L10,236 L0,226 L0,10 Z',
  К: 'M0,0 L17,0 L17,108 L33,92 L33,0 L50,0 L50,98 L34,118 L50,138 L50,236 L33,236 L33,144 L17,128 L17,236 L0,236 Z',
  И: 'M0,0 L17,0 L17,118 L33,70 L33,0 L50,0 L50,236 L33,236 L33,118 L17,166 L17,236 L0,236 Z',
};

const GLYPH_STEP = 58;

interface DugasWordmarkProps {
  word: 'ОПЯТЬ' | 'НОСКИ';
  className?: string;
  style?: React.CSSProperties;
  'data-testid'?: string;
}

export const DugasWordmark: React.FC<DugasWordmarkProps> = ({
  word,
  className,
  style,
  'data-testid': testId,
}) => {
  const chars = Array.from(word);

  return (
    <svg
      viewBox="0 0 282 236"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={word}
      className={className}
      style={style}
      data-testid={testId}
    >
      {chars.map((ch, idx) => {
        const d = GLYPH_PATHS[ch];
        if (!d) return null;
        return (
          <g key={`${ch}-${idx}`} transform={`translate(${idx * GLYPH_STEP}, 0)`}>
            <path d={d} fill="currentColor" fillRule="evenodd" />
          </g>
        );
      })}
    </svg>
  );
};
