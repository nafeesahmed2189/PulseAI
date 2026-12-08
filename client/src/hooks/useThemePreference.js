import { useEffect, useState } from "react";

const THEME_STORAGE_KEY = "pulse-theme";
const LEGACY_THEME_STORAGE_KEY = "espresso-theme";
const THEME_CHANGE_EVENT = "pulse-theme-change";
const themeValues = ["system", "light", "dark"];

function getStoredTheme() {
  if (typeof window === "undefined") return "system";

  const storedTheme =
    window.localStorage.getItem(THEME_STORAGE_KEY) ||
    window.localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
  return themeValues.includes(storedTheme) ? storedTheme : "system";
}

function getEffectiveTheme(theme) {
  if (theme !== "system") return theme;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyTheme(theme) {
  const effectiveTheme = getEffectiveTheme(theme);
  document.documentElement.dataset.theme = effectiveTheme;
  window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  window.localStorage.setItem(LEGACY_THEME_STORAGE_KEY, effectiveTheme);
  window.dispatchEvent(
    new CustomEvent(THEME_CHANGE_EVENT, { detail: theme }),
  );
}

function useThemePreference() {
  const [theme, setTheme] = useState(getStoredTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const handleThemeChange = (event) => {
      if (themeValues.includes(event.detail)) {
        setTheme(event.detail);
      }
    };
    window.addEventListener(THEME_CHANGE_EVENT, handleThemeChange);
    return () =>
      window.removeEventListener(THEME_CHANGE_EVENT, handleThemeChange);
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleSystemThemeChange = () => {
      if (getStoredTheme() === "system") {
        applyTheme("system");
      }
    };

    mediaQuery.addEventListener("change", handleSystemThemeChange);
    return () =>
      mediaQuery.removeEventListener("change", handleSystemThemeChange);
  }, []);

  return {
    theme,
    setTheme,
    effectiveTheme: getEffectiveTheme(theme),
  };
}

export default useThemePreference;
