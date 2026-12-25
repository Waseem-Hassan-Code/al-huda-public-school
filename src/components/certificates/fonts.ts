// Fonts for printed certificates (loaded by Next.js, no external requests at runtime).
import { Cinzel, Cormorant_Garamond, Fredoka, Great_Vibes, Montserrat } from "next/font/google";

export const cinzel = Cinzel({ subsets: ["latin"], weight: ["600", "700", "800"], display: "swap" });
export const script = Great_Vibes({ subsets: ["latin"], weight: "400", display: "swap" });
export const garamond = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600", "700"], style: ["normal", "italic"], display: "swap" });
export const montserrat = Montserrat({ subsets: ["latin"], weight: ["400", "600", "700", "800"], display: "swap" });
export const fredoka = Fredoka({ subsets: ["latin"], weight: ["400", "600", "700"], display: "swap" });

/** The font set a certificate design uses: headings, body and the student's name */
export function fontSet(font: "classic" | "modern" | "elegant" | "playful") {
  if (font === "modern") return { head: montserrat.style.fontFamily, body: montserrat.style.fontFamily, name: montserrat.style.fontFamily, nameWeight: 800, italic: false };
  if (font === "playful") return { head: fredoka.style.fontFamily, body: fredoka.style.fontFamily, name: fredoka.style.fontFamily, nameWeight: 700, italic: false };
  if (font === "elegant") return { head: garamond.style.fontFamily, body: garamond.style.fontFamily, name: script.style.fontFamily, nameWeight: 400, italic: true };
  return { head: cinzel.style.fontFamily, body: garamond.style.fontFamily, name: script.style.fontFamily, nameWeight: 400, italic: true };
}
