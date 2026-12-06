import React, { useMemo, useState } from 'react';
import {
  X,
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  History,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  BULK_IMPORT_SCHEMAS,
  autoMapColumns,
  downloadTemplateWorkbook,
  exportImportErrorsToExcel,
  parseSpreadsheetFile,
  type BulkImportEntityType,
} from '../../utils/excelImportExport';

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  entityType: BulkImportEntityType;
  title?: string;
}

export const BulkImportModal: React.FC<BulkImportModalProps> = ({
  isOpen,
  onClose,
  entityType,
  title,
}) => {
  const {
    importHistoryLogs,
    bulkImportVillages,
    bulkImportShops,
    bulkImportProducts,
    villages,
    retailers,
    products,
  } = useApp();

  const [subTab, setSubTab] = useState<'IMPORT' | 'HISTORY'>('IMPORT');
  const [filename, setFilename] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [columnMap, setColumnMap] = useState<Record<string, string>>({});
  const [updateExisting, setUpdateExisting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [parseError, setParseError] = useState('');
  const [importResult, setImportResult] = useState<{
    created: number;
    updated: number;
    skipped: number;
    failed: number;
    errors: Array<{ row: number; identifier?: string; error: string }>;
  } | null>(null);

  const schema = BULK_IMPORT_SCHEMAS[entityType];

  const mappedPreview = useMemo(() => {
    const existingVillageNames = new Set(
      villages.filter((v) => v.isActive !== false).map((v) => v.name.toLowerCase())
    );
    const existingVillageCodes = new Set(
      villages.filter((v) => v.isActive !== false && v.villageCode).map((v) => v.villageCode!.toLowerCase())
    );
    const existingPhones = new Set(
      retailers.map((r) => r.phone.replace(/\D/g, '').slice(-10))
    );
    const existingSkus = new Set(
      products.filter((p) => p.productCode).map((p) => p.productCode!.toLowerCase())
    );

    return rawRows.map((raw, idx) => {
      const obj: Record<string, string> = {};
      schema.forEach((field) => {
        const srcCol = columnMap[field.key];
        obj[field.key] = srcCol ? String(raw[srcCol] ?? '').trim() : '';
      });

      const warnings: string[] = [];
      let isDuplicate = false;

      schema.forEach((field) => {
        if (field.required && !obj[field.key]) {
          warnings.push(`Missing ${field.label}`);
        }
      });

      if (entityType === 'VILLAGES') {
        if (obj.pincode && !/^\d{6}$/.test(obj.pincode.replace(/\D/g, ''))) {
          warnings.push('Invalid 6-digit PIN');
        }
        if (obj.name && existingVillageNames.has(obj.name.toLowerCase())) {
          isDuplicate = true;
        }
      } else if (entityType === 'SHOPS') {
        const phoneClean = (obj.phone || '').replace(/\D/g, '').slice(-10);
        if (phoneClean.length < 10) warnings.push('Invalid 10-digit Mobile');
        if (phoneClean && existingPhones.has(phoneClean)) isDuplicate = true;
        const vilMatch =
          (obj.village && existingVillageNames.has(obj.village.toLowerCase())) ||
          (obj.villageCode && existingVillageCodes.has(obj.villageCode.toLowerCase()));
        if (!vilMatch) warnings.push('Village not in Master');
        const obVal = Number(obj.openingBalance || 0);
        if (obVal > 0 && !['DEBIT', 'CREDIT'].includes((obj.openingBalanceType || '').toUpperCase())) {
          warnings.push('OB Type (DEBIT/CREDIT) missing');
        }
      } else if (entityType === 'PRODUCTS') {
        if (obj.productCode && existingSkus.has(obj.productCode.toLowerCase())) {
          isDuplicate = true;
        }
        if (obj.imageUrl && !/^(\/api\/media\/|\/assets\/|https?:\/\/)/i.test(obj.imageUrl)) {
          warnings.push('Invalid Image URL');
        }
      }

      return { rowNum: idx + 1, data: obj, warnings, isDuplicate };
    });
  }, [rawRows, columnMap, schema, entityType, villages, retailers, products]);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError('');
    setImportResult(null);
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.rows.length === 0) {
        setParseError('Selected sheet has no data rows.');
        return;
      }
      setFilename(file.name);
      setHeaders(parsed.headers);
      setRawRows(parsed.rows);
      setColumnMap(autoMapColumns(entityType, parsed.headers));
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Unable to read spreadsheet.');
    }
  };

  const handleExecuteImport = async () => {
    if (mappedPreview.length === 0) return;
    setBusy(true);
    setParseError('');
    try {
      const payloadRows = mappedPreview.map((r) => {
        const cleanObj: Record<string, unknown> = { ...r.data };
        if (entityType === 'PRODUCTS') {
          if (cleanObj.sellingRate !== '') cleanObj.sellingRate = Number(cleanObj.sellingRate || 0);
          if (cleanObj.mrp !== '') cleanObj.mrp = Number(cleanObj.mrp || 0);
          if (cleanObj.casePack !== '') cleanObj.casePack = Number(cleanObj.casePack || 1);
          if (cleanObj.gstRate !== '') cleanObj.gstRate = Number(cleanObj.gstRate || 0);
          ['showOnWebsite', 'showToShopkeeper', 'showToSalesman', 'showToPacker'].forEach((flag) => {
            if (typeof cleanObj[flag] === 'string' && cleanObj[flag] !== '') {
              cleanObj[flag] = String(cleanObj[flag]).toLowerCase() === 'true' || String(cleanObj[flag]) === '1' || String(cleanObj[flag]).toLowerCase() === 'yes';
            } else {
              delete cleanObj[flag];
            }
          });
        }
        return cleanObj;
      });

      const resp =
        entityType === 'VILLAGES'
          ? await bulkImportVillages(payloadRows, { filename, updateExisting })
          : entityType === 'SHOPS'
          ? await bulkImportShops(payloadRows, { filename, updateExisting })
          : await bulkImportProducts(payloadRows, { filename, updateExisting });

      if (!resp.success) {
        setParseError(resp.error || 'Import failed');
      } else {
        setImportResult({
          created: resp.created || 0,
          updated: resp.updated || 0,
          skipped: resp.skipped || 0,
          failed: resp.failed || 0,
          errors: resp.errors || [],
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const entityHistory = importHistoryLogs.filter((l) => l.importType === entityType);
  const labelTitle =
    title ||
    (entityType === 'VILLAGES'
      ? 'Bulk Village Import (Village Master)'
      : entityType === 'SHOPS'
      ? 'Bulk Shopkeeper & Opening Balance Import'
      : 'Bulk Item / Product Import');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/75 p-2 sm:p-4 backdrop-blur-xs">
      <div className="w-full max-w-5xl bg-[var(--erp-surface)] rounded-2xl shadow-2xl border border-[var(--erp-border)] flex flex-col max-h-[94vh] overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 bg-[#142B3B] text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileSpreadsheet className="w-5 h-5 text-emerald-300 shrink-0" />
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base truncate">{labelTitle}</h3>
              <p className="text-[11px] text-slate-300 truncate">
                Supports .xlsx & .csv · Interactive column mapping · Duplicate protection · Error sheet export
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-300 hover:text-white cursor-pointer p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-2 px-4 sm:px-6 pt-3 border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)]">
          <button
            type="button"
            onClick={() => setSubTab('IMPORT')}
            className={`px-3 py-2 text-xs font-bold border-b-2 cursor-pointer ${
              subTab === 'IMPORT'
                ? 'border-[var(--erp-primary)] text-[var(--erp-primary)]'
                : 'border-transparent text-[var(--erp-muted)]'
            }`}
          >
            <Upload className="w-3.5 h-3.5 inline mr-1" /> Import Sheet
          </button>
          <button
            type="button"
            onClick={() => setSubTab('HISTORY')}
            className={`px-3 py-2 text-xs font-bold border-b-2 cursor-pointer ${
              subTab === 'HISTORY'
                ? 'border-[var(--erp-primary)] text-[var(--erp-primary)]'
                : 'border-transparent text-[var(--erp-muted)]'
            }`}
          >
            <History className="w-3.5 h-3.5 inline mr-1" /> Import History ({entityHistory.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs">
          {subTab === 'IMPORT' ? (
            <>
              {/* Step 1 & Step 2 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
                  <div className="font-bold text-xs">1. Download Verified Template</div>
                  <p className="text-[11px] text-[var(--erp-muted)]">
                    Download the standard template with sample rows and required headers before uploading.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => downloadTemplateWorkbook(entityType, 'xlsx')}
                      className="mi-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> Download .XLSX Template
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTemplateWorkbook(entityType, 'csv')}
                      className="mi-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> Download .CSV
                    </button>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
                  <div className="font-bold text-xs">2. Upload Filled Excel / CSV Sheet</div>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileUpload}
                    className="block w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[var(--erp-primary)] file:text-white file:font-semibold file:cursor-pointer"
                  />
                  {filename && (
                    <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      Loaded: {filename} ({rawRows.length} rows, {headers.length} columns)
                    </div>
                  )}
                </div>
              </div>

              {parseError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{parseError}</span>
                </div>
              )}

              {/* Step 3: Column Mapping */}
              {headers.length > 0 && (
                <div className="p-3.5 rounded-xl border border-[var(--erp-border)] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-xs">3. Column Mapping (Verify / Adjust)</div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={updateExisting}
                        onChange={(e) => setUpdateExisting(e.target.checked)}
                      />
                      <span>Overwrite / Update Existing Matching Records (Off = Skip Duplicates Safely)</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {schema.map((field) => (
                      <div key={field.key} className="flex flex-col gap-1">
                        <label className="text-[11px] font-semibold text-[var(--erp-muted)]">
                          {field.label} {field.required && <span className="text-rose-500">*</span>}
                        </label>
                        <select
                          value={columnMap[field.key] || ''}
                          onChange={(e) => setColumnMap((prev) => ({ ...prev, [field.key]: e.target.value }))}
                          className="mi-input py-1 text-xs"
                        >
                          <option value="">-- Ignore / Not in Sheet --</option>
                          {headers.map((h) => (
                            <option key={h} value={h}>{h}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 4: Preview */}
              {mappedPreview.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-xs">
                      4. Preview First {Math.min(50, mappedPreview.length)} of {mappedPreview.length} Rows
                    </div>
                    <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        Valid: {mappedPreview.filter((r) => r.warnings.length === 0).length}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                        Duplicates: {mappedPreview.filter((r) => r.isDuplicate).length}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                        Issues: {mappedPreview.filter((r) => r.warnings.length > 0).length}
                      </span>
                    </div>
                  </div>
                  <div className="overflow-x-auto border border-[var(--erp-border)] rounded-xl max-h-60">
                    <table className="min-w-full text-[11px]">
                      <thead className="bg-[var(--erp-surface-2)] sticky top-0">
                        <tr>
                          <th className="px-2.5 py-2 text-left">#</th>
                          {schema.slice(0, 6).map((f) => (
                            <th key={f.key} className="px-2.5 py-2 text-left whitespace-nowrap">{f.label}</th>
                          ))}
                          <th className="px-2.5 py-2 text-left">Status / Validation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--erp-border)]">
                        {mappedPreview.slice(0, 50).map((r) => (
                          <tr key={r.rowNum} className={r.warnings.length > 0 ? 'bg-rose-50/40 dark:bg-rose-950/20' : ''}>
                            <td className="px-2.5 py-1.5 font-mono">{r.rowNum}</td>
                            {schema.slice(0, 6).map((f) => (
                              <td key={f.key} className="px-2.5 py-1.5 max-w-[160px] truncate">{r.data[f.key] || '—'}</td>
                            ))}
                            <td className="px-2.5 py-1.5">
                              {r.warnings.length > 0 ? (
                                <span className="text-rose-600 font-semibold">{r.warnings.join(', ')}</span>
                              ) : r.isDuplicate ? (
                                <span className="text-amber-600 font-semibold">
                                  Duplicate ({updateExisting ? 'Will Update' : 'Will Skip'})
                                </span>
                              ) : (
                                <span className="text-emerald-600 font-semibold">Ready</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Step 5: Import Result */}
              {importResult && (
                <div className="p-4 rounded-xl border border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/25 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-sm text-emerald-800 dark:text-emerald-200">
                      <CheckCircle2 className="w-5 h-5" />
                      <span>
                        Import Complete: {importResult.created} Created · {importResult.updated} Updated · {importResult.skipped} Skipped · {importResult.failed} Failed
                      </span>
                    </div>
                    {importResult.errors.length > 0 && (
                      <button
                        type="button"
                        onClick={() => exportImportErrorsToExcel(entityType, importResult.errors)}
                        className="mi-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" /> Download Failed Rows (.xlsx)
                      </button>
                    )}
                  </div>
                  {importResult.errors.length > 0 && (
                    <div className="max-h-36 overflow-y-auto space-y-1 text-[11px] text-rose-700 dark:text-rose-300">
                      {importResult.errors.map((err, i) => (
                        <div key={i}>
                          Row {err.row} ({err.identifier || '-'}): {err.error}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              {entityHistory.length === 0 ? (
                <div className="text-center py-8 text-[var(--erp-muted)]">No import logs recorded yet for {entityType}.</div>
              ) : (
                entityHistory.map((log) => (
                  <div key={log.id} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-xs">
                        {log.filename || `${log.importType} Import`} · <span className="text-[var(--erp-muted)]">{new Date(log.timestamp).toLocaleString('en-IN')}</span>
                      </div>
                      <div className="text-[11px] font-semibold">
                        By {log.actorName} ({log.actorRole})
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3 text-[11px]">
                      <span>Total: <strong>{log.totalRows}</strong></span>
                      <span className="text-emerald-700">Created: <strong>{log.createdCount}</strong></span>
                      <span className="text-sky-700">Updated: <strong>{log.updatedCount}</strong></span>
                      <span className="text-amber-700">Skipped: <strong>{log.skippedCount}</strong></span>
                      <span className="text-rose-700">Failed: <strong>{log.failedCount}</strong></span>
                      {log.errorsSummary.length > 0 && (
                        <button
                          type="button"
                          onClick={() => exportImportErrorsToExcel(log.importType, log.errorsSummary)}
                          className="text-[var(--erp-primary)] underline font-semibold cursor-pointer"
                        >
                          Download Errors (.xlsx)
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 border-t border-[var(--erp-border)] bg-[var(--erp-surface-2)]">
          <div className="text-[11px] text-[var(--erp-muted)]">
            All imports save permanently to SQLite and append an immutable audit log.
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="mi-btn-outline px-4 py-2 text-xs">
              Close
            </button>
            {subTab === 'IMPORT' && (
              <button
                type="button"
                disabled={busy || mappedPreview.length === 0}
                onClick={handleExecuteImport}
                className="mi-btn-primary px-5 py-2 text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {busy && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                {busy ? 'Importing...' : `Import ${mappedPreview.length} Rows`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
