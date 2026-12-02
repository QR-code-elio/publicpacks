import { MachineContainer } from "@/components/machine-container";
import { MainContentContainerWrapper } from "@/components/main-content-container-wrapper";
import { ScreenLayout } from "@/shared/ui/wrappers/screen-layout";
import { useLanguage } from "@/providers/language-provider";

interface TryAgainScreenProps {
  isCooldown: boolean;
  formattedTime: string;
  remainingSeconds: number;
  remainingAttempts: number;
  onSpinAgain: () => void;
}

export function TryAgainScreen({
  isCooldown,
  formattedTime,
  remainingSeconds,
  remainingAttempts,
  onSpinAgain,
}: TryAgainScreenProps) {
  const { t } = useLanguage();
  const canSpinNow = !isCooldown || remainingSeconds <= 0;

  return (
    <ScreenLayout>
      <div className="relative w-full max-w-[360px] mx-auto flex flex-col items-center overflow-visible mb-[112px]">
        <MachineContainer>
          <MainContentContainerWrapper
            showChainBlock
            chainBlockText={canSpinNow ? t('game.spinButton') : formattedTime}
            onChainBlockClick={canSpinNow ? onSpinAgain : undefined}
            chainBlockDisabled={!canSpinNow}
            headerText={t('game.tryAgainHeader')}
            lanternState="loser"
          >
            <div className="py-14 flex flex-col items-center gap-4">
              <p className="mb-6 font-roboto font-black text-[20px] leading-none text-center uppercase text-[#000000]">
                {t('game.betterLuck')}
              </p>
              {isCooldown ? (
                <span className="block w-full whitespace-nowrap text-[15px] font-roboto font-black leading-none text-center uppercase text-[#000000]">
                  {t('game.comeBackTomorrow')}
                  <br />
                  {t('game.nextSpinIn24h')}
                </span>
              ) : (
                <span className="block w-full whitespace-nowrap text-[15px] font-roboto font-black leading-none text-center uppercase text-[#000000]">
                  {remainingAttempts === 1
                    ? t('game.attemptsLeftOne')
                    : t('game.attemptsLeft', { n: String(remainingAttempts) })}
                </span>
              )}
            </div>
          </MainContentContainerWrapper>
        </MachineContainer>
      </div>
    </ScreenLayout>
  );
}
