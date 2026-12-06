"use client";

// Three small text buttons to choose the page's appearance: Light, Dark or System (follow the device setting).
// The choice is saved in the browser, and the script in lib/theme.ts (run by each root layout) applies it before the
// page is painted.
// Which button looks chosen is decided by CSS (see .theme-switcher in globals.css), not by React state.

type Theme = "light" | "dark" | "system";

const THEMES: Theme[] = ["light", "dark", "system"];

// The buttons' texts in the page's language, and the name of the group (for screen readers).
type Labels = Record<Theme, string> & { label: string };

function chooseTheme(theme: Theme) {
  if (theme === "system") {
    document.documentElement.removeAttribute("data-theme");
  } else {
    document.documentElement.setAttribute("data-theme", theme);
  }
  try {
    if (theme === "system") {
      localStorage.removeItem("theme");
    } else {
      localStorage.setItem("theme", theme);
    }
  } catch {
    // Storage unavailable (for example, blocked by the browser): the choice applies until the page is closed.
  }
}

export default function ThemeSwitcher({ labels }: { labels: Labels }) {
  return (
    <nav className="theme-switcher" aria-label={labels.label}>
      {THEMES.map((theme) => (
        <button key={theme} type="button" className={theme} onClick={() => chooseTheme(theme)}>
          {labels[theme]}
        </button>
      ))}
    </nav>
  );
}
