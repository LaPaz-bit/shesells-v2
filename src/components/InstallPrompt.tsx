import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Share, Plus, X } from "lucide-react";

const DISMISS_KEY = "shesells:install-dismissed-at";
const DISMISS_COOLDOWN_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // iOS Safari
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIOS() {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
}

function recentlyDismissed() {
  const raw = localStorage.getItem(DISMISS_KEY);
  if (!raw) return false;
  const ts = Number(raw);
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts < DISMISS_COOLDOWN_MS;
}

/**
 * Cross-platform install prompt:
 * - Android/Chrome: captures `beforeinstallprompt` and shows a one-tap install drawer.
 * - iOS Safari: shows manual "Tap Share → Add to Home Screen" instructions
 *   (iOS doesn't support beforeinstallprompt).
 * Hidden when already installed or recently dismissed.
 */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [open, setOpen] = useState(false);
  const [iosFallback, setIosFallback] = useState(false);

  useEffect(() => {
    if (isStandalone() || recentlyDismissed()) return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setOpen(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    // iOS fallback: show after a small delay so it doesn't ambush first paint.
    if (isIOS()) {
      const t = window.setTimeout(() => {
        setIosFallback(true);
        setOpen(true);
      }, 4000);
      return () => {
        window.clearTimeout(t);
        window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      };
    }

    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setOpen(false);
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    setOpen(false);
  };

  if (!open) return null;

  return (
    <Drawer open={open} onOpenChange={(v) => (v ? setOpen(true) : dismiss())}>
      <DrawerContent className="safe-bottom">
        <DrawerHeader className="text-left">
          <DrawerTitle className="font-heading text-2xl">
            {iosFallback ? "Add She Sells to your Home Screen" : "Install She Sells Portal"}
          </DrawerTitle>
          <DrawerDescription>
            {iosFallback
              ? "Get a native app feel and enable notifications by adding the portal to your Home Screen."
              : "One tap and the portal lives on your home screen — opens like a real app."}
          </DrawerDescription>
        </DrawerHeader>

        {iosFallback ? (
          <div className="px-4 pb-2 space-y-3 text-sm text-muted-foreground">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-primary">1</span>
              <span className="flex items-center gap-2">
                Tap the <Share className="h-4 w-4" /> Share button in Safari
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-primary">2</span>
              <span className="flex items-center gap-2">
                Choose <Plus className="h-4 w-4" /> Add to Home Screen
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-primary">3</span>
              <span>Tap Add — done ✨</span>
            </div>
          </div>
        ) : null}

        <DrawerFooter>
          {!iosFallback && (
            <Button onClick={install} size="lg">
              Install
            </Button>
          )}
          <Button variant="ghost" onClick={dismiss}>
            <X className="mr-2 h-4 w-4" /> Maybe later
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
