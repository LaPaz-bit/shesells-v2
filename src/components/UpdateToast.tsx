import { useEffect } from "react";
import { toast } from "sonner";
import { applyUpdate } from "@/pwa/registerSW";

/**
 * Listens for the `pwa:update-available` event dispatched by registerSW
 * and shows a sonner toast offering to refresh.
 */
export function UpdateToast() {
  useEffect(() => {
    const onUpdate = () => {
      toast("A new version is available", {
        description: "Refresh to get the latest She Sells Portal.",
        duration: Infinity,
        action: {
          label: "Refresh",
          onClick: () => {
            void applyUpdate();
          },
        },
      });
    };
    const onOffline = () => {
      toast.success("Ready to use offline 💌");
    };

    window.addEventListener("pwa:update-available", onUpdate);
    window.addEventListener("pwa:offline-ready", onOffline);
    return () => {
      window.removeEventListener("pwa:update-available", onUpdate);
      window.removeEventListener("pwa:offline-ready", onOffline);
    };
  }, []);

  return null;
}
