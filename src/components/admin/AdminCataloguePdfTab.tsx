import React, { useState } from 'react';
import {
  FileText,
  Upload,
  Plus,
  Edit,
  Trash2,
  Eye,
  Download,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Camera,
  X,
  History,
  RotateCcw,
  Archive,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { CataloguePdfItem, CatalogueVersionRecord, UserRole } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { ImageUploadCropModal } from '../common/ImageUploadCropModal';

const ROLE_OPTIONS: Array<{ role: UserRole; label: string }> = [
  { role: 'RETAILER', label: 'Shopkeeper' },
  { role: 'SALESMAN', label: 'Salesman' },
  { role: 'BILLER', label: 'Biller' },
  { role: 'PACKER', label: 'Packer' },
  { role: 'DELIVERY_BOY', label: 'Delivery Boy' },
];

export const AdminCataloguePdfTab: React.FC<{ isDesignPortal?: boolean }> = ({ isDesignPortal = false }) => {
  const {
    currentUser,
    cataloguePdfs,
    createCataloguePdf,
    updateCataloguePdf,
    reviewCataloguePdf,
    restoreCatalogueVersion,
    deleteCataloguePdf,
  } = useApp();

  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN';
  const isAuthorizedBiller = currentUser?.role === 'BILLER' && currentUser.billerPermissions?.manageCatalogues !== false;
  const isDirectPublisher = isAdmin || isAuthorizedBiller || Boolean(currentUser?.designPermissions?.publishContent);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<CataloguePdfItem | null>(null);
  const [previewCat, setPreviewCat] = useState<CataloguePdfItem | null>(null);
  const [coverModalOpen, setCoverModalOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [versionModalCat, setVersionModalCat] = useState<CataloguePdfItem | null>(null);
  const [versionsList, setVersionsList] = useState<CatalogueVersionRecord[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [restoringVerId, setRestoringVerId] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'General Catalog',
    brand: 'Monika Industries',
    coverImageUrl: '',
    pdfDataUrl: '',
    fileName: '',
    displayOrder: 1,
    isActive: true,
    isPublished: isDirectPublisher,
    submitForApproval: !isDirectPublisher,
    accessLevel: 'PUBLIC' as CataloguePdfItem['accessLevel'],
    allowedRoles: ['RETAILER', 'SALESMAN'] as UserRole[],
    startDate: '',
    endDate: '',
    versionNote: '',
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      description: '',
      category: 'General Catalog',
      brand: 'Monika Industries',
      coverImageUrl: '',
      pdfDataUrl: '',
      fileName: '',
      displayOrder: cataloguePdfs.length + 1,
      isActive: true,
      isPublished: isDirectPublisher,
      submitForApproval: !isDirectPublisher,
      accessLevel: 'PUBLIC',
      allowedRoles: ['RETAILER', 'SALESMAN'],
      startDate: '',
      endDate: '',
      versionNote: '',
    });
    setShowModal(true);
  };

  const openEdit = (c: CataloguePdfItem) => {
    setEditing(c);
    setForm({
      title: c.title,
      description: c.description || '',
      category: c.category || 'General Catalog',
      brand: c.brand || 'Monika Industries',
      coverImageUrl: c.coverImageUrl || '',
      pdfDataUrl: '',
      fileName: c.fileName || c.filename || 'catalogue.pdf',
      displayOrder: c.displayOrder,
      isActive: c.isActive,
      isPublished: c.isPublished,
      submitForApproval: !isDirectPublisher,
      accessLevel: c.accessLevel,
      allowedRoles: c.allowedRoles || ['RETAILER'],
      startDate: c.startDate || '',
      endDate: c.endDate || '',
      versionNote: '',
    });
    setShowModal(true);
  };

  const openVersionHistory = async (cat: CataloguePdfItem) => {
    setVersionModalCat(cat);
    setVersionsLoading(true);
    try {
      const token = localStorage.getItem('vyapar_token');
      const resp = await fetch(`/api/catalogues/${encodeURIComponent(cat.id)}/versions`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (resp.ok) {
        const data = await resp.json();
        setVersionsList(Array.isArray(data.versions) ? data.versions : []);
      } else {
        setVersionsList(cat.versions || []);
      }
    } catch {
      setVersionsList(cat.versions || []);
    } finally {
      setVersionsLoading(false);
    }
  };

  const handleRestoreVersion = async (catId: string, versionId: string) => {
    setRestoringVerId(versionId);
    const res = await restoreCatalogueVersion(catId, versionId);
    setRestoringVerId(null);
    if (res.success) {
      setStatusMsg({ type: 'ok', text: 'Selected catalogue version restored successfully.' });
      if (versionModalCat) await openVersionHistory(versionModalCat);
    } else {
      setStatusMsg({ type: 'err', text: res.error || 'Failed to restore version' });
    }
  };

  const handlePdfSelect = (file?: File) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setStatusMsg({ type: 'err', text: 'केवल वैध .PDF फ़ाइल ही अपलोड की जा सकती है।' });
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setStatusMsg({ type: 'err', text: 'PDF फ़ाइल अधिकतम 20 MB तक हो सकती है।' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((p) => ({ ...p, pdfDataUrl: reader.result as string, fileName: file.name }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing && !form.pdfDataUrl) {
      setStatusMsg({ type: 'err', text: 'कृपया PDF फ़ाइल चुनें।' });
      return;
    }
    setSaving(true);
    const res = editing
      ? await updateCataloguePdf(editing.id, {
          title: form.title.trim(),
          description: form.description.trim() || undefined,
          category: form.category.trim() || undefined,
          brand: form.brand.trim() || undefined,
          coverImageUrl: form.coverImageUrl || undefined,
          ...(form.pdfDataUrl ? { pdfDataUrl: form.pdfDataUrl, fileName: form.fileName } : {}),
          displayOrder: form.displayOrder,
          isActive: form.isActive,
          isPublished: isDirectPublisher ? form.isPublished : false,
          submitForApproval: !isDirectPublisher ? form.submitForApproval : undefined,
          accessLevel: form.accessLevel,
          allowedRoles: form.allowedRoles,
          startDate: form.startDate || undefined,
          endDate: form.endDate || undefined,
          versionNote: form.versionNote.trim() || undefined,
        } as Partial<CataloguePdfItem> & { pdfDataUrl?: string; submitForApproval?: boolean; versionNote?: string })
      : await createCataloguePdf({
          title: form.title.trim(),
          description: form.description.trim() || undefined,
          category: form.category.trim() || undefined,
          brand: form.brand.trim() || undefined,
          coverImageUrl: form.coverImageUrl || undefined,
          pdfDataUrl: form.pdfDataUrl,
          fileName: form.fileName || `${form.title.trim()}.pdf`,
          displayOrder: form.displayOrder,
          isActive: form.isActive,
          isPublished: isDirectPublisher ? form.isPublished : false,
          submitForApproval: !isDirectPublisher,
          accessLevel: form.accessLevel,
          allowedRoles: form.allowedRoles,
          startDate: form.startDate || undefined,
          endDate: form.endDate || undefined,
        });
    setSaving(false);
    if (res.success) {
      setStatusMsg({
        type: 'ok',
        text: isDirectPublisher ? `Catalogue PDF "${form.title}" saved.` : `Catalogue PDF "${form.title}" submitted for Admin approval.`,
      });
      setShowModal(false);
    } else {
      setStatusMsg({ type: 'err', text: res.error || 'Failed to save catalogue PDF' });
    }
  };

  const triggerDownload = (c: CataloguePdfItem) => {
    const link = document.createElement('a');
    link.href = `/api/catalogues/${encodeURIComponent(c.id)}/file`;
    link.download = c.fileName || `${c.title}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="mi-card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--erp-border)] pb-4">
        <div>
          <h3 className="font-bold text-base flex items-center gap-2 text-[var(--erp-text)]">
            <FileText className="w-5 h-5 text-[#13A89E]" />
            <span>Website & App Download Catalogue PDF Manager</span>
          </h3>
          <p className="text-xs text-[var(--erp-muted)] mt-0.5">
            {isDesignPortal
              ? 'कैटलॉग PDF अपलोड करें व Admin स्वीकृति हेतु भेजें। स्वीकृत होने पर होमपेज पर लाइव डाउनलोड बटन दिखेगा।'
              : 'पब्लिक वेबसाइट विज़िटर, लॉगिन दुकानदार या चुने हुए रोल्स के लिए PDF कैटलॉग अपलोड, स्वीकृत व प्रकाशित करें।'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived((s) => !s)}
            className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              showArchived
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                : 'bg-[var(--erp-surface-2)] border-[var(--erp-border)] text-[var(--erp-text)]'
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            <span>{showArchived ? 'Hide Archived' : `Archived (${cataloguePdfs.filter((c) => c.isArchived).length})`}</span>
          </button>
          <button type="button" onClick={openCreate} className="mi-btn-primary min-h-[40px] px-4 py-2 text-xs inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Upload New Catalogue PDF
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {statusMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            {statusMsg.text}
          </span>
          <button type="button" onClick={() => setStatusMsg(null)} className="cursor-pointer"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {cataloguePdfs
          .filter((c) => (showArchived ? true : !c.isArchived))
          .map((c) => (
          <div key={c.id} className={`rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-4 flex gap-3.5 text-xs ${c.isArchived ? 'opacity-75' : ''}`}>
            <SafeImage
              src={c.coverImageUrl}
              alt={c.title}
              fallbackText="PDF"
              className="w-16 h-20 rounded-lg object-cover border border-[var(--erp-border)] bg-[var(--erp-surface)] shrink-0"
            />
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="font-bold text-sm text-[var(--erp-text)] truncate">{c.title}</div>
                <span
                  className={`text-[10px] font-bold shrink-0 ${
                    c.isArchived
                      ? 'text-[var(--erp-muted)]'
                      : c.isPublished
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : c.approvalStatus === 'REJECTED'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {c.isArchived ? 'ARCHIVED' : `${c.isPublished ? 'PUBLISHED' : c.approvalStatus} · v${c.versionNumber || 1}`}
                </span>
              </div>
              <div className="text-[11px] text-[var(--erp-muted)]">
                {c.category} · {c.brand} · Access: <strong className="text-[var(--erp-text)]">{c.accessLevel}</strong> · Downloads: <strong className="font-mono text-[var(--erp-text)]">{c.downloadCount}</strong>
              </div>
              {c.description && <p className="text-[11px] text-[var(--erp-muted)] line-clamp-2">{c.description}</p>}

              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPreviewCat(c)}
                  className="px-2.5 py-1 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-text)] font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  <Eye className="w-3 h-3" /> Preview
                </button>
                <button
                  type="button"
                  onClick={() => triggerDownload(c)}
                  className="px-2.5 py-1 rounded-lg bg-[#13A89E]/15 text-[#0F8C84] dark:text-[#7EE6DE] font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> Download
                </button>
                <button
                  type="button"
                  onClick={() => void openVersionHistory(c)}
                  className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  <History className="w-3 h-3" /> Versions ({c.versionNumber || 1})
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(c)}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  <Edit className="w-3 h-3" /> Edit / Replace
                </button>
                {(isAdmin || isAuthorizedBiller) && !c.isPublished && !c.isArchived && (
                  <button
                    type="button"
                    onClick={() => reviewCataloguePdf(c.id, 'APPROVE_PUBLISH')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3 h-3" /> Approve &amp; Publish
                  </button>
                )}
                {(isAdmin || isAuthorizedBiller) && c.isPublished && (
                  <button
                    type="button"
                    onClick={() => reviewCataloguePdf(c.id, 'UNPUBLISH')}
                    className="px-2.5 py-1 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-text)] font-semibold cursor-pointer"
                  >
                    Unpublish
                  </button>
                )}
                {isAdmin && c.isArchived && (
                  <button
                    type="button"
                    onClick={() => updateCataloguePdf(c.id, { isArchived: false, isActive: true })}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Unarchive
                  </button>
                )}
                {isAdmin && !c.isArchived && (
                  <button
                    type="button"
                    onClick={() => deleteCataloguePdf(c.id)}
                    title="Archive Catalogue (preserves version history)"
                    className="px-2 py-1 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 cursor-pointer inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> Archive
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        {cataloguePdfs.filter((c) => (showArchived ? true : !c.isArchived)).length === 0 && (
          <div className="col-span-2 text-center py-10 text-xs text-[var(--erp-muted)] border border-dashed border-[var(--erp-border)] rounded-xl">
            कोई कैटलॉग PDF उपलब्ध नहीं है।
          </div>
        )}
      </div>

      {/* Upload / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-[var(--erp-surface)] rounded-2xl shadow-2xl border border-[var(--erp-border)] overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 bg-[#142B3B] text-white">
              <h3 className="font-bold text-sm text-white">{editing ? 'Edit Catalogue PDF' : 'Upload New Catalogue PDF'}</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Catalogue Title *</label>
                <input type="text" required value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} placeholder="Monika Industries Complete FMCG Catalog 2026" className="mi-input w-full" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Category</label>
                  <input type="text" value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))} className="mi-input w-full" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Brand</label>
                  <input type="text" value={form.brand} onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))} className="mi-input w-full" />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Description</label>
                <textarea rows={2} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className="mi-input w-full" />
              </div>
              <div className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
                <label className="block font-semibold">PDF File (.pdf, max 20 MB) {editing ? '(Optional Replace)' : '*'}</label>
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#13A89E] text-white font-semibold cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{form.fileName ? `Selected: ${form.fileName}` : 'Choose PDF File'}</span>
                  <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => handlePdfSelect(e.target.files?.[0])} />
                </label>
                <div className="flex items-center gap-2 pt-1">
                  <button type="button" onClick={() => setCoverModalOpen(true)} className="mi-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1">
                    <Camera className="w-3.5 h-3.5" /> {form.coverImageUrl ? 'Change Cover Image' : 'Upload Cover Thumbnail'}
                  </button>
                  {form.coverImageUrl && <span className="text-[11px] text-emerald-600 font-semibold">Cover ready</span>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Access Rule</label>
                  <select value={form.accessLevel} onChange={(e) => setForm((p) => ({ ...p, accessLevel: e.target.value as CataloguePdfItem['accessLevel'] }))} className="mi-input w-full">
                    <option value="PUBLIC">Public (Website Visitors + All)</option>
                    <option value="LOGIN_REQUIRED">Logged-in Users Only</option>
                    <option value="SELECTED_ROLES">Selected Roles Only</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Display Order</label>
                  <input type="number" min={1} value={form.displayOrder} onChange={(e) => setForm((p) => ({ ...p, displayOrder: Number(e.target.value) || 1 }))} className="mi-input w-full font-mono" />
                </div>
              </div>

              {form.accessLevel === 'SELECTED_ROLES' && (
                <div className="flex flex-wrap gap-2 p-2.5 rounded-lg border border-[var(--erp-border)]">
                  {ROLE_OPTIONS.map((r) => (
                    <label key={r.role} className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.allowedRoles.includes(r.role)}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            allowedRoles: e.target.checked
                              ? [...p.allowedRoles, r.role]
                              : p.allowedRoles.filter((x) => x !== r.role),
                          }))
                        }
                      />
                      <span>{r.label}</span>
                    </label>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Start Date (Optional)</label>
                  <input type="date" value={form.startDate} onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))} className="mi-input w-full" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Expiry Date (Optional)</label>
                  <input type="date" value={form.endDate} onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))} className="mi-input w-full" />
                </div>
              </div>

              {editing && (
                <div>
                  <label className="block font-semibold mb-1">Version Change Note (Optional)</label>
                  <input
                    type="text"
                    value={form.versionNote}
                    onChange={(e) => setForm((p) => ({ ...p, versionNote: e.target.value }))}
                    placeholder="e.g. Updated May 2026 product range"
                    className="mi-input w-full"
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))} />
                  <span>Active</span>
                </label>
                {isDirectPublisher ? (
                  <label className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))} />
                    <span>Publish Immediately</span>
                  </label>
                ) : (
                  <label className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input type="checkbox" checked={form.submitForApproval} onChange={(e) => setForm((p) => ({ ...p, submitForApproval: e.target.checked }))} />
                    <span>Submit for Admin Approval</span>
                  </label>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setShowModal(false)} className="mi-btn-outline px-4 py-2 text-xs">Cancel</button>
                <button type="submit" disabled={saving} className="mi-btn-primary px-5 py-2 text-xs">
                  {saving ? 'Saving...' : isDirectPublisher ? 'Save Catalogue' : 'Upload & Submit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Version History & Restore Modal */}
      {versionModalCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-[var(--erp-surface)] rounded-2xl shadow-2xl border border-[var(--erp-border)] overflow-hidden max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#142B3B] text-white">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#13A89E]" />
                <h3 className="font-bold text-sm">Catalogue Version History · {versionModalCat.title}</h3>
              </div>
              <button type="button" onClick={() => setVersionModalCat(null)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5 text-xs">
              {versionsLoading ? (
                <p className="py-8 text-center text-[var(--erp-muted)]">Loading version history...</p>
              ) : versionsList.length === 0 ? (
                <p className="py-8 text-center text-[var(--erp-muted)]">No historical versions recorded yet.</p>
              ) : (
                versionsList.map((v) => (
                  <div key={v.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-[var(--erp-text)]">v{v.versionNumber}</span>
                        <span className="px-2 py-0.5 rounded bg-[#13A89E]/15 text-[#0F8C84] dark:text-[#7EE6DE] text-[10px] font-bold">{v.action}</span>
                        <span className="text-[11px] font-semibold text-[var(--erp-text)]">{v.fileName}</span>
                      </div>
                      <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
                        {v.savedByName} · {new Date(v.savedAt).toLocaleString('en-IN')} · {Math.max(1, Math.round((v.fileSizeBytes || 0) / 1024))} KB
                      </p>
                      {v.note && <p className="text-[11px] text-[var(--erp-text)] mt-0.5">{v.note}</p>}
                    </div>
                    <button
                      type="button"
                      disabled={restoringVerId === v.id}
                      onClick={() => void handleRestoreVersion(versionModalCat.id, v.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#142B3B] dark:bg-[#13A89E] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{restoringVerId === v.id ? 'Restoring...' : 'Restore This Version'}</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Inline PDF Preview Modal */}
      {previewCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/80 p-4">
          <div className="bg-[var(--erp-surface)] rounded-2xl w-full max-w-4xl h-[86vh] flex flex-col overflow-hidden border border-[var(--erp-border)]">
            <div className="flex items-center justify-between px-4 py-3 bg-[#142B3B] text-white text-xs font-bold">
              <span>{previewCat.title} ({previewCat.fileName})</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => triggerDownload(previewCat)} className="px-2.5 py-1 rounded bg-[#13A89E] text-white cursor-pointer">
                  Download PDF
                </button>
                <button type="button" onClick={() => setPreviewCat(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
            </div>
            <iframe
              title={previewCat.title}
              src={`/api/catalogues/${encodeURIComponent(previewCat.id)}/file?preview=1`}
              className="w-full flex-1 border-0 bg-[var(--erp-surface)]"
            />
          </div>
        </div>
      )}

      {coverModalOpen && (
        <ImageUploadCropModal
          isOpen={true}
          onClose={() => setCoverModalOpen(false)}
          category="CATALOGUE_COVER"
          title="Upload Catalogue Cover Image"
          defaultAspect="4:3"
          onUploaded={(url) => setForm((p) => ({ ...p, coverImageUrl: url }))}
        />
      )}
    </div>
  );
};
