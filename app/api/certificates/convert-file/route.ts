import { NextRequest, NextResponse } from "next/server";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const workerReady = import("pdfjs-dist/legacy/build/pdf.worker.mjs").then(
  (mod) => { (globalThis as any).pdfjsWorker = mod; }
);

function loadCanvas() {
  return { createCanvas: eval('require("@napi-rs/canvas")').createCanvas };
}

export async function POST(req: NextRequest) {
  await workerReady;

  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "no file" }, { status: 400 });
  }

  const isPdf = file.type.includes("pdf") || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) {
    const buffer = Buffer.from(await file.arrayBuffer());
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": file.type,
        "X-File-Name": encodeURIComponent(file.name),
      },
    });
  }

  try {
    const buffer = await file.arrayBuffer();
    const pdf = await getDocument({ data: buffer, useSystemFonts: true }).promise;
    const page = await pdf.getPage(1);

    const viewport = page.getViewport({ scale: 1.0 });
    const { createCanvas } = loadCanvas();
    const canvas = createCanvas(viewport.width, viewport.height);
    const ctx = canvas.getContext("2d")!;

    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, viewport.width, viewport.height);

    await page.render({ canvas: canvas as any, viewport }).promise;
    pdf.cleanup();

    const jpgBuffer = await canvas.encode("jpeg", 85);
    const jpgName = file.name.replace(/\.\w+$/i, "") + ".jpg";

    return new NextResponse(jpgBuffer, {
      headers: {
        "Content-Type": "image/jpeg",
        "X-File-Name": encodeURIComponent(jpgName),
      },
    });
  } catch (err) {
    console.error("PDF conversion failed:", err);
    return NextResponse.json({ error: "conversion failed" }, { status: 500 });
  }
}
