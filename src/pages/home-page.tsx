import { useEffect, useRef, useState, useCallback } from "react";
import { QueryProvider } from "@/providers/query-provider";
import { LanguageProvider } from "@/providers/language-provider";
import { useGame } from "@/hooks/legacy/use-game";
import { useCooldownTimer, COOLDOWN_STORAGE_KEY } from "@/hooks/use-cooldown-timer";
import {
  SpinScreen,
  WinScreen,
  ClaimScreen,
  ClaimSuccessScreen,
  TryAgainScreen,
  SuccessConfettiScreen,
  FailedAnimationScreen,
} from "./screens";
import { SPONSORS } from "@/shared/lib/constants";

// Test mock screens (commented out - full flow only)
// const MOCK_SCREENS: { value: GameScreen | ""; label: string }[] = [
//   { value: "", label: "Real (game flow)" },
//   { value: "main", label: "1. Spin" },
//   { value: "youWon", label: "2. Win" },
//   { value: "claimReward", label: "3. Claim" },
//   { value: "claimSuccess", label: "4. Claim Success" },
//   { value: "successConfetti", label: "Success Confetti" },
//   { value: "failedAnimation", label: "Failed Animation" },
//   { value: "didntWin", label: "Try Again" },
// ];
// const MOCK_TIMER_SECONDS = 86390; // 23:59:50 for layout testing

const MOCK_WINNER = SPONSORS[0]; // fallback when winner is null during loading

export default function HomePage() {
  const game = useGame();
  const cooldownStartedRef = useRef(false);
  const [spinKey, setSpinKey] = useState(0);
  // const [mockScreen, setMockScreen] = useState<GameScreen | "">("");

  const handleSpinAgain = useCallback(() => {
    setSpinKey((k) => k + 1);
    game.handleSpinAgain();
  }, [game.handleSpinAgain]);

  // 24h cooldown after 3 attempts (youLost) or after claim success
  const isCooldownScreen =
    game.currentScreen === "youLost" || game.currentScreen === "claimSuccess";

  const cooldown = useCooldownTimer({
    isActive: isCooldownScreen || game.isCooldown,
  });

  const handlePlayAgain = useCallback(() => {
    if (cooldown.remainingSeconds > 0) return;
    setSpinKey((k) => k + 1);
    game.handlePlayAgainFromSuccess();
  }, [game.handlePlayAgainFromSuccess, cooldown.remainingSeconds]);

  useEffect(() => {
    if (!isCooldownScreen) {
      cooldownStartedRef.current = false;
      return;
    }
    if (cooldownStartedRef.current) return;
    try {
      const stored = localStorage.getItem(COOLDOWN_STORAGE_KEY);
      if (stored) return;
    } catch {
      // ignore
    }
    cooldownStartedRef.current = true;
    cooldown.startCooldown();
  }, [isCooldownScreen, cooldown.startCooldown]);

  // Dev-only shortcut: http://localhost:5173/?mock=claim opens the claim form
  // with SPONSORS[0] as winner, so submitting really hits the Pipedream webhook.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const mock = new URLSearchParams(window.location.search).get("mock");
    if (mock === "claim") game.devGoToScreen("claimReward", MOCK_WINNER);
    if (mock === "win") game.devGoToScreen("youWon", MOCK_WINNER);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeScreen = game.currentScreen;

  return (
    <QueryProvider>
      <LanguageProvider>
        {/* Mock screen selector (commented out - full flow only)
        <div className="fixed top-2 left-2 z-50 bg-black/80 text-white px-3 py-2 rounded-lg text-sm">
          <label className="block mb-1 text-xs opacity-80">Test screen:</label>
          <select ...>
            {MOCK_SCREENS.map(...)}
          </select>
        </div>
        */}

        {game.isCooldown &&
        (activeScreen === "main" || activeScreen === "slotMachine") ? (
          <TryAgainScreen
            isCooldown
            formattedTime={cooldown.formattedTime}
            remainingSeconds={cooldown.remainingSeconds}
            remainingAttempts={0}
            onSpinAgain={handlePlayAgain}
          />
        ) : activeScreen === "main" || activeScreen === "slotMachine" ? (
          <SpinScreen
            key={spinKey}
            onComplete={game.handleSlotComplete}
            autoStart
          />
        ) : activeScreen === "youWon" ? (
          <WinScreen
            winner={game.winner || MOCK_WINNER}
            onClaim={game.handleClaim}
            onSpinAgain={handleSpinAgain}
          />
        ) : activeScreen === "claimReward" ? (
          <ClaimScreen
            winner={game.winner || MOCK_WINNER}
            onSubmit={game.handleClaimSubmit}
            onBack={game.handleBackFromClaim}
          />
        ) : activeScreen === "claimSuccess" ? (
          <ClaimSuccessScreen
            winner={game.winner || MOCK_WINNER}
            formattedTime={cooldown.formattedTime}
            remainingSeconds={cooldown.remainingSeconds}
            onPlayAgain={handlePlayAgain}
            onDownloadPdf={game.handleDownloadClaimPdf}
          />
        ) : activeScreen === "successConfetti" ? (
          <SuccessConfettiScreen
            onComplete={game.handleSuccessConfettiComplete}
          />
        ) : activeScreen === "failedAnimation" ? (
          <FailedAnimationScreen
            onComplete={game.handleFailedAnimationComplete}
          />
        ) : (activeScreen === "didntWin" || activeScreen === "youLost") ? (
          <TryAgainScreen
            isCooldown={activeScreen === "youLost"}
            formattedTime={cooldown.formattedTime}
            remainingSeconds={cooldown.remainingSeconds}
            remainingAttempts={game.remainingAttempts}
            onSpinAgain={activeScreen === "youLost" ? handlePlayAgain : handleSpinAgain}
          />
        ) : null}
      </LanguageProvider>
    </QueryProvider>
  );
}
