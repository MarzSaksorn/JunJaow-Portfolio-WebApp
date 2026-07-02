"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/browser";

import { logActivity } from "@/lib/activity";
import { fileIcon, iconClass, formatFileSize } from "@/lib/file-icons";
import { compressImage, compressionLabel } from "@/lib/image-compression";
import type { CompressionResult } from "@/lib/image-compression";
import { convertToImage } from "@/lib/convert-to-image";
import { createDropHandlers } from "@/lib/drag-drop";
import DropOverlay from "@/app/components/drop-overlay";
import { TagInput } from "@/app/components/tag-input";
import { IssuerInput } from "@/app/components/issuer-input";

const years = ["2569", "2570", "2571", "2572"];
const categories = [
  "วิชาการ", "กีฬา", "ศิลปะ", "ภาวะผู้นำ",
  "บริการ", "การแข่งขัน", "อบรม", "อื่นๆ",
];

export default function NewCertificatePage() {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [compression, setCompression] = useState<CompressionResult | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [duplicates, setDuplicates] = useState<{ id: string; title: string }[]>([]);
  const [checkingDup, setCheckingDup] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  async function handleFile(f: File | null) {
    setFile(f);
    if (f && f.type.startsWith("image/")) {
      setCompressing(true);
      const result = await compressImage(f);
      setCompression(result);
      setCompressing(false);
    } else {
      setCompression(null);
    }
  }

  async function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    handleFile(e.target.files?.[0] || null);
  }

  const dh = (() => {
    const h = createDropHandlers((files) => {
      if (files.length > 0) handleFile(files[0]);
    });
    return {
      onDragOver: h.onDragOver,
      onDragEnter: (e: React.DragEvent) => { h.onDragEnter(); setDragOver(true); },
      onDragLeave: (e: React.DragEvent) => { h.onDragLeave(); setDragOver(false); },
      onDrop: (e: React.DragEvent) => { setDragOver(false); h.onDrop(e); },
    };
  })();

  const [form, setForm] = useState({
    title: "",
    issuer: "",
    description: "",
    academic_year: "",
    category: "",
    tags: "",
    issued_at: "",
  });

  useEffect(() => {
    if (!form.title || (!form.issuer && !form.academic_year)) {
      setDuplicates([]);
      return;
    }
    const t = setTimeout(async () => {
      setCheckingDup(true);
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      let q = supabase
        .from("certificates")
        .select("id, title")
        .eq("owner_id", user.id)
        .eq("title", form.title);
      if (form.issuer) q = q.eq("issuer", form.issuer);
      if (form.academic_year) q = q.eq("academic_year", form.academic_year);
      const { data } = await q;
      setDuplicates((data || []) as { id: string; title: string }[]);
      setCheckingDup(false);
    }, 500);
    return () => clearTimeout(t);
  }, [form.title, form.issuer, form.academic_year]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (!form.title) {
      setError("กรุณากรอกชื่อเรื่อง");
      setLoading(false);
      return;
    }

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      setError("คุณต้องเข้าสู่ระบบ");
      setLoading(false);
      return;
    }

    let fileUrl = "";
    let fileStoragePath = "";
    let fileName = "";
    let fileType = "";
    let fileSize = 0;

    if (file) {
      let uploadFile = compression?.file || file;
      const isDoc = uploadFile.type.includes("pdf") || uploadFile.name.toLowerCase().endsWith(".pdf");
      if (isDoc) {
        uploadFile = await convertToImage(uploadFile);
      }
      fileStoragePath = `${user.id}/${Date.now()}_${uploadFile.name}`;
      const { error: uploadError } = await supabase.storage
        .from("certificate-files")
        .upload(fileStoragePath, uploadFile);

      if (uploadError) {
        setError(uploadError.message);
        setLoading(false);
        return;
      }

      const { data: urlData } = supabase.storage
        .from("certificate-files")
        .getPublicUrl(fileStoragePath);

      fileUrl = urlData.publicUrl;
      fileName = uploadFile.name;
      fileType = uploadFile.type;
      fileSize = uploadFile.size;
    }

    const tags = form.tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const { error: insertError } = await supabase.from("certificates").insert({
      owner_id: user.id,
      title: form.title,
      issuer: form.issuer,
      description: form.description,
      academic_year: form.academic_year,
      category: form.category,
      tags,
      file_url: fileUrl,
      file_path: fileStoragePath,
      file_name: fileName,
      file_type: fileType,
      file_size: fileSize,
      issued_at: form.issued_at || null,
    });

    if (insertError) {
      setError(insertError.message);
      setLoading(false);
      return;
    }

    logActivity("cert_created", "certificate", undefined, {
      title: form.title,
    });

    router.push("/certificates");
  }

  return (
    <div ref={rootRef}>
      <DropOverlay onDrop={(files) => { if (files.length > 0) handleFile(files[0]); }} />
      <header className="ws-header">
        <div>
          <p className="ws-eyebrow">คลังประกาศนียบัตร</p>
          <h1>อัปโหลดประกาศนียบัตรใหม่</h1>
        </div>
      </header>

      <div className="ws-body">
        <form className="form-card" onSubmit={handleSubmit}>
          {error && <p className="form-error">{error}</p>}
          {duplicates.length > 0 && (
            <p className="form-warning">
              พบประกาศนียบัตรที่ใกล้เคียงกัน {duplicates.length} รายการ{duplicates.map((d) => ` "${d.title}"`).join(", ")} — หากต้องการอัปโหลดซ้ำสามารถดำเนินการต่อได้
            </p>
          )}

          <div className="form-grid">
            <div className="form-col">
              <div className="form-field">
                <label>ชื่อเรื่อง *</label>
                <input
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  placeholder="ชื่อประกาศนียบัตร"
                  required
                />
              </div>

              <div className="form-field">
                <label>ผู้ออก</label>
                <IssuerInput
                  value={form.issuer}
                  onChange={(val) => setForm((f) => ({ ...f, issuer: val }))}
                />
              </div>

              <div className="form-field">
                <label>คำอธิบาย</label>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="เพื่ออะไร?"
                  rows={3}
                />
              </div>

              <div className="form-field">
                <label>วันที่ออก</label>
                <input
                  type="date"
                  name="issued_at"
                  value={form.issued_at}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="form-col">
              <div className="form-field">
                <label>ปีการศึกษา</label>
                <select name="academic_year" value={form.academic_year} onChange={handleChange}>
                  <option value="">เลือกปี</option>
                  {years.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>หมวดหมู่</label>
                <select name="category" value={form.category} onChange={handleChange}>
                  <option value="">เลือกหมวดหมู่</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label>แท็ก</label>
                <TagInput
                  value={form.tags}
                  onChange={(val) => setForm({ ...form, tags: val })}
                  placeholder="วิทยาศาสตร์, การแข่งขัน"
                />
              </div>

              <div className="form-field">
                <label>ไฟล์ (รูปภาพหรือเอกสาร)</label>
                <div
                  className={`file-drop${dragOver ? " drag-over" : ""}`}
                  {...dh}
                >
                  <input
                    type="file"
                    accept="image/*,.pdf,.doc,.docx"
                    onChange={handleFileInput}
                  />
                  {file ? (
                    <p className="file-preview-selected">
                      <span className={`file-preview-icon ${iconClass(file.type || "")}`}>
                        {fileIcon(file.type || file.name)}
                      </span>
                      <span className="file-preview-text">
                        <strong>{file.name}</strong><br />
                        <small>
                          {compressing ? "กำลังบีบอัด..." : compression ? compressionLabel(compression) : formatFileSize(file.size)}
                        </small>
                      </span>
                    </p>
                  ) : (
                    <p>ลากไฟล์มาวางหรือคลิกเพื่อเลือก</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => router.back()}>
              ยกเลิก
            </button>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? "กำลังอัปโหลด..." : "บันทึกประกาศนียบัตร"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
