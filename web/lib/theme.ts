// Applies the saved theme (Light or Dark) before the page is painted, so there is no flash of the other theme.
// System saves nothing and sets nothing: the page then follows the system setting. See app/ThemeSwitcher.tsx.
// Every root layout puts it in <head> and sets suppressHydrationWarning on <html>, since the script may add
// data-theme to <html> before React starts, as intended.
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("theme");`
  + `if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
