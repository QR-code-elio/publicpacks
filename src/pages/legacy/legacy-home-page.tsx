import { QueryProvider } from "../../providers/query-provider";
import { LanguageProvider } from "../../providers/language-provider";
import { useGame } from "../../hooks/legacy/use-game";
import { MainScreen } from "../../components/legacy/main-screen";
import { GameScreens } from "../../components/legacy/game-screens";
import { SPONSORS } from "../../shared/lib/constants";

export default function LegacyHomePage() {
  const game = useGame();

  return (
    <QueryProvider>
      <LanguageProvider>
        {game.isMainScreen ? (
          <MainScreen
            sponsors={SPONSORS}
            onComplete={game.handleSlotComplete}
            isCooldown={game.isCooldown}
          />
        ) : (
          <GameScreens
            currentScreen={game.currentScreen}
            sponsors={SPONSORS}
            winner={game.winner}
            claimEmail={game.claimEmail}
            onSlotComplete={game.handleSlotComplete}
            onFailedAnimationComplete={game.handleFailedAnimationComplete}
            onSuccessConfettiComplete={game.handleSuccessConfettiComplete}
            // The new flow has one prize screen; the old design keeps its own steps
            onClaim={() => game.devGoToScreen("claimReward")}
            onClaimSubmit={async (data) => {
              await game.handleSendCouponEmail(data.email);
              game.devGoToScreen("claimSuccess");
            }}
            onBackFromClaim={() => game.devGoToScreen("youWon")}
            onSpinAgain={game.handleSpinAgain}
            onPlayAgainFromSuccess={game.handlePlayAgainFromSuccess}
            showCooldown={game.isCooldown}
          />
        )}
      </LanguageProvider>
    </QueryProvider>
  );
}
