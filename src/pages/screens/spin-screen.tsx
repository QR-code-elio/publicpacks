'use client';

import { useMemo } from "react";
import { MachineContainer } from "@/components/machine-container";
import { MainContentContainerWrapper } from "@/components/main-content-container-wrapper";
import { ScreenLayout } from "@/shared/ui/wrappers/screen-layout";
import { SPONSORS } from "@/shared/lib/constants";
import type { Sponsor } from "@/shared/types";
import { useLanguage } from "@/providers/language-provider";

interface SpinScreenProps {
  onComplete: (result: { winner: Sponsor | null; isWin: boolean }) => void;
  /** Auto-start spin on mount (legacy behavior) */
  autoStart?: boolean;
}

export function SpinScreen({ onComplete, autoStart = true }: SpinScreenProps) {
  const { t } = useLanguage();
  const slotMachineProps = useMemo(
    () => ({
      sponsors: SPONSORS,
      onComplete,
      autoStart,
    }),
    [onComplete, autoStart]
  );

  return (
    <ScreenLayout topChainText={t('game.spinHeader')} showActivityNotifications>
      <div className="relative w-full max-w-[360px] flex flex-col items-center overflow-visible mb-[112px]">
        <MachineContainer variant="expanded">
          <MainContentContainerWrapper
            slotMachine={slotMachineProps}
            headerText={t('game.spinHeader')}
            chainBlockText={t('game.spinButton')}
          />
        </MachineContainer>
      </div>
    </ScreenLayout>
  );
}
