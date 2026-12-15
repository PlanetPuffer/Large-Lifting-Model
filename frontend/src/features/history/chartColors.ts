import { useTheme } from "@/lib/theme";

/** Chart colours read from the theme's CSS tokens, so SVG marks follow light and dark like everything else. */
export function useChartColors() {
  // Subscribing re-renders the chart when the theme flips, and the tokens are read again below.
  useTheme();
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => `rgb(${style.getPropertyValue(`--${name}`).trim() || "128 128 128"})`;
  return { mark: token("accent-ink"), grid: token("border"), muted: token("muted"), fg: token("fg") };
}
