import {
  castModalOpenSignal,
  detailItemIdSignal,
  playerSessionSignal,
  searchOpenSignal,
  sessionSignal
} from "../state/store";

export function installGlobalShortcuts(): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if (!sessionSignal.value) return;
    if (playerSessionSignal.value) return;

    const tag = (document.activeElement as HTMLElement | null)?.tagName;
    const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

    if ((e.key === "/" || (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey))) && !inInput) {
      e.preventDefault();
      searchOpenSignal.value = true;
      return;
    }

    if (e.key === "Escape") {
      if (castModalOpenSignal.value) castModalOpenSignal.value = false;
      else if (searchOpenSignal.value) searchOpenSignal.value = false;
      else if (detailItemIdSignal.value) detailItemIdSignal.value = null;
    }
  };

  window.addEventListener("keydown", onKeyDown);
  return () => window.removeEventListener("keydown", onKeyDown);
}
