import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { translations, type Language } from '../shared/lib/translations';

interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: string, replacements?: Record<string, string>) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

/** The player's own choice from the ES/EN switcher, kept between visits */
const LANGUAGE_STORAGE_KEY = 'publipack_language';

/**
 * Spanish when the phone/browser is set to Spanish (es, es-ES, es-MX, ...),
 * English for every other language. A choice made in the switcher wins.
 */
function detectLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'es' || saved === 'en') return saved;
  } catch {
    // private mode: fall through to the browser language
  }
  const preferred =
    typeof navigator !== 'undefined'
      ? navigator.languages?.[0] ?? navigator.language ?? ''
      : '';
  return preferred.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(detectLanguage);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const t = useCallback(
    (key: string, replacements?: Record<string, string>): string => {
      const keys = key.split('.');
      let value: any = translations;

      for (const k of keys) {
        value = value?.[k];
        if (value === undefined) {
          console.warn(`Translation not found for key: ${key}`);
          return key;
        }
      }

      // Get language-specific text
      let text: string =
        typeof value === 'object' && value !== null && language in value ? value[language] : key;

      // Replace placeholders
      if (replacements) {
        Object.entries(replacements).forEach(([placeholder, val]) => {
          text = text.replace(new RegExp(`\\{${placeholder}\\}`, 'g'), val);
        });
      }

      return text;
    },
    [language]
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
}
