import { useState } from "react";
import { z } from "zod";
import { MachineContainer } from "@/components/machine-container";
import { MainContentContainerWrapper } from "@/components/main-content-container-wrapper";
import { ScreenLayout } from "@/shared/ui/wrappers/screen-layout";
import { trackButtonClick } from "@/shared/lib/analytics";
import type { Sponsor } from "@/shared/types";
import { useLanguage } from "@/providers/language-provider";

/**
 * One screen to get the prize (replaces Win -> Claim form -> Congratulations).
 * The player sees the prize at once; email is optional: they can send the
 * coupon to their inbox or just download the PDF.
 */

type Winner = Partial<Sponsor> & { name: string; reward: string; logo: string };

interface PrizeScreenProps {
  winner: Winner;
  formattedTime: string;
  remainingSeconds: number;
  /** Sends the coupon email; resolves true when it was accepted */
  onSendEmail: (email: string) => Promise<boolean>;
  onDownloadPdf: () => Promise<void>;
  /** Shown as the spin button on the chain block once the timer has run out */
  onPlayAgain: () => void;
}

// Messages are translation keys (prize.*)
const EmailSchema = z.string().trim().min(1, "prize.errorEmpty").email("prize.errorInvalid");

const BUNGEE_STROKE = {
  fontFamily: "Bungee, sans-serif",
  WebkitTextStroke: "2px #FF8B00",
  textShadow: "0px 0px 5px rgba(0, 0, 0, 0.25)",
  color: "#F2EBEE",
} as const;

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M22 2L11 13" />
      <path d="M22 2l-7 20-4-9-9-4 20-7z" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M12 3v12" />
      <path d="M7 10l5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
      <path d="M5 12l5 5 9-10" />
    </svg>
  );
}

/** Green chain-block content: "Caduca en" + countdown */
function ExpiryTimer({ time }: { time: string }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col items-center justify-center px-4 py-1 leading-none">
      <span className="font-roboto font-bold text-[11px] text-[#2F6B1E] mb-0.5">{t('prize.expiresIn')}</span>
      <span className="text-[30px] leading-none whitespace-nowrap" style={BUNGEE_STROKE}>
        {time}
      </span>
    </div>
  );
}

export function PrizeScreen({
  winner,
  formattedTime,
  remainingSeconds,
  onSendEmail,
  onDownloadPdf,
  onPlayAgain,
}: PrizeScreenProps) {
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [downloadState, setDownloadState] = useState<"idle" | "loading" | "done">("idle");

  const isExpired = remainingSeconds <= 0;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSending) return;

    const result = EmailSchema.safeParse(email);
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "prize.errorInvalid");
      return;
    }

    trackButtonClick("Send coupon email");
    setIsSending(true);
    try {
      const ok = await onSendEmail(result.data);
      if (ok) {
        setSentTo(result.data);
      } else {
        setError("prize.errorSend");
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleDownload = async () => {
    if (downloadState === "loading") return;
    trackButtonClick("Download coupon");
    setDownloadState("loading");
    try {
      await onDownloadPdf();
      setDownloadState("done");
    } catch (err) {
      console.error("PDF download failed:", err);
      setDownloadState("idle");
    }
  };

  return (
    <ScreenLayout>
      <div className="relative w-full max-w-[360px] flex flex-col items-center overflow-visible mb-[112px]">
        <MachineContainer variant="prize">
          <MainContentContainerWrapper
            showChainBlock
            headerText={t('prize.header')}
            lanternState="winner"
            {...(isExpired
              ? { chainBlockText: t('game.spinButton'), onChainBlockClick: onPlayAgain }
              : { chainBlockContent: <ExpiryTimer time={formattedTime} /> })}
          >
            <div className="flex flex-col items-center w-full max-w-[260px] mx-auto px-1 py-4 font-roboto">
              {/* Logo + title */}
              <img
                src={winner.logo}
                alt={winner.name}
                className="h-10 max-w-[120px] object-contain mb-1.5"
              />
              <p
                className="text-[15px] leading-none text-[#FF8B00] mb-3"
                style={{ fontFamily: "Bungee, sans-serif" }}
              >
                {t('prize.yourPrize')}
              </p>

              {/* Coupon "ticket" */}
              <div className="relative w-full rounded-[10px] border-2 border-[#FF8B00] bg-white px-6 py-3 text-center">
                <span className="absolute left-[-9px] top-1/2 -translate-y-1/2 h-4 w-4 rounded-full border-2 border-[#FF8B00] bg-[#FFEDD9] [clip-path:inset(0_0_0_50%)]" aria-hidden />
                <span className="absolute right-[-9px] top-1/2 -translate-y-1/2 h-4 w-4 rounded-full border-2 border-[#FF8B00] bg-[#FFEDD9] [clip-path:inset(0_50%_0_0)]" aria-hidden />
                <span className="absolute left-3 inset-y-2 border-l-2 border-dashed border-[#FFC78A]" aria-hidden />
                <span className="absolute right-3 inset-y-2 border-r-2 border-dashed border-[#FFC78A]" aria-hidden />
                <p className="font-black text-[16px] leading-tight uppercase text-[#111D21]">
                  {winner.reward}
                </p>
                <p className="mt-1 text-[10px] leading-tight text-[#C86A00]">
                  {t('prize.promoCoupon', { brand: winner.name })}
                </p>
              </div>

              <div className="w-full h-px bg-[#F2C9A0] my-3" aria-hidden />

              <p className="font-black text-[14px] leading-tight text-[#111D21] text-center mb-2.5">
                {t('prize.getByEmail')}
              </p>

              {/* Email + send, or the "sent" confirmation */}
              {sentTo ? (
                <div
                  role="status"
                  className="w-full flex items-center justify-center gap-1.5 rounded-[8px] bg-[#E3F9D8] border border-[#AEFB8B] px-3 py-2 text-[12px] font-bold text-[#2F7A1F]"
                >
                  <CheckIcon />
                  <span className="truncate">{t('prize.sentTo', { email: sentTo })}</span>
                </div>
              ) : (
                <form onSubmit={handleSend} noValidate className="w-full">
                  <label className="relative block">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9A9A9A]">
                      <MailIcon />
                    </span>
                    <input
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder={t('prize.emailPlaceholder')}
                      aria-invalid={error ? true : undefined}
                      className={`w-full h-9 rounded-[8px] border-2 bg-white pl-9 pr-3 text-[13px] text-[#111D21] placeholder:text-[#9A9A9A] focus:outline-none focus:ring-2 ${
                        error
                          ? "border-red-500 focus:ring-red-300"
                          : "border-[#F2C9A0] focus:ring-[#FFC78A]"
                      }`}
                    />
                  </label>
                  {error && (
                    <p role="alert" className="mt-1 text-[11px] text-red-600 text-center">
                      {t(error)}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={isSending}
                    className="mt-2 w-full h-9 rounded-[8px] bg-[#FF8B00] text-white text-[13px] font-bold flex items-center justify-center gap-2 shadow-[0_2px_6px_rgba(255,139,0,0.35)] active:scale-[0.98] disabled:opacity-60"
                  >
                    <SendIcon />
                    {isSending ? t('prize.sending') : t('prize.send')}
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={handleDownload}
                disabled={downloadState === "loading"}
                className="mt-2 w-full h-9 rounded-[8px] border-2 border-[#F2C9A0] bg-white text-[#111D21] text-[13px] font-bold flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-60"
              >
                {downloadState === "done" ? <CheckIcon /> : <DownloadIcon />}
                {downloadState === "loading"
                  ? t('prize.downloading')
                  : downloadState === "done"
                    ? t('prize.downloaded')
                    : t('prize.download')}
              </button>
            </div>
          </MainContentContainerWrapper>
        </MachineContainer>
      </div>
    </ScreenLayout>
  );
}
