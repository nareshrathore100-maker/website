export type UserRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'DESIGN_MANAGER'
  | 'BILLER'
  | 'SALESMAN'
  | 'DELIVERY_BOY'
  | 'RETAILER'
  | 'PACKER'
  | 'CUSTOM_EMPLOYEE';

export type EmploymentStatus = 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'RESIGNED';

export type PermissionModule =
  | 'DASHBOARD'
  | 'USERS'
  | 'ROLES'
  | 'ORDERS'
  | 'BILLING'
  | 'PACKING'
  | 'DELIVERY'
  | 'SHOPKEEPERS'
  | 'FINANCE'
  | 'PRODUCTS'
  | 'INVENTORY'
  | 'SUPPLIERS'
  | 'MONITORING'
  | 'COMPLAINTS'
  | 'CMS'
  | 'SCHEMES'
  | 'REPORTS'
  | 'SETTINGS'
  | 'WAREHOUSE'
  | 'MANUFACTURING'
  | 'BRANCHES';

export type PermissionAction =
  | 'VIEW'
  | 'ADD'
  | 'EDIT'
  | 'DELETE'
  | 'SUBMIT'
  | 'APPROVE'
  | 'REJECT'
  | 'VERIFY'
  | 'PUBLISH'
  | 'HOLD'
  | 'RELEASE'
  | 'EXPORT'
  | 'PRINT'
  | 'DOWNLOAD'
  | 'VIEW_REPORTS'
  | 'ASSIGN'
  | 'REASSIGN'
  | 'MANAGE_ACCESS';

export type PermissionTemplateKey =
  | 'FULL_ADMIN'
  | 'LIMITED_ADMIN'
  | 'DESIGN_MANAGER'
  | 'BILLER'
  | 'SENIOR_BILLER'
  | 'SALESMAN'
  | 'SENIOR_SALESMAN'
  | 'PACKER'
  | 'DELIVERY_BOY'
  | 'CUSTOM_ROLE';

export type ModulePermissionMap = Partial<Record<PermissionModule, Partial<Record<PermissionAction, boolean>>>>;

export type SensitiveFieldKey =
  | 'purchaseRate'
  | 'sellingRate'
  | 'profitMargin'
  | 'creditLimit'
  | 'outstanding'
  | 'paymentDetails'
  | 'salary'
  | 'employeeDocuments'
  | 'gstDetails'
  | 'customerPersonalDetails';

export interface FieldPermissionRule {
  view: boolean;
  edit: boolean;
}

export type FieldPermissionMap = Partial<Record<SensitiveFieldKey, FieldPermissionRule>>;

export const isAdminRole = (role?: UserRole | string): boolean =>
  role === 'SUPER_ADMIN' || role === 'ADMIN';

export interface MenuNodePermission {
  enabled: boolean;
  submenus?: Record<string, boolean>;
  actions?: Partial<Record<PermissionAction, boolean>>;
}

export type RoleMenuPermissionMap = Record<string, MenuNodePermission>;

export interface MenuPermissionSettings {
  roleDefaults: Partial<Record<UserRole, RoleMenuPermissionMap>>;
  userOverrides: Record<string, RoleMenuPermissionMap>;
  updatedAt?: string;
  updatedBy?: string;
}

export interface EffectiveMenuPermissionSummary {
  menus: Record<string, boolean>;
  submenus: Record<string, boolean>;
  actions: Record<string, Partial<Record<PermissionAction, boolean>>>;
}

export interface UserPermissionProfile {
  templateKey: PermissionTemplateKey;
  modules?: ModulePermissionMap;
  fields?: FieldPermissionMap;
  menuPermissions?: RoleMenuPermissionMap;
  copiedFromUserId?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface TemporaryPermissionGrant {
  id: string;
  userId: string;
  userName: string;
  userRole?: UserRole;
  module: PermissionModule;
  actions: PermissionAction[];
  shopId?: string;
  shopName?: string;
  reason: string;
  grantedBy?: string;
  grantedById?: string;
  grantedByName?: string;
  grantedAt: string;
  expiresAt: string;
  revoked?: boolean;
  revokedAt?: string;
  revokedBy?: string;
}

export interface AccessHistoryEntry {
  id: string;
  timestamp: string;
  userId?: string;
  userName?: string;
  targetUserId?: string;
  targetUserName?: string;
  targetRole?: UserRole;
  actorId?: string;
  actorName?: string;
  changedBy?: string;
  action?: string;
  changeType?: 'TEMPLATE_APPLIED' | 'MATRIX_UPDATED' | 'FIELD_UPDATED' | 'COPIED_FROM_USER' | 'TEMP_GRANT_ADDED' | 'TEMP_GRANT_REVOKED' | 'ROLE_CHANGED';
  summary: string;
  oldValue?: string;
  newValue?: string;
  reason?: string;
}

export interface EffectivePermissionSummary {
  templateKey: PermissionTemplateKey;
  modules: Record<PermissionModule, Record<PermissionAction, boolean>>;
  fields: Record<SensitiveFieldKey, FieldPermissionRule>;
  activeTemporaryGrants: TemporaryPermissionGrant[];
  menuAccess?: EffectiveMenuPermissionSummary;
}

export interface UserEditHistoryEntry {
  id: string;
  timestamp: string;
  editedBy?: string;
  editedByRole?: UserRole;
  changedById?: string;
  changedByName?: string;
  field: string;
  oldValue: string;
  newValue: string;
  reason?: string;
}

export interface ActiveSessionInfo {
  tokenPreview: string;
  sessionId: string;
  userId: string;
  userName?: string;
  role: UserRole;
  deviceInfo: string;
  ipAddress: string;
  loginMethod: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: number;
}

export interface UserLoginRecord {
  timestamp: string;
  method: 'PASSWORD' | 'EMAIL_OTP' | 'PHONE_OTP' | 'ROLE_SWITCH';
  device: string;
  ip?: string;
}

export interface User {
  id: string;
  employeeId?: string;
  name: string;
  fatherName?: string;
  phone: string;
  alternatePhone?: string;
  email?: string;
  dob?: string;
  address?: string;
  village?: string;
  tehsil?: string;
  district?: string;
  state?: string;
  pincode?: string;
  panCard?: string;
  aadharCard?: string;
  panDocUrl?: string;
  aadharDocUrl?: string;
  joiningDate?: string;
  designation?: string;
  department?: string;
  reportingManagerId?: string;
  reportingManagerName?: string;
  assignedWarehouseId?: string;
  assignedBranchId?: string;
  role: UserRole;
  avatar?: string;
  assignedBeat?: string;
  assignedAreaIds?: string[];
  assignedVillages?: string[];
  assignedShopIds?: string[];
  villageFrequencies?: Record<string, number>;
  assignedVehicle?: string;
  assignedRoute?: string;
  assignedDeliveryAreaIds?: string[];
  retailerId?: string;
  username?: string;
  password?: string; // Only used in seed/create payloads; stripped in API responses
  mustChangePassword?: boolean;
  passwordLastChangedAt?: string;
  isApproved?: boolean;
  isBlocked?: boolean;
  isDisabled?: boolean;
  collectionEntryEnabled?: boolean;
  viewStockEnabled?: boolean;
  blockReason?: string;
  blockedBy?: string;
  blockedAt?: string;
  allowedLoginMethods?: ('PASSWORD' | 'EMAIL_OTP')[];
  loginHistory?: UserLoginRecord[];
  failedLoginAttempts?: number;
  lockedUntil?: string;
  lastLoginAt?: string;
  lastActivityAt?: string;
  lastActivityType?: string;
  lastActivitySummary?: string;
  lastPasswordResetAt?: string;
  tempPasswordExpiresAt?: string;
  currentTaskLabel?: string;
  salary?: number;
  salaryType?: 'FIXED_MONTHLY' | 'DAILY_WAGE' | 'PER_DAY_PLUS_INCENTIVE';
  bankName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  bankBranch?: string;
  upiId?: string;
  weeklyOffDay?: number; // 0 = Sunday .. 6 = Saturday
  allowedPaidLeavesPerMonth?: number;
  allowedPaidLeavesPerYear?: number;
  carryForwardLeaves?: number;
  dailyVisitTarget?: number;
  dailySalesTarget?: number;
  weeklySalesTarget?: number;
  monthlyTarget?: number;
  dailyCollectionTarget?: number;
  monthlyCollectionTarget?: number;
  newRetailerTarget?: number;
  status: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
  employmentStatus?: EmploymentStatus;
  permissionProfile?: UserPermissionProfile;
  editHistory?: UserEditHistoryEntry[];
  pendingProfileEdit?: {
    changes: Partial<User>;
    reason?: string;
    requestedAt: string;
  };
  currentLocation?: {
    lat: number;
    lng: number;
    address: string;
    updatedAt: string;
    accuracy?: number;
  };
  gpsConsentGiven?: boolean;
  gpsConsentAt?: string;
  dutyStatus?: 'ON' | 'OFF';
  dutyUpdatedAt?: string;
  billerPermissions?: BillerWorkPermissionProfile;
  designPermissions?: DesignManagerPermissionProfile;
  // Employee KYC & Role Terms Compliance
  employeeKycStatus?: EmployeeKycStatus;
  employeeKycDocuments?: EmployeeKycDocumentSummary[];
  employeeKycHistory?: EmployeeKycHistoryEntry[];
  employeeKycRemarks?: string;
  employeeKycSubmittedAt?: string;
  employeeKycReviewedAt?: string;
  employeeKycReviewedBy?: string;
  employeeKycOverrideActive?: boolean;
  employeeKycOverrideReason?: string;
  termsAcceptedVersionId?: string;
  termsAcceptedVersionNumber?: string;
  termsAcceptedAt?: string;
  termsRestricted?: boolean;
  termsOverrideActive?: boolean;
  termsOverrideReason?: string;
  preferredLanguage?: 'hi' | 'en';
  preferredTheme?: 'LIGHT' | 'DARK' | 'SYSTEM';
  isActive?: boolean;
  trackingConsent?: {
    consentGiven: boolean;
    consentAt?: string;
    dutyStatus: 'ON' | 'OFF';
    dutyToggledAt?: string;
  };
}

export interface DesignManagerPermissionProfile {
  editWebsiteLayout: boolean;
  manageBanners: boolean;
  createSchemeTemplates: boolean;
  editSchemeTemplates: boolean;
  submitSchemesForApproval: boolean;
  uploadWebsiteMedia: boolean;
  editShopkeeperProfileInfo: boolean;
  createPromoContent: boolean;
  viewContentAnalytics: boolean;
  manageCategoriesShowcase: boolean;
  publishContent: boolean;
  editContactFooterInfo: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export type BillerPermissionKey =
  | 'createBusyInvoiceRef'
  | 'uploadBusyPdf'
  | 'directBilling'
  | 'selfPacking'
  | 'submitPackingDetails'
  | 'packingCorrectionRequest'
  | 'deliveryAssignment'
  | 'deliveryReassignment'
  | 'creditOrderHandling'
  | 'paymentCollectionEntry'
  | 'viewDeliveryPending'
  | 'paymentCollectionInstructions'
  | 'deliveryDateModification'
  | 'deliveryExceptionApproval'
  | 'viewCentralCollections'
  | 'viewSalesmanOrdersMonitor'
  | 'viewProductStock'
  | 'viewProductRates'
  | 'allocatePayments'
  | 'verifyCollections'
  | 'takeOverPacking'
  | 'verifyDailyCollectionClosing'
  | 'reopenClosedDayClosing'
  | 'manageAreasBeatsVillages'
  | 'assignSalesmanArea'
  | 'assignDeliveryBoys'
  | 'verifyCashHandover'
  | 'bulkShopImport'
  | 'bulkItemImport'
  | 'openingBalanceManage'
  | 'manageRetailerApprovals'
  | 'manageBankingUpi'
  | 'verifyShopkeeperPayments'
  | 'viewLiveTracking'
  | 'resetShopkeeperPasswords'
  | 'viewPaymentControlCentre'
  | 'manageEmployeeKyc'
  | 'manageEmployeeTerms'
  | 'manageStockInward'
  | 'editStockInwardDateTime'
  | 'viewProfitAndLoss'
  | 'manageDayBook'
  | 'submitOfficeClosing'
  | 'viewReportHistory'
  | 'verifyExternalUpi'
  | 'exportDeliveryReports'
  | 'addProduct'
  | 'editProduct'
  | 'toggleProductVisibility'
  | 'markOutOfStock'
  | 'manageCompanies'
  | 'adjustStock'
  | 'overrideSortLock'
  | 'createAccountAdjustment'
  | 'reassignStuckPacking'
  | 'manageCatalogues'
  | 'manageDeliveryQueries'
  | 'manageRetailerUpdatesChat';

export interface BillerWorkPermissionProfile {
  createBusyInvoiceRef: boolean;
  uploadBusyPdf: boolean;
  directBilling: boolean;
  selfPacking: boolean;
  submitPackingDetails: boolean;
  packingCorrectionRequest: boolean;
  deliveryAssignment: boolean;
  deliveryReassignment: boolean;
  creditOrderHandling: boolean;
  paymentCollectionEntry: boolean;
  viewDeliveryPending: boolean;
  paymentCollectionInstructions: boolean;
  deliveryDateModification: boolean;
  deliveryExceptionApproval: boolean;
  viewCentralCollections?: boolean;
  viewSalesmanOrdersMonitor?: boolean;
  viewProductStock?: boolean;
  viewProductRates?: boolean;
  allocatePayments?: boolean;
  verifyCollections?: boolean;
  takeOverPacking?: boolean;
  verifyDailyCollectionClosing?: boolean;
  reopenClosedDayClosing?: boolean;
  manageAreasBeatsVillages?: boolean;
  assignSalesmanArea?: boolean;
  assignDeliveryBoys?: boolean;
  verifyCashHandover?: boolean;
  bulkShopImport?: boolean;
  bulkItemImport?: boolean;
  openingBalanceManage?: boolean;
  manageRetailerApprovals?: boolean;
  manageBankingUpi?: boolean;
  verifyShopkeeperPayments?: boolean;
  viewLiveTracking?: boolean;
  resetShopkeeperPasswords?: boolean;
  viewPaymentControlCentre?: boolean;
  manageEmployeeKyc?: boolean;
  manageEmployeeTerms?: boolean;
  manageStockInward?: boolean;
  editStockInwardDateTime?: boolean;
  viewProfitAndLoss?: boolean;
  manageDayBook?: boolean;
  submitOfficeClosing?: boolean;
  viewReportHistory?: boolean;
  verifyExternalUpi?: boolean;
  exportDeliveryReports?: boolean;
  addProduct?: boolean;
  editProduct?: boolean;
  toggleProductVisibility?: boolean;
  markOutOfStock?: boolean;
  manageCompanies?: boolean;
  adjustStock?: boolean;
  overrideSortLock?: boolean;
  createAccountAdjustment?: boolean;
  reassignStuckPacking?: boolean;
  manageCatalogues?: boolean;
  manageDeliveryQueries?: boolean;
  manageRetailerUpdatesChat?: boolean;
  disabledReason?: string;
  disabledReasons?: Partial<Record<BillerPermissionKey, string>>;
  updatedById?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export type CustomerCategory = 'RETAILER' | 'WHOLESALE' | 'OTHER' | 'WHOLESALER' | 'SUPER_STOCKIST';

export interface RetailerEditRequest {
  id?: string;
  shopName?: string;
  ownerName?: string;
  phone?: string;
  whatsappNumber?: string;
  alternatePhone?: string;
  email?: string;
  address?: string;
  city?: string;
  tehsil?: string;
  district?: string;
  state?: string;
  pincode?: string;
  village?: string;
  gstNumber?: string;
  gstRegistrationType?: 'REGULAR' | 'COMPOSITION' | 'UNREGISTERED';
  businessType?: string;
  billingName?: string;
  billingAddress?: string;
  deliveryAddress?: string;
  panCard?: string;
  aadharCard?: string;
  category?: CustomerCategory;
  photoUrl?: string;
  supportingDocUrl?: string;
  upiId?: string;
  fssaiNumber?: string;
  reason?: string;
  salesmanRecommendation?: string;
  requestedAt: string;
}

export interface Retailer {
  id: string;
  retailerCode?: string;
  shopName: string;
  ownerName: string;
  phone: string;
  whatsappNumber?: string;
  alternatePhone?: string;
  email?: string;
  panCard?: string;
  panNumber?: string;
  aadharCard?: string;
  aadharNumber?: string;
  gstNumber?: string;
  gstRegistrationType?: 'REGULAR' | 'COMPOSITION' | 'UNREGISTERED';
  businessType?: string;
  billingName?: string;
  billingAddress?: string;
  deliveryAddress?: string;
  fssaiNumber?: string;
  upiId?: string;
  address: string;
  city?: string;
  tehsil?: string;
  district?: string;
  state?: string;
  pincode?: string;
  village: string;
  villageId?: string;
  remarks?: string;
  beatId?: string;
  areaId?: string;
  areaName?: string;
  assignedSalesmanId?: string;
  category: CustomerCategory;
  creditLimit: number;
  requestedCreditLimit?: number;
  currentDue: number;
  openingBalance?: number;
  openingBalanceType?: 'DEBIT' | 'CREDIT' | 'NONE';
  openingBalanceAsOnDate?: string;
  openingBalanceRemarks?: string;
  allowAdvancePayment?: boolean;
  loyaltyPoints?: number;
  lat: number;
  lng: number;
  photoUrl?: string;
  kycDocs?: {
    aadharUrl?: string;
    panUrl?: string;
    gstUrl?: string;
    otherUrl?: string;
  };
  lastVisitDate?: string;
  lastOrderAmount?: number;
  applicationStatus?: 'PENDING' | 'UNDER_REVIEW' | 'MORE_INFO_REQUIRED' | 'APPROVED' | 'REJECTED';
  reviewNote?: string;
  approvalHistory?: Array<{
    id: string;
    action: 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'VILLAGE_UPDATED' | 'MORE_INFO_REQUIRED' | 'STATUS_CHANGED';
    villageId?: string;
    villageName?: string;
    note?: string;
    actorId: string;
    actorName: string;
    actorRole: UserRole;
    timestamp: string;
  }>;
  status: 'APPROVED' | 'PENDING_APPROVAL' | 'BLOCKED';
  registrationSource: 'SELF' | 'SELF_WEB' | 'SALESMAN' | 'ADMIN' | 'BILLER' | 'BULK_IMPORT';
  registeredBySalesmanId?: string;
  loginId?: string;
  loginPassword?: string;
  pendingPasswordHash?: string;
  mustChangePassword?: boolean;
  kycStatus?: KycStatus;
  kycConsentGiven?: boolean;
  kycConsentAt?: string;
  kycDocuments?: KycDocumentSummary[];
  kycHistory?: KycHistoryEntry[];
  kycRejectionReason?: string;
  missingDocumentsRequested?: KycDocType[];
  welcomeEmailStatus?: 'NOT_SENT' | 'SENT' | 'PENDING' | 'FAILED';
  welcomeEmailSentAt?: string;
  lastLoginAt?: string;
  lastPasswordResetAt?: string;
  createdAt?: string;
  favouriteProductIds?: string[];
  pendingEditRequest?: RetailerEditRequest;
  orderLocked?: boolean;
  orderLockReason?: string;
  orderLockedAt?: string;
  orderLockedBy?: string;
  orderLockRemarks?: string;
  unlockCondition?: string;
  orderUnlockCondition?: string;
  unlockedAt?: string;
  unlockedBy?: string;
  fullLoginLocked?: boolean;
  fullLockReason?: string;
  fullLockedBy?: string;
  fullLockedAt?: string;
  creditLimitMode?: 'ALLOW_ABOVE' | 'BLOCK_CREDIT_ALLOW_PREPAID' | 'BLOCK_ALL_ABOVE';
  manualHold?: boolean;
  manualHoldReason?: string;
  manualHoldReleaseCondition?: string;
  manualHoldBy?: string;
  manualHoldAt?: string;
  holdMode?:
    | 'ACTIVE'
    | 'ORDER_HOLD'
    | 'TEMPORARY_HOLD'
    | 'PAYMENT_HOLD'
    | 'CREDIT_HOLD'
    | 'LOGIN_BLOCK'
    | 'INACTIVE_CLOSED';
  holdStartDate?: string;
  holdEndDate?: string;
  allowCashOnlyOverride?: boolean;
  holdHistory?: Array<{
    id: string;
    mode: string;
    active: boolean;
    reason: string;
    startDate?: string;
    endDate?: string;
    actorName: string;
    timestamp: string;
  }>;
  assignedWarehouseId?: string;
  assignedBranchId?: string;
  // Credit Customer Management (Official Accounting stays in BUSY)
  paymentType?: 'CASH' | 'CREDIT' | 'PARTIAL';
  creditFacilityEnabled?: boolean;
  allowedCreditDays?: number;
  creditOrderPermission?: boolean;
  creditStartDate?: string;
  creditReviewDate?: string;
  specialCreditInstructions?: string;
  temporaryCreditHold?: boolean;
  temporaryCreditHoldReason?: string;
  busyOutstandingAmount?: number;
  busyOutstandingUpdatedAt?: string;
  busyOutstandingUpdatedBy?: string;
}

export interface AreaRecord {
  id: string;
  areaName: string;
  areaCode: string;
  district: string;
  cityTown: string;
  description?: string;
  isActive: boolean;
  assignedSalesmanId?: string;
  assignedSalesmanName?: string;
  backupSalesmanId?: string;
  backupSalesmanName?: string;
  assignedDeliveryBoyId?: string;
  assignedDeliveryBoyName?: string;
  deliveryRouteName?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface Beat {
  id: string;
  beatCode?: string;
  name: string;
  areaId?: string;
  areaName?: string;
  villageList: string[];
  assignedSalesmanId: string;
  assignedSalesmanName?: string;
  backupSalesmanId?: string;
  backupSalesmanName?: string;
  visitFrequency?: 'WEEKLY' | 'FORTNIGHTLY' | 'CUSTOM' | 'DAILY';
  dayOfWeek: string;
  routeSequence?: number;
  isActive?: boolean;
  totalShops: number;
}

export interface SalesmanAreaAssignment {
  id: string;
  salesmanId: string;
  salesmanName: string;
  salesmanEmployeeId?: string;
  assignmentMode: 'COMPLETE_AREA' | 'SELECTIVE';
  assignmentDate?: string;
  areaIds: string[];
  beatIds: string[];
  villageIds: string[];
  routeSequenceVillages?: string[];
  shopIds: string[];
  backupSalesmanId?: string;
  backupSalesmanName?: string;
  visitFrequency: 'WEEKLY' | 'FORTNIGHTLY' | 'CUSTOM';
  customDays?: string[];
  effectiveDate: string;
  status: 'ACTIVE' | 'PAUSED' | 'REASSIGNED' | 'ENDED';
  pausedReason?: string;
  notes?: string;
  assignedById: string;
  assignedByName: string;
  assignedByRole?: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface SalesmanAssignmentHistoryEntry {
  id: string;
  assignmentId: string;
  action: 'ASSIGNED' | 'REASSIGNED' | 'SALESMAN_CHANGED' | 'BACKUP_UPDATED' | 'PAUSED' | 'RESUMED' | 'ENDED';
  previousSalesmanId?: string;
  previousSalesmanName?: string;
  newSalesmanId?: string;
  newSalesmanName?: string;
  areaCount: number;
  beatCount: number;
  villageCount: number;
  shopCount: number;
  effectiveDate?: string;
  reason?: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  timestamp: string;
}

export type ProductAvailability =
  | 'AVAILABLE'
  | 'TEMPORARILY_UNAVAILABLE'
  | 'DISCONTINUED'
  | 'HIDDEN_FROM_SHOPKEEPER';

export interface Product {
  id: string;
  name: string;
  hindiName: string;
  company?: string;
  brand?: string;
  description?: string;
  packingDetails?: string;
  category: 'EDIBLE_OIL' | 'GHEE' | 'SPICES' | 'BEVERAGES' | 'CONFECTIONERY' | 'GRAINS' | 'PAPER_CUPS' | 'NOODLES_SNACKS' | 'POOJA_HOME' | (string & {});
  unit: string;
  casePack: number;
  purchaseRate?: number; // Sensitive: stripped for RETAILER
  ratePerUnit?: number; // Sensitive: stripped for RETAILER
  mrp?: number;
  gstRate?: number;
  gstPercent?: number;
  hsnCode?: string;
  warehouseId?: string;
  stockCases?: number; // Sensitive: stripped for RETAILER
  minStockCases?: number;
  reservedCases?: number;
  damagedCases?: number;
  quarantineCases?: number;
  productCode?: string;
  barcode?: string;
  godownLocation?: string;
  availability?: ProductAvailability;
  isActive?: boolean;
  isArchived?: boolean;
  unavailableReason?: string;
  unavailableBy?: string;
  unavailableAt?: string;
  imageUrl?: string;
  additionalImages?: string[];
  packingSize?: string;
  looseUnit?: string;
  sellingRate?: number; // Protected strictly by Price & Amount Visibility Manager
  showOnWebsite?: boolean;
  showToShopkeeper?: boolean;
  showToSalesman?: boolean;
  showToPacker?: boolean;
  displayOrder?: number;
  isNewLaunch?: boolean;
  variant?: string;
  createdAt?: string;
  // Operational Unit Stock & Weighted Average Cost Tracking (Cost/Valuation stripped for unauthorized roles)
  openingStockUnits?: number;
  stockReceivedUnits?: number;
  soldUnits?: number;
  returnedUnits?: number;
  damagedWastageUnits?: number;
  adjustedUnits?: number;
  currentAvailableUnits?: number;
  lastPurchaseRate?: number;
  weightedAvgPurchaseRate?: number;
  stockValuation?: number;
  rateUpdatedAt?: string;
}

export interface ProductCategoryConfig {
  id: string;
  code: string;
  name: string;
  hindiName?: string;
  description?: string;
  imageUrl?: string;
  displayOrder: number;
  showOnWebsite?: boolean;
  isActive: boolean;
  createdAt?: string;
}

export interface BrandConfig {
  id: string;
  name: string;
  companyName?: string;
  tagline?: string;
  logoUrl?: string;
  displayOrder: number;
  showOnWebsite?: boolean;
  isActive: boolean;
  createdAt?: string;
}

export type SchemeType =
  | 'BUY_X_GET_Y'
  | 'BUY_ONE_GET_ONE'
  | 'PERCENT_DISCOUNT'
  | 'FIXED_DISCOUNT'
  | 'FLAT_SLAB_CASHBACK'
  | 'QUANTITY_BASED'
  | 'CARTON_BASED'
  | 'COMBO_SCHEME'
  | 'COMPANY_WISE'
  | 'CATEGORY_WISE'
  | 'RETAILER_SPECIAL'
  | 'TARGET_GIFT'
  | 'LIMITED_TIME'
  | 'FESTIVAL_SCHEME';

export type SchemeStackMode = 'BEST_ONLY' | 'STACKABLE' | 'HIGHEST_BENEFIT' | 'PRIORITY';

export interface PromoScheme {
  id: string;
  title: string;
  name?: string;
  type: SchemeType;
  description: string;
  company?: string;
  brand?: string;
  productIds?: string[];
  category?: string;
  buyQty?: number;
  freeQty?: number;
  freeProductId?: string;
  freeProductName?: string;
  minQty?: number;
  maxQty?: number;
  qtyBasis?: 'CARTON' | 'PIECE';
  minOrderValue?: number;
  discountPercent?: number;
  flatDiscountAmount?: number;
  maxBenefitAmount?: number;
  priority?: number;
  stackMode?: SchemeStackMode;
  targetCases?: number;
  targetGiftName?: string;
  eligibleCategories: CustomerCategory[];
  eligibleRetailerIds?: string[];
  applicableBeatIds?: string[];
  bannerUrl?: string;
  showBenefitToRetailer?: boolean;
  estimatedMarginImpactPercent?: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export interface OrderItem {
  productId: string;
  productName: string;
  company?: string;
  unit: string;
  casePack?: number;
  cartons?: number;
  pieces?: number;
  quantity: number;
  rate: number;
  total: number;
  appliedSchemeId?: string;
  freeQuantity?: number;
  freeItemName?: string;

  // Packing & Modification Audit fields
  originalQuantity?: number;
  originalCartons?: number;
  originalPieces?: number;
  packedQuantity?: number;
  packedCartons?: number;
  packedPieces?: number;
  shortQuantity?: number;
  extraQuantity?: number;
  damagedQuantity?: number;
  damageQuantity?: number;
  packingStatus?: 'PENDING' | 'PACKED' | 'SHORT' | 'OUT_OF_STOCK' | 'HOLD' | 'REPLACED' | 'REMOVED';
  packerNotes?: string;
  packingNote?: string;
  addedDuringPacking?: boolean;
  addedBy?: string;
  addedByRole?: UserRole;
  addedReason?: string;
  addedAt?: string;
  quantityChangeReason?: string;
  quantityChangedBy?: string;
  quantityChangedAt?: string;
  removedDuringPacking?: boolean;
  removedBy?: string;
  removedReason?: string;
  removedAt?: string;
  replacedFromProductId?: string;
  replacedFromProductName?: string;
  replacementReason?: string;
  replacementApprovedBy?: string;
  barcodeVerified?: boolean;
  packedChecked?: boolean;
  billerModifiedQty?: number;
  billerModifiedAt?: string;
  billerModifiedBy?: string;
  billerAdded?: boolean;
  billerRemoved?: boolean;
}

export type DeliverySubStatus =
  | 'CUSTOMER_NOT_AVAILABLE'
  | 'SHOP_CLOSED'
  | 'DELIVERY_REFUSED'
  | 'WRONG_ADDRESS'
  | 'PAYMENT_ISSUE'
  | 'OTHER_REASON';

export interface OrderItemDeliveryDetail {
  productId: string;
  productName: string;
  orderedQty: number;
  deliveredQty: number;
  remainingQty: number;
  reason?: string;
}

export type OrderStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'PENDING_PACKING'
  | 'PACKING_IN_PROGRESS'
  | 'PACKED'
  | 'PACKING_CORRECTION_PENDING'
  | 'PENDING_BILLING'
  | 'BILLING_IN_PROGRESS'
  | 'BILLED_DISPATCHED'
  | 'DELIVERY_SCHEDULED'
  | 'OUT_FOR_DELIVERY'
  | 'PARTIALLY_DELIVERED'
  | 'DELIVERED'
  | 'FAILED_DELIVERY'
  | 'CANCELLED';

export type OrderPrimaryWorkflowStage =
  | 'NEW_PENDING'
  | 'PACKING_IN_PROGRESS'
  | 'PACKED_BILL_PENDING'
  | 'BILLING_IN_PROGRESS'
  | 'READY_FOR_DELIVERY'
  | 'DELIVERY_ASSIGNED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED_COMPLETED'
  | 'ISSUES_HOLD'
  | 'CANCELLED_RETURNED';

export type BillerWorkflowSectionId =
  | OrderPrimaryWorkflowStage
  | 'PAYMENT_PENDING_VERIFICATION'
  | 'PENDING_DISCUSSIONS'
  | 'ALL_ORDERS';

export type OrderSourceFilter = 'ALL' | 'SHOPKEEPER' | 'SALESMAN' | 'BILLER';

export type OrderIssueHoldType =
  | 'PACKING_PROBLEM'
  | 'PRODUCT_UNAVAILABLE'
  | 'QUANTITY_MISMATCH'
  | 'BILLING_ERROR'
  | 'DELIVERY_FAILURE'
  | 'SHORT_PARTIAL_DELIVERY'
  | 'PAYMENT_VERIFICATION_ISSUE'
  | 'DISPUTE'
  | 'OTHER';

export interface OrderIssueHoldState {
  isBlocked: boolean;
  issueType: OrderIssueHoldType;
  reason: string;
  actionRequired?: string;
  responsibleEmployeeId?: string;
  responsibleEmployeeName?: string;
  previousWorkflowStage: OrderPrimaryWorkflowStage;
  previousStatus: OrderStatus;
  raisedAt: string;
  raisedById: string;
  raisedByName: string;
  resolvedAt?: string;
  resolvedById?: string;
  resolvedByName?: string;
  resolutionNote?: string;
}

export interface OrderWorkflowHistoryEntry {
  id: string;
  timestamp: string;
  fromStage?: OrderPrimaryWorkflowStage;
  toStage: OrderPrimaryWorkflowStage;
  action: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  note?: string;
}

export interface BillerWorkflowOrderRow extends Order {
  primaryWorkflowStage: OrderPrimaryWorkflowStage;
  normalizedSource: 'SHOPKEEPER' | 'SALESMAN' | 'BILLER';
  responsibleEmployeeName: string;
  lastUpdatedAt: string;
  derivedPaymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID' | 'PENDING_VERIFICATION';
  packingProgressPercent?: number;
  issueSummary?: {
    issueType: string;
    reason: string;
    responsibleEmployeeName: string;
    raisedAt: string;
    actionRequired: string;
    previousWorkflowStage?: OrderPrimaryWorkflowStage;
  };
}

export interface BillerWorkflowPaymentPendingItem {
  id: string;
  sourceId: string;
  kind: 'CASH_HANDOVER' | 'ONLINE_UPI' | 'EXTERNAL_UPI' | 'CHEQUE_CLEARANCE' | 'SALESMAN_COLLECTION' | 'DELIVERY_COLLECTION';
  ref: string;
  shopName: string;
  retailerId?: string;
  village: string;
  collectorName: string;
  mode: string;
  amount: number;
  date: string;
  status: string;
  orderNumber?: string;
}

export interface BillerWorkflowDiscussionItem {
  id: string;
  orderId: string;
  orderNumber: string;
  retailerName: string;
  village: string;
  recipientLabel: string;
  latestMessage: string;
  latestSenderName: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'SOLVED';
  createdAt: string;
  lastMessageAt: string;
  pendingMinutes: number;
  resolvedAt?: string;
  resolvedByName?: string;
  orderPrimaryStage?: OrderPrimaryWorkflowStage;
}

export interface BillerWorkflowCounts {
  NEW_PENDING: number;
  PACKING_IN_PROGRESS: number;
  PACKED_BILL_PENDING: number;
  BILLING_IN_PROGRESS: number;
  READY_FOR_DELIVERY: number;
  DELIVERY_ASSIGNED: number;
  OUT_FOR_DELIVERY: number;
  DELIVERED_COMPLETED: number;
  ISSUES_HOLD: number;
  CANCELLED_RETURNED: number;
  PAYMENT_PENDING_VERIFICATION: number;
  PENDING_DISCUSSIONS: number;
  ALL_ORDERS: number;
  deliveredToday: number;
  deliveredTotal: number;
  cancelledTotal: number;
  resolvedDiscussions: number;
  allTimePrimaryCounts: Record<OrderPrimaryWorkflowStage, number>;
  totalDbOrders: number;
}

export interface BillerWorkflowQueryResponse {
  section: BillerWorkflowSectionId;
  dateScope: 'TODAY_ACTIVE' | 'HISTORY' | 'ALL';
  todayDate: string;
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  counts: BillerWorkflowCounts;
  filterOptions: {
    villages: string[];
    salesmen: Array<{ id: string; name: string }>;
    packers: Array<{ id: string; name: string }>;
    deliveryBoys: Array<{ id: string; name: string }>;
  };
  orders: BillerWorkflowOrderRow[];
  paymentPendingItems: BillerWorkflowPaymentPendingItem[];
  pendingDiscussions: BillerWorkflowDiscussionItem[];
  resolvedDiscussions: BillerWorkflowDiscussionItem[];
}

export interface OrderTimelineEntry {
  step: string;
  label: string;
  timestamp: string;
  actorName?: string;
  note?: string;
}

export interface PhotoOrderPage {
  id: string;
  pageNumber: number;
  imageDataUrl: string;
  caption?: string;
  capturedAt?: string;
  rotationDeg?: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  orderMode?: 'MANUAL' | 'PHOTO';
  orderType?: 'MANUAL' | 'PHOTO_ORDER' | 'PHOTO';
  orderSource?: 'SHOPKEEPER_SELF' | 'SALESMAN_MANUAL' | 'SALESMAN_PHOTO' | 'BILLER_DIRECT' | 'ADMIN';
  orderSourceLabel?: 'Shopkeeper Self Order' | 'Salesman Order' | 'Biller Created Order';
  orderCategory?: 'BEAT_ORDER' | 'OUTSIDE_BEAT' | 'DIRECT_CALL';
  deliverySequence?: number;
  returnedForPackingHistory?: Array<{
    id: string;
    returnedAt: string;
    returnedById: string;
    returnedByName: string;
    reason: string;
    previousStatus?: string;
    packingVersion?: number;
  }>;
  photoPages?: PhotoOrderPage[];
  orderRemarks?: string;
  packerRemarks?: string;
  itemsEnteredByRole?: UserRole;
  itemsEnteredByName?: string;
  itemsEnteredAt?: string;
  retailerId: string;
  retailerName: string;
  retailerPhone: string;
  village: string;
  beatId: string;
  salesmanId: string;
  salesmanName: string;
  placedByRole?: 'SALESMAN' | 'RETAILER' | 'ADMIN' | 'BILLER' | 'REORDER';
  items: OrderItem[];
  subtotal: number;
  schemeDiscount: number;
  taxAmount: number;
  totalAmount: number;
  originalTotalAmount?: number;
  isEmergency: boolean;
  requiresAdminApproval?: boolean;
  approvedAt?: string;
  approvedBy?: string;
  status: OrderStatus;
  statusTimeline?: OrderTimelineEntry[];
  createdAt: string;

  // Packing details
  assignedPackerId?: string;
  assignedPackerName?: string;
  packerId?: string;
  packerName?: string;
  packerEmployeeId?: string;
  packerLoginId?: string;
  packingStartedAt?: string;
  packingCompletedAt?: string;
  packedAt?: string;
  packingDurationSeconds?: number;
  packedBoxesCount?: number;
  packedTheliCount?: number;
  packedKattaCount?: number;
  otherPackageCount?: number;
  totalNagCount?: number;
  packingNotes?: string;
  isPartiallyPacked?: boolean;
  unpackedItemsCount?: number;
  packingPriority?: 'URGENT' | 'TODAY_DELIVERY' | 'NORMAL' | 'HOLD';
  holdReason?: string;
  parentOrderId?: string;
  splitBackorderId?: string;
  postBillCorrectionPending?: boolean;
  packingPhotoUrl?: string;
  packingChecklist?: {
    allAvailableChecked: boolean;
    quantityVerified: boolean;
    missingChecked: boolean;
    extraItemApproved: boolean;
    nagCountEntered: boolean;
    remarksEntered: boolean;
    itemsMatched?: boolean;
    nagVerified?: boolean;
    qualityChecked?: boolean;
    invoiceAttached?: boolean;
  };
  packingAccountability?: {
    originalBookedBy: string;
    orderSource: string;
    packedBy?: string;
    packerEmployeeId?: string;
    packerLoginId?: string;
    packingStartedAt?: string;
    durationSeconds?: number;
    quantityModifiedBy?: string[];
    itemsAddedBy?: string[];
    approvedBy?: string[];
    completedAt?: string;
    cartonsCount?: number;
    theliCount?: number;
    kattaCount?: number;
    otherPackageCount?: number;
    totalNagCount?: number;
  };
  packingCorrections?: PackingCorrectionRecord[];
  updatedDuringPacking?: boolean;
  packingDiffSummary?: string;
  removedItems?: OrderItem[];
  currentOrderVersion?: number;
  originalOrderSnapshot?: OrderOriginalSnapshot;
  billerModifications?: BillerOrderModification[];
  packingClarifications?: PackingClarificationRequest[];
  priorityHistory?: OrderPriorityHistoryEntry[];
  packingVersions?: PackingVersionRecord[];
  activePackingRefNumber?: string;
  packingHoldInfo?: PackingHoldInfo;
  cartonPackageCount?: number;
  thailaPackageCount?: number;
  kattaPackageCount?: number;
  loosePackageCount?: number;
  packingMethod?: 'PHOTO_DIRECT' | 'DIGITAL_ITEMS' | 'HYBRID';
  packingType?: 'PACKER' | 'SELF_PACK';

  // BUSY ERP Invoice details
  busyInvoiceNumber?: string;
  busyInvoiceLink?: string; // Stripped for RETAILER
  busyInvoiceAmount?: number;
  gstAmount?: number;
  invoicePdfUrl?: string;
  busyBilledDate?: string;
  busyInvoiceDate?: string;
  busyGstDetails?: string;
  paymentTerms?: string;
  billRemarks?: string;
  busyBillingRemarks?: string;
  busySupportingDocUrl?: string;
  busySupportingDocName?: string;
  invoiceStatus?: 'DRAFT' | 'GENERATED' | 'AMENDMENT_REQUIRED' | 'AMENDED';
  busyAdjustmentStatus?: 'NONE' | 'PENDING_BUSY_AMENDMENT' | 'ADJUSTED';
  busyAdjustmentRef?: string;
  expectedDispatchDate?: string;
  expectedDeliveryDate?: string;
  actualDispatchDate?: string;
  billerId?: string;
  billerName?: string;

  // Delivery details
  deliveryBoyId?: string;
  deliveryBoyName?: string;
  deliveryBoyPhone?: string; // Stripped for RETAILER until BILLED_DISPATCHED / OUT_FOR_DELIVERY / DELIVERED
  assignedVehicle?: string;
  deliveryRemarks?: string;
  deliveryDateHistory?: {
    previousDate?: string;
    newDate: string;
    reason: string;
    changedBy: string;
    changedByRole: UserRole;
    changedAt: string;
  }[];
  deliveryStartedAt?: string;
  shopReachedAt?: string;
  deliveredAt?: string;
  receiverName?: string;
  receiverPhone?: string;
  receiverSignature?: string;
  deliveryOtp?: string;
  deliveryOtpVerified?: boolean;
  deliverySubStatus?: DeliverySubStatus;
  itemDeliveryDetails?: OrderItemDeliveryDetail[];
  deliveryProofCompletedAt?: string;
  nextDayProcessing?: boolean;
  failedDeliveryReason?: string;
  partialDeliveredReason?: string;
  returnedPackagesCount?: number;
  acknowledgementPhoto?: string;
  deliveryNotes?: string;
  whatsappPreview?: string;

  // Direct Billing & Self Packing + Collection Instructions + OTP Security + Delivery Control
  workflowMode?: 'NORMAL' | 'DIRECT_SELF_PACKING';
  billerEmployeeId?: string;
  billingCompletedAt?: string;
  selfPackingById?: string;
  selfPackingByName?: string;
  selfPackingByEmployeeId?: string;
  selfPackingRemarks?: string;
  selfPackingPhoto?: string;
  outerCartonCount?: number;
  billerPackingStartedAt?: string;
  packingVerificationStatus?: 'PENDING' | 'VERIFIED' | 'MISMATCH_FOUND';
  packingVerifiedById?: string;
  packingVerifiedBy?: string;
  packingVerifiedByEmployeeId?: string;
  packingVerifiedAt?: string;
  packingMismatchNote?: string;
  packingTakeoverReason?: string;
  packingTakeoverFromName?: string;
  packingTakeoverAt?: string;
  deliveryGoodsPhoto?: string;
  deliveryCartonPhoto?: string;
  deliveryShopPhoto?: string;
  deliveryOtpVerifiedAt?: string;
  deliveryOtpVerifiedById?: string;
  deliveryOtpVerifiedByName?: string;
  deliveryOtpVerifiedByEmployeeId?: string;
  deliveryDiscrepancyId?: string;
  revisionHistory?: Array<{
    id: string;
    timestamp: string;
    actorId: string;
    actorName: string;
    actorEmployeeId?: string;
    actorRole: UserRole;
    action: 'CREATED' | 'MODIFIED' | 'ADMIN_UNLOCK' | 'CORRECTION_APPLIED';
    reason?: string;
    previousTotal: number;
    newTotal: number;
    previousItems: OrderItem[];
    newItems: OrderItem[];
    invoiceImpactNote?: string;
  }>;
  unlockHistory?: Array<{
    id: string;
    unlockedById: string;
    unlockedByName: string;
    unlockedByEmployeeId?: string;
    unlockedAt: string;
    reason: string;
    invoiceImpactNote?: string;
    previousStatus: OrderStatus;
  }>;
  paymentType?: 'CASH' | 'CREDIT' | 'PARTIAL';
  creditApprovalStatus?: 'NOT_REQUIRED' | 'PENDING' | 'APPROVED' | 'REJECTED';
  collectionInstruction?:
    | 'NO_COLLECTION_CREDIT'
    | 'COLLECT_FULL'
    | 'COLLECT_PARTIAL'
    | 'COLLECT_PREVIOUS_DUE'
    | 'COLLECT_SPECIFIC_AMOUNT'
    | 'COLLECT_AS_PER_INSTRUCTION';
  collectionTargetAmount?: number;
  collectionInstructionNote?: string;
  deliveryPriority?: 'URGENT' | 'NORMAL' | 'SCHEDULED';
  deliveryOnHold?: boolean;
  deliveryHoldReason?: string;
  allowPartialDeliveryAssignment?: boolean;
  packageVerifiedByDelivery?: boolean;
  deliveryOtpSentAt?: string;
  deliveryOtpExpiresAt?: string;
  deliveryOtpDate?: string;
  deliveryOtpAttemptCount?: number;
  deliveryOtpLockedUntil?: string;
  deliveryOtpLastChannel?: 'SMS' | 'IN_APP_FALLBACK';
  packingProgressDraft?: PackingSessionProgress;
  emergencyOtpOverrideUsed?: boolean;
  emergencyOverrideId?: string;
  rescheduleRequest?: {
    requestedDate: string;
    reason: string;
    requestedById: string;
    requestedByName: string;
    requestedAt: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    reviewedByName?: string;
    reviewedAt?: string;
    reviewNote?: string;
  };
  updatedAt?: string;
  isHoldOrder?: boolean;
  paymentStatus?: string;
  deliveryAddress?: string;
  paymentCollectionMode?: string;
  assignedAt?: string;
  assignedByName?: string;
  primaryWorkflowStage?: OrderPrimaryWorkflowStage;
  billingInProgressAt?: string;
  billingStartedById?: string;
  billingStartedByName?: string;
  issueHoldState?: OrderIssueHoldState;
  workflowHistory?: OrderWorkflowHistoryEntry[];
}

export type PackingRequestType =
  | 'ADD_ITEM'
  | 'INCREASE_QTY'
  | 'DECREASE_QTY'
  | 'REPLACE_ITEM'
  | 'REMOVE_ITEM'
  | 'CORRECTION';

export interface PackingModificationRequest {
  id: string;
  orderId: string;
  orderNumber: string;
  retailerId: string;
  retailerName: string;
  requestType: PackingRequestType;
  productId: string;
  productName: string;
  company?: string;
  productCode?: string;
  originalQty?: number;
  requestedCartons?: number;
  requestedPieces?: number;
  requestedQty: number;
  replacementProductId?: string;
  replacementProductName?: string;
  replacementCartons?: number;
  replacementPieces?: number;
  replacementQty?: number;
  priceDifference?: number;
  schemeDifference?: string;
  shopkeeperConsent?: boolean;
  consentNote?: string;
  correctedNagCounts?: {
    cartons: number;
    theli: number;
    katta: number;
    other?: number;
  };
  reason: string;
  requestedById: string;
  requestedByName: string;
  requestedAt: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedByName?: string;
  reviewedByRole?: UserRole;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface PackingCorrectionRecord {
  id: string;
  orderId: string;
  requestedBy: string;
  approvedBy: string;
  reason: string;
  previousTotalNag: number;
  correctedTotalNag: number;
  itemChangesSummary: string;
  timestamp: string;
}

export interface PackingShortageReport {
  id: string;
  orderId: string;
  orderNumber: string;
  retailerId: string;
  retailerName: string;
  productId: string;
  productName: string;
  company?: string;
  orderedQty: number;
  availableStockUnits: number;
  packedQty: number;
  shortQty: number;
  reason: string;
  packerId: string;
  packerName: string;
  timestamp: string;
}

export type WarehouseDamageIssueType =
  | 'DAMAGED'
  | 'EXPIRED'
  | 'LEAKAGE'
  | 'BROKEN'
  | 'WRONG_PRODUCT'
  | 'OPEN_CARTON';

export interface WarehouseDamageReport {
  id: string;
  orderId?: string;
  orderNumber?: string;
  productId: string;
  productName: string;
  company?: string;
  issueType: WarehouseDamageIssueType;
  casesCount: number;
  piecesCount: number;
  totalUnits: number;
  reason: string;
  notes?: string;
  photoUrl?: string;
  reportedById: string;
  reportedByName: string;
  timestamp: string;
  quarantineStatus: 'QUARANTINED' | 'RETURNED_TO_SUPPLIER' | 'WRITTEN_OFF' | 'RESTORED_TO_STOCK';
  resolvedBy?: string;
  resolvedAt?: string;
}

export type PaymentMode =
  | 'CASH'
  | 'UPI'
  | 'PHONEPE_QR'
  | 'GPAY'
  | 'PAYTM'
  | 'NETBANKING'
  | 'BANK_TRANSFER'
  | 'CARD'
  | 'CHEQUE'
  | 'OTHER';

export interface PaymentAllocationItem {
  orderId?: string;
  orderNumber?: string;
  invoiceNumber: string;
  amount: number;
}

export interface PaymentCollection {
  id: string;
  retailerId: string;
  retailerName: string;
  village: string;
  orderId?: string;
  invoiceNumber?: string;
  allocatedInvoices?: PaymentAllocationItem[];
  paymentDate?: string;
  amount: number;
  mode: PaymentMode;
  collectedByRole: 'ADMIN' | 'SALESMAN' | 'DELIVERY_BOY' | 'RETAILER';
  collectorId: string;
  collectorName: string;
  chequeNumber?: string;
  chequeBank?: string;
  chequeDate?: string;
  upiTxnId?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  gatewayVerified?: boolean;
  bankAccountId?: string;
  upiAccountId?: string;
  paymentPurpose?: 'INVOICE_WISE' | 'MANUAL_ON_ACCOUNT';
  paymentMethodSnapshot?: {
    modeLabel: string;
    upiId?: string;
    bankName?: string;
    accountNumberMasked?: string;
    accountHolderName?: string;
    ifscCode?: string;
  };
  verificationStatus?:
    | 'INITIATED'
    | 'PENDING'
    | 'PENDING_APPROVAL'
    | 'PENDING_CLOSING'
    | 'PENDING_VERIFICATION'
    | 'UNDER_VERIFICATION'
    | 'SUCCESS_UNDER_VERIFICATION'
    | 'INFO_REQUESTED'
    | 'CLARIFICATION_REQUESTED'
    | 'VERIFIED'
    | 'REJECTED'
    | 'REFUNDED'
    | 'REVERSED'
    | 'FAILED';
  verificationDueAt?: string;
  verifiedById?: string;
  verifiedByName?: string;
  verifiedAt?: string;
  adminRemarks?: string;
  verificationRemarks?: string;
  refundNote?: string;
  correctionRequestedNote?: string;
  screenshotUrl?: string;
  proofImageUrl?: string;
  receiptNumber: string;
  systemCollectionReceiptNumber?: string;
  receiptSourceType?: 'SYSTEM' | 'HARD_COPY';
  hardReceiptNumber?: string;
  receiptBookNumber?: string;
  hardReceiptPhotoUrl?: string;
  duplicateHardReceiptWarning?: boolean;
  submittedFromAlternatePhone?: boolean;
  payerName?: string;
  payerPhone?: string;
  gatewayProvider?: PaymentGatewayProvider;
  gatewayMode?: 'TEST' | 'LIVE';
  dynamicQrIntentId?: string;
  previousOutstandingSnapshot?: number;
  remainingOutstandingSnapshot?: number;
  salesmanCollectionId?: string;
  handoverId?: string;
  closingId?: string;
  voidedAt?: string;
  voidedBy?: string;
  voidReason?: string;
  receiptEditHistory?: Array<{
    id: string;
    previousReceiptNumber: string;
    newReceiptNumber: string;
    reason: string;
    actorId: string;
    actorName: string;
    timestamp: string;
  }>;
  timestamp: string;
  status: 'VERIFIED' | 'PENDING_APPROVAL' | 'REJECTED' | 'REVERSED' | 'FAILED';
  reversedReason?: string;
  notes?: string;
}

export type ReturnWorkflowStatus =
  | 'PENDING_APPROVAL'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'PICKUP_PENDING'
  | 'RECEIVED'
  | 'REPLACEMENT_ISSUED'
  | 'CREDIT_NOTE_COMPLETED';

export interface ReturnEntry {
  id: string;
  retailerId: string;
  retailerName: string;
  village: string;
  orderId?: string;
  invoiceNumber?: string;
  productId: string;
  productName: string;
  quantity: number;
  reason: 'DAMAGE' | 'EXPIRY' | 'SEAL_LEAK' | 'WRONG_ITEM' | 'SHORT_SUPPLY' | 'QUALITY_ISSUE' | 'EXCESS_STOCK' | 'OTHER';
  description?: string;
  creditAmount: number;
  reportedByRole: 'SALESMAN' | 'DELIVERY_BOY' | 'RETAILER';
  reporterName: string;
  photoUrl?: string;
  status: ReturnWorkflowStatus;
  reviewedBy?: string;
  timestamp: string;
}

export type ComplaintCategory =
  | 'ORDER_RELATED'
  | 'PRODUCT_QUALITY'
  | 'SHORT_QUANTITY'
  | 'WRONG_PRODUCT'
  | 'DAMAGED_LEAKAGE'
  | 'BILLING_ISSUE'
  | 'PAYMENT_ISSUE'
  | 'DELIVERY_DELAY'
  | 'SCHEME_DISCOUNT'
  | 'SALESMAN_BEHAVIOUR'
  | 'DELIVERY_STAFF'
  | 'RETURN_REPLACEMENT'
  | 'OTHER';

export type ComplaintStatus =
  | 'NEW'
  | 'OPEN'
  | 'SUBMITTED'
  | 'PENDING_REVIEW'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'UNDER_INVESTIGATION'
  | 'WAITING_FOR_CUSTOMER'
  | 'AWAITING_INFORMATION'
  | 'WAITING_FOR_ADMIN'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REJECTED'
  | 'REOPENED';

export interface ComplaintEntry {
  id: string;
  complaintNumber: string;
  retailerId: string;
  retailerName: string;
  contactNumber: string;
  category: ComplaintCategory;
  relatedOrderId?: string;
  relatedInvoiceNumber?: string;
  productId?: string;
  productName?: string;
  shortageQty?: number;
  description: string;
  photoUrl?: string;
  photoUrls?: string[];
  deliveryQueryId?: string;
  resolutionRemarks?: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: ComplaintStatus;
  assignedToUserId?: string;
  assignedToName?: string;
  assignedRole?: UserRole;
  internalNotes: { id: string; author: string; text: string; timestamp: string }[];
  customerReplies: { id: string; author: string; role: 'ADMIN' | 'BILLER' | 'RETAILER'; text: string; timestamp: string }[];
  rating?: number;
  feedback?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface SupplierEntry {
  id: string;
  name: string;
  companyName: string;
  phone: string;
  gstNumber?: string;
  address: string;
  outstandingPayable: number;
}

export interface PurchaseEntry {
  id: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  invoiceNumber: string;
  invoiceDate: string;
  items: {
    productId: string;
    productName: string;
    cases: number;
    ratePerCase: number;
    total: number;
  }[];
  totalAmount: number;
  paidAmount: number;
  type: 'PURCHASE' | 'PURCHASE_RETURN';
  createdAt: string;
}

export interface StockLedgerEntry {
  id: string;
  productId: string;
  productName: string;
  changeType: 'OPENING' | 'PURCHASE' | 'SALE' | 'ADJUSTMENT' | 'DAMAGE' | 'RETURN' | 'RESERVE' | 'TRANSFER';
  deltaCases: number;
  balanceAfterCases: number;
  godown: string;
  referenceId?: string;
  actorName: string;
  reason: string;
  timestamp: string;
}

export interface ManufacturingMaterial {
  id: string;
  name: string;
  unit: 'KG' | 'ROLL' | 'BOX';
  stockQty: number;
  minStockQty: number;
  costPerUnit: number;
}

export interface ManufacturingBatch {
  id: string;
  batchNumber: string;
  date: string;
  machineName: string;
  cupSize: '60ML' | '85ML' | 'CUSTOM_PRINTED';
  customerOrderName?: string;
  paperUsedKg: number;
  bottomRollUsedKg: number;
  producedCups: number;
  rejectedCups: number;
  wastageKg: number;
  packedCartons: number;
  rawMaterialCost: number;
  labourCost: number;
  electricityCost: number;
  packingCost: number;
  otherCost: number;
  totalBatchCost: number;
  status: 'COMPLETED' | 'DISPATCHED';
}

export type ExpenseStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'PENDING'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'PARTIALLY_APPROVED'
  | 'REJECTED'
  | 'REVISION_REQUIRED'
  | 'REIMBURSEMENT_PENDING'
  | 'PAID'
  | 'CLOSED';

export type ReimbursementStatus = 'NOT_REQUIRED' | 'PENDING' | 'PARTIAL' | 'PAID' | 'CLOSED';

export interface ExpenseAuditEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorEmployeeId?: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  remarks?: string;
  oldStatus?: string;
  newStatus?: string;
  amount?: number;
}

export interface StaffExpenseEntry {
  id: string;
  expenseNumber?: string;
  userId: string;
  employeeId?: string;
  userName: string;
  role: UserRole;
  date: string;
  category: string;
  categoryLabel?: string;
  subCategory?: string;
  kmDriven?: number;
  amount: number;
  description: string;
  routeOrShopName?: string;
  deliveryOrderRef?: string;
  vehicleNumber?: string;
  fuelLitres?: number;
  fuelRatePerLitre?: number;
  paidTo?: string;
  paymentMode?: PaymentMode | string;
  referenceNumber?: string;
  receiptPhotoUrl?: string;
  attachmentUrl?: string;
  notes?: string;
  deviceInfo?: string;
  ipAddress?: string;
  status: ExpenseStatus;
  submittedAt?: string;
  approvedAmount?: number;
  approverId?: string;
  approverEmployeeId?: string;
  approverName?: string;
  approverRole?: UserRole;
  approvedAt?: string;
  approvalRemarks?: string;
  rejectionReason?: string;
  revisionNote?: string;
  reimbursementStatus?: ReimbursementStatus;
  paidAmount?: number;
  pendingAmount?: number;
  reimbursementMode?: PaymentMode | string;
  reimbursementRef?: string;
  reimbursementDate?: string;
  reimbursementRemarks?: string;
  reimbursedById?: string;
  reimbursedByName?: string;
  isDuplicateWarning?: boolean;
  isDirectAdminEntry?: boolean;
  auditTrail?: ExpenseAuditEntry[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ExpenseCategoryConfig {
  id: string;
  code: string;
  nameEn: string;
  nameHi: string;
  applicableRoles: UserRole[];
  maxLimitPerClaim: number;
  requireReceipt: boolean;
  isFuelCategory?: boolean;
  isActive: boolean;
}

export interface ExpenseLimitConfig {
  dailyLimit: number;
  weeklyLimit: number;
  monthlyLimit: number;
}

export interface ExpensePolicySettings {
  packerExpenseEnabled: boolean;
  billerCanApproveSalesmanDelivery: boolean;
  billerCanApprovePacker: boolean;
  billerCanRecordReimbursement: boolean;
  requireSuperAdminForAdminExpense: boolean;
  allowPartialApproval: boolean;
  duplicateCheckEnabled: boolean;
  routeFuelRatePerKm?: number;
  roleLimits: Partial<Record<UserRole, ExpenseLimitConfig>>;
  employeeLimits: Record<string, Partial<ExpenseLimitConfig>>;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ExpenseCorrectionRequest {
  id: string;
  expenseId: string;
  expenseNumber?: string;
  requestedById: string;
  requestedByName: string;
  requestedByRole: UserRole;
  reason: string;
  requestedAmount?: number;
  requestedDescription?: string;
  requestedCategory?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedById?: string;
  reviewedByName?: string;
  reviewRemarks?: string;
  createdAt: string;
  reviewedAt?: string;
}

export type AttendanceStatus =
  | 'PRESENT'
  | 'ABSENT'
  | 'HALF_DAY'
  | 'LATE'
  | 'EARLY_LEAVING'
  | 'WEEKLY_OFF'
  | 'PAID_LEAVE'
  | 'UNPAID_LEAVE'
  | 'EMERGENCY_LEAVE'
  | 'COMPANY_HOLIDAY'
  | 'WFH'
  | 'LEAVE';

export interface AttendanceEntry {
  id: string;
  userId: string;
  userName: string;
  role: UserRole;
  date: string;
  status: AttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  lateMinutes?: number;
  earlyLeavingMinutes?: number;
  overtimeMinutes?: number;
  note?: string;
  modificationReason?: string;
  modifiedBy?: string;
  modifiedAt?: string;
  correctionStatus?: 'APPROVED' | 'PENDING' | 'REJECTED';
  exceptionApproved?: boolean;
  exceptionNote?: string;
}

export interface NilVisitEntry {
  id: string;
  retailerId: string;
  retailerName: string;
  village: string;
  salesmanId: string;
  salesmanName: string;
  reason: 'DUKAAN_BAND' | 'OWNER_ABSENT' | 'SUFFICIENT_STOCK' | 'PAYMENT_DISPUTE' | 'CALL_LATER';
  photoProofUrl?: string;
  notes?: string;
  gpsLocation?: {
    lat: number;
    lng: number;
  };
  timestamp: string;
}

export interface CallbackReminder {
  id: string;
  retailerId: string;
  retailerName: string;
  phone: string;
  village: string;
  salesmanId: string;
  scheduledTime: string;
  note: string;
  isDone: boolean;
}

export type VisitResultType =
  | 'ORDER_RECEIVED'
  | 'PAYMENT_COLLECTED'
  | 'ORDER_AND_PAYMENT'
  | 'SHOP_CLOSED'
  | 'OWNER_NOT_AVAILABLE'
  | 'CUSTOMER_BUSY'
  | 'WILL_GIVE_ORDER_LATER'
  | 'ORDER_ON_PHONE_LATER'
  | 'CALL_BACK_REQUIRED'
  | 'NO_STOCK_REQUIREMENT'
  | 'PURCHASED_FROM_OTHER'
  | 'OUTSTANDING_PAYMENT_ISSUE'
  | 'CREDIT_REQUIRED'
  | 'PRODUCT_SCHEME_INQUIRY'
  | 'CUSTOMER_NOT_INTERESTED'
  | 'SHOP_PERMANENTLY_CLOSED'
  | 'TEMPORARILY_CLOSED'
  | 'OTHER';

export type FollowUpMethod = 'PHONE_CALL' | 'WHATSAPP' | 'PHYSICAL_VISIT';

export interface ShopVisitEntry {
  id: string;
  retailerId: string;
  retailerName: string;
  village: string;
  beatId: string;
  salesmanId: string;
  salesmanName: string;
  visitDate: string;
  startTime: string;
  endTime: string;
  durationMinutes?: number;
  result: VisitResultType;
  reason?: string;
  notes?: string;
  shopkeeperFeedback?: string;
  nextFollowUpDate?: string;
  nextFollowUpTime?: string;
  followUpMethod?: FollowUpMethod;
  photoUrl?: string;
  gpsLocation?: {
    lat: number;
    lng: number;
    address?: string;
    accuracy?: number;
  };
  gpsVerified?: boolean;
  visitType?: 'BEAT' | 'OUTSIDE_BEAT';
  orderId?: string;
  orderNumber?: string;
  paymentId?: string;
  paymentRecordedAmount?: number;
  isProductive?: boolean;
}

export type FollowUpCompletionResult =
  | 'ORDER_RECEIVED'
  | 'CALL_AGAIN'
  | 'CUSTOMER_NOT_RESPONDING'
  | 'ORDER_REFUSED'
  | 'VISIT_REQUIRED'
  | 'RESCHEDULED'
  | 'PAYMENT_PROMISED';

export interface FollowUpEntry {
  id: string;
  retailerId: string;
  retailerName: string;
  contactPerson: string;
  phone: string;
  village: string;
  salesmanId: string;
  salesmanName: string;
  previousVisitDate?: string;
  followUpDate: string;
  followUpTime: string;
  method: FollowUpMethod;
  reason: string;
  notes?: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'PENDING' | 'COMPLETED' | 'RESCHEDULED';
  completionResult?: FollowUpCompletionResult;
  completionNote?: string;
  completedAt?: string;
  relatedOrderId?: string;
  billerActionNote?: string;
  billerActionBy?: string;
  billerActionAt?: string;
  createdAt: string;
}

export interface MissedVisitEntry {
  id: string;
  retailerId: string;
  retailerName: string;
  village: string;
  salesmanId: string;
  salesmanName: string;
  date: string;
  reason: 'TIME_SHORTAGE' | 'ROUTE_CHANGE' | 'SHOP_NOT_REACHABLE' | 'HOLIDAY' | 'OTHER';
  notes?: string;
  timestamp: string;
}

export interface ShopNoteEntry {
  id: string;
  retailerId: string;
  salesmanId: string;
  salesmanName: string;
  note: string;
  timestamp: string;
}

export interface DayClosingReport {
  id: string;
  salesmanId: string;
  salesmanName: string;
  beatId: string;
  beatName: string;
  date: string;
  totalAssignedShops: number;
  visitedShops: number;
  ordersCount: number;
  totalOrderValue: number;
  nilVisitsCount: number;
  cashCollected: number;
  upiCollected: number;
  chequeCollected: number;
  totalCollected: number;
  pendingPaymentsCount?: number;
  newRetailersCount?: number;
  followUpsPendingCount?: number;
  dailyExpensesTotal?: number;
  kmTravelled?: number;
  notes?: string;
  submittedAt: string;
  status: 'SUBMITTED' | 'VERIFIED_BY_ADMIN';
  approvedBy?: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  hindiMessage: string;
  type: 'ORDER' | 'BILLING' | 'DELIVERY' | 'PAYMENT' | 'SCHEME' | 'EMERGENCY' | 'RETURN' | 'COMPLAINT' | 'EXPENSE' | 'SYSTEM' | 'SHOPKEEPER_REQUEST';
  targetRole?: UserRole | 'ALL';
  targetUserId?: string;
  timestamp: string;
  isRead: boolean;
  relatedId?: string;
  whatsappPreview?: string;
  smsPreview?: string;
}

export interface RolePermissions {
  // Shopkeeper Rights
  retailerCanSelfOrder: boolean;
  retailerCanViewStock: boolean;
  retailerCanRequestEdit: boolean;
  retailerCanEditOrderBeforeLock?: boolean;
  retailerBlockAboveCreditLimit: boolean;
  retailerShowPackageCount?: boolean;
  // Salesman Rights
  salesmanCanBookAboveCredit: boolean;
  salesmanCanGiveDiscount: boolean;
  salesmanCanAddRetailer: boolean;
  salesmanCanCollectCash: boolean;
  salesmanCanViewRates: boolean;
  salesmanCanViewAllShops?: boolean;
  salesmanCanViewFinancialDetails?: boolean;
  salesmanCanEditOrderBeforeLock?: boolean;
  salesmanCanRequestOrderEdit?: boolean;
  salesmanVisitRequireGps?: boolean;
  salesmanVisitRequirePhoto?: boolean;
  productiveVisitRule?: 'ORDER_OR_PAYMENT' | 'ORDER_ONLY' | 'ORDER_AND_PAYMENT';
  // Packer Rights
  packerCanMarkOutOfStock: boolean;
  packerRequireNagCount: boolean;
  packerCanAddItems?: boolean;
  packerRequireApprovalForAdd?: boolean;
  packerRequireApprovalForIncrease?: boolean;
  packerRequireApprovalForReplacement?: boolean;
  packerCanHoldAndPartialDispatch?: boolean;
  // Biller Rights
  billerCanEditRates: boolean;
  billerCanCancelOrder: boolean;
  billerCanBypassPacking: boolean;
  billerCanApproveRetailers: boolean;
  billerCanManagePasswords: boolean;
  billerCanChangeProductAvailability: boolean;
  billerCanApprovePackingChanges?: boolean;
  billerCanCreatePhoneOrder?: boolean;
  billerCanEditBills?: boolean;
  billerRequireAdminApprovalForBillEdit?: boolean;
  billerCanCorrectPayments?: boolean;
  billerCanApprovePayments?: boolean;
  billerRequireAdminApprovalForLargePayment?: boolean;
  billerPaymentApprovalThreshold?: number;
  billerCanTempLockOrders?: boolean;
  billerCanFullLockAccounts?: boolean;
  billerCanSendNotices?: boolean;
  billerCanAssignDelivery?: boolean;
  billerCanManageProducts?: boolean;
  billerRequireAdminApprovalForPriceChange?: boolean;
  billerCanManageComplaints?: boolean;
  billerCanViewSalesmanMonitor?: boolean;
  billerCanViewPackerMonitor?: boolean;
  billerCanViewDeliveryMonitor?: boolean;
  billerCanManageNotifications?: boolean;
  billerCanManageTerms?: boolean;
  billerCanManageContacts?: boolean;
  billerCanViewLiveTracking?: boolean;
  billerCanVerifyKyc?: boolean;
  billerCanResetShopkeeperPasswords?: boolean;
  billerCanViewPaymentControlCentre?: boolean;
  billerCanVerifyEmployeeKyc?: boolean;
  packerCanRemoveItemsDuringPacking?: boolean;
  // Delivery Boy Rights
  deliveryCanCollectPayment: boolean;
  deliveryCanLogReturn: boolean;
  deliveryRequirePhotoProof: boolean;
  deliveryRequireSignature?: boolean;
  deliveryCanViewInvoice?: boolean;
  deliveryBoyCanSelectDispatchShops?: boolean;
}

export type NoticeCategory =
  | 'PAYMENT_REMINDER'
  | 'OVERDUE_WARNING'
  | 'ORDER_LOCK_NOTICE'
  | 'BILL_CORRECTION'
  | 'SCHEME_UPDATE'
  | 'DELIVERY_UPDATE'
  | 'GENERAL_NOTICE';

export interface ShopkeeperNotice {
  id: string;
  retailerId: string;
  retailerName: string;
  title: string;
  message: string;
  category: NoticeCategory;
  sentById: string;
  sentByName: string;
  sentByRole: UserRole;
  createdAt: string;
  expiryDate?: string;
  readByRetailer?: boolean;
  readAt?: string;
}

export interface BillCorrectionRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  retailerId: string;
  retailerName: string;
  previousInvoiceNumber?: string;
  previousAmount: number;
  newInvoiceNumber: string;
  newAmount: number;
  newBusyInvoiceDate?: string;
  newBusyGstDetails?: string;
  newPaymentTerms?: string;
  newBillRemarks?: string;
  reason: string;
  busyAdjustmentRef?: string;
  requestedById: string;
  requestedByName: string;
  requestedByRole: UserRole;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
}

export interface PaymentCorrectionRecord {
  id: string;
  paymentId: string;
  receiptNumber: string;
  retailerId: string;
  retailerName: string;
  previousAmount: number;
  newAmount: number;
  previousMode: PaymentMode;
  newMode: PaymentMode;
  reason: string;
  requestedById: string;
  requestedByName: string;
  requestedByRole: UserRole;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedByName?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface ProductChangeRequest {
  id: string;
  productId: string;
  productName: string;
  requestedUpdates: Partial<Product>;
  reason: string;
  requestedById: string;
  requestedByName: string;
  requestedByRole: UserRole;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
}

export interface CompanySettings {
  companyName: string;
  tagline: string;
  ownerName: string;
  adminPhone: string;
  billerName: string;
  billerPhone: string;
  deliveryHotline?: string;
  address: string;
  cityStatePin: string;
  gstNumber: string;
  fssaiNumber?: string;
  instagramUrl: string;
  whatsappSupportNumber: string;
  termsAndConditions: string[];
  privacyPolicy?: string;
  deliveryPolicy?: string;
  returnPolicy?: string;
  paymentPolicy?: string;
  loyaltyEnabled?: boolean;
  loyaltyPointsPer1000?: number;

  // Website & Front Page Live CMS
  frontPageHeadline?: string;
  frontPageSubheading?: string;
  frontPageAnnouncement?: string;
  showAnnouncementBanner?: boolean;
  announcementBadgeText?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  bankBranch?: string;
  upiId?: string;
  minOrderValue?: number;
  orderCutOffTime?: string;
  highlightCategory?: string;
  manufacturingEnabled?: boolean;

  rolePermissions?: RolePermissions;

  // Admin Control Centre Workflow & Policy Settings
  orderWorkflowSettings?: OrderWorkflowSettings;
  billingPackingSettings?: BillingPackingSettings;
  deliverySettings?: DeliveryWorkflowSettings;
  collectionClosingSettings?: CollectionClosingSettings;
  shopkeeperCreditPolicy?: ShopkeeperCreditPolicySettings;
  accountAdjustmentApprovalLimit?: number;
  sortSequenceLocked?: boolean;
}

export interface OrderWorkflowSettings {
  whoCanCreateOrders: Array<'RETAILER' | 'SALESMAN' | 'BILLER' | 'ADMIN'>;
  whoCanEditBeforeLock: Array<'SALESMAN' | 'BILLER' | 'ADMIN'>;
  autoLockWhenBilled: boolean;
  autoLockWhenPackingStarts: boolean;
  lockAfterDelivered: boolean;
  whoCanApproveCorrections: Array<'BILLER' | 'ADMIN' | 'SUPER_ADMIN'>;
  whoCanUnlockOrders: Array<'ADMIN' | 'SUPER_ADMIN'>;
  shopkeeperSelfOrderEnabled: boolean;
  salesmanOrderBookingEnabled: boolean;
  billerOrderCreationEnabled: boolean;
  minOrderValue: number;
  maxOrderValueWithoutApproval: number;
}

export interface BillingPackingSettings {
  packerMode: 'PACKER_ONLY' | 'HYBRID_SELF_PACK_ALLOWED' | 'DIRECT_BILLING_ONLY';
  selfPackingEnabled: boolean;
  allowedSelfPackingBillerIds: string[];
  mandatoryPackingVerificationBeforeDispatch: boolean;
  billerCanReopenPacking: boolean;
  packingPhotoRequired: boolean;
  requireNagCount: boolean;
  requireBusyInvoiceBeforeDelivery: boolean;
}

export interface DeliveryWorkflowSettings {
  otpEnabled: boolean;
  otpExpiryMinutes: number;
  otpRetryLimit: number;
  otpResendCooldownSeconds: number;
  photoProofRule: 'MANDATORY' | 'OPTIONAL' | 'DISABLED';
  signatureRule: 'MANDATORY' | 'OPTIONAL' | 'DISABLED';
  receiverNameRule: 'MANDATORY' | 'OPTIONAL' | 'DISABLED';
  gpsRule: 'MANDATORY' | 'OPTIONAL' | 'DISABLED';
  partialDeliveryAllowed: boolean;
  rescheduleRequiresApproval: boolean;
  cashCollectionOnDeliveryAllowed: boolean;
  allowEmergencyOtpOverrideByDeliveryBoy?: boolean;
  allowedOtpOverrideRoles?: UserRole[];
  allowedOtpOverrideUserIds?: string[];
  deliveryBoyCanSelectDispatchShops?: boolean;
  liveTrackingEnabled?: boolean;
  dutyStartHour?: number;
  dutyEndHour?: number;
}

export interface CollectionClosingSettings {
  whoCanCollectPayments: Array<'SALESMAN' | 'DELIVERY_BOY' | 'BILLER' | 'ADMIN'>;
  upiProofRequired: boolean;
  bankTransferProofRequired: boolean;
  chequePhotoRequired: boolean;
  dailyCashClosingRequired: boolean;
  billerVerificationRequired: boolean;
  reopenClosedAccountRoles: Array<'ADMIN' | 'SUPER_ADMIN' | 'BILLER'>;
}

export interface ShopkeeperCreditPolicySettings {
  creditFacilityDefaultEnabled: boolean;
  defaultCreditDays: number;
  showPaymentDueToShopkeeper: boolean;
  showOpeningBalanceToShopkeeper?: boolean;
  autoHoldOnOverdue: boolean;
  allowCashOnlyWhenOnCreditHold: boolean;
  creditTermsSummaryHi?: string;
  creditTermsSummaryEn?: string;
}

export type AlertPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type AlertStatus = 'OPEN' | 'ASSIGNED' | 'RESOLVED' | 'CLOSED';

export interface SystemAlert {
  id: string;
  type?: string;
  alertType?:
    | 'PACKING_CORRECTION_PENDING'
    | 'BILL_CORRECTION_PENDING'
    | 'PAYMENT_DISPUTE'
    | 'HIGH_OUTSTANDING'
    | 'SHOPKEEPER_ORDER_HOLD'
    | 'STOCK_SHORTAGE'
    | 'EMPLOYEE_BLOCK_REQUEST'
    | 'DELIVERY_DELAY'
    | 'COMPLAINT_ESCALATION'
    | 'PENDING_APPROVAL'
    | 'FAILED_LOGIN_ATTEMPTS'
    | 'UNUSUAL_ACCOUNT_ACTIVITY'
    | string;
  title: string;
  description?: string;
  message?: string;
  severity?: AlertPriority;
  priority?: AlertPriority;
  status: AlertStatus;
  relatedId?: string;
  relatedUserId?: string;
  relatedUserName?: string;
  relatedOrderId?: string;
  relatedOrderNumber?: string;
  relatedRetailerId?: string;
  actionRequired?: string;
  assignedToUserId?: string;
  assignedToName?: string;
  resolutionNote?: string;
  createdAt: string;
  updatedAt?: string;
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface CreditDebitNote {
  id: string;
  noteNumber: string;
  type: 'CREDIT_NOTE' | 'DEBIT_NOTE';
  noteType?: 'CREDIT_NOTE' | 'DEBIT_NOTE';
  retailerId: string;
  retailerName: string;
  orderId?: string;
  orderNumber?: string;
  invoiceNumber?: string;
  amount: number;
  reason: string;
  busyAdjustmentRef?: string;
  status: 'OPEN' | 'APPLIED' | 'CANCELLED';
  createdBy?: string;
  createdById?: string;
  createdByName?: string;
  approvedBy?: string;
  approvedAt?: string;
  createdAt: string;
}

export interface LeaveRequest {
  id: string;
  userId: string;
  userName: string;
  role?: UserRole;
  userRole?: UserRole;
  fromDate: string;
  toDate: string;
  daysCount?: number;
  leaveType: 'PAID' | 'CASUAL' | 'SICK' | 'EMERGENCY' | 'UNPAID';
  convertedLeaveType?: 'PAID_LEAVE' | 'UNPAID_LEAVE' | 'HALF_DAY';
  adminAdjustedDates?: { fromDate: string; toDate: string };
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
}

export type AnnouncementAudience =
  | 'ALL_SHOPKEEPERS'
  | 'SELECTED_SHOPKEEPERS'
  | 'SPECIFIC_VILLAGE'
  | 'SPECIFIC_BEAT'
  | 'SELECTED_SALESMEN'
  | 'ALL_EMPLOYEES'
  | 'SELECTED_ROLES';

export interface TargetedAnnouncement {
  id: string;
  title: string;
  message: string;
  priority?: 'INFO' | 'IMPORTANT' | 'URGENT';
  category?:
    | 'NEW_SCHEME'
    | 'HOLIDAY_NOTICE'
    | 'DELIVERY_DELAY'
    | 'PAYMENT_REMINDER'
    | 'NEW_PRODUCT_LAUNCH'
    | 'IMPORTANT_COMPANY_NOTICE';
  audience: AnnouncementAudience;
  targetIds?: string[];
  targetRoles?: UserRole[];
  targetVillage?: string;
  targetBeatId?: string;
  startDate?: string;
  expiryDate?: string;
  createdBy?: string;
  createdById?: string;
  createdByName?: string;
  createdAt: string;
  approvalStatus?: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'PUBLISHED' | 'REJECTED';
  popupEnabled?: boolean;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export type CmsTemplateId =
  | 'FMCG_DISTRIBUTOR'
  | 'WHOLESALE_PORTAL'
  | 'PAPER_CUP_MFG'
  | 'DISPOSABLE_TRADING'
  | 'CORPORATE_BUSINESS'
  | 'MODERN_CATALOGUE';

export interface CmsSectionConfig {
  id: string;
  key: 'ANNOUNCEMENT' | 'HERO' | 'BANNERS' | 'STATS' | 'ABOUT' | 'SERVICES' | 'BRANDS' | 'CATEGORIES' | 'SCHEMES' | 'CATALOGUE' | 'FEATURED_PRODUCTS' | 'WHY_CHOOSE_US' | 'HOW_TO_ORDER' | 'ENQUIRY' | 'CONTACT' | 'FOOTER' | 'CUSTOM';
  label: string;
  visible: boolean;
  order: number;
  title?: string;
  subtitle?: string;
  description?: string;
  ctaText?: string;
  ctaTarget?: string;
  imageUrl?: string;
  bgColor?: string;
}

export interface ProductDisplayPatternSettings {
  layout: 'GRID' | 'HORIZONTAL_SLIDER' | 'CAROUSEL' | 'CATEGORY_WISE' | 'FEATURED_CARDS' | 'BRAND_WISE' | 'COMPACT_LIST';
  columnsDesktop: 2 | 3 | 4 | 5 | 6;
  columnsTablet: 2 | 3;
  columnsMobile: 1 | 2;
  maxProducts?: number;
  maxVisibleProducts?: number;
  imageRatio: '1:1' | '4:3' | '16:9';
  cardStyle: 'BORDERED' | 'SHADOWED' | 'MINIMAL' | 'COMPACT' | 'ELEVATED';
  sectionHeading?: string;
  sectionHeadingHi?: string;
  sectionBgColor?: string;
  sortBy: 'DISPLAY_ORDER' | 'NEWEST' | 'POPULAR' | 'MANUAL' | 'COMPANY_WISE';
  selectedProductIds?: string[];
  showCategoryFilter?: boolean;
  showBrandFilter?: boolean;
  showProductCode?: boolean;
  showBrandBadge?: boolean;
  showAvailabilityBadge?: boolean;
}

export interface CmsCustomSection {
  id: string;
  title: string;
  subtitle?: string;
  body: string;
  imageUrl?: string;
  ctaText?: string;
  visible: boolean;
  order: number;
}

export interface CmsBanner {
  id: string;
  title: string;
  subtitle: string;
  imageUrl?: string;
  linkText?: string;
  startDate?: string;
  expiryDate?: string;
  isActive: boolean;
}

export interface CmsContentSnapshot {
  templateId?: CmsTemplateId;
  themePresetName?: string;
  primaryColor?: string;
  accentColor?: string;
  highlightColor?: string;
  fontFamily?: 'PLUS_JAKARTA' | 'INTER' | 'POPPINS' | 'ROBOTO';
  logoUrl?: string;
  heroBannerUrl?: string;
  frontPageHeadline: string;
  frontPageHeadlineHi?: string;
  frontPageSubheading: string;
  frontPageSubheadingHi?: string;
  frontPageAnnouncement: string;
  frontPageAnnouncementHi?: string;
  showAnnouncementBanner: boolean;
  announcementBadgeText: string;
  aboutTitle?: string;
  aboutTitleHi?: string;
  aboutUsText?: string;
  aboutUsTextHi?: string;
  services?: Array<{ id: string; title: string; titleHi?: string; description: string; badge?: string }>;
  featuredBrands?: Array<{ id: string; name: string; tagline?: string }>;
  categoryShowcase?: Array<{ id: string; name: string; nameHi?: string; description?: string; imageUrl?: string; visible: boolean }>;
  whatsappNumber?: string;
  enquiryEnabled?: boolean;
  showSchemesOnWebsite?: boolean;
  sections?: CmsSectionConfig[];
  customSections?: CmsCustomSection[];
  productDisplayPattern?: ProductDisplayPatternSettings;
  headerMenuItems?: Array<{ id: string; label: string; target: string; visible: boolean }>;
  footerQuickLinks?: Array<{ id: string; label: string; target: string }>;
  contactPhone?: string;
  contactEmail?: string;
  contactAddress?: string;
  footerText?: string;
  footerTextHi?: string;
  paymentInstructions?: string;
  paymentInstructionsHi?: string;
  deliveryInstructions?: string;
  deliveryInstructionsHi?: string;
  customerSupportInfo?: string;
  customerSupportInfoHi?: string;
  importantNoticeBanner?: string;
  importantNoticeBannerHi?: string;
  privacyPolicy: string;
  termsAndConditions: string[];
  highlightCategory: string;
  minOrderValue: number;
  banners: CmsBanner[];
  productDisplayOrder: string[];
  featuredProductIds?: string[];
  hiddenFromShopkeeperIds?: string[];
  featuredCategories?: string[];
  featuredCompanies?: string[];
  seoTitle?: string;
  seoDescription?: string;
  ogImageUrl?: string;
  galleryImages?: Array<{ id: string; title: string; imageUrl: string; category?: string }>;
  updatedAt?: string;
  updatedBy?: string;
}

export interface CmsPublishedVersion {
  versionId: string;
  versionLabel?: string;
  publishedAt: string;
  publishedBy: string;
  note?: string;
  diffSummary?: string[];
  snapshot: CmsContentSnapshot;
}

export interface CmsState {
  draft: CmsContentSnapshot;
  published: CmsContentSnapshot;
  lastPublishedAt?: string;
  lastPublishedBy?: string;
  publishedHistory?: CmsPublishedVersion[];
}

export interface CustomerEnquiry {
  id: string;
  name: string;
  shopName?: string;
  phone: string;
  city?: string;
  message: string;
  source?: 'LANDING_PAGE' | 'CATALOGUE';
  status: 'NEW' | 'CONTACTED' | 'CONVERTED' | 'CLOSED';
  createdAt: string;
  adminNote?: string;
}

export interface CompanyHoliday {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  type: 'FESTIVAL' | 'NATIONAL' | 'WEEKLY_OFF' | 'COMPANY_SPECIAL';
  paid: boolean;
  optionalForFieldStaff?: boolean;
  note?: string;
  createdBy?: string;
  createdAt?: string;
}

export interface AttendanceRulePolicy {
  shiftStartTime: string; // "09:30"
  shiftEndTime: string; // "18:30"
  officeGraceMinutes: number;
  fieldGraceMinutes: number;
  halfDayThresholdMinutes: number;
  earlyLeavingThresholdMinutes: number;
  maxFreeLatePerMonth: number;
  lateDeductionType: 'FIXED_PER_LATE' | 'HALF_DAY_AFTER_LIMIT' | 'FULL_DAY_AFTER_LIMIT' | 'PER_MINUTE_DEDUCTION';
  fixedLatePenaltyAmount: number;
  perMinutePenaltyAmount: number;
  defaultWeeklyOffDay: number; // 0 = Sunday
  defaultPaidLeavesPerMonth: number;
  defaultPaidLeavesPerYear: number;
  carryForwardEnabled: boolean;
  payrollDivisorMode: 'CALENDAR_DAYS' | 'FIXED_30' | 'WORKING_DAYS';
  overtimeRatePerHour: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface SalaryAdvance {
  id: string;
  userId: string;
  userName: string;
  role: UserRole;
  date: string;
  amount: number;
  monthlyRecoveryAmount: number;
  recoveredAmount: number;
  balanceAmount: number;
  reason: string;
  status: 'ACTIVE' | 'SETTLED' | 'CANCELLED';
  approvedBy?: string;
  createdAt: string;
}

export interface PayrollAdjustment {
  id: string;
  type: 'BONUS' | 'DEDUCTION' | 'ARREAR' | 'INCENTIVE';
  amount: number;
  reason: string;
  addedBy: string;
  addedAt: string;
}

export interface PayrollRecord {
  id: string;
  userId: string;
  employeeId?: string;
  userName: string;
  role: UserRole;
  month: string; // YYYY-MM
  salaryType: 'FIXED_MONTHLY' | 'DAILY_WAGE' | 'PER_DAY_PLUS_INCENTIVE';
  baseSalary: number;
  totalMonthDays: number;
  presentDays: number;
  halfDays: number;
  weeklyOffDays: number;
  paidHolidayDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  absentDays: number;
  lateCount: number;
  deductibleLateCount: number;
  lateDeductionAmount: number;
  unpaidLeaveDeduction: number;
  overtimeHours: number;
  overtimeAmount: number;
  incentiveAmount: number;
  bonusAmount: number;
  advanceRecoveryAmount: number;
  grossPayable: number;
  netPayable: number;
  status: 'DRAFT' | 'APPROVED' | 'PAID';
  paymentMode?: 'BANK_TRANSFER' | 'UPI' | 'CASH' | 'CHEQUE';
  paymentReference?: string;
  paidAt?: string;
  lockedAt?: string;
  lockedBy?: string;
  adjustments: PayrollAdjustment[];
  generatedAt: string;
  generatedBy: string;
}

export type ThemeId = 'LIGHT' | 'MODERN_BLUE' | 'NAVY_GREY' | 'GREEN_WHITE' | 'DARK_PRO' | 'CUSTOM';

export interface ThemeSettings {
  activeTheme: ThemeId;
  customPrimaryColor: string;
  customAccentColor: string;
  sidebarStyle?: 'LIGHT' | 'DARK' | 'GRADIENT';
  updatedAt?: string;
  updatedBy?: string;
}

export interface IntegrationSettings {
  busyIntegrationMode: 'MANUAL_CSV_AND_PDF' | 'API_READY';
  busyCompanyCode?: string;
  busyApiEndpoint?: string;
  whatsappRelayMode: 'DEEP_LINK' | 'API_READY';
  smsGatewayMode: 'LOCAL_LOG' | 'API_READY';
  updatedAt?: string;
  updatedBy?: string;
}

export interface StaffWorkAssignment {
  id: string;
  userId: string;
  userName: string;
  title: string;
  description: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  dueDate?: string;
  status: 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED';
  assignedBy: string;
  createdAt: string;
  completedAt?: string;
}

export type DeliveryClosingLifecycleStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED_CORRECTION_REQUIRED'
  | 'REOPENED';

export type DeliveryPaymentStatusOption =
  | 'CASH'
  | 'UPI_ONLINE'
  | 'BANK_TRANSFER'
  | 'CHEQUE'
  | 'CREDIT_NO_PAYMENT'
  | 'PARTIAL_PAYMENT'
  | 'NO_COLLECTION_REQUIRED'
  | 'PAYMENT_PENDING';

export interface DeliveryClosingShopStatement {
  srNo: number;
  orderId: string;
  orderNumber: string;
  busyInvoiceNumber: string;
  retailerId: string;
  shopName: string;
  shopkeeperName?: string;
  areaName: string;
  beatName: string;
  villageName: string;
  deliveryStatus: string;
  invoiceAmount: number;
  paymentStatus: DeliveryPaymentStatusOption;
  cashCollected: number;
  upiCollected: number;
  bankTransferCollected: number;
  chequeCollected: number;
  pendingBalance: number;
  referenceNo?: string;
  reasonRemarks?: string;
}

export interface DeliveryClosingPreview {
  date: string;
  deliveryBoyId: string;
  deliveryBoyName: string;
  deliveryBoyEmployeeId?: string;
  vehicleNumber?: string;
  assignedRoute?: string;
  areaNames: string[];
  beatNames: string[];
  villageNames: string[];
  assignedOrdersCount: number;
  deliveredOrdersCount: number;
  partialOrdersCount: number;
  failedOrdersCount: number;
  rescheduledOrdersCount: number;
  pendingOrdersCount: number;
  returnedPackagesCount: number;
  cashCollected: number;
  upiCollected: number;
  bankTransferCollected: number;
  chequeCollected: number;
  totalCollected: number;
  creditUnpaidAmount: number;
  noCollectionRequiredCount: number;
  chequeCount: number;
  shopStatements: DeliveryClosingShopStatement[];
  unresolvedOrders: Array<{
    orderId: string;
    orderNumber: string;
    shopName: string;
    status: string;
    existingReason: string;
  }>;
}

export interface DeliveryDayClosing {
  id: string;
  reportNumber?: string;
  handoverRefNumber?: string;
  cashHandoverRefNumber?: string;
  deliveryBoyId: string;
  deliveryBoyEmployeeId?: string;
  deliveryBoyName: string;
  deliveryBoyPhone?: string;
  vehicleNumber?: string;
  assignedRoute?: string;
  date: string;
  areaNames?: string[];
  beatNames?: string[];
  villageNames?: string[];
  assignedOrdersCount: number;
  deliveredOrdersCount: number;
  failedOrdersCount: number;
  partialOrdersCount: number;
  rescheduledOrdersCount?: number;
  returnedPackagesCount: number;
  cashCollected: number;
  upiCollected: number;
  verifiedOnlineAmount?: number;
  pendingOnlineVerificationAmount?: number;
  externalUpiPendingAmount?: number;
  bankTransferCollected?: number;
  chequeCollected: number;
  creditUnpaidAmount?: number;
  pendingOutstandingAmount?: number;
  noCollectionRequiredCount?: number;
  totalCollected: number;
  pendingOrdersCount?: number;
  depositStatus?: 'PENDING' | 'DEPOSITED' | 'VERIFIED' | 'PARTIALLY_DEPOSITED' | 'PENDING_DEPOSIT';
  cashHandover?: {
    expectedCash: number;
    actualCashHandedOver: number;
    cashDifference: number;
    differenceReason?: string;
    handedOverToId?: string;
    handedOverToName?: string;
    handedOverAt?: string;
    chequeCount?: number;
    chequeStatus?: 'NONE' | 'RECEIVED' | 'DEPOSITED' | 'CLEARED';
    verificationStatus?: 'PENDING' | 'VERIFIED' | 'DISCREPANCY' | 'DISPUTED';
    verifiedById?: string;
    verifiedByName?: string;
    verifiedAt?: string;
  };
  shopStatements?: DeliveryClosingShopStatement[];
  remarks?: string;
  notes?: string;
  submittedAt: string;
  status: 'SUBMITTED' | 'VERIFIED_BY_ADMIN';
  closingStatus?: DeliveryClosingLifecycleStatus;
  verifiedBy?: string;
  verifiedById?: string;
  verifiedByRole?: UserRole;
  verifiedAt?: string;
  verificationNote?: string;
  rejectedReason?: string;
  reopenedReason?: string;
  reopenedAt?: string;
  reopenedBy?: string;
  assignedCount?: number;
  rows?: DeliveryClosingShopStatement[];
  onlineCollected?: number;
  dutyStartTime?: string;
  dutyEndTime?: string;
  handoverStatus?: string;
  auditHistory?: Array<{
    id?: string;
    timestamp: string;
    actorId?: string;
    actorName: string;
    actorRole: UserRole;
    action: string;
    note?: string;
    reason?: string;
  }>;
}

export interface GlobalSearchResult {
  id: string;
  type: 'ORDER' | 'RETAILER' | 'PRODUCT' | 'USER' | 'PAYMENT' | 'COMPLAINT' | 'SUPPLIER' | 'ATTENDANCE' | 'HOLIDAY' | 'EXPENSE' | 'DELIVERY' | 'COLLECTION';
  title: string;
  subtitle: string;
  meta?: string;
  status?: string;
  targetTab: string;
  entityId: string;
}

export interface SecurityPolicy {
  minPasswordLength: number;
  requireUppercase: boolean;
  requireNumber: boolean;
  requireSpecialChar: boolean;
  passwordExpiryDays: number;
  sessionExpiryHours: number;
  maxLoginAttempts: number;
  lockoutMinutes: number;
  twoFactorRequiredForAdmin?: boolean;
  require2FaForAdmins?: boolean;
  emailOtpEnabled: boolean;
  smtpConfigured: boolean;
  smtpStatusNote: string;
  alertOnPermissionChange: boolean;
  alertOnSuspiciousLogin: boolean;
  autoBackupEnabled: boolean;
  autoBackupIntervalHours: number;
  updatedAt: string;
  updatedBy?: string;
}

export interface DatabaseBackupRecord {
  id: string;
  filename: string;
  createdAt: string;
  createdBy: string;
  type: 'MANUAL' | 'PRE_RESTORE_SAFETY' | 'AUTO';
  sizeBytes: number;
  status: 'SUCCESS' | 'FAILED';
  note?: string;
}

export interface DbHealthStats {
  integrityCheck: string;
  dbSizeBytes: number;
  walSizeBytes: number;
  journalMode: string;
  activeSessionsCount: number;
  lastBackupAt?: string;
  lastBackupStatus?: string;
  tableCounts: Record<string, number>;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  address?: string;
  city?: string;
  location?: string;
  managerUserId?: string;
  managerName?: string;
  inchargeUserId?: string;
  inchargeName?: string;
  branchId?: string;
  isPrimary: boolean;
  isActive?: boolean;
  status?: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
}

export interface StockTransfer {
  id: string;
  transferNumber: string;
  fromWarehouseId: string;
  fromWarehouseName: string;
  toWarehouseId: string;
  toWarehouseName: string;
  productId: string;
  productName: string;
  cases?: number;
  quantityCases?: number;
  reason: string;
  status?: 'COMPLETED' | 'IN_TRANSIT' | 'CANCELLED';
  transferredBy?: string;
  createdById?: string;
  createdByName?: string;
  timestamp?: string;
  createdAt?: string;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  state?: string;
  managerUserId?: string;
  managerName?: string;
  phone?: string;
  gstNumber?: string;
  isActive?: boolean;
  status?: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  serverTime?: string;
  actorRole: UserRole;
  actorName: string;
  actorId?: string;
  actorEmployeeId?: string;
  deviceInfo?: string;
  recordId?: string;
  village?: string;
  shopkeeperName?: string;
  status?: string;
  approvalRef?: string;
  changeType?: 'RECORD_EDIT' | 'CONFIG_CHANGE' | 'RESTRICTED_CORRECTION' | 'SECURITY' | 'WORKFLOW';
  module?: PermissionModule | 'AUTH' | 'SYSTEM' | string;
  actionType:
    | 'ORDER_CREATE'
    | 'ORDER_MODIFY'
    | 'ORDER_UNLOCK'
    | 'PACKING_COMPLETE'
    | 'PACKING_VERIFY'
    | 'BILLING_SYNC'
    | 'DELIVERY_DISPATCH'
    | 'DELIVERY_CONFIRM'
    | 'DELIVERY_DISCREPANCY'
    | 'PAYMENT_COLLECT'
    | 'PAYMENT_REVERSAL'
    | 'SHOPKEEPER_APPROVE'
    | 'SHOPKEEPER_EDIT'
    | 'BALANCE_ADJUST'
    | 'FRONT_PAGE_UPDATE'
    | 'STAFF_UPDATE'
    | 'PRICE_CHANGE'
    | 'PRODUCT_AVAILABILITY'
    | 'PURCHASE_ENTRY'
    | 'STOCK_ADJUST'
    | 'INVENTORY_ADJUST'
    | 'MANUFACTURING_ENTRY'
    | 'COMPLAINT_UPDATE'
    | 'ADMIN_APPROVAL'
    | 'BULK_ACTION'
    | 'PERMISSION_UPDATE'
    | 'BROADCAST'
    | 'SALESMAN_MGMT'
    | 'VILLAGE_MGMT'
    | 'VISIT_LOG'
    | 'FOLLOWUP_LOG'
    | 'SHOP_TRANSFER'
    | 'WORK_REASSIGN'
    | 'PACKING_MODIFICATION'
    | 'WAREHOUSE_DAMAGE'
    | 'PACKING_CORRECTION'
    | 'PACKING_HOLD'
    | 'BILL_CORRECTION'
    | 'PAYMENT_CORRECTION'
    | 'RETAILER_LOCK'
    | 'NOTICE_SENT'
    | 'DELIVERY_SCHEDULE'
    | 'PRODUCT_CHANGE_REQUEST'
    | 'PHONE_ORDER'
    | 'KYC_VERIFICATION'
    | 'WELCOME_EMAIL'
    | 'PASSWORD_RESET'
    | 'ACCOUNT_STATUS'
    | 'EMPLOYEE_ACTIVITY'
    | 'CREDIT_DEBIT_NOTE'
    | 'CREDIT_AGREEMENT'
    | 'CREDIT_REMINDER'
    | 'SECURITY_POLICY'
    | 'SECURITY_EVENT'
    | 'DATABASE_BACKUP'
    | 'BACKUP_RESTORE'
    | 'SESSION_REVOKE'
    | 'WAREHOUSE_BRANCH'
    | 'CMS_PUBLISH'
    | 'POLICY_UPDATE'
    | 'PAYROLL_RUN'
    | 'ADVANCE_UPDATE'
    | 'HOLIDAY_POLICY'
    | 'ATTENDANCE_UPDATE'
    | 'THEME_UPDATE'
    | 'ENQUIRY_UPDATE'
    | 'DELIVERY_DAY_CLOSING'
    | 'COLLECTION_CLOSING'
    | 'WORK_ASSIGNMENT'
    | 'INTEGRATION_UPDATE'
    | 'SMART_NOTIFICATION'
    | 'RIGHTS_RESTRICTION'
    | 'TERMS_UPDATE'
    | 'TERMS_ACCEPT'
    | 'CONTACT_UPDATE'
    | 'DELIVERY_PROOF'
    | 'FOLLOWUP_TASK'
    | 'ORDER_MOD_REQUEST'
    | 'SUBSTITUTION_REQUEST'
    | 'BULK_IMAGE_UPDATE'
    | 'BILLER_PERMISSION'
    | 'SELF_PACKING'
    | 'DELIVERY_ASSIGNMENT'
    | 'CREDIT_CONTROL'
    | 'DELIVERY_OTP'
    | 'DELIVERY_COLLECTION'
    | 'VISIBILITY_SETTINGS'
    | 'SALESMAN_COLLECTION'
    | 'CASH_HANDOVER'
    | 'COLLECTION_CORRECTION'
    | 'PAYMENT_ALLOCATION'
    | 'INVOICE_UPDATE'
    | 'BUSY_RECONCILE'
    | 'EXPENSE_SUBMIT'
    | 'EXPENSE_APPROVAL'
    | 'EXPENSE_REIMBURSE'
    | 'EXPENSE_CORRECTION'
    | 'EXPENSE_CONFIG'
    | 'MENU_PERMISSION'
    | 'ADMIN_MGMT'
    | 'PHOTO_ORDER_BOOKED'
    | 'PACKER_ASSIGNED'
    | 'DESIGN_STUDIO_UPDATE'
    | 'SCHEME_TEMPLATE_ACTION'
    | 'PROFILE_REQUEST_REVIEW'
    | 'PROMO_NOTIFICATION_ACTION'
    | 'BANKING_SETTINGS'
    | 'CATALOGUE_PDF'
    | 'PRODUCT_MASTER'
    | 'AREA_MGMT'
    | 'SALESMAN_AREA_ASSIGN'
    | 'DELIVERY_BOY_MGMT'
    | 'TEAM_CHAT_CONTROL'
    | 'EXTERNAL_UPI_VERIFY'
    | 'DISPATCH_SELECTION'
    | 'ORDER_DISCUSSION_STATUS'
    | 'DELIVERY_ROUTE_START'
    | 'CASH_HANDOVER_VERIFY';
  targetTitle: string;
  description: string;
  oldValue?: string;
  newValue?: string;
  reason?: string;
  relatedId?: string;
  approvalDetails?: string;
  badge?: string;
  amount?: number;
}

// ============================================================================
// ADVANCED SHOPKEEPER EXPERIENCE, SMART NOTIFICATIONS, DELIVERY PROOF & CONTROLS
// ============================================================================

export type SmartNotificationCategory =
  | 'NEW_SCHEME'
  | 'SPECIAL_DISCOUNT'
  | 'BOGO_OFFER'
  | 'LIMITED_STOCK'
  | 'NEW_PRODUCT_LAUNCH'
  | 'COMPANY_SCHEME'
  | 'FESTIVAL_OFFER'
  | 'ORDER_REMINDER'
  | 'PAYMENT_REMINDER'
  | 'DELIVERY_UPDATE'
  | 'BUSINESS_NOTICE'
  | 'PRODUCT_UNAVAILABLE'
  | 'ACCOUNT_NOTICE'
  | 'CUSTOM';

export type SmartNotificationAudience =
  | 'ALL_SHOPKEEPERS'
  | 'SELECTED_SHOPKEEPERS'
  | 'COMPANY_WISE'
  | 'VILLAGE_WISE'
  | 'BEAT_WISE'
  | 'SALESMAN_WISE'
  | 'PRODUCT_BUYERS'
  | 'INACTIVE_SHOPKEEPERS'
  | 'PREVIOUS_SCHEME_BUYERS';

export interface SmartNotification {
  id: string;
  category: SmartNotificationCategory;
  titleEn: string;
  titleHi: string;
  contentEn: string;
  contentHi: string;
  bannerImageUrl?: string;
  company?: string;
  productId?: string;
  productName?: string;
  schemeId?: string;
  schemeDetails?: string;
  startDate: string;
  expiryDate: string;
  displayMode: 'POPUP' | 'DASHBOARD_BANNER' | 'BOTH' | 'SCHEME_CENTRE';
  priority: 'NORMAL' | 'IMPORTANT' | 'URGENT';
  showFrequency: 'EVERY_LOGIN' | 'FIRST_TIME_ONLY' | 'ONCE_PER_DAY';
  ctaText: string;
  ctaTextHi?: string;
  ctaTargetType: 'COMPANY' | 'PRODUCT' | 'SCHEME' | 'PAGE';
  ctaTargetValue: string;
  audienceType: SmartNotificationAudience;
  targetRetailerIds?: string[];
  targetCompany?: string;
  targetVillage?: string;
  targetBeatId?: string;
  targetSalesmanId?: string;
  targetProductId?: string;
  inactiveDaysThreshold?: number;
  targetSchemeId?: string;
  status: 'DRAFT' | 'PUBLISHED' | 'PAUSED' | 'ARCHIVED';
  createdById: string;
  createdByName: string;
  createdByRole: UserRole;
  createdAt: string;
  updatedAt?: string;
}

export interface NotificationReadRecord {
  id: string;
  notificationId: string;
  retailerId: string;
  retailerName: string;
  seenAt: string;
  dismissedAt?: string;
}

export interface NotificationActionRecord {
  id: string;
  notificationId: string;
  retailerId: string;
  retailerName: string;
  actionType: 'CTA_CLICK' | 'DISMISS' | 'VIEW_SCHEME';
  ctaTargetType?: string;
  ctaTargetValue?: string;
  clickedAt: string;
}

export type ShopkeeperRightKey =
  | 'ORDER_BOOKING'
  | 'ONLINE_PAYMENT'
  | 'SPECIFIC_COMPANY'
  | 'SPECIFIC_PRODUCT'
  | 'NEW_ORDER_TEMP'
  | 'ACCOUNT_RESTRICTED'
  | 'PROFILE_EDITING';

export interface ShopkeeperRestriction {
  id: string;
  retailerId: string;
  retailerName: string;
  rightKey: ShopkeeperRightKey;
  affectedCompanies?: string[];
  affectedProductIds?: string[];
  reason: string;
  internalNote?: string; // Stripped for RETAILER & SALESMAN
  restrictionType: 'TEMPORARY' | 'PERMANENT';
  expiryDate?: string;
  isActive: boolean;
  createdById: string;
  createdByName: string;
  createdByRole: UserRole;
  createdAt: string;
  reenabledAt?: string;
  reenabledBy?: string;
  reenabledReason?: string;
}

export type TermsTargetRole =
  | 'RETAILER'
  | 'SALESMAN'
  | 'BILLER'
  | 'PACKER'
  | 'DELIVERY_BOY'
  | 'ALL_EMPLOYEES';

export interface TermsVersion {
  id: string;
  versionNumber: string;
  title: string;
  titleHi: string;
  points: string[];
  pointsHi: string[];
  content?: string;
  contentHi?: string;
  effectiveDate: string;
  scope: 'ALL_SHOPKEEPERS' | 'SELECTED_SHOPKEEPERS' | 'ROLE_BASED';
  targetRole?: TermsTargetRole;
  targetRetailerIds?: string[];
  requireAcceptanceBeforeOrder: boolean;
  requireAcceptanceOnLogin?: boolean;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  publishedAt?: string;
  publishedBy?: string;
  createdAt: string;
}

export interface TermsAcceptanceRecord {
  id: string;
  termsVersionId: string;
  versionNumber: string;
  targetRole?: TermsTargetRole;
  retailerId: string;
  retailerName: string;
  userId?: string;
  userName?: string;
  userRole?: UserRole;
  ipAddress?: string;
  deviceInfo?: string;
  acceptedByUserId: string;
  acceptedByName: string;
  acceptedAt: string;
}

export interface ContactSettings {
  companyName?: string;
  companyNameHi?: string;
  companyPhone: string;
  whatsappNumber: string;
  whatsappButtonNumber: string;
  callButtonNumber: string;
  customerSupportPhone: string;
  orderBookingHelpPhone: string;
  paymentSupportPhone: string;
  complaintSupportPhone: string;
  email: string;
  officeAddress: string;
  officeAddressHi: string;
  businessHours: string;
  businessHoursHi: string;
  googleMapsUrl?: string;
  websiteUrl?: string;
  websiteFooterInfo?: string;
  websiteFooterInfoHi?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  youtubeUrl?: string;
  linkedinUrl?: string;
  status?: 'PUBLISHED' | 'DRAFT' | 'UNPUBLISHED';
  publishedAt?: string;
  publishedBy?: string;
  defaultSupportNumber: string;
  paymentInstructions?: string;
  paymentInstructionsHi?: string;
  deliveryInstructions?: string;
  deliveryInstructionsHi?: string;
  supportHoursNote?: string;
  importantNoticeText?: string;
  importantNoticeTextHi?: string;
  importantNoticeBanner?: string;
  importantNoticeBannerHi?: string;
  customerSupportInfo?: string;
  customerSupportInfoHi?: string;
  shopkeeperVisibleFields: string[];
  salesmanVisibleFields: string[];
  updatedAt?: string;
  updatedBy?: string;
}

export interface ContactSettingsVersion {
  id: string;
  versionLabel: string;
  snapshot: ContactSettings;
  action: 'SAVED_DRAFT' | 'PUBLISHED' | 'UNPUBLISHED' | 'RESTORED';
  actorId: string;
  actorName: string;
  timestamp: string;
  diffSummary?: string[];
}

export type CmsPolicyKey =
  | 'PRIVACY_POLICY'
  | 'RETURN_DAMAGE_POLICY'
  | 'DELIVERY_POLICY'
  | 'CREDIT_TERMS_DISPLAY'
  | 'SHOPKEEPER_HELP_SUPPORT';

export interface CmsPolicyVersion {
  id: string;
  versionNumber: string;
  title: string;
  titleHi: string;
  content: string;
  contentHi: string;
  status: 'PUBLISHED' | 'DRAFT' | 'UNPUBLISHED';
  savedAt: string;
  savedBy: string;
}

export interface CmsPolicyDocument {
  id: string;
  key: CmsPolicyKey;
  title: string;
  titleHi: string;
  content: string;
  contentHi: string;
  versionNumber: string;
  visibleOnWebsite: boolean;
  visibleInShopkeeperPortal: boolean;
  status: 'PUBLISHED' | 'DRAFT' | 'UNPUBLISHED';
  updatedAt: string;
  updatedBy: string;
  versionHistory?: CmsPolicyVersion[];
}

export interface CompanyDisplaySetting {
  id: string;
  companyName: string;
  displayName: string;
  hindiName: string;
  logoText?: string;
  accentColor: string;
  logoUrl?: string;
  displayOrder: number;
  isVisible: boolean;
  tagline?: string;
  taglineHi?: string;
}

export interface ProductViewRecord {
  id: string;
  userId: string;
  retailerId?: string;
  productId: string;
  viewedAt: string;
}

export type ReorderSuggestionCategory =
  | 'LAST_7_DAYS'
  | 'LAST_15_DAYS'
  | 'LAST_30_DAYS'
  | 'FREQUENTLY_ORDERED'
  | 'LONG_TIME_NOT_ORDERED'
  | 'REDUCED_QUANTITY'
  | 'MISSED_REGULAR_ITEM';

export interface ReorderSuggestionItem {
  productId: string;
  productName: string;
  hindiName: string;
  company: string;
  unit: string;
  casePack: number;
  lastOrderedQty: number;
  lastCartons: number;
  lastPieces: number;
  lastOrderDate: string;
  historicalAvgQty: number;
  orderCount: number;
  daysSinceLastOrder: number;
  category: ReorderSuggestionCategory;
  reasonEn: string;
  reasonHi: string;
  currentRate?: number;
  activeSchemeTitle?: string;
  imageUrl?: string;
}

export type FollowUpOutcome =
  | 'CALL_REQUIRED'
  | 'VISIT_REQUIRED'
  | 'SCHEME_OFFER_SENT'
  | 'ORDER_EXPECTED'
  | 'CUSTOMER_NOT_INTERESTED'
  | 'SHOP_PERMANENTLY_CLOSED'
  | 'FOLLOW_UP_COMPLETED';

export interface ShopFollowUpTask {
  id: string;
  retailerId: string;
  retailerName: string;
  ownerName: string;
  phone: string;
  village: string;
  assignedSalesmanId: string;
  assignedSalesmanName: string;
  inactiveDays: number;
  lastOrderDate?: string;
  lastOrderAmount?: number;
  lastCompany?: string;
  totalPreviousOrders: number;
  outcome: FollowUpOutcome;
  status: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';
  notes?: string;
  resultNote?: string;
  nextFollowUpDate?: string;
  assignedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface InactiveShopAlertSummary {
  retailerId: string;
  shopName: string;
  ownerName: string;
  phone: string;
  village: string;
  assignedSalesmanId?: string;
  assignedSalesmanName?: string;
  lastOrderDate?: string;
  lastOrderAmount?: number;
  lastPurchasedCompany?: string;
  totalPreviousOrders: number;
  inactiveDays: number;
  wasRegularBuyer: boolean;
  activeFollowUpTask?: ShopFollowUpTask;
}

export interface DeliveryProofRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  retailerId: string;
  retailerName: string;
  deliveryBoyId: string;
  deliveryBoyName: string;
  status: 'DELIVERED' | 'PARTIALLY_DELIVERED' | 'FAILED_DELIVERY';
  subStatus?: DeliverySubStatus;
  receiverName: string;
  receiverPhone?: string;
  packageCountDelivered: number;
  packageCountReturned: number;
  itemDetails?: OrderItemDeliveryDetail[];
  photoUrl?: string;
  signatureDataUrl?: string;
  otpVerified?: boolean;
  remarks?: string;
  gpsLocation?: { lat: number; lng: number };
  submittedAt: string;
}

export interface DeliveryStatusHistoryEntry {
  id: string;
  orderId: string;
  status: OrderStatus;
  subStatus?: DeliverySubStatus;
  actorId: string;
  actorName: string;
  note?: string;
  timestamp: string;
}

export interface OrderModificationRequest {
  id: string;
  orderId: string;
  orderNumber: string;
  retailerId: string;
  retailerName: string;
  requestedById: string;
  requestedByName: string;
  requestedByRole: UserRole;
  requestedItems: Array<{
    productId: string;
    productName: string;
    cartons: number;
    pieces: number;
    quantity: number;
  }>;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
}

export interface ProductSubstitutionRequest {
  id: string;
  orderId: string;
  orderNumber: string;
  retailerId: string;
  retailerName: string;
  originalProductId: string;
  originalProductName: string;
  originalQty: number;
  suggestedProductId?: string;
  suggestedProductName?: string;
  suggestedQty?: number;
  reason: string;
  proposedByRole: UserRole;
  proposedByName: string;
  shopkeeperConsent: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  status: 'PENDING_SHOPKEEPER' | 'APPROVED_APPLIED' | 'DECLINED';
  consentNote?: string;
  createdAt: string;
  respondedAt?: string;
}

export interface PackingActivityLog {
  id: string;
  orderId: string;
  orderNumber: string;
  workflowMode: 'NORMAL' | 'DIRECT_SELF_PACKING';
  action: 'SELF_PACK_SUBMIT' | 'PACKER_PACK_SUBMIT' | 'POST_BILL_CORRECTION' | 'BUSY_AMENDMENT_REQUIRED';
  actorId: string;
  actorName: string;
  actorEmployeeId?: string;
  actorRole: UserRole;
  orderedTotalQty: number;
  packedTotalQty: number;
  shortTotalQty: number;
  totalPackages: number;
  details: string;
  shortageReason?: string;
  timestamp: string;
}

export interface DeliveryAssignmentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  busyInvoiceNumber?: string;
  retailerId: string;
  retailerName: string;
  village: string;
  deliveryBoyId: string;
  deliveryBoyName: string;
  deliveryBoyEmployeeId?: string;
  assignedById: string;
  assignedByName: string;
  assignedByEmployeeId?: string;
  assignedByRole: UserRole;
  expectedDeliveryDate: string;
  priority: 'URGENT' | 'NORMAL' | 'SCHEDULED';
  collectionInstruction: NonNullable<Order['collectionInstruction']>;
  collectionTargetAmount?: number;
  routeSequence?: number;
  status: 'ACTIVE' | 'REASSIGNED' | 'COMPLETED' | 'CANCELLED' | 'ON_HOLD';
  assignedAt: string;
}

export interface DeliveryAssignmentHistoryEntry {
  id: string;
  orderId: string;
  orderNumber: string;
  previousDeliveryBoyId?: string;
  previousDeliveryBoyName?: string;
  newDeliveryBoyId?: string;
  newDeliveryBoyName?: string;
  action: 'ASSIGN' | 'BULK_ASSIGN' | 'REASSIGN' | 'HOLD' | 'RELEASE_HOLD' | 'CANCEL' | 'DATE_CHANGE' | 'PRIORITY_CHANGE' | 'PARTIAL_ALLOW' | 'RESCHEDULE_APPROVE' | 'RESCHEDULE_REJECT';
  reason: string;
  actorId: string;
  actorName: string;
  actorEmployeeId?: string;
  actorRole: UserRole;
  timestamp: string;
}

export interface DeliveryOtpAttempt {
  id: string;
  orderId: string;
  orderNumber: string;
  retailerId: string;
  retailerName: string;
  retailerPhone: string;
  attemptNumber: number;
  status: 'SENT' | 'VERIFIED' | 'FAILED_WRONG_OTP' | 'EXPIRED' | 'SMS_FAILED' | 'ADMIN_EXCEPTION' | 'LOCKED';
  channel?: 'SMS' | 'IN_APP_FALLBACK' | 'ADMIN_OVERRIDE';
  requestedById: string;
  requestedByName: string;
  requestedByEmployeeId?: string;
  verifiedById?: string;
  verifiedByName?: string;
  reason?: string;
  timestamp: string;
}

export interface CreditApprovalRequest {
  id: string;
  orderId: string;
  orderNumber: string;
  retailerId: string;
  retailerName: string;
  requestedAmount: number;
  creditLimit: number;
  currentDue: number;
  projectedDue: number;
  allowedCreditDays?: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedById?: string;
  reviewedByName?: string;
  reviewNote?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface DeliveryCollectionEntry {
  id: string;
  receiptNumber?: string;
  orderId?: string;
  orderNumber?: string;
  busyInvoiceNumber?: string;
  retailerId: string;
  retailerName: string;
  village: string;
  deliveryBoyId: string;
  deliveryBoyEmployeeId?: string;
  deliveryBoyName: string;
  instructionType: NonNullable<Order['collectionInstruction']>;
  amountCollected: number;
  method: PaymentMode;
  utrRef?: string;
  chequeNumber?: string;
  chequeBank?: string;
  chequeDate?: string;
  chequeStatus?: 'PENDING' | 'RECEIVED' | 'DEPOSITED' | 'CLEARED' | 'BOUNCED';
  paymentStatus?: DeliveryPaymentStatusOption;
  gatewayVerified?: boolean;
  splitGroupId?: string;
  receiptPhotoUrl?: string;
  notes?: string;
  verificationStatus?: 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED' | 'CORRECTION_REQUESTED' | 'REVERSED';
  verifiedById?: string;
  verifiedByName?: string;
  verifiedAt?: string;
  verificationNote?: string;
  handoverStatus?: 'PENDING' | 'SUBMITTED' | 'RECEIVED' | 'VERIFIED' | 'DIFFERENCE_FOUND' | 'CORRECTION_REQUESTED' | 'CLOSED';
  handoverId?: string;
  allocatedInvoices?: PaymentAllocationItem[];
  reversedReason?: string;
  busyReconciled: boolean;
  busyReconciledBy?: string;
  busyReconciledAt?: string;
  busyVoucherRef?: string;
  immutable: true;
  collectedAt: string;
}

export interface BillerPermissionAuditEntry {
  id: string;
  billerId: string;
  billerName: string;
  billerEmployeeId?: string;
  permissionKey: BillerPermissionKey | 'ALL';
  previousValue?: boolean;
  newValue?: boolean;
  reason: string;
  actorId: string;
  actorName: string;
  timestamp: string;
}

// ============================================================================
// STOCK & RATE VISIBILITY, SALESMAN COLLECTION, HANDOVER & BUSY RECONCILIATION
// ============================================================================

export type VisibilityRoleKey = UserRole;

export interface VisibilityRoleFlags {
  showStock: boolean;
  showPurchaseRate: boolean;
  showSellingRate: boolean;
  showMrp: boolean;
  showDiscount: boolean;
  showSchemeBenefit: boolean;
  showSkuCode: boolean;
  showAvailableQuantity: boolean;
  showCartonQuantity: boolean;
  showLoosePieceQuantity: boolean;
  // 11-control Price & Amount Visibility extensions
  showOrderItemAmount?: boolean;
  showEstimatedOrderTotal?: boolean;
  showFinalInvoiceAmount?: boolean;
  showBusyInvoiceAmountRef?: boolean;
  showCollectionAmount?: boolean;
  showPaymentAmount?: boolean;
  showExportPriceInfo?: boolean;
  showPrintPriceInfo?: boolean;
}

export interface ProductVisibilitySettings {
  roleDefaults: Record<VisibilityRoleKey, VisibilityRoleFlags>;
  productOverrides: Record<string, Partial<Record<VisibilityRoleKey, Partial<VisibilityRoleFlags>>>>;
  companyOverrides: Record<string, Partial<Record<VisibilityRoleKey, Partial<VisibilityRoleFlags>>>>;
  updatedAt?: string;
  updatedBy?: string;
}

export type HandoverLifecycleStatus =
  | 'PENDING'
  | 'SUBMITTED'
  | 'RECEIVED'
  | 'VERIFIED'
  | 'DIFFERENCE_FOUND'
  | 'CORRECTION_REQUESTED'
  | 'CLOSED';

export interface SalesmanCollectionEntry {
  id: string;
  receiptNumber: string;
  retailerId: string;
  retailerName: string;
  retailerCode?: string;
  village: string;
  orderId?: string;
  invoiceNumber?: string;
  amount: number;
  mode: PaymentMode;
  utrRef?: string;
  chequeNumber?: string;
  chequeBank?: string;
  chequeDate?: string;
  chequeStatus?: 'PENDING' | 'CLEARED' | 'BOUNCED';
  proofPhotoUrl?: string;
  proofUrl?: string;
  remarks?: string;
  salesmanId: string;
  salesmanEmployeeId?: string;
  salesmanName: string;
  collectedAt: string;
  collectionDate?: string;
  serverTimestamp?: string;
  verificationStatus: 'PENDING_VERIFICATION' | 'PENDING_CLOSING' | 'VERIFIED' | 'REJECTED' | 'CORRECTION_REQUESTED' | 'REVERSED';
  verifiedById?: string;
  verifiedByName?: string;
  verifiedAt?: string;
  verificationNote?: string;
  handoverStatus?: HandoverLifecycleStatus;
  handoverId?: string;
  closingId?: string;
  allocatedInvoices?: PaymentAllocationItem[];
  receiptSourceType?: 'SYSTEM' | 'HARD_COPY';
  hardReceiptNumber?: string;
  receiptBookNumber?: string;
  hardReceiptPhotoUrl?: string;
  duplicateHardReceiptWarning?: boolean;
  systemCollectionReceiptNumber?: string;
  finalReceiptNumber?: string;
  dynamicQrIntentId?: string;
  gatewayProvider?: PaymentGatewayProvider;
  gatewayPaymentId?: string;
  gatewayOrderId?: string;
  submittedFromAlternatePhone?: boolean;
  payerName?: string;
  payerPhone?: string;
  busyReconciled: boolean;
  busyVoucherRef?: string;
  busyVoucherNumber?: string;
  busyEntryDate?: string;
  busyReconciledBy?: string;
  busyReconciledAt?: string;
  reversedReason?: string;
  immutable: true;
}

export interface CashHandoverRecord {
  id: string;
  handoverNumber: string;
  employeeId: string;
  employeeCode?: string;
  employeeName: string;
  employeeRole: 'SALESMAN' | 'DELIVERY_BOY';
  date?: string;
  handoverDate?: string;
  collectionEntryIds: string[];
  expectedCashAmount: number;
  submittedCashAmount: number;
  receivedCashAmount?: number;
  discrepancyAmount?: number;
  discrepancyReason?: string;
  remarks?: string;
  status: HandoverLifecycleStatus;
  submittedAt: string;
  receivedById?: string;
  receivedByName?: string;
  receivedAt?: string;
  verifiedById?: string;
  verifiedByName?: string;
  verifiedAt?: string;
  auditHistory?: Array<{
    timestamp: string;
    actorName: string;
    action: string;
    note?: string;
  }>;
}

export interface CollectionCorrectionRequest {
  id: string;
  sourceType: 'SALESMAN' | 'DELIVERY' | 'PAYMENT' | 'CASH_HANDOVER';
  collectionEntryId: string;
  receiptNumber?: string;
  retailerId?: string;
  retailerName?: string;
  requestedById: string;
  requestedByName: string;
  requestedByRole: UserRole;
  fieldName: 'amount' | 'mode' | 'utrRef' | 'invoiceNumber' | 'remarks' | string;
  originalValue: string;
  newValue: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedById?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
}

export interface BusyReconciliationRecord {
  id: string;
  sourceType: 'PAYMENT' | 'SALESMAN' | 'DELIVERY';
  collectionEntryId: string;
  receiptNumber?: string;
  retailerId: string;
  retailerName: string;
  orderId?: string;
  invoiceNumber?: string;
  amount: number;
  mode?: PaymentMode;
  busyVoucherNumber: string;
  busyEntryDate: string;
  status?: 'RECONCILED' | 'MISMATCH' | 'REVERSED';
  remarks?: string;
  reconciledById: string;
  reconciledByName: string;
  reconciledAt: string;
}

export interface InvoiceUpdateHistoryEntry {
  id: string;
  orderId: string;
  orderNumber: string;
  busyInvoiceNumber: string;
  busyInvoiceDate?: string;
  busyInvoiceAmount?: number;
  previousInvoiceNumber?: string;
  previousAmount?: number;
  newAmount?: number;
  gstAmount?: number;
  paymentTerms?: string;
  billRemarks?: string;
  action: 'CREATED' | 'UPDATED' | 'AMENDED' | 'PDF_UPLOADED';
  reason?: string;
  note?: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  timestamp: string;
}

// ============================================================================
// 14-SECTION ERP EXTENSION ENTITIES
// ============================================================================

export type OrderStage16 =
  | 'NEW_ORDER'
  | 'BILLER_REVIEW'
  | 'APPROVED'
  | 'PENDING_PACKING'
  | 'PACKING_IN_PROGRESS'
  | 'PACKING_COMPLETED'
  | 'READY_FOR_BILLING'
  | 'BILL_CREATED'
  | 'PACKING_MODIFICATION_PENDING'
  | 'ASSIGNED_FOR_DELIVERY'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'PARTIALLY_DELIVERED'
  | 'FAILED_DELIVERY'
  | 'RETURNED'
  | 'CANCELLED';

export type VisitScheduleType = 'DAILY' | 'WEEKLY' | 'FORTNIGHTLY' | 'CUSTOM';

export type ExplicitVisitStatus =
  | 'PENDING'
  | 'VISITED'
  | 'ORDER_RECEIVED'
  | 'NO_ORDER'
  | 'SHOP_CLOSED'
  | 'SHOPKEEPER_NOT_AVAILABLE'
  | 'VISIT_RESCHEDULED'
  | 'NOT_VISITED';

export interface VillageRecord {
  id: string;
  villageCode?: string;
  name: string;
  hindiName?: string;
  tehsil?: string;
  district?: string;
  pincode?: string;
  areaId?: string;
  areaName?: string;
  beatId?: string;
  beatName?: string;
  routeName?: string;
  assignedSalesmanId?: string;
  assignedSalesmanName?: string;
  assignedSalesmanEmployeeId?: string;
  scheduleType: VisitScheduleType;
  visitDays: string[];
  frequencyDays?: number;
  routePriority: number;
  assignedShopIds: string[];
  isActive: boolean;
  deactivatedAt?: string;
  deactivatedBy?: string;
  remarks?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VillageAssignmentHistoryEntry {
  id: string;
  villageId: string;
  villageName: string;
  action: 'CREATED' | 'EDITED' | 'ASSIGNED' | 'REASSIGNED' | 'SHOPS_UPDATED' | 'DEACTIVATED' | 'REACTIVATED';
  previousSalesmanId?: string;
  previousSalesmanName?: string;
  newSalesmanId?: string;
  newSalesmanName?: string;
  shopIdsSnapshot?: string[];
  reason?: string;
  actorId: string;
  actorName: string;
  actorEmployeeId?: string;
  timestamp: string;
}

export type CollectionClosingStatus =
  | 'OPEN'
  | 'SUBMITTED_BY_SALESMAN'
  | 'PENDING_BILLER_VERIFICATION'
  | 'PARTIALLY_VERIFIED'
  | 'VERIFIED'
  | 'DISCREPANCY_FOUND'
  | 'RECONCILIATION_PENDING'
  | 'CLOSED';

export interface EmployeeCollectionClosing {
  id: string;
  closingNumber: string;
  closingDate: string;
  employeeId: string;
  employeeCode?: string;
  employeeName: string;
  employeeRole: 'SALESMAN' | 'DELIVERY_BOY';
  orderValueTotal: number;
  invoiceAmountTotal: number;
  cashTotal: number;
  upiTotal: number;
  bankTransferTotal: number;
  chequeTotal: number;
  totalCollected: number;
  cashSubmitted: number;
  pendingCashAmount: number;
  actualCashReceived?: number;
  discrepancyAmount?: number;
  paymentRefsSummary: string[];
  collectionEntryIds: string[];
  modeVerifications?: {
    cashVerified: boolean;
    upiVerified: boolean;
    bankVerified: boolean;
    chequeVerified: boolean;
    note?: string;
  };
  discrepancyRemarks?: string;
  salesmanRemarks?: string;
  status: CollectionClosingStatus;
  submittedAt?: string;
  verifiedById?: string;
  verifiedByName?: string;
  verifiedAt?: string;
  closedById?: string;
  closedByName?: string;
  closedAt?: string;
  reopenHistory?: Array<{ timestamp: string; actorName: string; reason: string }>;
  auditHistory: Array<{
    timestamp: string;
    actorName: string;
    actorRole: UserRole;
    action: string;
    note?: string;
  }>;
}

export interface DeliveryDiscrepancyRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  busyInvoiceNumber?: string;
  retailerId: string;
  retailerName: string;
  village: string;
  deliveryBoyId: string;
  deliveryBoyName: string;
  deliveryBoyEmployeeId?: string;
  items: Array<{
    productId: string;
    productName: string;
    orderedQty: number;
    deliveredQty: number;
    missingQty: number;
    damagedQty: number;
    reason: string;
  }>;
  missingPackagesCount: number;
  damagedPackagesCount: number;
  photoUrl?: string;
  remarks: string;
  legalRightsPreserved: true;
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'CREDIT_NOTE_ISSUED';
  resolutionNote?: string;
  resolvedById?: string;
  resolvedByName?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface CreditAgreementRecord {
  id: string;
  agreementNumber: string;
  retailerId: string;
  retailerCode?: string;
  shopName: string;
  ownerName: string;
  authorizedPerson?: string;
  address: string;
  mobile: string;
  gstNumber?: string;
  creditLimit: number;
  allowedCreditDays: number;
  dueTerms: string;
  latePaymentTerms: string;
  disputeResolution: string;
  agreementDate: string;
  expiryDate?: string;
  versionNumber: string;
  status: 'ACTIVE' | 'EXPIRED' | 'RENEWED' | 'REVOKED';
  digitalAcknowledged: boolean;
  acknowledgedAt?: string;
  acknowledgedByName?: string;
  signatureImageUrl?: string;
  authorizedSignatoryName?: string;
  pdfGeneratedAt?: string;
  renewalHistory?: Array<{
    versionNumber: string;
    renewedAt: string;
    renewedBy: string;
    note?: string;
  }>;
  createdById: string;
  createdByName: string;
  createdAt: string;
}

export type OverdueTierKey =
  | 'DUE_SOON'
  | 'DUE_TODAY'
  | 'OVERDUE_1_7'
  | 'OVERDUE_8_15'
  | 'OVERDUE_16_30'
  | 'OVERDUE_30_PLUS';

export interface PaymentReminderRecord {
  id: string;
  retailerId: string;
  shopName: string;
  orderId?: string;
  invoiceNumber?: string;
  overdueTier: OverdueTierKey;
  overdueDays: number;
  outstandingAmount: number;
  channel: 'SMS' | 'WHATSAPP' | 'EMAIL' | 'CALL_FOLLOWUP' | 'WRITTEN_NOTICE' | 'PROMISE_TO_PAY' | 'DISPUTE_LOG' | 'SETTLEMENT_NOTE';
  messageSummary: string;
  promiseDate?: string;
  promiseAmount?: number;
  disputeReason?: string;
  settlementNote?: string;
  nextFollowUpDate?: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  createdAt: string;
}

// ============================================================================
// WEBSITE DESIGN MANAGER, SCHEME TEMPLATE DESIGNER & SHOPKEEPER PROFILE REVIEW
// ============================================================================

export type SchemeTemplateKey =
  | 'FESTIVAL_OFFER'
  | 'LIMITED_TIME_OFFER'
  | 'PRODUCT_DISCOUNT'
  | 'COMPANY_SCHEME'
  | 'BUY_MORE_SAVE_MORE'
  | 'COMBO_OFFER'
  | 'NEW_PRODUCT_LAUNCH'
  | 'STOCK_ALERT'
  | 'PRICE_INCREASE_ALERT'
  | 'SPECIAL_RETAILER_OFFER';

export type SchemeTemplateStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'EXPIRED';

export interface SchemeTemplateRecord {
  id: string;
  templateKey: SchemeTemplateKey;
  titleEn: string;
  titleHi: string;
  brandOrCompany: string;
  productName?: string;
  productId?: string;
  logoUrl?: string;
  productImageUrl?: string;
  promoOfferText?: string; // Promotional display only — isolated from ERP rates/billing
  displayMrpText?: string; // Promotional creative label only — never used in ERP orders
  descriptionEn: string;
  descriptionHi: string;
  minOrderQtyText?: string;
  termsAndConditions?: string;
  bgColor: string;
  accentColor: string;
  textColor: string;
  fontStyle: 'MODERN' | 'CLASSIC' | 'BOLD_FESTIVAL' | 'CLEAN_MINIMAL';
  startDate: string;
  endDate: string;
  status: SchemeTemplateStatus;
  publishToWebsite: boolean;
  targetMode: 'ALL_SHOPKEEPERS' | 'SELECTED_SHOPKEEPERS' | 'COMPANY_WISE' | 'PRODUCT_WISE';
  targetRetailerIds?: string[];
  targetCompany?: string;
  targetProductId?: string;
  popupFrequency: 'EVERY_LOGIN' | 'ONCE_PER_DAY' | 'FIRST_TIME_ONLY' | 'BANNER_ONLY';
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt?: string;
  submittedAt?: string;
  reviewedById?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  publishedAt?: string;
  seenCount?: number;
  readCount?: number;
  clickCount?: number;
}

export interface ShopkeeperProfileUpdateRequest {
  id: string;
  retailerId: string;
  retailerCode?: string;
  shopName: string;
  requestedById: string;
  requestedByName: string;
  requestedByRole: UserRole;
  oldValues: Partial<Pick<Retailer, 'shopName' | 'ownerName' | 'address' | 'village' | 'category' | 'photoUrl' | 'businessType' | 'phone' | 'email' | 'gstNumber'>>;
  proposedValues: Partial<Pick<Retailer, 'shopName' | 'ownerName' | 'address' | 'village' | 'category' | 'photoUrl' | 'businessType' | 'phone' | 'email' | 'gstNumber'>>;
  descriptionNote?: string;
  requiresAdminApproval: boolean;
  sensitiveFieldsTouched: string[];
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  notifyShopkeeperOnApprove: boolean;
  reviewedById?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
}

export interface WebsiteBannerItem {
  id: string;
  titleEn: string;
  titleHi: string;
  subtitleEn?: string;
  subtitleHi?: string;
  imageUrl?: string;
  ctaLabel?: string;
  placement: 'HERO_TOP' | 'MID_SHOWCASE' | 'SCHEME_STRIP' | 'POPUP';
  startDate: string;
  endDate: string;
  approvalStatus: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'PUBLISHED' | 'REJECTED' | 'EXPIRED';
  isActive: boolean;
  createdById: string;
  createdByName: string;
  createdAt: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

// ============================================================================
// BANKING & UPI, CATALOGUE PDF MANAGER, UNIFIED APPROVAL CENTRE
// ============================================================================

export interface BankAccountConfig {
  id: string;
  bankName: string;
  accountHolderName: string;
  accountNumber: string; // Stored on server; masked on ordinary endpoints
  accountNumberMasked?: string;
  ifscCode: string;
  branchName: string;
  accountType: 'CURRENT' | 'SAVINGS' | 'OD_CC';
  displayName: string;
  upiLinked?: boolean;
  isPrimary: boolean;
  isActive: boolean;
  showToShopkeeper: boolean;
  paymentPurpose?: string;
  effectiveDate?: string;
  effectiveFromDate?: string;
  remarks?: string;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface UpiAccountConfig {
  id: string;
  displayName: string;
  upiId: string;
  merchantName: string;
  linkedBankAccountId?: string;
  linkedBankName?: string;
  qrImageUrl?: string;
  description?: string;
  paymentDescription?: string;
  isPrimary: boolean;
  isActive: boolean;
  showToShopkeeper: boolean;
  remarks?: string;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface CatalogueVersionRecord {
  id: string;
  catalogueId: string;
  versionNumber: number;
  title: string;
  description?: string;
  coverImageUrl?: string;
  fileName: string;
  fileSizeBytes: number;
  isActive: boolean;
  isPublished: boolean;
  approvalStatus: 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'UNPUBLISHED' | 'REJECTED';
  action: 'CREATED' | 'REPLACED_FILE' | 'EDITED' | 'PUBLISHED' | 'UNPUBLISHED' | 'RESTORED' | 'ARCHIVED';
  note?: string;
  savedById: string;
  savedByName: string;
  savedAt: string;
}

export interface CataloguePdfItem {
  id: string;
  title: string;
  description?: string;
  category?: string;
  brand?: string;
  coverImageUrl?: string;
  filename?: string;
  fileName?: string;
  fileSizeBytes: number;
  fileSizeKb?: number;
  mimeType: string;
  fileUrl?: string;
  displayOrder: number;
  isActive: boolean;
  isPublished: boolean;
  isArchived?: boolean;
  archivedAt?: string;
  archivedBy?: string;
  versionNumber?: number;
  versions?: CatalogueVersionRecord[];
  approvalStatus: 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'UNPUBLISHED' | 'REJECTED';
  accessLevel: 'PUBLIC' | 'LOGIN_REQUIRED' | 'SELECTED_ROLES';
  allowedRoles?: UserRole[];
  startDate?: string;
  endDate?: string;
  expiryDate?: string;
  downloadCount: number;
  uploadedById: string;
  uploadedByName: string;
  reviewedById?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type CentralApprovalRequestType =
  | 'RETAILER_REGISTRATION'
  | 'EMPLOYEE_CREATION'
  | 'ROLE_CHANGE'
  | 'PERMISSION_CHANGE'
  | 'PRODUCT_CREATE'
  | 'PRODUCT_EDIT_PRICE'
  | 'PRODUCT_DEACTIVATE'
  | 'SHOPKEEPER_PROFILE'
  | 'KYC_VERIFICATION'
  | 'ORDER_CORRECTION'
  | 'ORDER_UNLOCK'
  | 'PACKING_SHORTAGE_EXTRA'
  | 'DELIVERY_REASSIGN'
  | 'PARTIAL_FAILED_DELIVERY'
  | 'PAYMENT_VERIFICATION'
  | 'EXPENSE_APPROVAL'
  | 'CASH_CLOSING_VERIFICATION'
  | 'SCHEME_APPROVAL'
  | 'WEBSITE_PUBLISH'
  | 'CATALOGUE_PUBLISH'
  | 'REFUND_REVERSAL'
  | 'SPECIAL_EXCEPTION';

export interface CentralApprovalRuleItem {
  requestType: CentralApprovalRequestType;
  label: string;
  requireApproval?: boolean;
  initiatorRoles: UserRole[];
  approverRoles: UserRole[];
  level: 'SINGLE' | 'MULTI';
  autoAssignToRole: UserRole;
  deadlineHours: number;
  reminderHours: number;
  escalateToRole: UserRole;
  maxAmountLimit?: number;
}

export interface CentralApprovalRuleSettings {
  defaultMode?: 'SINGLE_LEVEL' | 'MULTI_LEVEL';
  autoAssignAdmin?: boolean;
  slaHours?: number;
  defaultEscalationHours?: number;
  escalateToSuperAdminOnBreach?: boolean;
  blockSelfApproval: boolean;
  requireRejectionReason?: boolean;
  categoryApprovers?: Record<string, UserRole[]>;
  rules?: CentralApprovalRuleItem[];
  updatedAt?: string;
  updatedBy?: string;
}

export interface GenericApprovalRequest {
  id: string;
  requestNumber?: string;
  requestType?: CentralApprovalRequestType;
  category?: CentralApprovalRequestType | string;
  title: string;
  summary?: string;
  entityType?: string;
  entityId?: string;
  relatedRecordId?: string;
  relatedLabel?: string;
  previousSummary?: string;
  proposedSummary?: string;
  requestedSummary?: string;
  attachmentUrl?: string;
  payload?: Record<string, unknown>;
  priority: 'LOW' | 'MEDIUM' | 'NORMAL' | 'HIGH' | 'URGENT' | 'CRITICAL';
  status: 'PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'CORRECTION_REQUESTED';
  requestedById: string;
  requestedByName: string;
  requestedByRole: UserRole;
  assignedApproverId?: string;
  assignedApproverName?: string;
  assignedApproverRole: UserRole;
  requestedAt?: string;
  deadlineAt?: string;
  reason?: string;
  internalRemark?: string;
  reviewNote?: string;
  reviewedById?: string;
  reviewedByName?: string;
  createdAt?: string;
  reviewedAt?: string;
  history: Array<{
    action: string;
    actorName: string;
    actorRole?: string;
    note?: string;
    timestamp: string;
  }>;
}

export interface ImportHistoryRecord {
  id: string;
  importType: 'VILLAGES' | 'SHOPS' | 'PRODUCTS';
  filename?: string;
  totalRows: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  failedCount: number;
  errorsSummary: Array<{ row: number; identifier?: string; error: string }>;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  timestamp: string;
}

export interface OpeningBalanceHistoryEntry {
  id: string;
  retailerId: string;
  retailerName: string;
  retailerCode?: string;
  previousBalance: number;
  previousType: 'DEBIT' | 'CREDIT' | 'NONE';
  newBalance: number;
  newType: 'DEBIT' | 'CREDIT' | 'NONE';
  asOnDate?: string;
  remarks?: string;
  source: 'MANUAL' | 'BULK_IMPORT';
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  timestamp: string;
}

export interface BankingConfigHistoryEntry {
  id: string;
  configType: 'BANK_ACCOUNT' | 'UPI_ACCOUNT';
  configId: string;
  label: string;
  action: 'CREATED' | 'UPDATED' | 'ACTIVATED' | 'DEACTIVATED' | 'PRIMARY_SET' | 'DELETED';
  details: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  timestamp: string;
}

export interface PaymentVerificationHistoryEntry {
  id: string;
  paymentId: string;
  receiptNumber: string;
  retailerId: string;
  retailerName: string;
  previousStatus: string;
  newStatus: string;
  action: string;
  allocatedInvoices?: PaymentAllocationItem[];
  remarks?: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  timestamp: string;
}

// ============================================================================
// ERP UPGRADE: COMPANY MASTER, STEP PACKING, OTP OVERRIDE, 24H QUERY, GPS & SHORTAGE
// ============================================================================

export interface CompanyMasterRecord {
  id: string;
  name: string;
  code: string;
  hindiName?: string;
  description?: string;
  logoUrl?: string;
  displayOrder?: number;
  status: 'ACTIVE' | 'INACTIVE';
  linkedProductsCount?: number;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface PackingSessionItemDraft {
  productId: string;
  packedQuantity: number;
  packedCartons: number;
  packedPieces: number;
  packingStatus: 'PENDING' | 'PACKED' | 'SHORT' | 'OUT_OF_STOCK' | 'HOLD';
  quantityChangeReason?: string;
  packerNotes?: string;
  barcodeVerified?: boolean;
  packedChecked?: boolean;
  completed?: boolean;
}

export interface PackingSessionProgress {
  orderId: string;
  currentItemIndex: number;
  startedAt: string;
  lastSavedAt: string;
  itemsDraft: PackingSessionItemDraft[];
  boxesCount: number;
  theliCount: number;
  kattaCount: number;
  otherCount: number;
  packingNotes?: string;
}

export interface EmergencyDeliveryOverride {
  id: string;
  orderId: string;
  orderNumber: string;
  busyInvoiceNumber?: string;
  retailerId: string;
  retailerName: string;
  village: string;
  deliveryBoyId: string;
  deliveryBoyName: string;
  deliveryBoyEmployeeId?: string;
  receiverName: string;
  receiverPhone?: string;
  overrideReason: string;
  signatureDataUrl: string;
  proofPhotoUrl: string;
  gpsLocation?: { lat: number; lng: number; address?: string };
  overriddenAt: string;
  reviewStatus: 'PENDING_REVIEW' | 'REVIEWED' | 'FLAGGED';
  reviewedById?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export type ShopkeeperDeliveryQueryCategory =
  | 'ITEM_QUANTITY_SHORT'
  | 'ITEM_NOT_RECEIVED'
  | 'WRONG_ITEM_RECEIVED'
  | 'DAMAGED_ITEM'
  | 'PACKING_ISSUE'
  | 'OTHER_DELIVERY_PROBLEM';

export interface ShopkeeperDeliveryQuery {
  id: string;
  queryNumber: string;
  orderId: string;
  orderNumber: string;
  busyInvoiceNumber?: string;
  deliveredAt: string;
  retailerId: string;
  retailerName: string;
  category: ShopkeeperDeliveryQueryCategory;
  productId?: string;
  productName?: string;
  orderedQty?: number;
  expectedQty?: number;
  receivedQty?: number;
  shortageQty: number;
  description: string;
  photoUrls: string[];
  videoUrls?: string[];
  status: 'PENDING' | 'UNDER_REVIEW' | 'WAITING_FOR_SHOPKEEPER' | 'RESOLVED' | 'REJECTED' | 'EXPIRED';
  linkedComplaintId?: string;
  replies: Array<{
    id: string;
    author: string;
    role: 'ADMIN' | 'SUPER_ADMIN' | 'BILLER' | 'RETAILER';
    text: string;
    timestamp: string;
  }>;
  extendedUntil?: string;
  extensionHistory?: Array<{
    id: string;
    previousExpiresAt: string;
    newExpiresAt: string;
    reason: string;
    extendedById: string;
    extendedByName: string;
    extendedAt: string;
  }>;
  responsibleEmployeeId?: string;
  responsibleEmployeeName?: string;
  responsibleEmployeeRole?: string;
  resolutionDecision?: 'APPROVED' | 'REJECTED' | 'PARTIAL_APPROVED' | 'CREDIT_NOTE_ISSUED' | 'NO_ACTION';
  resolutionRemarks?: string;
  resolvedByName?: string;
  resolvedAt?: string;
  linkedAdjustmentId?: string;
  creditNoteAmount?: number;
  creditNoteId?: string;
  packerId?: string;
  packerName?: string;
  packingPhotoUrls?: string[];
  deliveryProofPhotoUrls?: string[];
  createdAt: string;
  expiresAt: string;
}

export interface EmployeeLocationPing {
  id: string;
  userId: string;
  userName: string;
  employeeId?: string;
  role: 'SALESMAN' | 'DELIVERY_BOY';
  dutyStatus: 'ON' | 'OFF';
  lat: number;
  lng: number;
  accuracy?: number;
  address?: string;
  timestamp: string;
  orderId?: string;
  retailerId?: string;
}

export interface EmployeeLiveStatus {
  userId: string;
  userName: string;
  employeeId?: string;
  role: 'SALESMAN' | 'DELIVERY_BOY';
  phone: string;
  dutyStatus: 'ON' | 'OFF';
  consentGiven: boolean;
  consentAt?: string;
  lat?: number;
  lng?: number;
  accuracy?: number;
  address?: string;
  isOnline: boolean;
  lastUpdatedAt?: string;
  assignedRoute?: string;
  assignedBeat?: string;
  visitedRetailerIds?: string[];
  currentActivity?: string;
  currentActivityAt?: string;
  currentShopName?: string;
  currentOrderNumber?: string;
}

export type KycStatus =
  | 'NEW_REGISTRATION'
  | 'PENDING_KYC'
  | 'UNDER_VERIFICATION'
  | 'APPROVED'
  | 'REJECTED'
  | 'INCOMPLETE_DOCUMENTS';

export type KycDocType =
  | 'SHOP_PHOTO'
  | 'OWNER_PHOTO'
  | 'AADHAAR_FRONT'
  | 'AADHAAR_BACK'
  | 'PAN_CARD'
  | 'GST_CERTIFICATE';

export interface KycDocumentSummary {
  id: string;
  retailerId: string;
  docType: KycDocType;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  status: 'UPLOADED' | 'VERIFIED' | 'REJECTED' | 'RESUBMIT_REQUIRED';
  remarks?: string;
  uploadedAt: string;
  reviewedByName?: string;
  reviewedAt?: string;
}

export interface KycHistoryEntry {
  id: string;
  action: 'SUBMITTED' | 'DOC_UPLOADED' | 'UNDER_VERIFICATION' | 'APPROVED' | 'REJECTED' | 'REQUEST_MISSING_DOCS' | 'REUPLOADED';
  actorId: string;
  actorName: string;
  actorRole: UserRole | 'PUBLIC';
  remarks?: string;
  missingDocs?: KycDocType[];
  timestamp: string;
}

export interface WelcomeEmailLog {
  id: string;
  retailerId: string;
  retailerName: string;
  ownerName: string;
  toEmail: string;
  loginId: string;
  subject: string;
  status: 'SENT' | 'PENDING' | 'FAILED';
  isResend?: boolean;
  triggeredById: string;
  triggeredByName: string;
  triggeredByRole: UserRole;
  errorReason?: string;
  messageId?: string;
  timestamp: string;
}

export interface PasswordResetRequestRecord {
  id: string;
  retailerId?: string;
  userId?: string;
  shopName?: string;
  ownerName?: string;
  identifier: string;
  phone?: string;
  email?: string;
  reason?: string;
  status: 'PENDING' | 'RESOLVED' | 'DISMISSED';
  resolvedById?: string;
  resolvedByName?: string;
  resolvedMethod?: 'RESET_LINK' | 'TEMP_PASSWORD' | 'MANUAL';
  resolvedAt?: string;
  requestedAt: string;
}

export interface PasswordResetLog {
  id: string;
  retailerId: string;
  userId?: string;
  shopName: string;
  ownerName: string;
  loginId: string;
  method: 'RESET_LINK' | 'TEMP_PASSWORD' | 'SELF_RESET';
  emailStatus?: 'SENT' | 'PENDING' | 'FAILED' | 'NOT_SENT';
  expiresAt?: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  remarks?: string;
  timestamp: string;
}

export type SalesmanActivityType =
  | 'DUTY_STARTED'
  | 'ON_THE_WAY'
  | 'REACHED_SHOP'
  | 'SHOP_VISIT_STARTED'
  | 'ORDER_CREATED'
  | 'ORDER_SUBMITTED'
  | 'PAYMENT_COLLECTED'
  | 'OUTSTANDING_COLLECTION'
  | 'SHOP_CLOSED'
  | 'CUSTOMER_NOT_AVAILABLE'
  | 'VISIT_COMPLETED'
  | 'BREAK_STARTED'
  | 'DUTY_COMPLETED';

export type DeliveryActivityType =
  | 'DUTY_STARTED'
  | 'ORDER_ASSIGNED'
  | 'DELIVERY_STARTED'
  | 'OUT_FOR_DELIVERY'
  | 'REACHED_SHOP'
  | 'OTP_VERIFICATION_PENDING'
  | 'DELIVERY_COMPLETED'
  | 'DELIVERY_FAILED'
  | 'SHOP_CLOSED'
  | 'CUSTOMER_NOT_AVAILABLE'
  | 'PAYMENT_COLLECTED'
  | 'CASH_ONLINE_COLLECTION'
  | 'RETURN_TO_WAREHOUSE'
  | 'DUTY_COMPLETED';

export type EmployeeActivityType = SalesmanActivityType | DeliveryActivityType;

export interface EmployeeActivityLog {
  id: string;
  employeeId: string;
  employeeCode?: string;
  employeeName: string;
  employeeRole: 'SALESMAN' | 'DELIVERY_BOY';
  activityType: EmployeeActivityType;
  timestamp: string;
  date: string;
  lat?: number;
  lng?: number;
  address?: string;
  retailerId?: string;
  retailerName?: string;
  shopName?: string;
  village?: string;
  beatId?: string;
  beatName?: string;
  orderId?: string;
  orderNumber?: string;
  orderDetails?: string;
  collectionAmount?: number;
  paymentMode?: string;
  visitDurationSeconds?: number;
  otpVerified?: boolean;
  deliveryStartTime?: string;
  deliveryCompletionTime?: string;
  status?: string;
  remarks?: string;
}

export interface ShortageComparisonRow {
  id: string;
  orderId: string;
  orderNumber: string;
  busyInvoiceNumber?: string;
  orderDate: string;
  retailerId: string;
  retailerName: string;
  village: string;
  productId: string;
  productName: string;
  company?: string;
  orderedQty: number;
  packedQty: number;
  invoicedQty: number;
  deliveredQty: number;
  queryShortQty: number;
  packingVariance: number;
  deliveryVariance: number;
  queryVariance: number;
  varianceStage:
    | 'NONE'
    | 'PACKING_SHORTAGE'
    | 'BILLING_VARIANCE'
    | 'DELIVERY_SHORTAGE'
    | 'SHOPKEEPER_QUERY'
    | 'MULTI_STAGE';
  remarks?: string;
}

// ============================================================================
// PAYMENT GATEWAY, DYNAMIC QR, OUTSTANDING SUMMARY, EMPLOYEE KYC & ROLE TERMS
// ============================================================================

export type PaymentGatewayProvider = 'RAZORPAY' | 'PHONEPE' | 'CASHFREE' | 'CUSTOM';

export interface PaymentGatewayConfigSafe {
  id: string;
  provider: PaymentGatewayProvider;
  mode: 'TEST' | 'LIVE';
  merchantId: string;
  merchantName: string;
  keyId: string;
  hasApiSecret: boolean;
  apiSecretMasked?: string;
  hasWebhookSecret: boolean;
  webhookSecretMasked?: string;
  webhookUrl: string;
  successUrl?: string;
  failureUrl?: string;
  isActive: boolean;
  isLiveReady: boolean;
  configurationMessage: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface PaymentGatewayLog {
  id: string;
  provider: string;
  eventType: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  dynamicQrId?: string;
  paymentId?: string;
  retailerId?: string;
  salesmanId?: string;
  amount: number;
  status: string;
  signatureVerified: boolean;
  payloadSummary?: string;
  errorMessage?: string;
  createdAt: string;
}

export interface DynamicQrIntent {
  id: string;
  intentCode: string;
  salesmanId: string;
  salesmanName?: string;
  retailerId: string;
  retailerName?: string;
  amount: number;
  provider?: PaymentGatewayProvider | 'UNCONFIGURED';
  mode?: 'TEST' | 'LIVE';
  gatewayOrderId?: string;
  gatewayQrId?: string;
  qrPayload?: string;
  qrImageUrl?: string;
  status: 'PENDING' | 'PAID' | 'INVALIDATED' | 'EXPIRED' | 'FAILED';
  allocatedInvoices?: PaymentAllocationItem[];
  invalidatedReason?: string;
  paidPaymentId?: string;
  finalReceiptNumber?: string;
  collectorRole?: 'SALESMAN' | 'DELIVERY_BOY';
  orderId?: string;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShopkeeperOutstandingSummary {
  retailerId: string;
  openingBalance: number;
  openingBalanceType: 'DEBIT' | 'CREDIT' | 'NONE';
  verifiedInvoiceDues: number;
  verifiedPaymentsTotal: number;
  approvedAdjustmentsNet: number;
  pendingVerificationAmount: number;
  totalPendingInvoicesCount: number;
  currentOutstanding: number;
  lastVerifiedPaymentDate?: string;
  lastVerifiedPaymentAmount?: number;
  lastUpdatedAt?: string;
  allowAdvancePayment?: boolean;
  gatewayConfigured?: boolean;
  gatewayProvider?: PaymentGatewayProvider;
  gatewayMode?: 'TEST' | 'LIVE';
  supportedMethods?: {
    dynamicQr: boolean;
    upiApps: boolean;
    cards: boolean;
    netbanking: boolean;
  };
}

export type EmployeeKycStatus =
  | 'NOT_SUBMITTED'
  | 'PENDING_VERIFICATION'
  | 'APPROVED'
  | 'REJECTED'
  | 'RESUBMISSION_REQUIRED';

export type EmployeeKycDocType =
  | 'AADHAAR_FRONT'
  | 'AADHAAR_BACK'
  | 'PAN_CARD'
  | 'DRIVING_LICENCE'
  | 'PASSPORT_PHOTO'
  | 'POLICE_VERIFICATION'
  | 'CANCELLED_CHEQUE'
  | 'OTHER_ID';

export interface EmployeeKycDocumentSummary {
  id: string;
  userId: string;
  docType: EmployeeKycDocType;
  docNumberMasked?: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  consentGiven: boolean;
  consentAt?: string;
  status: 'PENDING_VERIFICATION' | 'APPROVED' | 'REJECTED' | 'RESUBMISSION_REQUIRED';
  remarks?: string;
  uploadedAt: string;
  reviewedByName?: string;
  reviewedAt?: string;
}

export interface EmployeeKycHistoryEntry {
  id: string;
  action: 'SUBMITTED' | 'DOC_UPLOADED' | 'APPROVED' | 'REJECTED' | 'RESUBMISSION_REQUIRED' | 'OVERRIDE_GRANTED';
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  remarks?: string;
  timestamp: string;
}

export interface EmployeeKycAccessLog {
  id: string;
  documentId: string;
  targetUserId: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: 'VIEWED' | 'DOWNLOADED' | 'VERIFIED' | 'REJECTED' | 'DELETED_RETENTION';
  ipAddress?: string;
  timestamp: string;
}

export interface EmployeeKycRuleConfig {
  requireKycForActivation: boolean;
  rolesConfig: Partial<Record<UserRole, {
    requiredDocs: EmployeeKycDocType[];
    optionalDocs: EmployeeKycDocType[];
    requireConsent: boolean;
  }>>;
  retentionDaysAfterExit: number;
  autoPurgeExpiredDocs: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

// ============================================================================
// STOCK INWARD, WEIGHTED-AVG COST, PROFIT & LOSS, DAY BOOK & DAILY CLOSINGS
// ============================================================================

export type StockInwardStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';

export interface StockInwardItem {
  id: string;
  productId: string;
  productName: string;
  brand?: string;
  category?: string;
  unit: string;
  purchaseRate: number;
  saleRate: number;
  quantity: number;
  entryDateTime: string;
  lineTotalCost: number;
}

export interface StockInwardCorrectionEntry {
  id: string;
  action: 'CREATED' | 'EDITED' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'CORRECTED';
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  reason?: string;
  oldSummary?: string;
  newSummary?: string;
  timestamp: string;
}

export interface StockInwardSession {
  id: string;
  inwardNumber: string;
  status: StockInwardStatus;
  entryDateTime: string;
  dateTimeEdited: boolean;
  enteredById: string;
  enteredByName: string;
  enteredByRole: UserRole;
  items: StockInwardItem[];
  totalUnits: number;
  totalCostValue: number;
  notes?: string;
  reviewedById?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewReason?: string;
  correctionHistory: StockInwardCorrectionEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductRateHistoryEntry {
  id: string;
  productId: string;
  productName: string;
  purchaseRate: number;
  saleRate: number;
  qtyAdded: number;
  prevWeightedAvg: number;
  newWeightedAvg: number;
  sourceType: 'OPENING' | 'STOCK_INWARD' | 'ADMIN_CORRECTION';
  sourceRef: string;
  actorName: string;
  recordedAt: string;
}

export interface ProductStockUnitLedgerEntry {
  id: string;
  productId: string;
  movementType: 'OPENING' | 'STOCK_INWARD' | 'SALE' | 'SALE_RETURN' | 'ADJUSTMENT' | 'DAMAGE_WASTAGE';
  qtyDeltaUnits: number;
  balanceUnitsAfter: number;
  unitCost: number;
  totalCost: number;
  unitSaleRate: number;
  sourceRef: string;
  actorName: string;
  reason?: string;
  timestamp: string;
}

export interface ProfitAndLossBreakdownRow {
  key: string;
  label: string;
  subLabel?: string;
  soldQty: number;
  returnedQty: number;
  netSoldQty: number;
  grossSales: number;
  discountsAndReturns: number;
  netSales: number;
  avgPurchaseCost: number;
  cogs: number;
  grossProfit: number;
  marginPercent: number;
}

export interface ProfitAndLossTimeRow {
  periodKey: string;
  label: string;
  ordersCount: number;
  netSales: number;
  cogs: number;
  grossProfit: number;
  approvedExpenses: number;
  netProfit: number;
}

export interface ProfitAndLossReport {
  dateFrom: string;
  dateTo: string;
  preset: string;
  financialYear: string;
  estimatedOperationalNotice: boolean;
  estimateReasons: string[];
  summary: {
    grossSales: number;
    salesReturnsAndDiscounts: number;
    netSalesValue: number;
    costOfGoodsSold: number;
    grossProfit: number;
    grossMarginPercent: number;
    approvedBusinessExpenses: number;
    pendingOrRejectedExpensesExcluded: number;
    netProfit: number;
    netMarginPercent: number;
    currentInventoryValuation: number;
    ordersCount: number;
    netUnitsSold: number;
  };
  previousPeriod: {
    dateFrom: string;
    dateTo: string;
    netSalesValue: number;
    cogs: number;
    grossProfit: number;
    approvedExpenses: number;
    netProfit: number;
    salesChangePct: number;
    netProfitChangePct: number;
  };
  byProduct: ProfitAndLossBreakdownRow[];
  byBrand: ProfitAndLossBreakdownRow[];
  byCategory: ProfitAndLossBreakdownRow[];
  byDaily: ProfitAndLossTimeRow[];
  byWeekly: ProfitAndLossTimeRow[];
  byMonthly: ProfitAndLossTimeRow[];
  expenseByCategory: Array<{ category: string; amount: number; count: number }>;
}

export type DayBookDirection = 'MONEY_RECEIVED' | 'MONEY_PAID';
export type DayBookPaymentMode = 'CASH' | 'UPI' | 'PHONEPE' | 'BANK_TRANSFER' | 'OTHER_ONLINE';

export interface DayBookOpening {
  date: string;
  openingCash: number;
  previousVerifiedClosingCash: number;
  differenceFromCarryForward: number;
  remarks?: string;
  confirmedById: string;
  confirmedByName: string;
  confirmedAt: string;
  status: 'CONFIRMED' | 'VERIFIED' | 'LOCKED';
}

export interface DayBookEntry {
  id: string;
  txnNumber: string;
  idempotencyKey?: string;
  entryDate: string;
  entryDateTime: string;
  direction: DayBookDirection;
  category: string;
  amount: number;
  paymentMode: DayBookPaymentMode;
  partyName: string;
  employeeId?: string;
  reason: string;
  utrRef?: string;
  attachmentUrl?: string;
  enteredById: string;
  enteredByName: string;
  approvalStatus: 'APPROVED' | 'PENDING' | 'REJECTED';
  sourceType: 'MANUAL' | 'CASH_HANDOVER' | 'APPROVED_EXPENSE' | 'CUSTOMER_RECEIPT' | 'BANK_DEPOSIT';
  sourceRefId?: string;
  isInternalTransfer?: boolean;
  createdAt: string;
}

export interface DayBookSummary {
  date: string;
  openingCash: number;
  previousVerifiedClosingCash: number;
  openingConfirmed: boolean;
  openingRecord: DayBookOpening | null;
  cashReceived: number;
  cashPaid: number;
  closingCashInHand: number;
  upiNet: number;
  upiReceived: number;
  upiPaid: number;
  phonepeNet: number;
  phonepeReceived: number;
  phonepePaid: number;
  bankNet: number;
  bankReceived: number;
  bankPaid: number;
  otherOnlineNet: number;
  otherOnlineReceived: number;
  otherOnlinePaid: number;
  totalOnlineBalance: number;
  entries: DayBookEntry[];
}

export type WorkflowClosingStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'UNDER_VERIFICATION'
  | 'VERIFIED'
  | 'DIFFERENCE_FOUND'
  | 'APPROVED'
  | 'REOPENED';

export interface StaffClosingDenomination {
  n2000?: number;
  n500?: number;
  n200?: number;
  n100?: number;
  n50?: number;
  n20?: number;
  n10?: number;
  coins?: number;
}

export interface StaffDailyClosingReport {
  id: string;
  reportNumber: string;
  date: string;
  employeeId: string;
  employeeCode?: string;
  employeeName: string;
  employeeRole: 'SALESMAN' | 'DELIVERY_BOY';
  assignedSummary: {
    assignedTerritoryOrRoute: string;
    totalOrdersOrDeliveries: number;
    completedCount: number;
    pendingOrFailedCount: number;
    visitsCount?: number;
  };
  openingCash: number;
  cashCollected: number;
  otherCashReceived: number;
  approvedCashExpenses: number;
  pendingExpensesExcluded: number;
  onlineUpi: number;
  onlinePhonePe: number;
  onlineBank: number;
  onlineOther: number;
  totalOnlineCollected: number;
  expectedClosingCash: number;
  cashHandedOver: number;
  denominations?: StaffClosingDenomination;
  handedOverToId?: string;
  handedOverToName?: string;
  handedOverAt?: string;
  actualCashReceived?: number;
  cashDifference?: number;
  cashDifferenceReason?: string;
  status: WorkflowClosingStatus;
  locked: boolean;
  remarks?: string;
  submittedAt?: string;
  verifiedByName?: string;
  verifiedAt?: string;
  auditHistory: Array<{
    action: string;
    actorId: string;
    actorName: string;
    actorRole: UserRole;
    reason?: string;
    timestamp: string;
  }>;
  collections?: Array<{
    id: string;
    receiptNumber: string;
    shopName: string;
    mode: string;
    amount: number;
    utrRef?: string;
    verificationStatus: string;
    collectedAt: string;
  }>;
  expenses?: Array<{
    id: string;
    expenseNumber?: string;
    category: string;
    amount: number;
    approvedAmount?: number;
    status: string;
    paymentSource?: string;
  }>;
}

export interface EmployeeCashHandoverV2 {
  id: string;
  handoverNumber: string;
  idempotencyKey?: string;
  date: string;
  employeeId: string;
  employeeName: string;
  employeeRole: 'SALESMAN' | 'DELIVERY_BOY';
  submittedAmount: number;
  denominations?: StaffClosingDenomination;
  expectedCashFromClosing: number;
  actualReceivedAmount?: number;
  differenceAmount: number;
  differenceReason?: string;
  status: 'PENDING' | 'VERIFIED' | 'DIFFERENCE_FOUND' | 'REJECTED';
  dayBookEntryId?: string;
  remarks?: string;
  submittedAt: string;
  verifiedById?: string;
  verifiedByName?: string;
  verifiedAt?: string;
  history: Array<{
    action: string;
    actorName: string;
    actorRole: UserRole;
    note?: string;
    timestamp: string;
  }>;
}

export interface OfficeDailyClosingReport {
  id: string;
  reportNumber: string;
  date: string;
  openingCash: number;
  directShopCash: number;
  employeeHandoverCash: number;
  otherCashIn: number;
  approvedCashExpenses: number;
  otherCashOut: number;
  expectedClosingCash: number;
  actualPhysicalCash: number;
  cashDifference: number;
  cashDifferenceReason?: string;
  totalOnlineCollection: number;
  onlineBreakdown: {
    upi: number;
    phonePe: number;
    bankTransfer: number;
    otherOnline: number;
    gatewayVerified: number;
    pendingVerification: number;
    failedOrReversed: number;
  };
  totalApprovedExpenses: number;
  status: WorkflowClosingStatus;
  submittedById?: string;
  submittedByName?: string;
  submittedAt?: string;
  reviewedById?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewReason?: string;
  consolidatedSnapshot: {
    salesmanSummaries: Array<{
      employeeId: string;
      employeeName: string;
      openingCash: number;
      cashCollected: number;
      onlineCollected: number;
      approvedExpenses: number;
      cashHandedOver: number;
      status: WorkflowClosingStatus;
      difference: number;
    }>;
    deliverySummaries: Array<{
      employeeId: string;
      employeeName: string;
      assignedCount: number;
      deliveredCount: number;
      failedOrPendingCount: number;
      cashCollected: number;
      onlineCollected: number;
      approvedExpenses: number;
      cashHandedOver: number;
      status: WorkflowClosingStatus;
      difference: number;
    }>;
    unsubmittedEmployees: Array<{
      employeeId: string;
      employeeName: string;
      employeeRole: 'SALESMAN' | 'DELIVERY_BOY';
      status: WorkflowClosingStatus;
    }>;
    expenseRows: Array<{
      id: string;
      expenseNumber?: string;
      employeeName: string;
      category: string;
      amount: number;
      paymentMode: string;
      approvedBy: string;
      status: string;
    }>;
    dayBookSummary: {
      cashReceived: number;
      cashPaid: number;
      closingCashInHand: number;
      totalOnlineBalance: number;
    };
  };
  versionHistory: Array<{
    version: number;
    status: string;
    actorName: string;
    reason?: string;
    timestamp: string;
  }>;
}

export type SavedReportType =
  | 'SALESMAN_DAILY_REPORT'
  | 'DELIVERY_DAILY_REPORT'
  | 'CASH_HANDOVER_RECEIPT'
  | 'DAY_BOOK_REPORT'
  | 'DAILY_OFFICE_CLOSING'
  | 'PROFIT_LOSS_REPORT'
  | 'EXPENSE_REPORT'
  | 'STOCK_INWARD_REPORT'
  | 'CONSOLIDATED_DAILY_DELIVERY_REPORT'
  | 'BILLER_CASH_VERIFICATION_REPORT'
  | 'BILLER_SUITE_REPORT';

export interface BillRegisterEntry {
  id: string;
  invoiceNumber: string;
  orderId: string;
  orderNumber: string;
  invoiceDate: string;
  retailerId: string;
  shopName: string;
  village: string;
  orderSource: string;
  salesmanId?: string;
  salesmanName?: string;
  packerId?: string;
  packerName?: string;
  billerId?: string;
  billerName?: string;
  itemCount: number;
  invoiceAmount: number;
  discountAdjustment: number;
  outstandingAmount: number;
  deliveryStatus: string;
  paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID';
  remarks?: string;
  isFinalized: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StockAdjustmentRecord {
  id: string;
  adjustmentNumber: string;
  productId: string;
  productName: string;
  adjustmentType: 'ADD' | 'LESS';
  quantityUnits: number;
  previousUnits: number;
  newUnits: number;
  reason: string;
  referenceNote?: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  createdAt: string;
}

export type AccountAdjustmentType =
  | 'DISCOUNT'
  | 'CREDIT_NOTE'
  | 'AMOUNT_LESS'
  | 'AMOUNT_ADD'
  | 'APPROVED_CORRECTION'
  | 'OTHER';

export interface AccountAdjustmentRecord {
  id: string;
  adjustmentNumber: string;
  idempotencyKey?: string;
  retailerId: string;
  shopName: string;
  adjustmentType: AccountAdjustmentType;
  amount: number;
  previousOutstanding: number;
  newOutstanding: number;
  reason: string;
  referenceInvoice?: string;
  approvalStatus: 'AUTO_APPLIED' | 'PENDING_ADMIN_APPROVAL' | 'APPROVED' | 'REJECTED';
  createdById: string;
  createdByName: string;
  createdByRole: UserRole;
  reviewedById?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewReason?: string;
  createdAt: string;
}

export type BillerReportKey =
  | 'DAILY_SALES_BILLING'
  | 'ORDER_SOURCE'
  | 'PENDING_ORDERS'
  | 'PACKING_PROGRESS_PACKED'
  | 'PACKER_WORK'
  | 'SELF_PACKING'
  | 'DELIVERY_ASSIGNED_DISPATCH'
  | 'DELIVERY_BOY_WISE'
  | 'DELIVERED_ORDERS'
  | 'RETURNED_FAILED_PARTIAL'
  | 'SALESMAN_ORDERS'
  | 'SALESMAN_COLLECTIONS'
  | 'DELIVERY_COLLECTIONS'
  | 'MODE_WISE_COLLECTIONS'
  | 'PAYMENT_PENDING_VERIFICATION'
  | 'CASH_HANDOVER'
  | 'DAILY_CLOSING'
  | 'OUTSTANDING_ADJUSTMENTS'
  | 'PRODUCT_STOCK_MOVEMENT'
  | 'DAYBOOK_FINANCIAL_SUMMARY';

export interface SavedReportRecord {
  id: string;
  reportNumber: string;
  reportType: SavedReportType;
  title: string;
  businessName: string;
  reportDate: string;
  employeeId?: string;
  employeeName?: string;
  generatedById: string;
  generatedByName: string;
  generatedAt: string;
  totalCash: number;
  totalOnline: number;
  totalExpenses: number;
  closingBalance: number;
  verificationStatus: string;
  payload: Record<string, unknown>;
  versionNumber: number;
  versionHistory: Array<{
    versionNumber: number;
    reason?: string;
    actorName: string;
    timestamp: string;
    previousStatus?: string;
  }>;
  isLocked: boolean;
}

export interface ImpersonationSessionInfo {
  impersonatedById: string;
  impersonatedByName: string;
  impersonatedByRole: UserRole;
  originalRole: UserRole;
  startedAt: string;
}

export interface OrderOriginalSnapshot {
  capturedAt: string;
  capturedByName: string;
  orderMode: string;
  totalAmount: number;
  items: Array<{
    productId: string;
    productName: string;
    company?: string;
    unit: string;
    casePack: number;
    quantity: number;
    cartons?: number;
    pieces?: number;
  }>;
}

export interface BillerOrderModificationChange {
  productId: string;
  productName: string;
  changeType: 'MODIFIED' | 'ADDED' | 'REMOVED';
  originalQty: number;
  newQty: number;
  unit: string;
}

export interface BillerOrderModification {
  id: string;
  orderVersion: number;
  billerId: string;
  billerName: string;
  billerRole: UserRole;
  changedAt: string;
  reason: string;
  changes: BillerOrderModificationChange[];
}

export interface PackingClarificationRequest {
  id: string;
  orderId: string;
  orderNumber: string;
  productId?: string;
  productName: string;
  originalQty: number;
  modifiedQty: number;
  issueDescription: string;
  requiredClarification: string;
  photoUrl?: string;
  status: 'OPEN' | 'RESOLVED';
  submittedById: string;
  submittedByName: string;
  submittedAt: string;
  isEmergency?: boolean;
  billerResponse?: string;
  resolvedById?: string;
  resolvedByName?: string;
  resolvedAt?: string;
  versionAfterResolve?: number;
}

export interface OrderPriorityHistoryEntry {
  id: string;
  oldPriority: string;
  newPriority: string;
  changedById: string;
  changedByName: string;
  changedByRole: UserRole;
  changedAt: string;
  reason?: string;
}

export interface PackingVersionRecord {
  versionNumber: number;
  packingRefNumber: string;
  orderVersionPacked: number;
  packerId: string;
  packerName: string;
  startedAt: string;
  completedAt: string;
  packingMethod: 'PHOTO_DIRECT' | 'DIGITAL_ITEMS' | 'HYBRID';
  materials: {
    carton: number;
    thaila: number;
    katta: number;
    loose: number;
    totalPackages: number;
    remarks?: string;
  };
  itemsSnapshot: Array<{
    productId: string;
    productName: string;
    orderedQty: number;
    packedQty: number;
    unit: string;
    status: string;
  }>;
  reopenedAt?: string;
  reopenedBy?: string;
  reopenedReason?: string;
}

export interface PackingHoldInfo {
  heldAt: string;
  heldById: string;
  heldByName: string;
  holdReason?: string;
  resumedAt?: string;
  resumedById?: string;
  resumedByName?: string;
}

export interface DailyPackingReportResponse {
  summary: {
    date: string;
    totalReceived: number;
    completed: number;
    emergencyCompleted: number;
    onHold: number;
    awaitingClarification: number;
    avgPackingTimeSeconds: number;
    materialsTotals: {
      carton: number;
      thaila: number;
      katta: number;
      loose: number;
      totalPackages: number;
    };
  };
  packerWorkHistory: Array<{
    packerId: string;
    packerName: string;
    totalCompleted: number;
    emergencyCompleted: number;
    inProgressCount: number;
    holdCount: number;
    totalCartons: number;
    totalThaila: number;
    totalKatta: number;
    totalLoose: number;
    totalPackages: number;
    totalDurationSec: number;
    durationSamples: number;
    avgPackingTimeSeconds: number;
  }>;
  orders: Array<{
    id: string;
    orderNumber: string;
    retailerName: string;
    village: string;
    placedByRole: string;
    salesmanName: string;
    status: string;
    isEmergency: boolean;
    packingPriority: string;
    packerName: string;
    activePackingRefNumber?: string;
    packedBoxesCount: number;
    packedTheliCount: number;
    packedKattaCount: number;
    otherPackageCount: number;
    totalNagCount: number;
    packingDurationSeconds: number;
    createdAt: string;
    packingCompletedAt?: string;
  }>;
}

// ============================================================================
// MONIKA TEAM CHAT TYPES (INTERNAL STAFF ONLY - STRICTLY BLOCKED FOR RETAILER)
// ============================================================================

export type ChatThreadType = 'GROUP' | 'DIRECT' | 'ORDER';

export interface ChatGroupMember {
  groupId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  isGroupAdmin: boolean;
  joinedAt: string;
  isActive?: boolean;
}

export interface ChatGroup {
  id: string;
  slug?: string;
  name: string;
  description?: string;
  photoUrl?: string;
  category: 'GENERAL' | 'SALES' | 'PACKING' | 'DELIVERY' | 'OFFICE' | 'ANNOUNCEMENT' | 'CUSTOM';
  adminOnlySend: boolean;
  isAnnouncementOnly: boolean;
  allowDocsSend?: boolean;
  allowAnnouncements?: boolean;
  isSystemDefault: boolean;
  retentionDays: number;
  isArchived: boolean;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt?: string;
  members?: ChatGroupMember[];
}

export interface ChatAttachmentMeta {
  id: string;
  messageId?: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'IMAGE' | 'DOCUMENT';
  downloadUrl: string;
  uploadedById: string;
  createdAt: string;
}

export interface ChatMessageReaction {
  emoji: string;
  userIds: string[];
  userNames: string[];
}

export interface ChatMessage {
  id: string;
  threadType: ChatThreadType;
  threadId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  senderBadge?: string;
  messageType: 'TEXT' | 'IMAGE' | 'DOCUMENT' | 'ANNOUNCEMENT' | 'SYSTEM';
  body: string;
  attachment?: ChatAttachmentMeta | null;
  replyToMessageId?: string;
  replyToPreview?: {
    id: string;
    senderName: string;
    body: string;
  } | null;
  forwardedFromMessageId?: string;
  forwardedFromSenderName?: string;
  orderId?: string;
  orderNumber?: string;
  isPinned?: boolean;
  pinnedByName?: string;
  pinnedAt?: string;
  reactions?: ChatMessageReaction[];
  readByUserIds?: string[];
  deliveredToUserIds?: string[];
  editedAt?: string;
  deletedAt?: string;
  deletedById?: string;
  deletedByName?: string;
  deleteReason?: string;
  createdAt: string;
}

export interface ChatThreadSummary {
  threadKey?: string;
  threadType: ChatThreadType;
  threadId: string;
  title: string;
  subtitle?: string;
  avatarText?: string;
  photoUrl?: string;
  category?: string;
  unreadCount: number;
  isMuted: boolean;
  isPinned?: boolean;
  isArchived?: boolean;
  adminOnlySend?: boolean;
  isAnnouncementOnly?: boolean;
  otherUserId?: string;
  otherUserRole?: UserRole;
  otherUserOnline?: boolean;
  orderId?: string;
  orderNumber?: string;
  orderShopName?: string;
  orderSource?: string;
  orderStatus?: string;
  orderDiscussionStatus?: OrderDiscussionStatus;
  targetRoles?: UserRole[];
  targetEmployeeIds?: string[];
  assignedResponderId?: string;
  assignedResponderName?: string;
  assignedResponderRole?: UserRole;
  raisedById?: string;
  raisedByName?: string;
  raisedByRole?: UserRole;
  lastActivityAt?: string;
  lastMessage?: {
    id: string;
    senderId: string;
    senderName: string;
    body: string;
    messageType: string;
    createdAt: string;
    deletedAt?: string;
  } | null;
  memberCount?: number;
}

export interface ChatUserPreferences {
  userId: string;
  globalMuted: boolean;
  mutedThreadKeys: string[];
  desktopNotifsEnabled: boolean;
  soundEnabled: boolean;
  updatedAt: string;
}

export interface ChatModerationLog {
  id: string;
  action: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  threadType?: ChatThreadType;
  threadId?: string;
  messageId?: string;
  details: string;
  createdAt: string;
}

export type OrderDiscussionStatus =
  | 'PENDING_DISCUSSION'
  | 'IN_DISCUSSION'
  | 'WAITING_FOR_REPLY'
  | 'SOLVED'
  | 'REOPENED';

export interface ChatUserAccessRecord {
  userId: string;
  userName: string;
  employeeId?: string;
  role: UserRole;
  phone?: string;
  isEnabled: boolean;
  isMemberOfTeamChat: boolean;
  groupMemberships: Array<{
    groupId: string;
    groupName: string;
    isGroupAdmin: boolean;
  }>;
  messageCount: number;
  lastActiveAt?: string;
  disabledReason?: string;
  updatedById?: string;
  updatedByName?: string;
  updatedAt?: string;
}

export interface OrderDiscussionDetail {
  id: string;
  orderId: string;
  orderNumber: string;
  shopName: string;
  busyInvoiceNumber?: string;
  orderSource?: string;
  orderStatus?: string;
  status: OrderDiscussionStatus;
  raisedById: string;
  raisedByName: string;
  raisedByRole: UserRole;
  targetRoles: UserRole[];
  targetEmployeeIds: string[];
  assignedResponderId?: string;
  assignedResponderName?: string;
  assignedResponderRole?: UserRole;
  solvedById?: string;
  solvedByName?: string;
  solvedAt?: string;
  resolutionNote?: string;
  reopenReason?: string;
  reopenedById?: string;
  reopenedByName?: string;
  reopenedAt?: string;
  createdAt: string;
  updatedAt?: string;
  lastActivityAt?: string;
  messageCount?: number;
  lastMessagePreview?: string;
  isOverdue?: boolean;
}

export interface DispatchSelectionRequest {
  id: string;
  date: string;
  deliveryBoyId: string;
  deliveryBoyName: string;
  deliveryBoyEmployeeId?: string;
  orderIds: string[];
  orderNumbers: string[];
  remarks?: string;
  status: 'PENDING_BILLER_APPROVAL' | 'APPROVED' | 'REJECTED';
  requestedAt: string;
  reviewedById?: string;
  reviewedByName?: string;
  reviewedByRole?: UserRole;
  reviewedAt?: string;
  reviewReason?: string;
}

export interface ExternalUpiSubmission {
  id: string;
  receiptRef: string;
  orderId: string;
  orderNumber: string;
  invoiceNumber?: string;
  retailerId: string;
  retailerName: string;
  deliveryBoyId: string;
  deliveryBoyName: string;
  deliveryBoyEmployeeId?: string;
  amount: number;
  utrNumber: string;
  upiReference?: string;
  paymentTimestamp: string;
  screenshotUrl?: string;
  remarks?: string;
  verificationStatus: 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED';
  verifiedById?: string;
  verifiedByName?: string;
  verifiedByRole?: UserRole;
  verifiedAt?: string;
  verificationNote?: string;
  linkedPaymentId?: string;
  linkedDeliveryCollectionId?: string;
  createdAt: string;
}

export interface BillerCashHandoverRegisterEntry {
  id: string;
  handoverRefNumber: string;
  closingId: string;
  closingReportNumber?: string;
  date: string;
  deliveryBoyId: string;
  deliveryBoyName: string;
  deliveryBoyEmployeeId?: string;
  billerId: string;
  billerName: string;
  billerRole: UserRole;
  declaredCash: number;
  physicallyCountedCash: number;
  differenceAmount: number;
  differenceReason?: string;
  status: 'VERIFIED' | 'DISCREPANCY' | 'CLARIFICATION_REQUESTED' | 'REOPENED';
  remarks?: string;
  verifiedAt: string;
  reopenedAt?: string;
  reopenedByName?: string;
  reopenReason?: string;
  createdAt: string;
}

export interface DailyDeliveryReportPayload {
  date: string;
  filters: Record<string, string>;
  reportA_DeliveryBoyDaily: Array<{
    deliveryBoyId: string;
    deliveryBoyName: string;
    deliveryBoyEmployeeId?: string;
    assignedShops: number;
    deliveredCount: number;
    partialCount: number;
    failedCount: number;
    pendingCount: number;
    cashCollected: number;
    cashPendingHandover: number;
    verifiedCashHandedOver: number;
    dynamicQrVerified: number;
    externalUpiVerified: number;
    externalUpiPending: number;
    chequeCollected: number;
    totalCollection: number;
    pendingBalance?: number;
    closingStatus: string;
    shops: Array<{
      orderId: string;
      orderNumber: string;
      invoiceNumber: string;
      retailerId: string;
      shopName: string;
      village: string;
      deliveryStatus: string;
      packedBy: string;
      packingSummary: string;
      cashAmount: number;
      dynamicQrAmount: number;
      externalUpiAmount: number;
      chequeAmount: number;
      verificationStatus: string;
      otpMode: string;
      deliveredAt?: string;
    }>;
  }>;
  reportB_BillerCashVerification: BillerCashHandoverRegisterEntry[];
  reportC_Consolidated: {
    totalAssigned: number;
    totalDelivered: number;
    totalPartial: number;
    totalFailed: number;
    totalPending: number;
    totalCashDeclared: number;
    totalCashCounted: number;
    totalCashDifference: number;
    totalDynamicQrVerified: number;
    totalExternalUpiVerified: number;
    totalExternalUpiPending: number;
    totalCheque: number;
    totalVerifiedCollection: number;
    villageWiseSummary: Array<{
      village: string;
      ordersCount: number;
      deliveredCount: number;
      collectedAmount: number;
    }>;
  };
}
export interface RetailerAnnouncementAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'IMAGE' | 'PDF' | 'DOCUMENT';
  url: string;
}

export interface RetailerAnnouncementMessage {
  id: string;
  groupId: string;
  title?: string;
  messageType: 'NOTICE' | 'SCHEME_OFFER' | 'CATALOGUE_UPDATE' | 'GENERAL';
  body: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  attachment?: RetailerAnnouncementAttachment;
  isPinned?: boolean;
  isReadByViewer?: boolean;
  readCount?: number;
  createdAt: string;
}

export interface RetailerAnnouncementMember {
  retailerId: string;
  shopName: string;
  ownerName: string;
  village?: string;
  retailerStatus: string;
  membershipStatus: 'ACTIVE' | 'SUSPENDED' | 'EXCLUDED';
  inclusionMode: 'AUTO' | 'MANUAL_INCLUDE' | 'MANUAL_EXCLUDE';
  updatedAt: string;
  updatedBy?: string;
}

export interface RetailerAnnouncementFeed {
  group: {
    id: string;
    name: string;
    description: string;
    readOnlyForRetailers: true;
    unreadCount: number;
  };
  messages: RetailerAnnouncementMessage[];
  canPost: boolean;
  canManageMembers: boolean;
  members?: RetailerAnnouncementMember[];
}

export interface OfflineOrderItemDraft {
  productId: string;
  productName: string;
  sku?: string;
  company?: string;
  unit?: string;
  quantity: number;
  unitRate: number;
  total: number;
}

export interface OfflineOrderDraft {
  localId: string;
  idempotencyKey: string;
  localDeviceRef: string;
  userId: string;
  role: 'SALESMAN' | 'RETAILER';
  retailerId: string;
  retailerName: string;
  village?: string;
  source: 'SALESMAN' | 'RETAILER_SELF';
  paymentType: 'CASH' | 'CREDIT';
  deliveryNotes?: string;
  items: OfflineOrderItemDraft[];
  estimatedTotal: number;
  syncStatus: 'DRAFT' | 'PENDING_SYNC' | 'SYNCING' | 'SYNCED' | 'CONFLICT' | 'ERROR';
  conflictDetails?: Array<{
    productId: string;
    productName: string;
    issue: 'RATE_CHANGED' | 'PRODUCT_HIDDEN' | 'PRODUCT_INACTIVE' | 'OUT_OF_STOCK';
    cachedRate?: number;
    currentRate?: number;
    message: string;
  }>;
  serverOrderId?: string;
  serverOrderNumber?: string;
  errorMessage?: string;
  clientCreatedAt: string;
  updatedAt: string;
  syncedAt?: string;
}

export interface OfflineSyncLogEntry {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  retailerId?: string;
  shopName?: string;
  actionType: 'BUNDLE_PRE_SYNC' | 'ORDER_SYNC_SUCCESS' | 'ORDER_SYNC_CONFLICT' | 'ORDER_SYNC_ERROR';
  idempotencyKey?: string;
  localOrderId?: string;
  serverOrderId?: string;
  serverOrderNumber?: string;
  pendingCount: number;
  syncedCount: number;
  conflictCount: number;
  details?: string;
  deviceRef?: string;
  createdAt: string;
}

export interface OfflineSyncBundle {
  syncedAt: string;
  userId: string;
  role: 'SALESMAN' | 'RETAILER';
  products: Product[];
  brands: Array<{ id: string; name: string; logoUrl?: string; tagline?: string }>;
  retailers: Retailer[];
  villages: VillageRecord[];
  schemes: PromoScheme[];
  latestCatalogue?: CataloguePdfItem;
  contactSettings?: ContactSettings;
  cmsPublished?: CmsContentSnapshot;
}

export interface DeliveryDaySession {
  id: string;
  deliveryBoyId: string;
  deliveryBoyName: string;
  date: string;
  dutyStatus: 'NOT_STARTED' | 'ON_DUTY' | 'CLOSED';
  dutyStartTime?: string;
  dutyEndTime?: string;
  closedAt?: string;
  lastSyncedAt?: string;
  acknowledgedOrderIds: string[];
  closingId?: string;
  updatedAt: string;
}
