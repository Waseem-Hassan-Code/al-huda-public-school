"use client";

import { useEffect } from "react";
import { printPage } from "@/lib/thermal-print";

/**
 * Makes every window.print() call send thermal slips to the printer as a
 * black and white image (see lib/thermal-print). Pages without a thermal slip
 * print exactly as before.
 */
export default function ThermalPrintPatch() {
  useEffect(() => {
    const w = window as Window & { __thermalPatched?: boolean };
    if (w.__thermalPatched) return;
    w.__thermalPatched = true;
    const original = window.print.bind(window);
    window.print = () => {
      void printPage(original);
    };
  }, []);
  return null;
}
