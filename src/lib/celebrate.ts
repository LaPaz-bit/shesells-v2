import confetti from "canvas-confetti";

const COLORS = ["#591c19", "#e4a4bd", "#fdf3e7", "#c97a93"];

/**
 * Brand-themed confetti burst. Used for "listing created" and similar wins.
 * Respects prefers-reduced-motion — does nothing for users who opt out.
 */
export function celebrate() {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const end = Date.now() + 600;

  const frame = () => {
    confetti({
      particleCount: 4,
      angle: 60,
      spread: 55,
      startVelocity: 45,
      origin: { x: 0, y: 0.7 },
      colors: COLORS,
    });
    confetti({
      particleCount: 4,
      angle: 120,
      spread: 55,
      startVelocity: 45,
      origin: { x: 1, y: 0.7 },
      colors: COLORS,
    });
    if (Date.now() < end) requestAnimationFrame(frame);
  };

  frame();
}
