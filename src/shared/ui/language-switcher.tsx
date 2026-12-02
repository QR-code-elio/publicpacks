import { useLanguage } from "@/providers/language-provider";
import { trackButtonClick } from "@/shared/lib/analytics";
import { cn } from "@/shared/lib/utils";
import type { Language } from "@/shared/lib/translations";

const OPTIONS: { value: Language; label: string; name: string }[] = [
  { value: "es", label: "ES", name: "Español" },
  { value: "en", label: "EN", name: "English" },
];

/** Small ES | EN pill. The choice is remembered (see LanguageProvider). */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { language, setLanguage } = useLanguage();

  return (
    <div
      role="group"
      aria-label="Language / Idioma"
      className={cn(
        "inline-flex rounded-full border-2 border-[#FFD7EB] bg-white/85 p-0.5 shadow-[0_2px_8px_rgba(0,0,0,0.15)] backdrop-blur-sm",
        className
      )}
    >
      {OPTIONS.map((option) => {
        const active = option.value === language;
        return (
          <button
            key={option.value}
            type="button"
            lang={option.value}
            aria-label={option.name}
            aria-pressed={active}
            onClick={() => {
              if (active) return;
              trackButtonClick(`Language ${option.label}`);
              setLanguage(option.value);
            }}
            className={cn(
              "min-w-[34px] rounded-full px-2 py-1 font-roboto text-[12px] font-black leading-none transition-colors",
              active ? "bg-[#2066BB] text-white" : "text-[#2066BB] hover:bg-[#FFD7EB]"
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
