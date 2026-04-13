import { registerSW } from "virtual:pwa-register";

// Imperative SW registration. The actual user-facing prompts (update available,
// install) are handled by <UpdateToast /> and <InstallPrompt /> via custom events.

let updateSW: ((reload?: boolean) => Promise<void>) | undefined;

export function initPWA() {
  if (typeof window === "undefined") return;

  updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      window.dispatchEvent(new CustomEvent("pwa:update-available"));
    },
    onOfflineReady() {
      window.dispatchEvent(new CustomEvent("pwa:offline-ready"));
    },
  });
}

export function applyUpdate() {
  return updateSW?.(true);
}
