"use client";

// Thermal printing as an image.
//
// Many 80 mm thermal printer drivers on Windows garble text that the browser
// sends as fonts: random lines come out as rows of symbols. To avoid that,
// every thermal slip (.thermal-sheet) is turned into a pure black and white
// picture right before printing, so the driver only receives an image.
// If anything goes wrong, the page simply prints the normal way.

// The picture is made at the printer's own resolution: an 80 mm printer has 576
// dots across (72 mm printable at 203 dpi). Then the driver sends it as it is, with
// no resizing: less data, sharper text, and far less chance of a garbled band
// (a block of random symbols in the middle of the slip).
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

async function render(s: Snapshot): Promise<string> {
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
  const scale = PRINTER_DOTS / s.width;
  canvas.width = PRINTER_DOTS;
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
  return canvas.toDataURL("image/png");
}

function cleanup() {
  document.querySelectorAll(".thermal-raster").forEach((el) => el.remove());
  document.querySelectorAll(".thermal-sheet.is-rasterized").forEach((el) => el.classList.remove("is-rasterized"));
}

let busy = false;

/**
 * Print the page. Thermal slips on the page are converted to images first.
 * Returns when the print dialog has closed.
 */
export async function printPage(originalPrint: () => void): Promise<void> {
  const sheets = Array.from(document.querySelectorAll<HTMLElement>(".thermal-sheet"));
  if (!sheets.length || busy) {
    originalPrint();
    return;
  }
  busy = true;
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
    busy = false;
  }
}
