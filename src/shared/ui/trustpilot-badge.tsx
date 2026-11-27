import { trackButtonClick } from "@/shared/lib/analytics";
import { cn } from "@/shared/lib/utils";

/** Trustpilot company page. Opens in a new tab so the player stays on the game. */
const TRUSTPILOT_URL = "https://www.trustpilot.com/review/publipacks.com";

/**
 * Real TrustScore copied from the Trustpilot page (e.g. 4.5).
 * Keep null until the page exists and has reviews: showing a rating that
 * isn't on Trustpilot is misleading, so without it the badge says "Review us".
 */
const TRUSTPILOT_RATING: number | null = null;

const TRUSTPILOT_GREEN = "#00B67A";

function StarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        fill="currentColor"
        d="M12 2l2.94 6.96 7.56.62-5.74 4.96 1.74 7.38L12 17.98 5.5 21.92l1.74-7.38L1.5 9.58l7.56-.62z"
      />
    </svg>
  );
}

/** One square star box; `fill` 0..1 colours it green from the left (half stars for x.5). */
function StarBox({ fill }: { fill: number }) {
  return (
    <span className="relative inline-flex h-[18px] w-[18px] overflow-hidden bg-[#DCDCE6]">
      <span
        className="absolute inset-y-0 left-0"
        style={{ width: `${fill * 100}%`, backgroundColor: TRUSTPILOT_GREEN }}
      />
      <StarIcon className="relative m-auto h-[13px] w-[13px] text-white" />
    </span>
  );
}

interface TrustpilotBadgeProps {
  className?: string;
}

export function TrustpilotBadge({ className }: TrustpilotBadgeProps) {
  const rating = TRUSTPILOT_RATING;

  return (
    <a
      href={TRUSTPILOT_URL}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackButtonClick("Trustpilot")}
      aria-label={
        rating !== null
          ? `Trustpilot rating ${rating} out of 5 — open reviews in a new tab`
          : "Review us on Trustpilot — opens in a new tab"
      }
      className={cn(
        "inline-flex items-center gap-2.5 rounded-full px-4 py-2 font-roboto font-bold text-white",
        "shadow-[0_4px_16px_rgba(0,182,122,0.35)] transition-transform hover:scale-[1.03] active:scale-[0.98]",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#00B67A]",
        className
      )}
      style={{ backgroundColor: "#0B7A54" }}
    >
      <span className="inline-flex items-center gap-1 text-[15px] leading-none">
        <StarIcon className="h-[18px] w-[18px]" />
        <span style={{ color: "#FFFFFF" }}>Trustpilot</span>
      </span>
      <span className="h-5 w-px bg-white/40" aria-hidden="true" />
      {rating !== null ? (
        <>
          <span className="inline-flex gap-[2px]" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <StarBox key={i} fill={Math.min(Math.max(rating - i, 0), 1)} />
            ))}
          </span>
          <span className="text-[14px] leading-none">{rating.toFixed(1)}/5</span>
        </>
      ) : (
        <span className="text-[14px] leading-none">Review us</span>
      )}
    </a>
  );
}
