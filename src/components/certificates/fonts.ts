// Fonts for printed certificates (loaded by Next.js, no external requests at runtime).
import { Cinzel, Cormorant_Garamond, Great_Vibes } from "next/font/google";

export const cinzel = Cinzel({ subsets: ["latin"], weight: ["600", "700", "800"], display: "swap" });
export const script = Great_Vibes({ subsets: ["latin"], weight: "400", display: "swap" });
export const garamond = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600", "700"], style: ["normal", "italic"], display: "swap" });
