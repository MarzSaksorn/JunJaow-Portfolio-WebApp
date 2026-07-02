export async function convertToImage(file: File): Promise<File> {
  const isPdf = file.type.includes("pdf") || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) return file;

  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch("/api/certificates/convert-file", { method: "POST", body: formData });
  if (!res.ok) throw new Error("การแปลงไฟล์ล้มเหลว");

  const blob = await res.blob();
  const pngName = file.name.replace(/\.\w+$/i, "") + ".png";
  const pngFile = new File([blob], pngName, { type: "image/png" });
  return pngFile;
}
