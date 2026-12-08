import { useEffect, useRef, useState } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import useThemePreference from "../hooks/useThemePreference.js";

const themes = [
  { value: "system", label: "System", Icon: Monitor },
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
];

function Theme() {
  const { theme, setTheme } = useThemePreference();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const selectedTheme = themes.find((option) => option.value === theme);
  const SelectedIcon = selectedTheme?.Icon || Monitor;

  useEffect(() => {
    if (!isMenuOpen) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!menuRef.current?.contains(event.target)) {
        setIsMenuOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isMenuOpen]);

  return (
    <div className="relative shrink-0" ref={menuRef}>
      <button
        ref={triggerRef}
        className="grid h-9 w-9 place-items-center rounded-full text-[#555] transition hover:bg-[#f0f0f0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#999] dark:text-neutral-300 dark:hover:bg-white/10"
        type="button"
        aria-label={`Theme: ${selectedTheme?.label || "System"}`}
        aria-expanded={isMenuOpen}
        aria-controls="theme-menu"
        title="Themes"
        onClick={() => setIsMenuOpen((open) => !open)}
      >
        <SelectedIcon aria-hidden="true" className="h-[18px] w-[18px]" />
      </button>

      {isMenuOpen && (
        <div
          id="theme-menu"
          role="group"
          aria-label="Themes"
          className="absolute top-[calc(100%+8px)] right-0 z-50 w-48 rounded-2xl border border-neutral-200 bg-white p-2 text-left shadow-xl dark:border-neutral-700 dark:bg-[#252525]"
        >
          <p className="px-2.5 pt-1.5 pb-2 text-[13px] font-medium text-neutral-500 dark:text-neutral-400">
            Themes
          </p>
          {themes.map(({ value, label, Icon }) => {
            const isSelected = theme === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setTheme(value);
                  setIsMenuOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition ${
                  isSelected
                    ? "bg-neutral-100 text-neutral-900 dark:bg-white/10 dark:text-white"
                    : "text-neutral-700 hover:bg-neutral-50 dark:text-neutral-200 dark:hover:bg-white/5"
                }`}
              >
                <Icon aria-hidden="true" className="h-4 w-4" />
                <span className="flex-1">{label}</span>
                {isSelected && (
                  <Check
                    aria-hidden="true"
                    className="h-4 w-4 text-violet-600 dark:text-violet-300"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default Theme;
