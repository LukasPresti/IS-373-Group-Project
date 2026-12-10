import React, { useEffect, useState } from 'react';

export default function FlipInfoCard({
  exhibit,
  initialFlipped = false,
  onFlipChange,
  onAskFollowUp,
  onClose,
}) {
  const [flipped, setFlipped] = useState(initialFlipped);

  useEffect(() => {
    setFlipped(initialFlipped);
  }, [exhibit?.id, initialFlipped]);

  if (!exhibit) return null;

  const isUrl = /^https?:\/\//i.test(exhibit.sourceCitation || '');
  const matchPct = Math.round((exhibit.confidenceScore || 0.94) * 100);

  const toggleFlip = (next) => {
    setFlipped(next);
    onFlipChange?.(next);
  };

  return (
    <div className="w-full max-w-[660px] [perspective:1200px]">
      <div
        className="relative w-full min-h-[430px] [transform-style:preserve-3d] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
        }}
      >
        {/* Front Face (rotateY(0deg)) */}
        <article
          aria-hidden={flipped}
          className="relative w-full min-h-[430px] [backface-visibility:hidden] border border-[#d7ad72]/65 bg-[#101619] text-[#ece8dc] p-6 md:p-8 shadow-2xl flex flex-col justify-between"
        >
          <div>
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-2.5 py-1 border border-[#d7ad72] bg-[#d7ad72]/15 font-mono text-[10px] tracking-[0.14em] uppercase text-[#d7ad72]">
                  EXHIBIT {exhibit.indexLabel}
                </span>
                <span className="px-2.5 py-1 border border-[#a9c8b3]/35 font-mono text-[10px] tracking-[0.12em] uppercase text-[#a9c8b3]">
                  {exhibit.category}
                </span>
              </div>
              {onClose && (
                <button
                  type="button"
                  aria-label="Close card"
                  onClick={onClose}
                  className="w-9 h-9 border border-white/25 hover:border-[#d7ad72] text-xl leading-none cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>

            <h2 className="mt-5 font-serif text-3xl font-normal leading-tight text-[#ece8dc]">
              {exhibit.title}
            </h2>

            <div className="mt-4 p-4 border border-white/15 bg-[#0b1012]">
              <div className="font-mono text-[9px] tracking-[0.16em] uppercase text-[#d7ad72] mb-1.5">
                Question / Prompt Summary
              </div>
              <p className="text-sm leading-relaxed text-[#d4d8d2]">
                {exhibit.question || exhibit.summary}
              </p>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#a9aaa1]">
              {exhibit.summary}
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => toggleFlip(true)}
              className="museum-btn cursor-pointer"
            >
              FLIP FOR SOURCE PROOF ↻
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="museum-btn ghost cursor-pointer"
              >
                Return to Corridor
              </button>
            )}
          </div>
        </article>

        {/* Back Face (rotateY(180deg)) */}
        <article
          aria-hidden={!flipped}
          className="absolute inset-0 w-full min-h-[430px] [backface-visibility:hidden] [transform:rotateY(180deg)] border border-[#a9c8b3]/65 bg-[#e8e4d8] text-[#182024] p-6 md:p-8 shadow-2xl flex flex-col justify-between"
        >
          <div className="min-h-0 flex flex-col flex-1">
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-2.5 py-1 border border-[#182024] bg-[#182024] font-mono text-[10px] tracking-[0.14em] uppercase text-[#d7ad72]">
                  SOURCE PROOF · {matchPct}% MATCH
                </span>
                <span className="px-2.5 py-1 border border-[#526858]/40 text-[#345b47] font-mono text-[10px] uppercase">
                  {exhibit.reviewStatus === 'approved' ? 'Verified' : exhibit.reviewStatus}
                </span>
              </div>
              {onClose && (
                <button
                  type="button"
                  aria-label="Close card"
                  onClick={onClose}
                  className="w-9 h-9 border border-[#182024]/30 hover:border-[#182024] text-xl leading-none cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>

            <div className="mt-4 flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 bg-[#f7f5ef] border border-[#182024]/15 font-mono text-xs leading-relaxed text-[#242b2a] whitespace-pre-wrap">
              {exhibit.answer}
            </div>

            <div className="mt-3 text-xs text-[#515a56]">
              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#8e6e47] mr-2">
                Citation:
              </span>
              {isUrl ? (
                <a
                  href={exhibit.sourceCitation}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#7a5a36] underline break-all"
                >
                  {exhibit.sourceCitation}
                </a>
              ) : (
                <span>{exhibit.sourceCitation}</span>
              )}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#182024]/15 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => toggleFlip(false)}
              className="px-4 py-3 border border-[#182024]/35 bg-[#f2efe7] text-[#182024] font-mono text-[10px] tracking-[0.13em] uppercase hover:border-[#182024] cursor-pointer"
            >
              FLIP TO FRONT ↺
            </button>
            <button
              type="button"
              onClick={() => {
                onClose?.();
                onAskFollowUp?.(exhibit);
              }}
              className="px-5 py-3 bg-[#101619] border border-[#101619] text-[#d7ad72] font-mono text-[10px] tracking-[0.13em] uppercase hover:bg-[#1f292e] cursor-pointer"
            >
              ASK FOLLOW-UP IN AI CHAT ↗
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}
