import {
  PermissionModule,
  PermissionAction,
  SensitiveFieldKey,
  PermissionTemplateKey,
  EffectivePermissionSummary,
  UserRole,
} from '../types';

export { isAdminRole } from '../types';

export const PERMISSION_MODULES: { key: PermissionModule; label: string; hindi: string }[] = [
  { key: 'DASHBOARD', label: 'Dashboard', hindi: 'डैशबोर्ड' },
  { key: 'USERS', label: 'Users & Staff', hindi: 'स्टाफ व यूजर प्रबंधन' },
  { key: 'ROLES', label: 'Roles & Access', hindi: 'रोल व परमिशन' },
  { key: 'ORDERS', label: 'Orders', hindi: 'ऑर्डर्स' },
  { key: 'BILLING', label: 'Billing & BUSY', hindi: 'बिलिंग व इनवॉइस' },
  { key: 'PACKING', label: 'Packing', hindi: 'वेयरहाउस पैकिंग' },
  { key: 'DELIVERY', label: 'Delivery', hindi: 'डिलीवरी व डिस्पैच' },
  { key: 'SHOPKEEPERS', label: 'Shopkeepers', hindi: 'दुकानदार प्रबंधन' },
  { key: 'FINANCE', label: 'Finance & Payments', hindi: 'वित्त व पेमेंट' },
  { key: 'PRODUCTS', label: 'Products & Pricing', hindi: 'उत्पाद व रेट' },
  { key: 'INVENTORY', label: 'Inventory', hindi: 'इन्वेंट्री व स्टॉक' },
  { key: 'SUPPLIERS', label: 'Suppliers & Purchase', hindi: 'सप्लायर व खरीद' },
  { key: 'MONITORING', label: 'Monitoring & Delay', hindi: 'लाइव मॉनिटरिंग' },
  { key: 'COMPLAINTS', label: 'Complaints & Returns', hindi: 'शिकायत व वापसी' },
  { key: 'CMS', label: 'Website CMS', hindi: 'वेबसाइट CMS' },
  { key: 'SCHEMES', label: 'Schemes & Templates', hindi: 'स्कीम्स व टेम्पलेट्स' },
  { key: 'REPORTS', label: 'Reports & Export', hindi: 'रिपोर्ट्स व एक्सपोर्ट' },
  { key: 'SETTINGS', label: 'Security & Backups', hindi: 'सुरक्षा व बैकअप' },
  { key: 'WAREHOUSE', label: 'Warehouses', hindi: 'मल्टी-वेयरहाउस' },
  { key: 'MANUFACTURING', label: 'Manufacturing', hindi: 'पेपर कप निर्माण' },
  { key: 'BRANCHES', label: 'Branches', hindi: 'ब्रांच प्रबंधन' },
];

export const PERMISSION_ACTIONS: { key: PermissionAction; label: string }[] = [
  { key: 'VIEW', label: 'View' },
  { key: 'ADD', label: 'Add' },
  { key: 'EDIT', label: 'Edit' },
  { key: 'DELETE', label: 'Delete / Archive' },
  { key: 'SUBMIT', label: 'Submit' },
  { key: 'APPROVE', label: 'Approve' },
  { key: 'REJECT', label: 'Reject' },
  { key: 'VERIFY', label: 'Verify' },
  { key: 'PUBLISH', label: 'Publish' },
  { key: 'HOLD', label: 'Hold' },
  { key: 'RELEASE', label: 'Release' },
  { key: 'EXPORT', label: 'Export' },
  { key: 'PRINT', label: 'Print' },
  { key: 'DOWNLOAD', label: 'Download' },
  { key: 'VIEW_REPORTS', label: 'View Reports' },
  { key: 'ASSIGN', label: 'Assign' },
  { key: 'REASSIGN', label: 'Reassign' },
  { key: 'MANAGE_ACCESS', label: 'Manage Access' },
];

export const SENSITIVE_FIELDS: { key: SensitiveFieldKey; label: string; hindi: string }[] = [
  { key: 'purchaseRate', label: 'Purchase Rate', hindi: 'खरीद दर (Cost Rate)' },
  { key: 'sellingRate', label: 'Selling Rate', hindi: 'बिक्री थोक दर' },
  { key: 'profitMargin', label: 'Profit Margin', hindi: 'मुनाफा / मार्जिन' },
  { key: 'creditLimit', label: 'Credit Limit', hindi: 'क्रेडिट लिमिट' },
  { key: 'outstanding', label: 'Outstanding', hindi: 'बकाया राशि' },
  { key: 'paymentDetails', label: 'Payment Details', hindi: 'पेमेंट रसीद व माध्यम' },
  { key: 'salary', label: 'Salary', hindi: 'कर्मचारी वेतन' },
  { key: 'employeeDocuments', label: 'Employee Documents', hindi: 'PAN / Aadhaar दस्तावेज' },
  { key: 'gstDetails', label: 'GST Details', hindi: 'GSTIN व टैक्स विवरण' },
  { key: 'customerPersonalDetails', label: 'Customer Personal Details', hindi: 'दुकानदार मोबाइल/पता' },
];

export const ROLE_TEMPLATE_OPTIONS: { key: PermissionTemplateKey; label: string; hindiLabel: string }[] = [
  { key: 'FULL_ADMIN', label: 'Full Admin (Super Admin)', hindiLabel: 'पूर्ण एडमिन / सुपर एडमिन' },
  { key: 'LIMITED_ADMIN', label: 'Limited Admin', hindiLabel: 'सीमित एडमिन (ऑपरेशन)' },
  { key: 'DESIGN_MANAGER', label: 'Website & Design Manager', hindiLabel: 'वेबसाइट व डिज़ाइन मैनेजर' },
  { key: 'SENIOR_BILLER', label: 'Senior Biller', hindiLabel: 'सीनियर बिलर' },
  { key: 'BILLER', label: 'Biller', hindiLabel: 'बिलर / डिस्पैच' },
  { key: 'SENIOR_SALESMAN', label: 'Senior Salesman', hindiLabel: 'सीनियर सेल्समैन' },
  { key: 'SALESMAN', label: 'Salesman', hindiLabel: 'फील्ड सेल्समैन' },
  { key: 'PACKER', label: 'Packer', hindiLabel: 'वेयरहाउस पैकर' },
  { key: 'DELIVERY_BOY', label: 'Delivery Boy', hindiLabel: 'डिलीवरी बॉय' },
  { key: 'CUSTOM_ROLE', label: 'Custom Role', hindiLabel: 'कस्टम कर्मचारी रोल' },
];

export const ALL_USER_ROLES: { value: UserRole; label: string; hindi: string }[] = [
  { value: 'SUPER_ADMIN', label: 'Super Admin', hindi: 'सुपर एडमिन (मालिक)' },
  { value: 'ADMIN', label: 'Admin', hindi: 'सीमित / ऑपरेशन एडमिन' },
  { value: 'DESIGN_MANAGER', label: 'Website & Design Manager', hindi: 'वेबसाइट व स्कीम डिज़ाइन मैनेजर' },
  { value: 'BILLER', label: 'Biller / Office', hindi: 'बिलर / डिस्पैच' },
  { value: 'SALESMAN', label: 'Salesman', hindi: 'फील्ड सेल्समैन' },
  { value: 'PACKER', label: 'Packer', hindi: 'वेयरहाउस पैकर' },
  { value: 'DELIVERY_BOY', label: 'Delivery Staff', hindi: 'डिलीवरी बॉय' },
  { value: 'CUSTOM_EMPLOYEE', label: 'Custom Employee', hindi: 'कस्टम कर्मचारी' },
  { value: 'RETAILER', label: 'Shopkeeper', hindi: 'दुकानदार' },
];

export function hasClientModulePermission(
  effective: EffectivePermissionSummary | undefined,
  role: UserRole | undefined,
  module: PermissionModule,
  action: PermissionAction
): boolean {
  if (role === 'SUPER_ADMIN') return true;
  if (!effective) return role === 'ADMIN';
  return Boolean(effective.modules?.[module]?.[action]);
}

export function hasClientMenuAccess(
  effective: EffectivePermissionSummary | undefined,
  role: UserRole | undefined,
  menuKey: string,
  submenuKey?: string
): boolean {
  if (role === 'SUPER_ADMIN') return true;
  if (!effective?.menuAccess) return true;
  const menuAllowed = effective.menuAccess.menus?.[menuKey];
  if (menuAllowed === false) return false;
  if (submenuKey) {
    const subAllowed = effective.menuAccess.submenus?.[submenuKey];
    if (subAllowed === false) return false;
  }
  return true;
}

export function hasClientMenuAction(
  effective: EffectivePermissionSummary | undefined,
  role: UserRole | undefined,
  menuKey: string,
  action: PermissionAction
): boolean {
  if (role === 'SUPER_ADMIN') return true;
  if (!effective?.menuAccess) return true;
  if (effective.menuAccess.menus?.[menuKey] === false) return false;
  const actionMap = effective.menuAccess.actions?.[menuKey];
  if (!actionMap || actionMap[action] === undefined) return true;
  return Boolean(actionMap[action]);
}

export function canClientViewField(
  effective: EffectivePermissionSummary | undefined,
  role: UserRole | undefined,
  field: SensitiveFieldKey
): boolean {
  if (role === 'SUPER_ADMIN') return true;
  if (!effective) return role === 'ADMIN';
  return Boolean(effective.fields?.[field]?.view);
}

export function canClientEditField(
  effective: EffectivePermissionSummary | undefined,
  role: UserRole | undefined,
  field: SensitiveFieldKey
): boolean {
  if (role === 'SUPER_ADMIN') return true;
  if (!effective) return role === 'ADMIN';
  return Boolean(effective.fields?.[field]?.edit);
}
