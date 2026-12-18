export const choices = {
  mode: ["dark", "light", "auto"],
  theme: ["scada", "high-performance", "classic"],
  density: ["normal", "compact"],
} as const;
export type Display = { [K in keyof typeof choices]: typeof choices[K][number] };
export const defaults: Display = { mode: "dark", theme: "scada", density: "normal" };
const key = "saw-filer.display";

// Also embedded in the head. Keep these functions independent of module scope.
export function parseDisplay(raw: string | null, allowed: typeof choices, fallback: Display): Display {
  try {
    const value = JSON.parse(raw ?? "null");
    if (value && allowed.theme.includes(value.theme) && allowed.mode.includes(value.mode)
      && allowed.density.includes(value.density)) {
      return { theme: value.theme, mode: value.mode, density: value.density };
    }
  } catch { /* Ignore corrupt preferences. */ }
  return fallback;
}

export function resolveMode(mode: Display["mode"], light: boolean) {
  return mode === "auto" ? (light ? "light" : "dark") : mode;
}

function apply(value: Display, resolve: typeof resolveMode) {
  const root = document.documentElement.dataset;
  root.theme = value.theme;
  root.density = value.density;
  root.preference = value.mode;
  root.mode = resolve(value.mode, matchMedia("(prefers-color-scheme: light)").matches);
}

export const bootstrap = `(()=>{
  let raw = null;
  try { raw = localStorage.getItem(${JSON.stringify(key)}); } catch {}
  const value = (${parseDisplay})(raw, ${JSON.stringify(choices)}, ${JSON.stringify(defaults)});
  (${apply})(value, ${resolveMode});
})()`;

export function currentDisplay() {
  const { theme, density, preference: mode } = document.documentElement.dataset;
  return parseDisplay(JSON.stringify({ theme, density, mode }), choices, defaults);
}

export function saveDisplay(value: Display) {
  apply(value, resolveMode);
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Session only. */ }
}

export function watchScheme() {
  const media = matchMedia("(prefers-color-scheme: light)");
  const update = () => apply(currentDisplay(), resolveMode);
  update();
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}
