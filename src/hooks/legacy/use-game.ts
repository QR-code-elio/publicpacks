import { useCallback } from "react";
import type { Sponsor } from "@/shared/types";
import { TIMING, GAME_RULES } from "@/shared/lib/game-config";
import { pipedreamClient } from "@/shared/api/pipedream-client";
import { downloadClaimPdf } from "@/shared/lib/download-claim-pdf";
import {
  lockForExhaustedAttempts,
  lockForClaimSuccess,
  writeAttempts,
  isCooldownActive,
} from "@/shared/lib/game-session-storage";
import { useGameAttempts } from "./use-game-attempts";
import { useGameCountdown } from "./use-game-countdown";
import { useGameNavigation } from "./use-game-navigation";

/**
 * Main game hook - orchestrates game flow using composition of smaller hooks
 * Attempts and 24h cooldown persist across page refreshes
 */
export function useGame() {
  const navigation = useGameNavigation();
  const attempts = useGameAttempts();

  const countdown = useGameCountdown({
    isMainScreen: navigation.isMainScreen,
    isCooldown: attempts.isCooldown,
    onCountdownEnd: undefined,
  });

  const reset = useCallback(() => {
    attempts.clearSession();
    countdown.resetCountdown();
    navigation.reset();
  }, [attempts, countdown, navigation]);

  const handleSpin = useCallback(() => {
    if (attempts.isCooldown || isCooldownActive()) return;
  }, [attempts.isCooldown]);

  const handleSlotComplete = useCallback(
    (result: { winner: Sponsor | null; isWin: boolean }) => {
      if (result.isWin && result.winner) {
        navigation.setWinner(result.winner);
        attempts.resetAttempts();
        writeAttempts(0);
        const winner = result.winner;
        setTimeout(() => {
          // Coupon expiry timer counts from the win, not from opening the prize screen
          lockForClaimSuccess(winner);
          navigation.goToScreen("successConfetti");
        }, TIMING.TRANSITION_DELAY);
      } else {
        attempts.incrementAttempt();
        setTimeout(() => navigation.goToScreen("failedAnimation"), TIMING.TRANSITION_DELAY);
      }
    },
    [navigation, attempts]
  );

  const handleFailedAnimationComplete = useCallback(() => {
    const currentAttempts = attempts.getCurrentAttempts();
    if (currentAttempts >= GAME_RULES.MAX_ATTEMPTS) {
      lockForExhaustedAttempts();
      navigation.goToScreen("youLost");
      return;
    }
    navigation.goToScreen("didntWin");
  }, [navigation, attempts]);

  const handleSpinAgain = useCallback(() => {
    if (navigation.currentScreen === "youLost" && attempts.isCooldown) {
      // Stay locked during cooldown – home page shows timer; don't reset early
      return;
    }

    if (navigation.currentScreen === "didntWin" && !attempts.isCooldown) {
      navigation.goToScreen("slotMachine");
      return;
    }

    reset();
  }, [attempts.isCooldown, navigation, reset]);

  return {
    currentScreen: navigation.currentScreen,
    winner: navigation.winner,
    attempts: attempts.attempts,
    countdownSeconds: countdown.countdownSeconds,
    isCooldown: attempts.isCooldown || isCooldownActive(),
    isMainScreen: navigation.isMainScreen,
    maxAttempts: attempts.maxAttempts,
    remainingAttempts: attempts.remainingAttempts,
    claimEmail: navigation.claimEmail,
    claimFullName: navigation.claimFullName,
    // Dev-only: jump straight to a screen with a winner (see ?mock= in home-page)
    devGoToScreen: navigation.goToScreen,

    handleSpin,
    handleSlotComplete,
    handleFailedAnimationComplete,
    handleSpinAgain,
    // Win -> confetti -> one prize screen ("claimSuccess"): send by email and/or download
    handleSuccessConfettiComplete: () => navigation.goToScreen("claimSuccess"),
    /** Sends the coupon email from the prize screen. Resolves true when accepted. */
    handleSendCouponEmail: async (email: string): Promise<boolean> => {
      const winner = navigation.winner;
      if (!winner) return false;
      try {
        // Email is built and sent server-side (Pipedream -> Brevo), see pipedream/send-claim-email.mjs
        const ok = await pipedreamClient.submitLead({
          fullName: "",
          phone: "",
          email,
          sponsorName: winner.name,
          sponsorReward: winner.reward,
          brandUrl: winner.url,
        });
        if (ok) navigation.setClaimEmail(email);
        return ok;
      } catch (err) {
        console.error("Claim submit error (Pipedream):", err);
        return false;
      }
    },
    handlePlayAgainFromSuccess: () => {
      // Only allow after cooldown finished (remaining handled by UI)
      if (isCooldownActive()) return;
      reset();
    },
    handleDownloadClaimPdf: async () => {
      const winner = navigation.winner;
      if (!winner) return;
      await downloadClaimPdf({
        fullName: navigation.claimFullName || "Player",
        sponsorName: winner.name,
        sponsorReward: winner.reward,
        brandUrl: winner.url,
      });
    },
  };
}
