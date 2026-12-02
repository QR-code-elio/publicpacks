import { LanternRow } from '@/shared/ui/lanterns';
import type { LanternState } from '@/shared/ui/lanterns';

interface Spin2WinHeaderProps {
    text: string;
    lanternState?: LanternState;
}

/** Bungee caps are ~0.72em wide: shrink long titles so they stay on one line inside the plate */
function fitFontSize(text: string): string {
    return `min(2.5rem, ${(86 / (Math.max(text.length, 1) * 0.72)).toFixed(2)}cqw)`;
}

export function Spin2WinHeader({ text, lanternState = 'idle' }: Spin2WinHeaderProps) {
    return (
        <>
            <div
                className="z-12 m-auto relative w-[90%] min-w-[48%] aspect-[192/45.5] flex items-center justify-center border-4 border-pink-light"
                style={{
                    containerType: 'inline-size',
                    backgroundColor: '#FFD7EB',
                    borderRadius: '40px 40px 20px 20px',
                    boxShadow: '0 0 10px 5px rgba(255,255,255,0.85), inset 0 0 15px 10px rgba(255,162,220,1)',
                    fontFamily: 'Bungee, cursive',
                    lineHeight: 1.2,
                    color: '#BBE3F2',
                    WebkitTextStroke: '2px #2066BB',
                    textShadow: '0px 0px 5px rgba(0, 0, 0, 0.25)',
                }}
            >
                <span className="whitespace-nowrap" style={{ fontSize: fitFontSize(text) }}>{text}</span>
            </div>
            <div className="z-30 p-2 relative">
                <LanternRow lanternState={lanternState} />
            </div>

        </>
    );
}