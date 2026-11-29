// AssistantMark: an assistant's mark, drawn large and plain (no disc, no ring), in colour when it is connected and
// grey when it is not (Settings, Seen and Requests). Gemini's is the brand's own mark (Nov 29): the spark as a mask over
// blurred blue, red, yellow and green, with ids of its own in every mark, since several can be on one page.
import { useId } from 'react';
import { ASSISTANTS, type AssistantKind } from './assistants';
import styles from './AssistantMark.module.css';

export interface AssistantMarkProps {
  kind: AssistantKind;
  /** The mark's size in px: 24 in lists, 44 in the Settings row. */
  size?: number;
  /** Grey when false. */
  live?: boolean;
  className?: string;
}

/**
 * The glows under Gemini's spark, as in docs/media/logos/gemini.svg: [blur, colour, shape]. Each one is blurred on
 * its own (where two of a colour overlap they add up, as in the original). The original's filters only blur
 * (stdDeviation 18 and 32; their flood and blend steps change nothing), so two shared ones do the same here.
 */
const GLOWS: readonly ['near' | 'far', string, { ellipse: [number, number, number, number] } | { d: string }][] = [
  ['near', '#3689FF', { ellipse: [163, 149, 196, 159] }],
  ['far', '#F6C013', { ellipse: [33.5, 142.5, 68.5, 72.5] }],
  ['far', '#F6C013', { ellipse: [19.5, 148.5, 68.5, 72.5] }],
  ['far', '#FA4340', { d: 'M194 10.5C172 82.5 65.5 134.333 22.5 135L144-66l50 76.5Z' }],
  ['far', '#FA4340', { d: 'M190.5-12.5C168.5 59.5 62 111.333 19 112L140.5-89l50 76.5Z' }],
  ['far', '#14BB69', { d: 'M194.5 279.5C172.5 207.5 66 155.667 23 155l121.5 201 50-76.5Z' }],
  ['far', '#14BB69', { d: 'M196.5 320.5C174.5 248.5 68 196.667 25 196l121.5 201 50-76.5Z' }],
];

/** Gemini's mark on its own 296 x 298 box. The blur works over the box and 100 units around it, so no glow is cut. */
function GeminiArt({ size, spark }: { size: number; spark: string }) {
  // useId gives ":r1:"; letters and digits alone make a plain id for url(#...)
  const id = `gemini${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const blur = (name: 'near' | 'far', sd: number) => (
    <filter id={`${id}-${name}`} x="-100" y="-100" width="496" height="498" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
      <feGaussianBlur stdDeviation={sd} />
    </filter>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 296 298" fill="none">
      <defs>
        <mask id={`${id}-spark`} x="0" y="0" width="296" height="298" maskUnits="userSpaceOnUse" style={{ maskType: 'alpha' }}>
          <path d={spark} fill="#3186FF" />
        </mask>
        {blur('near', 18)}
        {blur('far', 32)}
      </defs>
      <g mask={`url(#${id}-spark)`}>
        {GLOWS.map(([name, colour, shape], i) => (
          <g key={i} filter={`url(#${id}-${name})`}>
            {'d' in shape ? (
              <path d={shape.d} fill={colour} />
            ) : (
              <ellipse cx={shape.ellipse[0]} cy={shape.ellipse[1]} rx={shape.ellipse[2]} ry={shape.ellipse[3]} fill={colour} />
            )}
          </g>
        ))}
      </g>
    </svg>
  );
}

export function AssistantMark({ kind, size = 24, live = true, className }: AssistantMarkProps) {
  const a = ASSISTANTS[kind];
  const badge = Math.max(14, Math.round(size * 0.45));
  return (
    <span className={[styles.mark, live ? '' : styles.dim, className ?? ''].filter(Boolean).join(' ')} style={{ width: size, height: size }} aria-hidden="true">
      {a.art === 'gemini' ? (
        <GeminiArt size={size} spark={a.d} />
      ) : (
        <svg width={size} height={size} viewBox="0 0 24 24">
          <path d={a.d} fill={a.fill} stroke={a.stroke} strokeWidth={a.strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {a.terminal ? (
        <span className={styles.terminal} style={{ width: badge, height: badge }}>
          <svg width={Math.round(badge * 0.62)} height={Math.round(badge * 0.62)} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 7l5 5-5 5M12.5 17H19" />
          </svg>
        </span>
      ) : null}
    </span>
  );
}
