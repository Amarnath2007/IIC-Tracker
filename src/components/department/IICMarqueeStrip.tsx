import React from 'react';

const MARQUEE_ITEMS = [
  'Entrepreneurship',
  'Innovation',
  'Incubation',
  'Intellectual Property Rights (IPR)',
  'Start-up Development',
  'Design Thinking',
  'Ideation',
  'Prototyping',
  'Research & Development',
  'Student Innovation',
  'Ideas to Impact',
];

export const IICMarqueeStrip: React.FC = () => {
  // Render multiple sequences per track to ensure seamless, infinite loop on all screen widths
  const sequence = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS];

  return (
    <div
      className="w-full bg-[#E5F5EC] border-b border-[#BCE5D2] h-[44px] overflow-hidden flex items-center select-none group relative shadow-2xs"
      role="region"
      aria-label="IIC Themes Marquee"
    >
      {/* Subtle edge fade masks for smooth entry and exit */}
      <div
        className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 sm:w-12 bg-gradient-to-r from-[#E5F5EC] to-transparent z-10"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 sm:w-12 bg-gradient-to-l from-[#E5F5EC] to-transparent z-10"
        aria-hidden="true"
      />

      {/* Marquee Track 1 */}
      <div className="flex shrink-0 items-center animate-marquee group-hover:[animation-play-state:paused] whitespace-nowrap will-change-transform">
        {sequence.map((item, index) => (
          <React.Fragment key={`m1-${index}`}>
            <span className="text-xs sm:text-[13px] font-semibold text-[#145A42] tracking-wide whitespace-nowrap">
              {item}
            </span>
            <span
              className="inline-flex items-center justify-center mx-4 sm:mx-6 text-[#198754] shrink-0 select-none opacity-80"
              aria-hidden="true"
            >
              <svg className="w-2 h-2 fill-current" viewBox="0 0 10 10">
                <polygon points="5,0 10,5 5,10 0,5" />
              </svg>
            </span>
          </React.Fragment>
        ))}
      </div>

      {/* Marquee Track 2 (Identical Duplicate for continuous seamless loop) */}
      <div
        className="flex shrink-0 items-center animate-marquee group-hover:[animation-play-state:paused] whitespace-nowrap will-change-transform"
        aria-hidden="true"
      >
        {sequence.map((item, index) => (
          <React.Fragment key={`m2-${index}`}>
            <span className="text-xs sm:text-[13px] font-semibold text-[#145A42] tracking-wide whitespace-nowrap">
              {item}
            </span>
            <span
              className="inline-flex items-center justify-center mx-4 sm:mx-6 text-[#198754] shrink-0 select-none opacity-80"
              aria-hidden="true"
            >
              <svg className="w-2 h-2 fill-current" viewBox="0 0 10 10">
                <polygon points="5,0 10,5 5,10 0,5" />
              </svg>
            </span>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};
