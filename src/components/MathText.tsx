import type { NumeralSystem } from '../types/exam';
import { formatNumber } from '../utils/examLogic';
import { hasMathTokens, parseMathTokens } from '../utils/mathFormatting';

interface MathTextProps {
  text: string;
  isEnglish?: boolean;
  numeralSystem?: NumeralSystem;
}

function renderIntegralAwareText(text: string, isEnglish: boolean) {
  if (isEnglish || (!text.includes('∫') && !text.includes('∮'))) {
    return <>{text}</>;
  }
  const parts = text.split(/([∫∮])/);
  return (
    <>
      {parts.map((part, i) =>
        part === '∫' || part === '∮' ? (
          <span
            key={i}
            className="inline-block"
            style={{ transform: 'scaleX(-1)' }}
          >
            {part}
          </span>
        ) : (
          part
        )
      )}
    </>
  );
}

const TAJWEED_RUN_REGEX =
  /([^\s]*[\u0670\u0671\u0653\u06D6-\u06ED][^\s]*)/g;

function renderTajweedAwareText(text: string, isEnglish: boolean) {
  if (!/[\u0670\u0671\u0653\u06D6-\u06ED]/.test(text)) {
    return renderIntegralAwareText(text, isEnglish);
  }
  const parts = text.split(TAJWEED_RUN_REGEX);
  return (
    <>
      {parts.map((part, i) => {
        if (!part) return null;
        if (/[\u0670\u0671\u0653\u06D6-\u06ED]/.test(part)) {
          return (
            <span
              key={i}
              dir="rtl"
              lang="ar"
              className="font-quran text-[1.12em] leading-[1.9] inline"
            >
              {part}
            </span>
          );
        }
        return (
          <span key={i}>{renderIntegralAwareText(part, isEnglish)}</span>
        );
      })}
    </>
  );
}

function renderPlainMathSegment(
  raw: string,
  effectiveNumeral: NumeralSystem,
  isEnglish: boolean,
  skipQuranFont = false
) {
  const formatted = formatNumber(raw, effectiveNumeral);
  if (skipQuranFont) {
    return renderIntegralAwareText(formatted, isEnglish);
  }
  if (formatted.includes('﴿') && formatted.includes('﴾')) {
    const quranParts = formatted.split(/(﴿[^﴾]+﴾)/g);
    return (
      <>
        {quranParts.map((seg, i) => {
          if (!seg) return null;
          if (seg.startsWith('﴿') && seg.endsWith('﴾')) {
            return (
              <span
                key={i}
                dir="rtl"
                lang="ar"
                className="font-quran text-[1.12em] leading-[1.9] inline"
              >
                {seg}
              </span>
            );
          }
          return (
            <span key={i}>{renderTajweedAwareText(seg, isEnglish)}</span>
          );
        })}
      </>
    );
  }
  return renderTajweedAwareText(formatted, isEnglish);
}

export function MathText({
  text,
  isEnglish = false,
  numeralSystem,
}: MathTextProps) {
  if (!text) return null;

  const effectiveNumeral: NumeralSystem = isEnglish
    ? 'western'
    : (numeralSystem ?? 'arabic_indic');

  if (!hasMathTokens(text)) {
    return renderPlainMathSegment(text, effectiveNumeral, isEnglish);
  }

  const tokens = parseMathTokens(text);

  return (
    <>
      {tokens.map((token, idx) => {
        if (token.type === 'text') {
          return (
            <span key={idx}>
              {renderPlainMathSegment(token.value, effectiveNumeral, isEnglish)}
            </span>
          );
        }

        if (token.type === 'fraction') {
          return (
            <span
              key={idx}
              dir="ltr"
              className="inline-flex flex-col items-center justify-center align-middle mx-0.5 px-0.5 leading-[1.05] text-[0.84em] [unicode-bidi:isolate]"
            >
              <span
                dir="auto"
                className="px-0.5 pb-[1px] border-b border-current text-center font-semibold"
              >
                <MathText
                  text={token.numerator}
                  isEnglish={isEnglish}
                  numeralSystem={effectiveNumeral}
                />
              </span>
              <span
                dir="auto"
                className="px-0.5 pt-[1px] text-center font-semibold"
              >
                <MathText
                  text={token.denominator}
                  isEnglish={isEnglish}
                  numeralSystem={effectiveNumeral}
                />
              </span>
            </span>
          );
        }

        if (token.type === 'root') {
          return (
            <span
              key={idx}
              dir={isEnglish ? 'ltr' : 'rtl'}
              className={`inline-flex items-stretch align-middle mx-0.5 leading-tight [unicode-bidi:isolate] ${
                token.index ? 'pt-[0.22em]' : 'pt-[0.06em]'
              }`}
            >
              {token.index && (
                <sup
                  dir="auto"
                  className="text-[0.65em] font-bold leading-none self-start -mt-[0.22em] -me-[0.34em] z-10 select-none"
                >
                  <MathText
                    text={token.index}
                    isEnglish={isEnglish}
                    numeralSystem={effectiveNumeral}
                  />
                </sup>
              )}
              <svg
                viewBox="0 0 14 24"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="w-[0.78em] shrink-0 overflow-visible self-stretch"
                style={isEnglish ? undefined : { transform: 'scaleX(-1)' }}
              >
                <path
                  d="M 0.5 14 L 3.8 12 L 7.4 22.8 L 14 0.75"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <span
                dir={isEnglish ? 'ltr' : 'rtl'}
                className="border-t-[1.5px] border-current ps-0.5 pe-1 pt-[2px] pb-[1px] inline-flex items-baseline"
              >
                <MathText
                  text={token.radicand}
                  isEnglish={isEnglish}
                  numeralSystem={effectiveNumeral}
                />
              </span>
            </span>
          );
        }

        if (token.type === 'limit') {
          return (
            <span
              key={idx}
              dir={isEnglish ? 'ltr' : 'rtl'}
              className="inline-flex flex-col items-center justify-center align-middle mx-1 leading-none [unicode-bidi:isolate]"
            >
              <span className="font-bold text-[0.95em] leading-none">
                {isEnglish ? 'lim' : 'نها'}
              </span>
              <span
                dir="auto"
                className="text-[0.68em] leading-tight pt-[2px] font-semibold whitespace-nowrap"
              >
                <MathText
                  text={token.subscript}
                  isEnglish={isEnglish}
                  numeralSystem={effectiveNumeral}
                />
              </span>
            </span>
          );
        }

        if (token.type === 'integral') {
          const hasBounds = Boolean(token.lower || token.upper);
          return (
            <span
              key={idx}
              dir={isEnglish ? 'ltr' : 'rtl'}
              className="inline-flex items-center gap-0.5 align-middle mx-0.5 leading-none [unicode-bidi:isolate]"
            >
              <span
                className="inline-block text-[1.45em] font-normal leading-none select-none"
                style={isEnglish ? undefined : { transform: 'scaleX(-1)' }}
              >
                ∫
              </span>
              {hasBounds && (
                <span className="inline-flex flex-col justify-between text-[0.64em] leading-[1.1] font-semibold">
                  <span dir="auto">
                    {token.upper ? (
                      <MathText
                        text={token.upper}
                        isEnglish={isEnglish}
                        numeralSystem={effectiveNumeral}
                      />
                    ) : (
                      '\u00A0'
                    )}
                  </span>
                  <span dir="auto">
                    {token.lower ? (
                      <MathText
                        text={token.lower}
                        isEnglish={isEnglish}
                        numeralSystem={effectiveNumeral}
                      />
                    ) : (
                      '\u00A0'
                    )}
                  </span>
                </span>
              )}
            </span>
          );
        }

        if (token.type === 'ruqaa') {
          return (
            <span
              key={idx}
              dir="rtl"
              lang="ar"
              className="font-ruqaa text-[1.15em] leading-[1.9] inline"
            >
              {renderPlainMathSegment(
                token.value,
                effectiveNumeral,
                false,
                true
              )}
            </span>
          );
        }

        if (token.type === 'superscript') {
          return (
            <sup
              key={idx}
              dir="auto"
              className="text-[0.75em] leading-none align-super font-semibold px-[0.5px] [unicode-bidi:isolate]"
            >
              <MathText
                text={token.value}
                isEnglish={isEnglish}
                numeralSystem={effectiveNumeral}
              />
            </sup>
          );
        }

        return (
          <sub
            key={idx}
            dir="auto"
            className="text-[0.75em] leading-none align-sub font-semibold px-[0.5px] [unicode-bidi:isolate]"
          >
            <MathText
              text={token.value}
              isEnglish={isEnglish}
              numeralSystem={effectiveNumeral}
            />
          </sub>
        );
      })}
    </>
  );
}
