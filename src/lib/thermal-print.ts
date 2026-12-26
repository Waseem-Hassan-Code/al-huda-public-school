"use client";

// Thermal printing.
//
// Desktop app: the slip goes straight to the receipt printer as ESC/POS commands
// (the printer's own language), past its Windows driver. Small 58 mm printers'
// drivers garble big pictures: rows of random symbols in the middle of the slip.
// The printer and paper width are asked once per computer and remembered.
//
// Elsewhere (or when chosen): every thermal slip (.thermal-sheet) is turned into a
// pure black and white picture right before window.print(), so the driver only
// receives an image. If anything goes wrong, the page simply prints the normal way.
import { toast } from "sonner";

// The picture for the Windows driver is made at the printer's own resolution: an
// 80 mm printer has 576 dots across (72 mm printable at 203 dpi).
const PRINTER_DOTS = 576;
const THRESHOLD = 170; // pixels darker than this print black, the rest white

const imageCache = new Map<string, string>();

async function toDataUrl(src: string): Promise<string> {
  if (src.startsWith("data:")) return src;
  const hit = imageCache.get(src);
  if (hit) return hit;
  const blob = await fetch(src).then((r) => r.blob());
  const url = await new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  });
  imageCache.set(src, url);
  return url;
}

/** Deep clone with every computed style written inline (synchronous). */
function cloneWithStyles(node: Element): Element {
  const clone = node.cloneNode(false) as Element;
  const cs = window.getComputedStyle(node);
  const style = (clone as HTMLElement).style;
  if (style) {
    for (let i = 0; i < cs.length; i++) {
      const p = cs[i];
      style.setProperty(p, cs.getPropertyValue(p), cs.getPropertyPriority(p));
    }
    style.setProperty("animation", "none");
    style.setProperty("transition", "none");
  }
  node.childNodes.forEach((child) => {
    if (child.nodeType === Node.ELEMENT_NODE) clone.appendChild(cloneWithStyles(child as Element));
    else if (child.nodeType === Node.TEXT_NODE) clone.appendChild(child.cloneNode(false));
  });
  return clone;
}

interface Snapshot {
  sheet: HTMLElement;
  clone: HTMLElement;
  width: number;
  height: number;
}

function snapshot(sheet: HTMLElement): Snapshot | null {
  const rect = sheet.getBoundingClientRect();
  if (rect.width < 10 || rect.height < 10) return null;
  const clone = cloneWithStyles(sheet) as HTMLElement;
  // Place the copy at the origin of the picture
  for (const [k, v] of Object.entries({
    position: "static",
    left: "auto",
    top: "auto",
    right: "auto",
    bottom: "auto",
    margin: "0",
    transform: "none",
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    visibility: "visible",
    display: "block",
    "background-color": "#ffffff",
  })) {
    clone.style.setProperty(k, v);
  }
  return { sheet, clone, width: Math.ceil(rect.width), height: Math.ceil(rect.height) };
}

/** The slip as a pure black and white picture `dots` wide (the printer's dots across) */
async function renderCanvas(s: Snapshot, dots: number): Promise<HTMLCanvasElement> {
  // Images must be embedded for the picture to include them
  const imgs = Array.from(s.clone.querySelectorAll("img"));
  await Promise.all(
    imgs.map(async (img) => {
      try {
        img.setAttribute("src", await toDataUrl(img.currentSrc || img.src));
      } catch {
        img.remove();
      }
    })
  );
  const xhtml = new XMLSerializer().serializeToString(s.clone);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${s.width}" height="${s.height}">` +
    `<foreignObject x="0" y="0" width="100%" height="100%">${xhtml}</foreignObject></svg>`;
  const image = new Image();
  image.decoding = "sync";
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await image.decode();

  const canvas = document.createElement("canvas");
  const scale = dots / s.width;
  canvas.width = dots;
  // A whole number of 24-dot bands (the unit thermal printers print a picture in)
  canvas.height = Math.ceil((s.height * scale) / 24) * 24;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, Math.round(s.height * scale));

  // Pure black and white: thermal heads cannot print grey
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    const v = lum < THRESHOLD ? 0 : 255;
    px[i] = px[i + 1] = px[i + 2] = v;
    px[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}

async function render(s: Snapshot): Promise<string> {
  return (await renderCanvas(s, PRINTER_DOTS)).toDataURL("image/png");
}

// ---------------------------------------------------------------------------
// ESC/POS: the slip as raster picture commands, sent in small blocks so even
// printers with a tiny memory never lose part of it
// ---------------------------------------------------------------------------

const BLOCK_ROWS = 24;

export function escposFromCanvases(canvases: HTMLCanvasElement[], cut: boolean): Uint8Array {
  const out: number[] = [0x1b, 0x40]; // ESC @: reset the printer
  canvases.forEach((canvas, n) => {
    const w = canvas.width;
    const bytesPerRow = Math.ceil(w / 8);
    const px = canvas.getContext("2d")!.getImageData(0, 0, w, canvas.height).data;
    const black = (x: number, y: number) => px[(y * w + x) * 4] < 128;
    // No blank paper after the slip
    let rows = canvas.height;
    const blankRow = (y: number) => {
      for (let x = 0; x < w; x++) if (black(x, y)) return false;
      return true;
    };
    while (rows > 0 && blankRow(rows - 1)) rows--;
    for (let y0 = 0; y0 < rows; y0 += BLOCK_ROWS) {
      const h = Math.min(BLOCK_ROWS, rows - y0);
      // GS v 0: raster bit image, normal size
      out.push(0x1d, 0x76, 0x30, 0x00, bytesPerRow & 0xff, bytesPerRow >> 8, h & 0xff, h >> 8);
      for (let y = y0; y < y0 + h; y++) {
        for (let b = 0; b < bytesPerRow; b++) {
          let byte = 0;
          for (let bit = 0; bit < 8; bit++) {
            const x = b * 8 + bit;
            if (x < w && black(x, y)) byte |= 0x80 >> bit;
          }
          out.push(byte);
        }
      }
    }
    // Space after each slip
    out.push(0x1b, 0x64, n === canvases.length - 1 ? 4 : 2); // ESC d n: feed n lines
  });
  if (cut) out.push(0x1d, 0x56, 0x42, 0x00); // GS V B 0: feed to the cutter and cut
  return Uint8Array.from(out);
}

function base64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

// ---------------------------------------------------------------------------
// Which receipt printer (asked once per computer, kept in this computer's storage)
// ---------------------------------------------------------------------------

type Setup = { mode: "direct" | "windows"; printer?: string; dots?: number; cut?: boolean };
type PrinterInfo = { name: string; isDefault: boolean; driver: string; port: string; offline: boolean };
const SETUP_KEY = "campusly.receiptPrinter";

function loadSetup(): Setup | null {
  try {
    const v = JSON.parse(localStorage.getItem(SETUP_KEY) ?? "null");
    return v && (v.mode === "direct" || v.mode === "windows") ? v : null;
  } catch {
    return null;
  }
}
function saveSetup(s: Setup) {
  try {
    localStorage.setItem(SETUP_KEY, JSON.stringify(s));
  } catch {
    // storage full or blocked: ask again next time
  }
}
/** Forget the receipt printer: the next print asks again */
export function resetReceiptPrinter() {
  try {
    localStorage.removeItem(SETUP_KEY);
  } catch {
    // ignore
  }
}

/** The computer's printers, or null when direct printing is not available (not the desktop app) */
let directAvailable: boolean | null = null;
async function loadPrinters(): Promise<PrinterInfo[] | null> {
  if (directAvailable === false) return null;
  try {
    const res = await fetch("/api/desktop/printers", { cache: "no-store" });
    if (!res.ok) {
      if (res.status === 404) directAvailable = false;
      return null;
    }
    directAvailable = true;
    return ((await res.json()) as { printers: PrinterInfo[] }).printers ?? [];
  } catch {
    return null;
  }
}

const RECEIPT_NAME = /pos|thermal|receipt|xprinter|xp-|rongta|bixolon|tm-|58|80/i;

/** A small window: which printer, paper width, cut. Resolves null when closed. */
function choose(printers: PrinterInfo[], current: Setup | null): Promise<Setup | null> {
  return new Promise((resolve) => {
    const guess =
      printers.find((p) => p.name === current?.printer) ??
      printers.find((p) => RECEIPT_NAME.test(`${p.name} ${p.driver}`)) ??
      printers.find((p) => p.isDefault) ??
      printers[0];
    const small = (name?: string) => /58/.test(name ?? "");
    const wrap = document.createElement("div");
    wrap.setAttribute("role", "dialog");
    wrap.style.cssText =
      "position:fixed;inset:0;z-index:100000;background:rgba(11,31,71,.45);display:flex;align-items:center;justify-content:center;font-family:inherit";
    const options = printers
      .map((p) => `<option value="${encodeURIComponent(p.name)}"${p.name === guess?.name ? " selected" : ""}>${p.name.replace(/</g, "&lt;")}${p.offline ? " (offline)" : ""}</option>`)
      .join("");
    wrap.innerHTML = `
      <div style="background:#fff;border-radius:18px;width:min(440px,92vw);padding:22px 22px 18px;box-shadow:0 24px 60px rgba(11,31,71,.35);color:#0f1b33">
        <div style="font-size:19px;font-weight:800;margin-bottom:4px">Receipt printer</div>
        <div style="font-size:13px;color:#5b6b88;margin-bottom:16px">Slips go straight to the receipt printer, so they come out clean on small printers too. Asked once on this computer.</div>
        <label style="font-size:12px;font-weight:800;color:#5b6b88;letter-spacing:.5px">PRINTER</label>
        <select data-k="printer" style="display:block;width:100%;margin:6px 0 14px;padding:10px 12px;border:1px solid #dbe3f0;border-radius:10px;font-size:14px;background:#f6f8fc">${options}</select>
        <label style="font-size:12px;font-weight:800;color:#5b6b88;letter-spacing:.5px">PAPER WIDTH</label>
        <div style="display:flex;gap:8px;margin:6px 0 14px">
          <label style="flex:1;display:flex;gap:8px;align-items:center;border:1px solid #dbe3f0;border-radius:10px;padding:10px 12px;cursor:pointer;font-size:14px"><input type="radio" name="campusly-width" value="384"> 58 mm (small)</label>
          <label style="flex:1;display:flex;gap:8px;align-items:center;border:1px solid #dbe3f0;border-radius:10px;padding:10px 12px;cursor:pointer;font-size:14px"><input type="radio" name="campusly-width" value="576"> 80 mm</label>
        </div>
        <label style="display:flex;gap:8px;align-items:center;font-size:14px;margin-bottom:18px;cursor:pointer"><input type="checkbox" data-k="cut"> Cut the paper at the end (printers with a cutter)</label>
        <div style="display:flex;gap:8px;justify-content:space-between;align-items:center;flex-wrap:wrap">
          <button data-k="windows" style="background:none;border:none;color:#1a4a9c;font-weight:700;cursor:pointer;padding:8px 0;font-size:13px">Use Windows printing instead</button>
          <div style="display:flex;gap:8px">
            <button data-k="cancel" style="background:#eef2fa;color:#1a4a9c;border:none;border-radius:10px;padding:10px 16px;font-weight:800;cursor:pointer">Cancel</button>
            <button data-k="print" style="background:#1a4a9c;color:#fff;border:none;border-radius:10px;padding:10px 18px;font-weight:800;cursor:pointer">Print</button>
          </div>
        </div>
      </div>`;
    const q = <T extends HTMLElement>(sel: string) => wrap.querySelector(sel) as T;
    const select = q<HTMLSelectElement>('[data-k="printer"]');
    const cut = q<HTMLInputElement>('[data-k="cut"]');
    const setWidth = (dots: number) => {
      wrap.querySelectorAll<HTMLInputElement>('input[name="campusly-width"]').forEach((r) => (r.checked = Number(r.value) === dots));
      cut.checked = current?.cut ?? dots === 576;
    };
    setWidth(current?.dots ?? (small(guess?.name) ? 384 : 576));
    select.addEventListener("change", () => setWidth(small(decodeURIComponent(select.value)) ? 384 : 576));
    const done = (v: Setup | null) => {
      wrap.remove();
      resolve(v);
    };
    q('[data-k="cancel"]').addEventListener("click", () => done(null));
    q('[data-k="windows"]').addEventListener("click", () => done({ mode: "windows" }));
    q('[data-k="print"]').addEventListener("click", () => {
      const width = wrap.querySelector<HTMLInputElement>('input[name="campusly-width"]:checked');
      done({ mode: "direct", printer: decodeURIComponent(select.value), dots: Number(width?.value ?? 576), cut: cut.checked });
    });
    wrap.addEventListener("keydown", (e) => e.key === "Escape" && done(null));
    document.body.appendChild(wrap);
    q<HTMLButtonElement>('[data-k="print"]').focus();
  });
}

function cleanup() {
  document.querySelectorAll(".thermal-raster").forEach((el) => el.remove());
  document.querySelectorAll(".thermal-sheet.is-rasterized").forEach((el) => el.classList.remove("is-rasterized"));
}

let busy = false;

/** The existing way: the slips as pictures, then the browser's print dialog */
async function printWithWindows(sheets: HTMLElement[], originalPrint: () => void) {
  try {
    // Take copies now, before the page has a chance to change
    const snaps = sheets.map(snapshot).filter((s): s is Snapshot => !!s);
    const pictures = await Promise.all(snaps.map(render));
    snaps.forEach((s, i) => {
      if (!s.sheet.isConnected) return;
      const img = document.createElement("img");
      img.className = "thermal-raster";
      img.alt = "";
      img.src = pictures[i];
      s.sheet.appendChild(img);
      s.sheet.classList.add("is-rasterized");
    });
    // Let the browser lay out the pictures before printing
    await Promise.all(
      Array.from(document.querySelectorAll<HTMLImageElement>(".thermal-raster")).map((img) => img.decode().catch(() => undefined))
    );
  } catch (err) {
    console.warn("Thermal image printing failed, printing normally", err);
    cleanup();
  }
  try {
    originalPrint();
  } finally {
    // Chrome blocks inside print(); other browsers fire afterprint later
    setTimeout(cleanup, 500);
  }
}

/** Straight to the receipt printer (desktop app). Throws with a readable message. */
async function printDirect(sheets: HTMLElement[], setup: Setup) {
  const snaps = sheets.map(snapshot).filter((s): s is Snapshot => !!s);
  const canvases: HTMLCanvasElement[] = [];
  for (const s of snaps) canvases.push(await renderCanvas(s, setup.dots ?? 576));
  const bytes = escposFromCanvases(canvases, !!setup.cut);
  const res = await fetch("/api/desktop/print-raw", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ printer: setup.printer, data: base64(bytes) }),
  });
  if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error || "The printer could not be reached");
}

/**
 * Print the page. Thermal slips on the page go straight to the receipt printer
 * (desktop app), or are converted to images for the Windows print dialog.
 * Returns when printing has been handed over.
 */
export async function printPage(originalPrint: () => void): Promise<void> {
  const sheets = Array.from(document.querySelectorAll<HTMLElement>(".thermal-sheet"));
  if (!sheets.length || busy) {
    originalPrint();
    return;
  }
  busy = true;
  try {
    const printers = await loadPrinters();
    if (!printers || !printers.length) return await printWithWindows(sheets, originalPrint);
    let setup = loadSetup();
    if (!setup || (setup.mode === "direct" && !printers.some((p) => p.name === setup!.printer))) {
      setup = await choose(printers, setup);
      if (!setup) return; // closed
      saveSetup(setup);
    }
    if (setup.mode === "windows") return await printWithWindows(sheets, originalPrint);
    const chosen = setup;
    const id = toast.loading(`Printing on ${chosen.printer}...`);
    try {
      await printDirect(sheets, chosen);
      toast.success(`Sent to ${chosen.printer}`, {
        id,
        duration: 4000,
        action: { label: "Change printer", onClick: () => resetReceiptPrinter() },
      });
    } catch (e) {
      toast.error(`Could not print: ${(e as Error).message}`, {
        id,
        duration: 12000,
        action: {
          label: "Choose printer",
          onClick: () => {
            resetReceiptPrinter();
            void printPage(originalPrint);
          },
        },
      });
    }
  } finally {
    busy = false;
  }
}
