# Bulk Edit Certificates Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a batch "edit details" action to the certificate list that lets users change issuer, academic_year, category, tags, and issued_at across selected certificates (everything except title).

**Architecture:** Single-file change to `certificate-list.tsx`. Reuses the existing batch bar pattern (select → action bar → modal). The edit modal has a checkbox per field so users only update what they intend to.

**Tech Stack:** Next.js, Supabase, Phosphor icons

---

### Task 1: Add batch edit state, button, handler, and modal

**Files:**
- Modify: `app\(dashboard)\certificates\certificate-list.tsx` (add state, button, handler, modal)

**Interfaces:**
- Consumes: existing `selectedIds`, `setBatchAction`, `batchAction` state, `certificates` array, Supabase client
- Produces: `batchEditFields` state object, `executeBatchEdit` handler, modal UI

- [ ] **Step 1: Add batch edit state**

Add this state alongside existing `batchYear` / `batchTags`:

```tsx
const [batchEditFields, setBatchEditFields] = useState({
  issuer: false,
  academic_year: false,
  category: false,
  tags: false,
  issued_at: false,
});
const [batchEditValues, setBatchEditValues] = useState({
  issuer: "",
  academic_year: "",
  category: "",
  tags: "",
  issued_at: "",
});
```

- [ ] **Step 2: Add "edit details" button to the batch bar**

Insert a new button between the "add tags" and "change year" buttons in the batch bar:

```tsx
<button className="btn btn-sm btn-secondary" onClick={() => setBatchAction("edit")}>
  <PencilLine weight="duotone" size={14} /> แก้ไขรายละเอียด
</button>
```

Make sure `PencilLine` is already imported at the top (check the existing import from `@phosphor-icons/react`). If not, add it.

- [ ] **Step 3: Add the `executeBatchEdit` handler**

Add this function near the other `executeBatch*` functions:

```tsx
async function executeBatchEdit() {
  const supabase = createClient();
  const ids = Array.from(selectedIds);
  const updateData: Record<string, any> = {};

  if (batchEditFields.issuer) updateData.issuer = batchEditValues.issuer || null;
  if (batchEditFields.academic_year) updateData.academic_year = batchEditValues.academic_year || null;
  if (batchEditFields.category) updateData.category = batchEditValues.category || null;
  if (batchEditFields.tags) {
    updateData.tags = batchEditValues.tags.split(",").map((t: string) => t.trim()).filter(Boolean);
  }
  if (batchEditFields.issued_at) updateData.issued_at = batchEditValues.issued_at || null;

  if (Object.keys(updateData).length === 0) return;

  await supabase.from("certificates").update(updateData).in("id", ids);
  setSelectedIds(new Set());
  setBatchAction(null);
  setBatchEditFields({ issuer: false, academic_year: false, category: false, tags: false, issued_at: false });
  setBatchEditValues({ issuer: "", academic_year: "", category: "", tags: "", issued_at: "" });
  load();
}
```

- [ ] **Step 4: Add the modal rendering**

After the tags ConfirmDialog, add a modal for the edit form. Use the same modal-overlay/modal-card structure as ConfirmDialog but wider:

```tsx
{batchAction === "edit" && (
  <div className="modal-overlay" onClick={() => setBatchAction(null)} role="dialog" aria-modal="true">
    <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
      <div className="modal-header">
        <h3>แก้ไข {selectedIds.size} รายการ</h3>
        <button className="modal-close" onClick={() => setBatchAction(null)} aria-label="ปิด">
          <X weight="duotone" size={18} />
        </button>
      </div>
      <div className="bulk-edit-form">
        {/* issuer */}
        <label className="bulk-edit-row">
          <input type="checkbox" checked={batchEditFields.issuer}
            onChange={(e) => setBatchEditFields((prev) => ({ ...prev, issuer: e.target.checked }))} />
          <span className="bulk-edit-label">ผู้ออก</span>
          <input className="bulk-edit-input" value={batchEditValues.issuer}
            onChange={(e) => setBatchEditValues((prev) => ({ ...prev, issuer: e.target.value }))}
            placeholder="ไม่เปลี่ยนแปลง" />
        </label>

        {/* academic_year */}
        <label className="bulk-edit-row">
          <input type="checkbox" checked={batchEditFields.academic_year}
            onChange={(e) => setBatchEditFields((prev) => ({ ...prev, academic_year: e.target.checked }))} />
          <span className="bulk-edit-label">ปีการศึกษา</span>
          <select className="bulk-edit-input" value={batchEditValues.academic_year}
            onChange={(e) => setBatchEditValues((prev) => ({ ...prev, academic_year: e.target.value }))}>
            <option value="">ไม่เปลี่ยนแปลง</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>

        {/* category */}
        <label className="bulk-edit-row">
          <input type="checkbox" checked={batchEditFields.category}
            onChange={(e) => setBatchEditFields((prev) => ({ ...prev, category: e.target.checked }))} />
          <span className="bulk-edit-label">หมวดหมู่</span>
          <select className="bulk-edit-input" value={batchEditValues.category}
            onChange={(e) => setBatchEditValues((prev) => ({ ...prev, category: e.target.value }))}>
            <option value="">ไม่เปลี่ยนแปลง</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>

        {/* tags */}
        <label className="bulk-edit-row">
          <input type="checkbox" checked={batchEditFields.tags}
            onChange={(e) => setBatchEditFields((prev) => ({ ...prev, tags: e.target.checked }))} />
          <span className="bulk-edit-label">แท็ก</span>
          <div className="bulk-edit-input">
            <TagInput value={batchEditValues.tags}
              onChange={(val) => setBatchEditValues((prev) => ({ ...prev, tags: val }))}
              placeholder="แทนที่แท็กที่มีอยู่" />
          </div>
        </label>

        {/* issued_at */}
        <label className="bulk-edit-row">
          <input type="checkbox" checked={batchEditFields.issued_at}
            onChange={(e) => setBatchEditFields((prev) => ({ ...prev, issued_at: e.target.checked }))} />
          <span className="bulk-edit-label">วันที่ออก</span>
          <input type="date" className="bulk-edit-input" value={batchEditValues.issued_at}
            onChange={(e) => setBatchEditValues((prev) => ({ ...prev, issued_at: e.target.value }))} />
        </label>
      </div>
      <div className="modal-actions">
        <button className="btn btn-secondary" onClick={() => setBatchAction(null)}>ยกเลิก</button>
        <button className="btn btn-primary" onClick={executeBatchEdit}
          disabled={!Object.values(batchEditFields).some(Boolean)}>
          <Check weight="duotone" /> บันทึก
        </button>
      </div>
    </div>
  </div>
)}
```

The confirm button is disabled if no field checkbox is checked.

- [ ] **Step 5: Add CSS styles for the form**

Open `app/styles.css` and find the bulk-related styles (around line 3545). Add:

```css
.bulk-edit-form {
  padding: 16px 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.bulk-edit-row {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}
.bulk-edit-row input[type="checkbox"] {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}
.bulk-edit-label {
  width: 80px;
  flex-shrink: 0;
  font-size: 0.875rem;
  color: var(--ink-muted);
}
.bulk-edit-input {
  flex: 1;
  min-width: 0;
}
```

Locate the CSS file first to verify the path.

- [ ] **Step 6: Build and verify**

Run: `npm run build`
Expected: Compiles without errors, thumbnail route not present in route listing.

- [ ] **Step 7: Quick smoke test**

Dev server: `npm run dev`
Navigate to certificates page, select a few items, verify the "edit details" button appears in the batch bar, opens the modal, checkboxes toggle, confirm button enables/disables correctly.
