import type {
  User,
  UserRole,
  PermissionModule,
  PermissionAction,
  PermissionTemplateKey,
  ModulePermissionMap,
  SensitiveFieldKey,
  FieldPermissionMap,
  FieldPermissionRule,
  TemporaryPermissionGrant,
  EffectivePermissionSummary,
  EffectiveMenuPermissionSummary,
  MenuPermissionSettings,
  RolePermissions,
} from '../src/types/index.ts';
import { ROLE_MENU_REGISTRY } from '../src/utils/menuRegistry.ts';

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

export function isAdminRole(role?: UserRole | string): boolean {
  return role === 'SUPER_ADMIN' || role === 'ADMIN';
}

function emptyModuleRow(val = false): Record<PermissionAction, boolean> {
  const row = {} as Record<PermissionAction, boolean>;
  for (const act of PERMISSION_ACTIONS) {
    row[act.key] = val;
  }
  return row;
}

function makeFullModules(val = true): Record<PermissionModule, Record<PermissionAction, boolean>> {
  const map = {} as Record<PermissionModule, Record<PermissionAction, boolean>>;
  for (const mod of PERMISSION_MODULES) {
    map[mod.key] = emptyModuleRow(val);
  }
  return map;
}

function allowActions(actions: PermissionAction[]): Partial<Record<PermissionAction, boolean>> {
  const out: Partial<Record<PermissionAction, boolean>> = {};
  for (const a of actions) out[a] = true;
  return out;
}

function buildFieldDefaults(ruleMap: Partial<Record<SensitiveFieldKey, FieldPermissionRule>>): Record<SensitiveFieldKey, FieldPermissionRule> {
  const res = {} as Record<SensitiveFieldKey, FieldPermissionRule>;
  for (const f of SENSITIVE_FIELDS) {
    res[f.key] = ruleMap[f.key] || { view: false, edit: false };
  }
  return res;
}

export interface RoleTemplateDefinition {
  key: PermissionTemplateKey;
  label: string;
  hindiLabel: string;
  description: string;
  modules: ModulePermissionMap;
  fields: FieldPermissionMap;
}

export const ROLE_TEMPLATES: Record<PermissionTemplateKey, RoleTemplateDefinition> = {
  FULL_ADMIN: {
    key: 'FULL_ADMIN',
    label: 'Full Admin (Super Admin)',
    hindiLabel: 'पूर्ण एडमिन / सुपर एडमिन',
    description: 'Complete access across all 20 modules, 13 actions, and all sensitive financial & HR fields.',
    modules: makeFullModules(true),
    fields: buildFieldDefaults(
      Object.fromEntries(SENSITIVE_FIELDS.map(f => [f.key, { view: true, edit: true }]))
    ),
  },
  LIMITED_ADMIN: {
    key: 'LIMITED_ADMIN',
    label: 'Limited Admin',
    hindiLabel: 'सीमित एडमिन (ऑपरेशन)',
    description: 'Operational control across Orders, Shopkeepers, Approvals, Inventory & Monitoring without Security/RBAC takeover.',
    modules: {
      DASHBOARD: allowActions(['VIEW', 'EXPORT', 'PRINT']),
      USERS: allowActions(['VIEW', 'ADD', 'EDIT', 'HOLD', 'RELEASE']),
      ROLES: allowActions(['VIEW']),
      ORDERS: allowActions(['VIEW', 'ADD', 'EDIT', 'SUBMIT', 'APPROVE', 'REJECT', 'HOLD', 'RELEASE', 'ASSIGN', 'REASSIGN', 'PRINT']),
      BILLING: allowActions(['VIEW', 'ADD', 'EDIT', 'SUBMIT', 'APPROVE', 'REJECT', 'VERIFY', 'PRINT', 'EXPORT', 'DOWNLOAD']),
      PACKING: allowActions(['VIEW', 'APPROVE', 'REJECT', 'VERIFY', 'HOLD', 'RELEASE', 'ASSIGN', 'REASSIGN', 'PRINT']),
      DELIVERY: allowActions(['VIEW', 'VERIFY', 'ASSIGN', 'REASSIGN', 'PRINT']),
      SHOPKEEPERS: allowActions(['VIEW', 'ADD', 'EDIT', 'APPROVE', 'REJECT', 'VERIFY', 'HOLD', 'RELEASE']),
      FINANCE: allowActions(['VIEW', 'ADD', 'SUBMIT', 'APPROVE', 'REJECT', 'VERIFY', 'EXPORT', 'DOWNLOAD']),
      PRODUCTS: allowActions(['VIEW', 'ADD', 'EDIT', 'APPROVE', 'REJECT']),
      INVENTORY: allowActions(['VIEW', 'ADD', 'EDIT', 'APPROVE']),
      SUPPLIERS: allowActions(['VIEW', 'ADD', 'EDIT']),
      MONITORING: allowActions(['VIEW', 'ASSIGN', 'REASSIGN']),
      COMPLAINTS: allowActions(['VIEW', 'ADD', 'EDIT', 'APPROVE', 'REJECT', 'ASSIGN', 'REASSIGN']),
      CMS: allowActions(['VIEW', 'EDIT', 'PUBLISH']),
      SCHEMES: allowActions(['VIEW', 'ADD', 'EDIT', 'APPROVE', 'REJECT', 'PUBLISH']),
      REPORTS: allowActions(['VIEW', 'VIEW_REPORTS', 'EXPORT', 'PRINT', 'DOWNLOAD']),
      SETTINGS: allowActions(['VIEW']),
      WAREHOUSE: allowActions(['VIEW', 'ADD', 'EDIT']),
      MANUFACTURING: allowActions(['VIEW', 'ADD', 'EDIT']),
      BRANCHES: allowActions(['VIEW']),
    },
    fields: buildFieldDefaults({
      purchaseRate: { view: false, edit: false },
      sellingRate: { view: true, edit: true },
      profitMargin: { view: false, edit: false },
      creditLimit: { view: true, edit: true },
      outstanding: { view: true, edit: false },
      paymentDetails: { view: true, edit: true },
      salary: { view: false, edit: false },
      employeeDocuments: { view: true, edit: false },
      gstDetails: { view: true, edit: true },
      customerPersonalDetails: { view: true, edit: true },
    }),
  },
  DESIGN_MANAGER: {
    key: 'DESIGN_MANAGER',
    label: 'Website & Design Manager',
    hindiLabel: 'वेबसाइट व स्कीम डिज़ाइन मैनेजर',
    description: 'Dedicated creative access for website layout, banners, scheme templates, promotional notices, and non-financial shopkeeper info requests.',
    modules: {
      DASHBOARD: allowActions(['VIEW']),
      CMS: allowActions(['VIEW', 'ADD', 'EDIT', 'DELETE', 'SUBMIT', 'PUBLISH']),
      SCHEMES: allowActions(['VIEW', 'ADD', 'EDIT', 'DELETE', 'SUBMIT']),
      SHOPKEEPERS: allowActions(['VIEW', 'SUBMIT']),
      PRODUCTS: allowActions(['VIEW']),
      REPORTS: allowActions(['VIEW', 'VIEW_REPORTS', 'EXPORT']),
    },
    fields: buildFieldDefaults({
      purchaseRate: { view: false, edit: false },
      sellingRate: { view: false, edit: false },
      profitMargin: { view: false, edit: false },
      creditLimit: { view: false, edit: false },
      outstanding: { view: false, edit: false },
      paymentDetails: { view: false, edit: false },
      salary: { view: false, edit: false },
      employeeDocuments: { view: false, edit: false },
      gstDetails: { view: false, edit: false },
      customerPersonalDetails: { view: false, edit: false },
    }),
  },
  SENIOR_BILLER: {
    key: 'SENIOR_BILLER',
    label: 'Senior Biller',
    hindiLabel: 'सीनियर बिलर / ऑफिस इंचार्ज',
    description: 'Full billing, phone orders, shopkeeper onboarding, packing approvals, delivery scheduling & payment corrections.',
    modules: {
      DASHBOARD: allowActions(['VIEW']),
      USERS: allowActions(['VIEW']),
      ORDERS: allowActions(['VIEW', 'ADD', 'EDIT', 'SUBMIT', 'APPROVE', 'HOLD', 'RELEASE', 'ASSIGN', 'REASSIGN', 'PRINT']),
      BILLING: allowActions(['VIEW', 'ADD', 'EDIT', 'SUBMIT', 'APPROVE', 'VERIFY', 'PRINT', 'EXPORT', 'DOWNLOAD']),
      PACKING: allowActions(['VIEW', 'APPROVE', 'REJECT', 'VERIFY', 'HOLD', 'RELEASE']),
      DELIVERY: allowActions(['VIEW', 'VERIFY', 'ASSIGN', 'REASSIGN', 'PRINT']),
      SHOPKEEPERS: allowActions(['VIEW', 'ADD', 'EDIT', 'APPROVE', 'VERIFY', 'HOLD', 'RELEASE']),
      FINANCE: allowActions(['VIEW', 'ADD', 'EDIT', 'SUBMIT', 'APPROVE', 'REJECT', 'VERIFY', 'PRINT', 'EXPORT']),
      PRODUCTS: allowActions(['VIEW', 'ADD', 'EDIT']),
      INVENTORY: allowActions(['VIEW']),
      MONITORING: allowActions(['VIEW']),
      COMPLAINTS: allowActions(['VIEW', 'ADD', 'EDIT', 'ASSIGN']),
      REPORTS: allowActions(['VIEW', 'VIEW_REPORTS', 'PRINT', 'EXPORT', 'DOWNLOAD']),
    },
    fields: buildFieldDefaults({
      purchaseRate: { view: false, edit: false },
      sellingRate: { view: true, edit: true },
      profitMargin: { view: false, edit: false },
      creditLimit: { view: true, edit: true },
      outstanding: { view: true, edit: false },
      paymentDetails: { view: true, edit: true },
      salary: { view: false, edit: false },
      employeeDocuments: { view: false, edit: false },
      gstDetails: { view: true, edit: true },
      customerPersonalDetails: { view: true, edit: true },
    }),
  },
  BILLER: {
    key: 'BILLER',
    label: 'Biller',
    hindiLabel: 'बिलर / डिस्पैच डेस्क',
    description: 'Standard BUSY billing, PDF upload, phone order entry, delivery scheduling & shopkeeper notices.',
    modules: {
      DASHBOARD: allowActions(['VIEW']),
      ORDERS: allowActions(['VIEW', 'ADD', 'EDIT', 'SUBMIT', 'PRINT']),
      BILLING: allowActions(['VIEW', 'ADD', 'EDIT', 'SUBMIT', 'PRINT', 'DOWNLOAD']),
      PACKING: allowActions(['VIEW', 'APPROVE', 'REJECT', 'VERIFY']),
      DELIVERY: allowActions(['VIEW', 'VERIFY', 'ASSIGN', 'REASSIGN', 'PRINT']),
      SHOPKEEPERS: allowActions(['VIEW', 'ADD', 'EDIT', 'APPROVE', 'HOLD', 'RELEASE']),
      FINANCE: allowActions(['VIEW', 'ADD', 'EDIT', 'SUBMIT', 'APPROVE', 'REJECT', 'VERIFY', 'PRINT', 'EXPORT']),
      PRODUCTS: allowActions(['VIEW', 'ADD', 'EDIT']),
      MONITORING: allowActions(['VIEW']),
      COMPLAINTS: allowActions(['VIEW', 'EDIT']),
      REPORTS: allowActions(['VIEW', 'VIEW_REPORTS', 'EXPORT', 'PRINT', 'DOWNLOAD']),
    },
    fields: buildFieldDefaults({
      purchaseRate: { view: false, edit: false },
      sellingRate: { view: true, edit: false },
      profitMargin: { view: false, edit: false },
      creditLimit: { view: true, edit: false },
      outstanding: { view: true, edit: false },
      paymentDetails: { view: true, edit: true },
      salary: { view: false, edit: false },
      employeeDocuments: { view: false, edit: false },
      gstDetails: { view: true, edit: true },
      customerPersonalDetails: { view: true, edit: true },
    }),
  },
  SENIOR_SALESMAN: {
    key: 'SENIOR_SALESMAN',
    label: 'Senior Salesman',
    hindiLabel: 'सीनियर फील्ड सेल्समैन',
    description: 'Field order booking, collection, follow-ups, beat planning & new shop registration across assigned villages.',
    modules: {
      DASHBOARD: allowActions(['VIEW']),
      ORDERS: allowActions(['VIEW', 'ADD', 'SUBMIT', 'PRINT']),
      SHOPKEEPERS: allowActions(['VIEW', 'ADD', 'EDIT', 'SUBMIT']),
      FINANCE: allowActions(['VIEW', 'ADD', 'SUBMIT']),
      PRODUCTS: allowActions(['VIEW']),
      COMPLAINTS: allowActions(['VIEW', 'ADD', 'SUBMIT']),
      REPORTS: allowActions(['VIEW', 'VIEW_REPORTS', 'EXPORT', 'PRINT']),
    },
    fields: buildFieldDefaults({
      purchaseRate: { view: false, edit: false },
      sellingRate: { view: true, edit: false },
      profitMargin: { view: false, edit: false },
      creditLimit: { view: true, edit: false },
      outstanding: { view: true, edit: false },
      paymentDetails: { view: true, edit: false },
      salary: { view: false, edit: false },
      employeeDocuments: { view: false, edit: false },
      gstDetails: { view: true, edit: false },
      customerPersonalDetails: { view: true, edit: false },
    }),
  },
  SALESMAN: {
    key: 'SALESMAN',
    label: 'Salesman',
    hindiLabel: 'फील्ड सेल्समैन',
    description: 'Assigned village shop visits, sale order entry, follow-ups, cash/UPI collection receipts.',
    modules: {
      DASHBOARD: allowActions(['VIEW']),
      ORDERS: allowActions(['VIEW', 'ADD', 'SUBMIT']),
      SHOPKEEPERS: allowActions(['VIEW', 'ADD', 'SUBMIT']),
      FINANCE: allowActions(['VIEW', 'ADD', 'SUBMIT']),
      PRODUCTS: allowActions(['VIEW']),
      COMPLAINTS: allowActions(['VIEW', 'ADD', 'SUBMIT']),
      REPORTS: allowActions(['VIEW', 'VIEW_REPORTS']),
    },
    fields: buildFieldDefaults({
      purchaseRate: { view: false, edit: false },
      sellingRate: { view: true, edit: false },
      profitMargin: { view: false, edit: false },
      creditLimit: { view: true, edit: false },
      outstanding: { view: true, edit: false },
      paymentDetails: { view: true, edit: false },
      salary: { view: false, edit: false },
      employeeDocuments: { view: false, edit: false },
      gstDetails: { view: true, edit: false },
      customerPersonalDetails: { view: true, edit: false },
    }),
  },
  PACKER: {
    key: 'PACKER',
    label: 'Packer',
    hindiLabel: 'वेयरहाउस पैकर',
    description: 'Warehouse packing, nag count entry, damage/shortage reporting, and item modification requests (no rates/finance).',
    modules: {
      DASHBOARD: allowActions(['VIEW']),
      ORDERS: allowActions(['VIEW']),
      PACKING: allowActions(['VIEW', 'EDIT', 'SUBMIT', 'HOLD', 'PRINT']),
      PRODUCTS: allowActions(['VIEW']),
      INVENTORY: allowActions(['VIEW']),
      REPORTS: allowActions(['VIEW', 'VIEW_REPORTS']),
    },
    fields: buildFieldDefaults({
      purchaseRate: { view: false, edit: false },
      sellingRate: { view: false, edit: false },
      profitMargin: { view: false, edit: false },
      creditLimit: { view: false, edit: false },
      outstanding: { view: false, edit: false },
      paymentDetails: { view: false, edit: false },
      salary: { view: false, edit: false },
      employeeDocuments: { view: false, edit: false },
      gstDetails: { view: false, edit: false },
      customerPersonalDetails: { view: true, edit: false },
    }),
  },
  DELIVERY_BOY: {
    key: 'DELIVERY_BOY',
    label: 'Delivery Boy',
    hindiLabel: 'डिलीवरी बॉय',
    description: 'Assigned route delivery confirmation, POD upload, doorstep payment collection, and return logging.',
    modules: {
      DASHBOARD: allowActions(['VIEW']),
      ORDERS: allowActions(['VIEW']),
      DELIVERY: allowActions(['VIEW', 'EDIT', 'SUBMIT', 'VERIFY']),
      FINANCE: allowActions(['VIEW', 'ADD', 'SUBMIT']),
      COMPLAINTS: allowActions(['VIEW', 'ADD', 'SUBMIT']),
      REPORTS: allowActions(['VIEW', 'VIEW_REPORTS']),
    },
    fields: buildFieldDefaults({
      purchaseRate: { view: false, edit: false },
      sellingRate: { view: false, edit: false },
      profitMargin: { view: false, edit: false },
      creditLimit: { view: false, edit: false },
      outstanding: { view: true, edit: false },
      paymentDetails: { view: true, edit: false },
      salary: { view: false, edit: false },
      employeeDocuments: { view: false, edit: false },
      gstDetails: { view: false, edit: false },
      customerPersonalDetails: { view: true, edit: false },
    }),
  },
  CUSTOM_ROLE: {
    key: 'CUSTOM_ROLE',
    label: 'Custom Role',
    hindiLabel: 'कस्टम कर्मचारी रोल',
    description: 'Minimal baseline — customize module, action, and field-level permissions per employee.',
    modules: {
      DASHBOARD: allowActions(['VIEW']),
    },
    fields: buildFieldDefaults({}),
  },
};

export function getDefaultTemplateForRole(role: UserRole): PermissionTemplateKey {
  switch (role) {
    case 'SUPER_ADMIN':
      return 'FULL_ADMIN';
    case 'ADMIN':
      return 'FULL_ADMIN';
    case 'DESIGN_MANAGER':
      return 'DESIGN_MANAGER';
    case 'BILLER':
      return 'BILLER';
    case 'SALESMAN':
      return 'SALESMAN';
    case 'PACKER':
      return 'PACKER';
    case 'DELIVERY_BOY':
      return 'DELIVERY_BOY';
    case 'CUSTOM_EMPLOYEE':
    default:
      return 'CUSTOM_ROLE';
  }
}

export function resolveEffectivePermissions(
  user: User,
  temporaryGrants: TemporaryPermissionGrant[] = [],
  rolePermissions?: RolePermissions,
  nowMs = Date.now(),
  menuSettings?: MenuPermissionSettings,
  packerExpenseEnabled = false
): EffectivePermissionSummary {
  const templateKey = user.permissionProfile?.templateKey || getDefaultTemplateForRole(user.role);
  const template = ROLE_TEMPLATES[templateKey] || ROLE_TEMPLATES.CUSTOM_ROLE;

  const modules = makeFullModules(false);
  // 1. Seed from template
  for (const mod of PERMISSION_MODULES) {
    const tRow = template.modules[mod.key] || {};
    for (const act of PERMISSION_ACTIONS) {
      modules[mod.key][act.key] = Boolean(tRow[act.key]);
    }
  }

  // 2. Apply user explicit overrides if present
  if (user.permissionProfile?.modules) {
    for (const mod of PERMISSION_MODULES) {
      const uRow = user.permissionProfile.modules[mod.key];
      if (uRow) {
        for (const act of PERMISSION_ACTIONS) {
          if (typeof uRow[act.key] === 'boolean') {
            modules[mod.key][act.key] = Boolean(uRow[act.key]);
          }
        }
      }
    }
  }

  // 3. Super Admin safeguard — primary SUPER_ADMIN always holds FULL_ADMIN unless explicitly using LIMITED_ADMIN
  if (user.role === 'SUPER_ADMIN') {
    for (const mod of PERMISSION_MODULES) {
      for (const act of PERMISSION_ACTIONS) {
        modules[mod.key][act.key] = true;
      }
    }
  }

  // 4. Field-level resolution
  const fields = buildFieldDefaults(template.fields);
  if (user.permissionProfile?.fields) {
    for (const f of SENSITIVE_FIELDS) {
      const override = user.permissionProfile.fields[f.key];
      if (override) {
        fields[f.key] = {
          view: Boolean(override.view),
          edit: Boolean(override.edit),
        };
      }
    }
  }
  if (user.role === 'SUPER_ADMIN') {
    for (const f of SENSITIVE_FIELDS) {
      fields[f.key] = { view: true, edit: true };
    }
  }

  // Sync legacy RolePermissions flags onto field & module visibility if user has no explicit override on that field
  if (rolePermissions && user.role === 'SALESMAN') {
    if (user.permissionProfile?.fields?.sellingRate === undefined) {
      fields.sellingRate.view = rolePermissions.salesmanCanViewRates !== false;
    }
    if (user.permissionProfile?.fields?.creditLimit === undefined) {
      fields.creditLimit.view = rolePermissions.salesmanCanViewFinancialDetails !== false;
      fields.outstanding.view = rolePermissions.salesmanCanViewFinancialDetails !== false;
    }
  }

  // 5. Merge active time-bound Temporary Grants (unrevoked & unexpired)
  const activeTemporaryGrants = temporaryGrants.filter(g => {
    if (g.userId !== user.id || g.revoked) return false;
    const exp = Date.parse(g.expiresAt);
    return !Number.isNaN(exp) && exp > nowMs;
  });

  for (const grant of activeTemporaryGrants) {
    if (!modules[grant.module]) continue;
    for (const act of grant.actions) {
      modules[grant.module][act] = true;
    }
  }

  // Merge Menu & Submenu permissions
  const menuAccess = resolveEffectiveMenuPermissions(user, menuSettings, packerExpenseEnabled);

  return {
    templateKey,
    modules,
    fields,
    activeTemporaryGrants,
    menuAccess,
  };
}

export function resolveEffectiveMenuPermissions(
  user: User,
  menuSettings?: MenuPermissionSettings,
  packerExpenseEnabled = false
): EffectiveMenuPermissionSummary {
  const menus: Record<string, boolean> = {};
  const submenus: Record<string, boolean> = {};
  const actions: Record<string, Partial<Record<PermissionAction, boolean>>> = {};

  const registryKey = user.role === 'CUSTOM_EMPLOYEE' ? undefined : user.role;
  const roleDefs = registryKey ? ROLE_MENU_REGISTRY[registryKey] || [] : [];

  const roleMap = menuSettings?.roleDefaults?.[user.role] || {};
  const userGlobalOverride = menuSettings?.userOverrides?.[user.id] || {};
  const userProfileOverride = user.permissionProfile?.menuPermissions || {};

  for (const m of roleDefs) {
    // Default enabled state (PK_EXPENSES respects packerExpenseEnabled unless explicitly overridden)
    let enabled = m.key === 'PK_EXPENSES' ? packerExpenseEnabled : true;
    const rNode = roleMap[m.key];
    const uNode = userGlobalOverride[m.key] || userProfileOverride[m.key];

    if (user.role === 'SUPER_ADMIN') {
      enabled = true;
    } else {
      if (rNode && typeof rNode.enabled === 'boolean') enabled = rNode.enabled;
      if (uNode && typeof uNode.enabled === 'boolean') enabled = uNode.enabled;
    }
    menus[m.key] = enabled;

    const mergedActions: Partial<Record<PermissionAction, boolean>> = {};
    for (const act of PERMISSION_ACTIONS) {
      let actVal = enabled;
      if (user.role === 'SUPER_ADMIN') {
        actVal = true;
      } else {
        if (rNode?.actions && typeof rNode.actions[act.key] === 'boolean') {
          actVal = Boolean(rNode.actions[act.key]);
        }
        if (uNode?.actions && typeof uNode.actions[act.key] === 'boolean') {
          actVal = Boolean(uNode.actions[act.key]);
        }
      }
      mergedActions[act.key] = actVal;
    }
    actions[m.key] = mergedActions;

    for (const sub of m.submenus) {
      let subEnabled = enabled;
      if (user.role === 'SUPER_ADMIN') {
        subEnabled = true;
      } else {
        if (rNode?.submenus && typeof rNode.submenus[sub.key] === 'boolean') {
          subEnabled = Boolean(rNode.submenus[sub.key]);
        }
        if (uNode?.submenus && typeof uNode.submenus[sub.key] === 'boolean') {
          subEnabled = Boolean(uNode.submenus[sub.key]);
        }
      }
      submenus[sub.key] = enabled && subEnabled;
    }
  }

  return { menus, submenus, actions };
}

export function hasMenuPermission(
  effective: EffectivePermissionSummary,
  role: UserRole,
  menuKey: string,
  submenuKey?: string,
  action?: PermissionAction
): boolean {
  if (role === 'SUPER_ADMIN') return true;
  if (!effective.menuAccess) return true;
  if (effective.menuAccess.menus[menuKey] === false) return false;
  if (submenuKey && effective.menuAccess.submenus[submenuKey] === false) return false;
  if (action && effective.menuAccess.actions[menuKey]?.[action] === false) return false;
  return true;
}

export function hasModulePermission(
  effective: EffectivePermissionSummary,
  module: PermissionModule,
  action: PermissionAction,
  shopId?: string
): boolean {
  // Check base + user-level + non-shop-scoped temp grants first
  if (effective.modules[module]?.[action]) {
    // Verify if the grant came ONLY from a shop-scoped temp grant
    const hasShopScopedOnly =
      effective.activeTemporaryGrants.some(
        g => g.module === module && g.actions.includes(action) && Boolean(g.shopId)
      );
    if (!hasShopScopedOnly) return true;
    if (!shopId) return true;
    return effective.activeTemporaryGrants.some(
      g => g.module === module && g.actions.includes(action) && (!g.shopId || g.shopId === shopId)
    );
  }
  return false;
}

export function canViewField(effective: EffectivePermissionSummary, field: SensitiveFieldKey): boolean {
  return Boolean(effective.fields[field]?.view);
}

export function canEditField(effective: EffectivePermissionSummary, field: SensitiveFieldKey): boolean {
  return Boolean(effective.fields[field]?.edit);
}
