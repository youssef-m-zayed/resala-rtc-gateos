'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

type Lang = 'ar' | 'en';
type Theme = 'light' | 'dark';

interface PreferencesCtx {
  lang: Lang;
  theme: Theme;
  toggleLang: () => void;
  toggleTheme: () => void;
  t: (ar: string, en: string) => string;
}

const Ctx = createContext<PreferencesCtx>({
  lang: 'ar',
  theme: 'light',
  toggleLang: () => {},
  toggleTheme: () => {},
  t: (ar) => ar,
});

export function AppPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>('ar');
  const [theme, setTheme] = useState<Theme>('light');

  useEffect(() => {
    const savedLang = (localStorage.getItem('gateos_lang') as Lang | null) || 'ar';
    const savedTheme = (localStorage.getItem('gateos_theme') as Theme | null) || 'light';
    setLang(savedLang);
    setTheme(savedTheme);
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('gateos_lang', lang);
  }, [lang]);

  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('gateos_theme', theme);
  }, [theme]);

  const toggleLang = () => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));
  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);

  return (
    <Ctx.Provider value={{ lang, theme, toggleLang, toggleTheme, t }}>
      {children}
    </Ctx.Provider>
  );
}

export function usePreferences() {
  return useContext(Ctx);
}
