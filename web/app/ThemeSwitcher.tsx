"use client";

// Three small text buttons to choose the page's appearance: Light, Dark or System (follow the device setting).
// The choice is saved in the browser, and the script in layout.tsx applies it before the page is painted.
// Which button looks chosen is decided by CSS (see .theme-switcher in globals.css), not by React state.

type Theme = "light" | "dark" | "system";

const THEMES: { theme: Theme; label: string }[] = [
  { theme: "light", label: "Light" },
  { theme: "dark", label: "Dark" },
  { theme: "system", label: "System" },
];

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

export default function ThemeSwitcher() {
  return (
    <nav className="theme-switcher" aria-label="Appearance">
      {THEMES.map(({ theme, label }) => (
        <button key={theme} type="button" className={theme} onClick={() => chooseTheme(theme)}>
          {label}
        </button>
      ))}
    </nav>
  );
}
