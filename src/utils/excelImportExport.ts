import * as XLSX from 'xlsx';

export type BulkImportEntityType = 'VILLAGES' | 'SHOPS' | 'PRODUCTS';

export interface TemplateFieldSpec {
  key: string;
  label: string;
  required?: boolean;
  example: string;
  aliases: string[];
}

export const BULK_IMPORT_SCHEMAS: Record<BulkImportEntityType, TemplateFieldSpec[]> = {
  VILLAGES: [
    { key: 'name', label: 'Village Name', required: true, example: 'Rampur Kalan', aliases: ['village', 'village name', 'villagename', 'name', 'गाँव', 'गांव'] },
    { key: 'hindiName', label: 'Hindi Name', example: 'रामपुर कलां', aliases: ['hindi', 'hindi name', 'hindiname'] },
    { key: 'villageCode', label: 'Village Code', example: 'VIL-101', aliases: ['village code', 'villagecode', 'code', 'कोड'] },
    { key: 'pincode', label: 'PIN Code', required: true, example: '261001', aliases: ['pin', 'pincode', 'pin code', 'postal code'] },
    { key: 'district', label: 'District', example: 'Sitapur', aliases: ['district', 'जिला'] },
    { key: 'tehsil', label: 'Tehsil / Town', example: 'Biswan', aliases: ['tehsil', 'town', 'taluka', 'तहसील'] },
    { key: 'areaName', label: 'Area Name', example: 'Sitapur North', aliases: ['area', 'area name', 'areaname', 'क्षेत्र'] },
    { key: 'remarks', label: 'Remarks', example: 'Main market route', aliases: ['remarks', 'notes', 'description'] },
  ],
  SHOPS: [
    { key: 'shopName', label: 'Shop Name', required: true, example: 'Shree Ganesh Kirana Store', aliases: ['shop name', 'shopname', 'firm name', 'store name', 'दुकान का नाम'] },
    { key: 'ownerName', label: 'Shopkeeper Name', required: true, example: 'Ramesh Gupta', aliases: ['owner name', 'ownername', 'shopkeeper name', 'proprietor', 'दुकानदार'] },
    { key: 'phone', label: 'Mobile Number', required: true, example: '9876543210', aliases: ['mobile', 'mobile number', 'phone', 'contact', 'मोबाइल'] },
    { key: 'alternatePhone', label: 'Alternate Mobile', example: '9876500001', aliases: ['alternate mobile', 'alternate phone', 'alt phone', 'alternatephone'] },
    { key: 'email', label: 'Email', example: 'shop@example.com', aliases: ['email', 'email id'] },
    { key: 'address', label: 'Full Address', required: true, example: 'Main Market Road, Near Bus Stand', aliases: ['address', 'full address', 'shop address', 'पता'] },
    { key: 'district', label: 'District', example: 'Sitapur', aliases: ['district', 'जिला'] },
    { key: 'tehsil', label: 'Town / Tehsil', example: 'Sitapur', aliases: ['tehsil', 'town', 'town / tehsil', 'तहसील'] },
    { key: 'village', label: 'Village (Must exist in Village Master)', required: true, example: 'Biswan', aliases: ['village', 'village name', 'villagename', 'गाँव'] },
    { key: 'villageCode', label: 'Village Code (Optional)', example: 'VIL-001', aliases: ['village code', 'villagecode'] },
    { key: 'pincode', label: 'PIN Code', required: true, example: '261201', aliases: ['pin', 'pincode', 'pin code'] },
    { key: 'businessType', label: 'Shop Type', example: 'Retail Kirana Store', aliases: ['shop type', 'business type', 'businesstype'] },
    { key: 'category', label: 'Category (RETAILER/WHOLESALER/DEALER/KIRANA/SUPER_STORE)', example: 'RETAILER', aliases: ['category', 'customer category'] },
    { key: 'gstNumber', label: 'GST Number', example: '09ABCDE1234F1Z5', aliases: ['gst', 'gst number', 'gstin', 'gstnumber'] },
    { key: 'creditLimit', label: 'Credit Limit', example: '35000', aliases: ['credit limit', 'creditlimit'] },
    { key: 'openingBalance', label: 'Opening Balance', example: '12500', aliases: ['opening balance', 'openingbalance', 'op bal'] },
    { key: 'openingBalanceType', label: 'Opening Balance Type (DEBIT / CREDIT / NONE)', example: 'DEBIT', aliases: ['opening balance type', 'openingbalancetype', 'balance type', 'dr cr'] },
    { key: 'openingBalanceAsOnDate', label: 'Opening Balance As On Date (YYYY-MM-DD)', example: '2026-04-01', aliases: ['as on date', 'opening balance date', 'openingbalanceasondate'] },
    { key: 'openingBalanceRemarks', label: 'Opening Balance Remarks', example: 'Carried forward from BUSY FY 25-26', aliases: ['opening balance remarks', 'openingbalanceremarks'] },
    { key: 'remarks', label: 'Remarks', example: 'Verified old party', aliases: ['remarks', 'notes'] },
  ],
  PRODUCTS: [
    { key: 'name', label: 'Product Name', required: true, example: 'Monika Mustard Oil 1L Pouch', aliases: ['product name', 'item name', 'name', 'product'] },
    { key: 'hindiName', label: 'Hindi Name', example: 'मोनिका सरसों तेल 1 लीटर', aliases: ['hindi name', 'hindiname'] },
    { key: 'productCode', label: 'SKU / Product Code', required: true, example: 'MI-OIL-1L', aliases: ['sku', 'product code', 'productcode', 'item code', 'code'] },
    { key: 'barcode', label: 'Barcode', example: '8901234567890', aliases: ['barcode', 'ean'] },
    { key: 'brand', label: 'Brand', example: 'Monika Gold', aliases: ['brand', 'brand name'] },
    { key: 'company', label: 'Company', example: 'Monika Industries', aliases: ['company', 'manufacturer'] },
    { key: 'category', label: 'Category Code', required: true, example: 'EDIBLE_OIL', aliases: ['category', 'category code'] },
    { key: 'unit', label: 'Box / Case Unit', example: 'Box', aliases: ['unit', 'pack unit'] },
    { key: 'casePack', label: 'Case Pack (Pcs/Box)', example: '12', aliases: ['case pack', 'casepack', 'pcs per box'] },
    { key: 'packingSize', label: 'Packing Size', example: '12 x 1L', aliases: ['packing size', 'packingsize', 'pack size'] },
    { key: 'looseUnit', label: 'Loose Unit', example: 'Pouch', aliases: ['loose unit', 'looseunit'] },
    { key: 'sellingRate', label: 'Selling Rate (₹)', required: true, example: '165', aliases: ['selling rate', 'sellingrate', 'rate', 'price'] },
    { key: 'mrp', label: 'MRP (₹)', example: '190', aliases: ['mrp'] },
    { key: 'gstRate', label: 'GST %', example: '5', aliases: ['gst', 'gst %', 'gstrate'] },
    { key: 'imageUrl', label: 'Image URL', example: '/assets/images/cat_edible_oil_ghee_1794993727513.jpg', aliases: ['image', 'image url', 'imageurl'] },
    { key: 'showOnWebsite', label: 'Show On Website (true/false)', example: 'true', aliases: ['show on website', 'showonwebsite'] },
    { key: 'showToShopkeeper', label: 'Show To Shopkeeper (true/false)', example: 'true', aliases: ['show to shopkeeper', 'showtoshopkeeper'] },
    { key: 'showToSalesman', label: 'Show To Salesman (true/false)', example: 'true', aliases: ['show to salesman', 'showtosalesman'] },
    { key: 'showToPacker', label: 'Show To Packer (true/false)', example: 'true', aliases: ['show to packer', 'showtopacker'] },
  ],
};

export function downloadTemplateWorkbook(entityType: BulkImportEntityType, format: 'xlsx' | 'csv' = 'xlsx'): void {
  const specs = BULK_IMPORT_SCHEMAS[entityType];
  const row: Record<string, string> = {};
  specs.forEach((s) => {
    row[s.label] = s.example;
  });
  const ws = XLSX.utils.json_to_sheet([row]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `${entityType}_TEMPLATE`);
  const filename = `monika-erp-${entityType.toLowerCase()}-template.${format}`;
  if (format === 'csv') {
    XLSX.writeFile(wb, filename, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, filename, { bookType: 'xlsx' });
  }
}

export async function parseSpreadsheetFile(file: File): Promise<{
  headers: string[];
  rows: Record<string, string>[];
}> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return { headers: [], rows: [] };
  const ws = wb.Sheets[sheetName];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
  const headerSet = new Set<string>();
  const normalizedRows: Record<string, string>[] = jsonRows.map((raw) => {
    const out: Record<string, string> = {};
    Object.entries(raw).forEach(([k, v]) => {
      const key = String(k).trim();
      if (!key) return;
      headerSet.add(key);
      out[key] = v === null || v === undefined ? '' : String(v).trim();
    });
    return out;
  });
  return { headers: Array.from(headerSet), rows: normalizedRows };
}

export function autoMapColumns(entityType: BulkImportEntityType, headers: string[]): Record<string, string> {
  const specs = BULK_IMPORT_SCHEMAS[entityType];
  const map: Record<string, string> = {};
  const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g, '');
  specs.forEach((spec) => {
    const match = headers.find((h) => {
      const ch = clean(h);
      return (
        ch === clean(spec.key) ||
        ch === clean(spec.label) ||
        spec.aliases.some((al) => clean(al) === ch)
      );
    });
    if (match) {
      map[spec.key] = match;
    }
  });
  return map;
}

export function exportRowsToExcel(
  filename: string,
  sheetName: string,
  rows: Record<string, unknown>[],
  format: 'xlsx' | 'csv' = 'xlsx'
): void {
  const safeRows = rows.length > 0 ? rows : [{ Message: 'No records available' }];
  const ws = XLSX.utils.json_to_sheet(safeRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const outName = filename.endsWith(`.${format}`) ? filename : `${filename}.${format}`;
  XLSX.writeFile(wb, outName, { bookType: format });
}

export function exportImportErrorsToExcel(
  entityType: BulkImportEntityType,
  errors: Array<{ row: number; identifier?: string; error: string }>
): void {
  const rows = errors.map((e) => ({
    'Row #': e.row,
    Identifier: e.identifier || '-',
    'Validation / Import Error': e.error,
  }));
  exportRowsToExcel(`monika-erp-${entityType.toLowerCase()}-failed-rows`, 'FAILED_ROWS', rows, 'xlsx');
}
