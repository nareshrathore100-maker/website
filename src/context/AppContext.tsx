import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  User,
  UserRole,
  Retailer,
  RetailerEditRequest,
  Beat,
  Product,
  ProductAvailability,
  PromoScheme,
  Order,
  PaymentCollection,
  ReturnEntry,
  ReturnWorkflowStatus,
  ComplaintEntry,
  SupplierEntry,
  PurchaseEntry,
  StockLedgerEntry,
  ManufacturingMaterial,
  ManufacturingBatch,
  StaffExpenseEntry,
  AttendanceEntry,
  NilVisitEntry,
  CallbackReminder,
  DayClosingReport,
  AppNotification,
  PaymentMode,
  CompanySettings,
  OrderStatus,
  OrderPrimaryWorkflowStage,
  BillerWorkflowSectionId,
  OrderSourceFilter,
  OrderIssueHoldType,
  BillerWorkflowQueryResponse,
  AuditLogEntry,
  RolePermissions,
  ShopVisitEntry,
  FollowUpEntry,
  MissedVisitEntry,
  ShopNoteEntry,
  PackingModificationRequest,
  PackingShortageReport,
  WarehouseDamageReport,
  PackingRequestType,
  WarehouseDamageIssueType,
  OrderItem,
  ShopkeeperNotice,
  NoticeCategory,
  BillCorrectionRecord,
  PaymentCorrectionRecord,
  ProductChangeRequest,
  EffectivePermissionSummary,
  TemporaryPermissionGrant,
  AccessHistoryEntry,
  SystemAlert,
  CreditDebitNote,
  LeaveRequest,
  TargetedAnnouncement,
  CmsState,
  CmsContentSnapshot,
  SecurityPolicy,
  DatabaseBackupRecord,
  DbHealthStats,
  Warehouse,
  StockTransfer,
  Branch,
  ActiveSessionInfo,
  PermissionModule,
  PermissionAction,
  PermissionTemplateKey,
  ModulePermissionMap,
  FieldPermissionMap,
  AnnouncementAudience,
  CompanyHoliday,
  AttendanceRulePolicy,
  SalaryAdvance,
  PayrollAdjustment,
  PayrollRecord,
  CustomerEnquiry,
  ThemeSettings,
  IntegrationSettings,
  StaffWorkAssignment,
  DeliveryDayClosing,
  GlobalSearchResult,
  SmartNotification,
  NotificationReadRecord,
  NotificationActionRecord,
  ShopkeeperRestriction,
  ShopkeeperRightKey,
  TermsVersion,
  TermsAcceptanceRecord,
  ContactSettings,
  CompanyDisplaySetting,
  ProductViewRecord,
  ReorderSuggestionItem,
  ShopFollowUpTask,
  InactiveShopAlertSummary,
  DeliveryProofRecord,
  DeliveryStatusHistoryEntry,
  OrderModificationRequest,
  ProductSubstitutionRequest,
  FollowUpOutcome,
  BillerWorkPermissionProfile,
  PackingActivityLog,
  DeliveryAssignmentRecord,
  DeliveryAssignmentHistoryEntry,
  DeliveryOtpAttempt,
  CreditApprovalRequest,
  DeliveryCollectionEntry,
  BillerPermissionAuditEntry,
  VisibilityRoleKey,
  VisibilityRoleFlags,
  ProductVisibilitySettings,
  SalesmanCollectionEntry,
  CashHandoverRecord,
  CollectionCorrectionRequest,
  BusyReconciliationRecord,
  InvoiceUpdateHistoryEntry,
  ExpenseCategoryConfig,
  ExpensePolicySettings,
  ExpenseCorrectionRequest,
  MenuPermissionSettings,
  RoleMenuPermissionMap,
  VillageRecord,
  VillageAssignmentHistoryEntry,
  ChatThreadSummary,
  EmployeeCollectionClosing,
  DeliveryDiscrepancyRecord,
  CreditAgreementRecord,
  PaymentReminderRecord,
  ContactSettingsVersion,
  CmsPolicyDocument,
  CmsPolicyKey,
  OrderWorkflowSettings,
  BillingPackingSettings,
  DeliveryWorkflowSettings,
  CollectionClosingSettings,
  ShopkeeperCreditPolicySettings,
  DesignManagerPermissionProfile,
  SchemeTemplateRecord,
  ShopkeeperProfileUpdateRequest,
  WebsiteBannerItem,
  ProductCategoryConfig,
  BrandConfig,
  BankAccountConfig,
  UpiAccountConfig,
  CataloguePdfItem,
  CentralApprovalRuleSettings,
  GenericApprovalRequest,
  CentralApprovalRequestType,
  AreaRecord,
  SalesmanAreaAssignment,
  SalesmanAssignmentHistoryEntry,
  DeliveryClosingPreview,
  DeliveryPaymentStatusOption,
  ImportHistoryRecord,
  OpeningBalanceHistoryEntry,
  BankingConfigHistoryEntry,
  PaymentVerificationHistoryEntry,
  PaymentAllocationItem,
  CompanyMasterRecord,
  PackingSessionItemDraft,
  PackingSessionProgress,
  EmergencyDeliveryOverride,
  ShopkeeperDeliveryQueryCategory,
  ShopkeeperDeliveryQuery,
  EmployeeLocationPing,
  EmployeeLiveStatus,
  ShortageComparisonRow,
  KycDocType,
  WelcomeEmailLog,
  PasswordResetRequestRecord,
  PasswordResetLog,
  EmployeeActivityLog,
  EmployeeActivityType,
  PaymentGatewayProvider,
  PaymentGatewayConfigSafe,
  PaymentGatewayLog,
  DynamicQrIntent,
  ShopkeeperOutstandingSummary,
  EmployeeKycDocType,
  EmployeeKycDocumentSummary,
  EmployeeKycAccessLog,
  EmployeeKycRuleConfig,
  ImpersonationSessionInfo,
  DailyPackingReportResponse,
  OrderDiscussionStatus,
  ChatUserAccessRecord,
  OrderDiscussionDetail,
  DispatchSelectionRequest,
  ExternalUpiSubmission,
  BillerCashHandoverRegisterEntry,
  DailyDeliveryReportPayload,
  SavedReportRecord,
  BillRegisterEntry,
  StockAdjustmentRecord,
  AccountAdjustmentRecord,
  AccountAdjustmentType,
  BillerReportKey,
  CatalogueVersionRecord,
  DeliveryDaySession,
  RetailerAnnouncementFeed,
  isAdminRole,
} from '../types';
import type { EffectiveProductVisibilityPayload } from '../utils/productVisibility';
import { DEFAULT_COMPANY_SETTINGS, DEFAULT_THEME_SETTINGS, DEFAULT_CONTACT_SETTINGS } from '../data/mockData';
import { useOfflineSync } from '../pwa/useOfflineSync';

export interface ActiveRetailerOtpCard {
  orderId: string;
  orderNumber: string;
  otp: string;
  date: string;
  expiresAt?: string;
  sentAt?: string;
  deliveryBoyName?: string;
  deliveryBoyPhone?: string;
}

const GUEST_USER: User = {
  id: 'guest',
  name: 'Guest',
  phone: '',
  role: 'RETAILER',
  status: 'ACTIVE',
};

export interface FinancialReconciliationReport {
  erpBilledTotal: number;
  busyBilledTotal: number;
  billingVariance: number;
  verifiedPaymentsTotal: number;
  pendingPaymentsTotal: number;
  reversedPaymentsTotal: number;
  appliedCredits: number;
  appliedDebits: number;
  totalOutstanding: number;
  unbilledPackedCount: number;
  busyIntegrationNote: string;
  mismatches: {
    orderId: string;
    orderNumber: string;
    retailerName: string;
    busyInvoiceNumber?: string;
    erpAmount: number;
    busyAmount: number;
    difference: number;
    adjustmentStatus: string;
  }[];
}

interface BootstrapPayload {
  currentUser: User;
  effectivePermissions?: EffectivePermissionSummary;
  users: User[];
  retailers: Retailer[];
  beats: Beat[];
  products: Product[];
  schemes: PromoScheme[];
  orders: Order[];
  payments: PaymentCollection[];
  returns: ReturnEntry[];
  complaints: ComplaintEntry[];
  suppliers: SupplierEntry[];
  purchases: PurchaseEntry[];
  stockLedger: StockLedgerEntry[];
  mfgMaterials: ManufacturingMaterial[];
  mfgBatches: ManufacturingBatch[];
  staffExpenses: StaffExpenseEntry[];
  attendance: AttendanceEntry[];
  nilVisits: NilVisitEntry[];
  callbacks: CallbackReminder[];
  dayClosings: DayClosingReport[];
  shopVisits: ShopVisitEntry[];
  followUps: FollowUpEntry[];
  missedVisits: MissedVisitEntry[];
  shopNotes: ShopNoteEntry[];
  packingRequests: PackingModificationRequest[];
  shortageReports: PackingShortageReport[];
  warehouseDamageReports: WarehouseDamageReport[];
  shopkeeperNotices: ShopkeeperNotice[];
  billCorrections: BillCorrectionRecord[];
  paymentCorrections: PaymentCorrectionRecord[];
  productChangeRequests: ProductChangeRequest[];
  notifications: AppNotification[];
  auditLogs: AuditLogEntry[];
  companySettings: CompanySettings;
  temporaryPermissions?: TemporaryPermissionGrant[];
  accessHistory?: AccessHistoryEntry[];
  systemAlerts?: SystemAlert[];
  creditDebitNotes?: CreditDebitNote[];
  leaveRequests?: LeaveRequest[];
  targetedAnnouncements?: TargetedAnnouncement[];
  cmsState?: CmsState;
  securityPolicy?: SecurityPolicy;
  backups?: DatabaseBackupRecord[];
  warehouses?: Warehouse[];
  stockTransfers?: StockTransfer[];
  branches?: Branch[];
  activeSessions?: ActiveSessionInfo[];
  dbHealth?: DbHealthStats;
  companyHolidays?: CompanyHoliday[];
  attendancePolicy?: AttendanceRulePolicy;
  salaryAdvances?: SalaryAdvance[];
  payrollRecords?: PayrollRecord[];
  customerEnquiries?: CustomerEnquiry[];
  themeSettings?: ThemeSettings;
  integrationSettings?: IntegrationSettings;
  workAssignments?: StaffWorkAssignment[];
  deliveryDayClosings?: DeliveryDayClosing[];
  smartNotifications?: SmartNotification[];
  notificationReads?: NotificationReadRecord[];
  notificationActions?: NotificationActionRecord[];
  shopkeeperRestrictions?: ShopkeeperRestriction[];
  termsVersions?: TermsVersion[];
  termsAcceptances?: TermsAcceptanceRecord[];
  contactSettings?: ContactSettings;
  companyDisplaySettings?: CompanyDisplaySetting[];
  productViews?: ProductViewRecord[];
  followUpTasks?: ShopFollowUpTask[];
  deliveryProofs?: DeliveryProofRecord[];
  deliveryStatusHistory?: DeliveryStatusHistoryEntry[];
  orderModificationRequests?: OrderModificationRequest[];
  productSubstitutionRequests?: ProductSubstitutionRequest[];
  packingActivityLogs?: PackingActivityLog[];
  deliveryAssignments?: DeliveryAssignmentRecord[];
  deliveryAssignmentHistory?: DeliveryAssignmentHistoryEntry[];
  deliveryOtpAttempts?: DeliveryOtpAttempt[];
  creditApprovalRequests?: CreditApprovalRequest[];
  deliveryCollectionEntries?: DeliveryCollectionEntry[];
  billerPermissionAudits?: BillerPermissionAuditEntry[];
  productVisibilitySettings?: ProductVisibilitySettings;
  effectiveProductVisibility?: EffectiveProductVisibilityPayload;
  salesmanCollectionEntries?: SalesmanCollectionEntry[];
  cashHandoverRecords?: CashHandoverRecord[];
  collectionCorrectionRequests?: CollectionCorrectionRequest[];
  busyReconciliationRecords?: BusyReconciliationRecord[];
  invoiceUpdateHistory?: InvoiceUpdateHistoryEntry[];
  expenseCategories?: ExpenseCategoryConfig[];
  expensePolicySettings?: ExpensePolicySettings;
  expenseCorrectionRequests?: ExpenseCorrectionRequest[];
  menuPermissionSettings?: MenuPermissionSettings;
  villages?: VillageRecord[];
  villageAssignmentHistory?: VillageAssignmentHistoryEntry[];
  employeeCollectionClosings?: EmployeeCollectionClosing[];
  deliveryDiscrepancies?: DeliveryDiscrepancyRecord[];
  creditAgreements?: CreditAgreementRecord[];
  paymentReminders?: PaymentReminderRecord[];
  contactSettingsHistory?: ContactSettingsVersion[];
  cmsPolicyDocuments?: CmsPolicyDocument[];
  schemeTemplates?: SchemeTemplateRecord[];
  profileUpdateRequests?: ShopkeeperProfileUpdateRequest[];
  websiteBanners?: WebsiteBannerItem[];
  productCategories?: ProductCategoryConfig[];
  brands?: BrandConfig[];
  bankAccounts?: BankAccountConfig[];
  upiAccounts?: UpiAccountConfig[];
  cataloguePdfs?: CataloguePdfItem[];
  approvalRules?: CentralApprovalRuleSettings;
  genericApprovalRequests?: GenericApprovalRequest[];
  areas?: AreaRecord[];
  salesmanAreaAssignments?: SalesmanAreaAssignment[];
  salesmanAssignmentHistory?: SalesmanAssignmentHistoryEntry[];
  importHistoryLogs?: ImportHistoryRecord[];
  openingBalanceHistory?: OpeningBalanceHistoryEntry[];
  bankingConfigHistory?: BankingConfigHistoryEntry[];
  paymentVerificationHistory?: PaymentVerificationHistoryEntry[];
  companies?: CompanyMasterRecord[];
  activeRetailerOtps?: ActiveRetailerOtpCard[];
  emergencyDeliveryOverrides?: EmergencyDeliveryOverride[];
  shopkeeperDeliveryQueries?: ShopkeeperDeliveryQuery[];
  employeeLiveLocations?: EmployeeLiveStatus[];
  employeeActivities?: EmployeeActivityLog[];
  welcomeEmailLogs?: WelcomeEmailLog[];
  passwordResetRequests?: PasswordResetRequestRecord[];
  passwordResetLogs?: PasswordResetLog[];
  paymentGatewayConfig?: PaymentGatewayConfigSafe;
  paymentGatewayLogs?: PaymentGatewayLog[];
  dynamicQrIntents?: DynamicQrIntent[];
  outstandingSummary?: ShopkeeperOutstandingSummary;
  employeeKycRules?: EmployeeKycRuleConfig;
  employeeKycAccessLogs?: EmployeeKycAccessLog[];
  pendingMandatoryTerms?: TermsVersion | null;
  impersonationSession?: ImpersonationSessionInfo | null;
  chatUnreadCount?: number;
  dispatchSelectionRequests?: DispatchSelectionRequest[];
  externalUpiSubmissions?: ExternalUpiSubmission[];
  billerCashHandoverRegister?: BillerCashHandoverRegisterEntry[];
  billRegister?: BillRegisterEntry[];
  stockAdjustments?: StockAdjustmentRecord[];
  accountAdjustments?: AccountAdjustmentRecord[];
}

interface ActionResult {
  success: boolean;
  error?: string;
}

interface AppContextType {
  currentUser: User;
  users: User[];
  retailers: Retailer[];
  beats: Beat[];
  products: Product[];
  schemes: PromoScheme[];
  orders: Order[];
  payments: PaymentCollection[];
  returns: ReturnEntry[];
  complaints: ComplaintEntry[];
  suppliers: SupplierEntry[];
  purchases: PurchaseEntry[];
  stockLedger: StockLedgerEntry[];
  mfgMaterials: ManufacturingMaterial[];
  mfgBatches: ManufacturingBatch[];
  staffExpenses: StaffExpenseEntry[];
  attendance: AttendanceEntry[];
  nilVisits: NilVisitEntry[];
  callbacks: CallbackReminder[];
  dayClosings: DayClosingReport[];
  shopVisits: ShopVisitEntry[];
  followUps: FollowUpEntry[];
  missedVisits: MissedVisitEntry[];
  shopNotes: ShopNoteEntry[];
  packingRequests: PackingModificationRequest[];
  shortageReports: PackingShortageReport[];
  warehouseDamageReports: WarehouseDamageReport[];
  shopkeeperNotices: ShopkeeperNotice[];
  billCorrections: BillCorrectionRecord[];
  paymentCorrections: PaymentCorrectionRecord[];
  productChangeRequests: ProductChangeRequest[];
  notifications: AppNotification[];
  companySettings: CompanySettings;
  auditLogs: AuditLogEntry[];
  effectivePermissions?: EffectivePermissionSummary;
  temporaryPermissions: TemporaryPermissionGrant[];
  accessHistory: AccessHistoryEntry[];
  systemAlerts: SystemAlert[];
  creditDebitNotes: CreditDebitNote[];
  leaveRequests: LeaveRequest[];
  targetedAnnouncements: TargetedAnnouncement[];
  cmsState?: CmsState;
  securityPolicy?: SecurityPolicy;
  backups: DatabaseBackupRecord[];
  warehouses: Warehouse[];
  stockTransfers: StockTransfer[];
  branches: Branch[];
  activeSessions: ActiveSessionInfo[];
  dbHealth?: DbHealthStats;
  companyHolidays: CompanyHoliday[];
  attendancePolicy?: AttendanceRulePolicy;
  salaryAdvances: SalaryAdvance[];
  payrollRecords: PayrollRecord[];
  customerEnquiries: CustomerEnquiry[];
  themeSettings: ThemeSettings;
  themePreference: 'LIGHT' | 'DARK' | 'SYSTEM';
  themeSyncToAccount: boolean;
  setThemeSyncToAccount: (sync: boolean) => void;
  resolvedThemeMode: 'LIGHT' | 'DARK';
  toggleUserTheme: () => void;
  setUserThemePreference: (mode: 'LIGHT' | 'DARK' | 'SYSTEM' | 'DEFAULT') => void;
  integrationSettings?: IntegrationSettings;
  workAssignments: StaffWorkAssignment[];
  deliveryDayClosings: DeliveryDayClosing[];
  smartNotifications: SmartNotification[];
  notificationReads: NotificationReadRecord[];
  notificationActions: NotificationActionRecord[];
  shopkeeperRestrictions: ShopkeeperRestriction[];
  termsVersions: TermsVersion[];
  termsAcceptances: TermsAcceptanceRecord[];
  contactSettings: ContactSettings;
  companyDisplaySettings: CompanyDisplaySetting[];
  productViews: ProductViewRecord[];
  followUpTasks: ShopFollowUpTask[];
  deliveryProofs: DeliveryProofRecord[];
  deliveryStatusHistory: DeliveryStatusHistoryEntry[];
  orderModificationRequests: OrderModificationRequest[];
  productSubstitutionRequests: ProductSubstitutionRequest[];
  packingActivityLogs: PackingActivityLog[];
  deliveryAssignments: DeliveryAssignmentRecord[];
  deliveryAssignmentHistory: DeliveryAssignmentHistoryEntry[];
  deliveryOtpAttempts: DeliveryOtpAttempt[];
  creditApprovalRequests: CreditApprovalRequest[];
  deliveryCollectionEntries: DeliveryCollectionEntry[];
  billerPermissionAudits: BillerPermissionAuditEntry[];
  productVisibilitySettings?: ProductVisibilitySettings;
  effectiveProductVisibility?: EffectiveProductVisibilityPayload;
  salesmanCollectionEntries: SalesmanCollectionEntry[];
  cashHandoverRecords: CashHandoverRecord[];
  collectionCorrectionRequests: CollectionCorrectionRequest[];
  busyReconciliationRecords: BusyReconciliationRecord[];
  invoiceUpdateHistory: InvoiceUpdateHistoryEntry[];
  expenseCategories: ExpenseCategoryConfig[];
  expensePolicySettings?: ExpensePolicySettings;
  expenseCorrectionRequests: ExpenseCorrectionRequest[];
  menuPermissionSettings?: MenuPermissionSettings;
  villages: VillageRecord[];
  villageAssignmentHistory: VillageAssignmentHistoryEntry[];
  employeeCollectionClosings: EmployeeCollectionClosing[];
  deliveryDiscrepancies: DeliveryDiscrepancyRecord[];
  creditAgreements: CreditAgreementRecord[];
  paymentReminders: PaymentReminderRecord[];
  contactSettingsHistory: ContactSettingsVersion[];
  cmsPolicyDocuments: CmsPolicyDocument[];
  schemeTemplates: SchemeTemplateRecord[];
  profileUpdateRequests: ShopkeeperProfileUpdateRequest[];
  websiteBanners: WebsiteBannerItem[];
  productCategories: ProductCategoryConfig[];
  brands: BrandConfig[];
  bankAccounts: BankAccountConfig[];
  upiAccounts: UpiAccountConfig[];
  cataloguePdfs: CataloguePdfItem[];
  approvalRules?: CentralApprovalRuleSettings;
  genericApprovalRequests: GenericApprovalRequest[];
  areas: AreaRecord[];
  salesmanAreaAssignments: SalesmanAreaAssignment[];
  salesmanAssignmentHistory: SalesmanAssignmentHistoryEntry[];
  publicVillages: Array<{ id: string; villageCode?: string; name: string; hindiName?: string; tehsil?: string; district?: string; pincode?: string; areaId?: string; areaName?: string }>;
  importHistoryLogs: ImportHistoryRecord[];
  openingBalanceHistory: OpeningBalanceHistoryEntry[];
  bankingConfigHistory: BankingConfigHistoryEntry[];
  paymentVerificationHistory: PaymentVerificationHistoryEntry[];
  companies: CompanyMasterRecord[];
  activeRetailerOtps: ActiveRetailerOtpCard[];
  emergencyDeliveryOverrides: EmergencyDeliveryOverride[];
  shopkeeperDeliveryQueries: ShopkeeperDeliveryQuery[];
  employeeLiveLocations: EmployeeLiveStatus[];
  employeeActivities: EmployeeActivityLog[];
  welcomeEmailLogs: WelcomeEmailLog[];
  passwordResetRequests: PasswordResetRequestRecord[];
  passwordResetLogs: PasswordResetLog[];
  paymentGatewayConfig?: PaymentGatewayConfigSafe;
  paymentGatewayLogs: PaymentGatewayLog[];
  dynamicQrIntents: DynamicQrIntent[];
  outstandingSummary?: ShopkeeperOutstandingSummary;
  employeeKycRules?: EmployeeKycRuleConfig;
  employeeKycAccessLogs: EmployeeKycAccessLog[];
  pendingMandatoryTerms: TermsVersion | null;
  impersonationSession: ImpersonationSessionInfo | null;
  dispatchSelectionRequests: DispatchSelectionRequest[];
  externalUpiSubmissions: ExternalUpiSubmission[];
  billerCashHandoverRegister: BillerCashHandoverRegisterEntry[];
  billRegister: BillRegisterEntry[];
  stockAdjustments: StockAdjustmentRecord[];
  accountAdjustments: AccountAdjustmentRecord[];
  chatUnreadCount: number;
  setChatUnreadCount: React.Dispatch<React.SetStateAction<number>>;
  chatWsConnected: boolean;
  liveOtpPopup: ActiveRetailerOtpCard | null;
  dismissLiveOtpPopup: () => void;
  refreshBootstrap: () => Promise<void>;
  publishedCms?: CmsContentSnapshot;
  unreadNotifCount: number;
  isAuthenticated: boolean;
  isLoadingAuth: boolean;
  language: 'hi' | 'en';
  setLanguage: (lang: 'hi' | 'en') => void;

  // Auth / Role switcher
  setCurrentUser: (user: User) => void;
  switchRole: (role: UserRole, userId?: string) => Promise<void>;
  requestOtp: (
    identifier: string,
    purpose?: 'LOGIN' | 'RESET'
  ) => Promise<{ success: boolean; message?: string; cooldownSeconds?: number; retryAfterSeconds?: number; error?: string }>;
  loginWithPhone: (identifier: string, otp: string, rememberMe?: boolean) => Promise<ActionResult>;
  loginWithPassword: (idOrPhone: string, password: string, rememberMe?: boolean) => Promise<ActionResult>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<ActionResult>;
  forgotPasswordReset: (phone: string, otp: string, newPassword: string) => Promise<ActionResult>;
  logout: () => Promise<void>;

  // Shopkeeper / Retailer Management & Registration
  registerShopkeeper: (data: Omit<Retailer, 'id' | 'status' | 'currentDue' | 'lat' | 'lng'> & { lat?: number; lng?: number } & Record<string, unknown>) => Promise<{ success: boolean; error?: string; retailerCode?: string }>;
  addRetailer: (data: Omit<Retailer, 'id'>) => Promise<ActionResult>;
  deleteRetailer: (retailerId: string) => Promise<void>;
  approveShopkeeper: (
    retailerId: string,
    assignedBeatId?: string,
    approvedCreditLimit?: number,
    tempPassword?: string,
    loginId?: string,
    assignedSalesmanId?: string,
    extra?: { villageId?: string; reviewNote?: string }
  ) => Promise<{ phone: string; username: string; password: string; shopName: string; ownerName: string } | undefined>;
  updateRetailerStatus: (
    retailerId: string,
    applicationStatus: Retailer['applicationStatus'],
    reviewNote?: string,
    extra?: { villageId?: string; status?: Retailer['status'] }
  ) => Promise<void>;
  resetRetailerPassword: (retailerId: string, tempPassword?: string, loginId?: string) => Promise<{ tempPassword: string; loginId: string } | undefined>;
  rejectShopkeeper: (retailerId: string, reason?: string) => Promise<void>;
  toggleRetailerBlock: (retailerId: string) => Promise<void>;
  updateRetailer: (retailerId: string, updates: Partial<Retailer>) => Promise<void>;
  updateRetailerOpeningBalance: (
    retailerId: string,
    payload: { openingBalance: number; openingBalanceType: 'DEBIT' | 'CREDIT' | 'NONE'; asOnDate?: string; remarks?: string }
  ) => Promise<ActionResult>;
  bulkImportShops: (
    rows: Array<Record<string, unknown>>,
    opts?: { filename?: string; updateExisting?: boolean }
  ) => Promise<ActionResult & { created?: number; updated?: number; skipped?: number; failed?: number; errors?: Array<{ row: number; identifier?: string; error: string }> }>;
  bulkImportVillages: (
    rows: Array<Record<string, unknown>>,
    opts?: { filename?: string; updateExisting?: boolean }
  ) => Promise<ActionResult & { created?: number; updated?: number; skipped?: number; failed?: number; errors?: Array<{ row: number; identifier?: string; error: string }> }>;
  toggleFavouriteProduct: (retailerId: string, productId: string) => Promise<void>;
  adjustRetailerDue: (retailerId: string, newDue: number, reason: string) => Promise<void>;
  requestProfileEdit: (retailerId: string, edits: RetailerEditRequest) => Promise<void>;
  recommendProfileEdit: (retailerId: string, note: string) => Promise<void>;
  approveProfileEdit: (retailerId: string) => Promise<ActionResult>;
  rejectProfileEdit: (retailerId: string) => Promise<void>;

  // Products, Users, Beats & Company
  addProduct: (product: Omit<Product, 'id'>) => Promise<void>;
  updateProduct: (productId: string, updates: Partial<Product> & { changeReason?: string }) => Promise<void>;
  updateProductAvailability: (productId: string, availability: ProductAvailability, reason?: string) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  addUser: (user: Omit<User, 'id'>) => Promise<ActionResult>;
  updateUser: (userId: string, updates: Partial<User>) => Promise<void>;
  deleteUser: (userId: string) => Promise<void>;
  addBeat: (beat: Omit<Beat, 'id'>) => Promise<void>;
  updateBeat: (beatId: string, updates: Partial<Beat>) => Promise<void>;
  deleteBeat: (beatId: string) => Promise<void>;
  updateCompanySettings: (settings: Partial<CompanySettings>) => Promise<void>;
  addAuditLog: (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => void;

  // Orders, Packing, BUSY Billing, Delivery
  createOrder: (newOrder: Omit<Order, 'id' | 'orderNumber' | 'createdAt' | 'status'>) => Promise<Order | null>;
  completeOrderPacking: (params: {
    orderId: string;
    packedItems: {
      productId: string;
      packedQuantity: number;
      packedCartons?: number;
      packedPieces?: number;
      damagedQuantity?: number;
      extraQuantity?: number;
      removedDuringPacking?: boolean;
      removedReason?: string;
      packingStatus: 'PENDING' | 'PACKED' | 'SHORT' | 'OUT_OF_STOCK' | 'HOLD' | 'REMOVED';
      packerNotes?: string;
      quantityChangeReason?: string;
      barcodeVerified?: boolean;
      packedChecked?: boolean;
    }[];
    packedBoxesCount?: number;
    packedTheliCount?: number;
    packedKattaCount?: number;
    otherPackageCount?: number;
    cartonPackageCount?: number;
    thailaPackageCount?: number;
    kattaPackageCount?: number;
    loosePackageCount?: number;
    packingMethod?: 'DIGITAL_ITEMS' | 'PHOTO_DIRECT';
    outerCartonCount?: number;
    loosePiecesCount?: number;
    shortageNotes?: string;
    damageNotes?: string;
    unavailableNotes?: string;
    totalNagCount?: number;
    packingNotes?: string;
    dispatchMode?: 'FULL' | 'PARTIAL_DISPATCH' | 'HOLD';
    holdReason?: string;
    createBackorder?: boolean;
    packingChecklist?: Order['packingChecklist'];
  }) => Promise<ActionResult & { postBillCorrectionPending?: boolean; packingRefNumber?: string; versionNumber?: number }>;
  billerModifyOrder: (
    orderId: string,
    payload: {
      items: Array<{ productId: string; quantity?: number; cartons?: number; pieces?: number; removed?: boolean }>;
      reason: string;
    }
  ) => Promise<ActionResult>;
  holdOrderPacking: (
    orderId: string,
    payload: {
      holdReason?: string;
      packingNotes?: string;
      boxesCount?: number;
      theliCount?: number;
      kattaCount?: number;
      otherCount?: number;
      currentItemIndex?: number;
      itemsDraft?: PackingSessionItemDraft[];
    }
  ) => Promise<ActionResult>;
  resumeOrderPacking: (orderId: string) => Promise<ActionResult & { order?: Order }>;
  submitPackingClarification: (
    orderId: string,
    payload: {
      productId?: string;
      productName: string;
      originalQty?: number;
      modifiedQty?: number;
      issueDescription: string;
      requiredClarification: string;
      photoDataUrl?: string;
    }
  ) => Promise<ActionResult>;
  resolvePackingClarification: (
    orderId: string,
    payload: {
      clarificationId?: string;
      billerResponse: string;
      updatedItems?: Array<{ productId: string; quantity: number; removed?: boolean }>;
    }
  ) => Promise<ActionResult>;
  changeOrderPackingPriority: (
    orderId: string,
    priority: 'URGENT' | 'TODAY_DELIVERY' | 'NORMAL' | 'HOLD',
    reason?: string
  ) => Promise<ActionResult>;
  fetchDailyPackingReport: (filters?: { date?: string; packerId?: string; source?: string }) => Promise<DailyPackingReportResponse>;
  openOrderDiscussion: (orderId: string) => Promise<void>;
  assignPacker: (orderId: string, packerId: string, note?: string) => Promise<ActionResult>;
  startOrderPacking: (orderId: string) => Promise<ActionResult>;
  createPackingRequest: (params: {
    orderId: string;
    requestType: PackingRequestType;
    productId: string;
    requestedCartons?: number;
    requestedPieces?: number;
    requestedQty?: number;
    replacementProductId?: string;
    replacementCartons?: number;
    replacementPieces?: number;
    replacementQty?: number;
    shopkeeperConsent?: boolean;
    consentNote?: string;
    correctedNagCounts?: { cartons: number; theli: number; katta: number; other?: number };
    reason: string;
  }) => Promise<ActionResult>;
  resolvePackingRequest: (
    reqId: string,
    action: 'APPROVE' | 'REJECT',
    reviewNote?: string,
    shopkeeperConsent?: boolean
  ) => Promise<ActionResult>;
  setOrderPackingPriority: (
    orderId: string,
    packingPriority: 'URGENT' | 'TODAY_DELIVERY' | 'NORMAL' | 'HOLD',
    holdReason?: string
  ) => Promise<ActionResult>;
  reportWarehouseDamage: (params: {
    orderId?: string;
    productId: string;
    issueType: WarehouseDamageIssueType;
    casesCount: number;
    piecesCount?: number;
    reason: string;
    notes?: string;
    photoUrl?: string;
  }) => Promise<ActionResult>;
  resolveWarehouseDamage: (
    reportId: string,
    status: 'RETURNED_TO_SUPPLIER' | 'WRITTEN_OFF' | 'RESTORED_TO_STOCK'
  ) => Promise<ActionResult>;
  linkBusyInvoice: (
    orderId: string,
    busyInvoiceNumber: string,
    busyInvoiceLink: string,
    expectedDeliveryDate: string,
    deliveryBoyId: string,
    extra?: {
      busyInvoiceAmount?: number;
      pdfBase64?: string;
      pdfFilename?: string;
      busyInvoiceDate?: string;
      busyGstDetails?: string;
      paymentTerms?: string;
      billRemarks?: string;
      busyBillingRemarks?: string;
      busySupportingDocUrl?: string;
      busySupportingDocName?: string;
      invoiceStatus?: Order['invoiceStatus'];
      expectedDispatchDate?: string;
      deliveryRemarks?: string;
      directBilling?: boolean;
    }
  ) => Promise<ActionResult>;
  updateDeliveryStep: (orderId: string, step: string, payload?: Record<string, unknown>) => Promise<ActionResult>;
  markOrderDelivered: (params: {
    orderId: string;
    receiverName?: string;
    acknowledgementPhoto?: string;
    payment?: {
      amount: number;
      mode: PaymentMode;
      upiTxnId?: string;
      chequeNumber?: string;
      chequeBank?: string;
    };
    returnEntry?: {
      productId: string;
      productName: string;
      quantity: number;
      reason: 'DAMAGE' | 'EXPIRY' | 'SEAL_LEAK' | 'WRONG_ITEM' | 'EXCESS_STOCK';
      creditAmount: number;
    };
    deliveryNotes?: string;
  }) => Promise<void>;

  // Biller Command Center: Corrections, Locks, Notices, Delivery Schedule, Follow-up Action
  submitBillCorrection: (
    orderId: string,
    payload: {
      newBusyInvoiceNumber?: string;
      newAmount?: number;
      busyInvoiceDate?: string;
      paymentTerms?: string;
      billRemarks?: string;
      busyAdjustmentRef?: string;
      busyAdjustmentStatus?: Order['busyAdjustmentStatus'];
      busyInvoiceLink?: string;
      pdfBase64?: string;
      reason: string;
    }
  ) => Promise<ActionResult>;
  resolveBillCorrection: (id: string, action: 'APPROVE' | 'REJECT', reviewNote?: string) => Promise<ActionResult>;
  updateDeliverySchedule: (
    orderId: string,
    payload: {
      deliveryBoyId?: string;
      expectedDispatchDate?: string;
      expectedDeliveryDate: string;
      deliveryRemarks?: string;
      reason?: string;
      correctionReason?: string;
    }
  ) => Promise<ActionResult>;
  setRetailerLock: (
    retailerId: string,
    payload: {
      lockType: 'ORDER_LOCK' | 'ORDER_UNLOCK' | 'FULL_LOCK' | 'FULL_UNLOCK';
      reason?: string;
      unlockCondition?: string;
    }
  ) => Promise<ActionResult>;
  createShopkeeperNotice: (payload: {
    retailerIds: string[];
    category: NoticeCategory;
    title: string;
    message: string;
    expiryDate?: string;
  }) => Promise<ActionResult>;
  markNoticeRead: (noticeId: string) => Promise<void>;
  deleteNotice: (noticeId: string) => Promise<void>;
  correctPayment: (
    paymentId: string,
    payload: { newAmount: number; newMode: PaymentMode; reason: string; notes?: string }
  ) => Promise<ActionResult>;
  resolvePaymentCorrection: (id: string, action: 'APPROVE' | 'REJECT') => Promise<ActionResult>;
  billerFollowUpAction: (
    followUpId: string,
    payload: { billerActionNote: string; markCompleted?: boolean; completionResult?: NonNullable<FollowUpEntry['completionResult']> }
  ) => Promise<ActionResult>;
  resolveProductChangeRequest: (id: string, action: 'APPROVE' | 'REJECT', reviewNote?: string) => Promise<ActionResult>;

  // Payments, Returns, Complaints
  recordPayment: (payment: Omit<PaymentCollection, 'id' | 'receiptNumber' | 'timestamp' | 'status'> & { isManualUtr?: boolean }) => Promise<PaymentCollection | null>;
  approvePayment: (paymentId: string) => Promise<void>;
  rejectPayment: (paymentId: string) => Promise<void>;
  reversePayment: (paymentId: string, reason: string) => Promise<void>;
  deletePayment: (paymentId: string) => Promise<void>;

  recordReturn: (returnEntry: Omit<ReturnEntry, 'id' | 'timestamp' | 'status'>) => Promise<void>;
  approveReturn: (returnId: string) => Promise<void>;
  rejectReturn: (returnId: string) => Promise<void>;
  updateReturnStatus: (returnId: string, status: ReturnWorkflowStatus) => Promise<void>;

  createComplaint: (payload: Partial<ComplaintEntry>) => Promise<ComplaintEntry | null>;
  updateComplaint: (complaintId: string, updates: Record<string, unknown>) => Promise<void>;

  // Field Salesman & Closings
  recordNilVisit: (nilVisit: Omit<NilVisitEntry, 'id' | 'timestamp'>) => Promise<void>;
  scheduleCallback: (callback: Omit<CallbackReminder, 'id' | 'isDone'>) => Promise<void>;
  toggleCallbackDone: (callbackId: string) => Promise<void>;
  submitDayClosing: (report: Omit<DayClosingReport, 'id' | 'submittedAt' | 'status'>) => Promise<void>;
  verifyDayClosing: (closingId: string) => Promise<void>;

  // Salesman Management, Structured Visits, Follow-ups, Missed Visits & Shop Notes
  createSalesman: (payload: Partial<User> & { password?: string }) => Promise<ActionResult>;
  updateSalesmanProfile: (salesmanId: string, updates: Partial<User> & { reason?: string }) => Promise<ActionResult>;
  approveSalesmanAction: (salesmanId: string, mode?: 'ACCOUNT' | 'PROFILE_EDIT', reject?: boolean) => Promise<void>;
  resetSalesmanPassword: (salesmanId: string, tempPassword?: string) => Promise<{ tempPassword: string } | undefined>;
  transferSalesmanShops: (fromSalesmanId: string, targetSalesmanId: string, shopIds?: string[]) => Promise<number>;
  recordShopVisit: (payload: Omit<ShopVisitEntry, 'id' | 'salesmanId' | 'salesmanName'>) => Promise<ShopVisitEntry | null>;
  createFollowUp: (payload: Omit<FollowUpEntry, 'id' | 'salesmanId' | 'salesmanName' | 'status' | 'createdAt'>) => Promise<void>;
  completeFollowUp: (followUpId: string, payload: { completionResult: NonNullable<FollowUpEntry['completionResult']>; completionNote?: string; relatedOrderId?: string; nextFollowUpDate?: string; nextFollowUpTime?: string; nextMethod?: FollowUpEntry['method']; nextReason?: string }) => Promise<void>;
  deleteFollowUp: (followUpId: string, reason: string) => Promise<ActionResult>;
  recordMissedVisit: (payload: Omit<MissedVisitEntry, 'id' | 'salesmanId' | 'salesmanName' | 'timestamp'>) => Promise<void>;
  addShopNote: (retailerId: string, note: string) => Promise<void>;

  // Purchase, Inventory, Manufacturing, HR
  addSupplier: (supplier: Omit<SupplierEntry, 'id'>) => Promise<void>;
  createPurchase: (purchase: Omit<PurchaseEntry, 'id' | 'purchaseNumber' | 'createdAt'>) => Promise<void>;
  adjustInventoryStock: (params: { productId: string; deltaCases: number; changeType: StockLedgerEntry['changeType']; godown?: string; reason: string }) => Promise<void>;
  updateMfgMaterial: (payload: { id?: string; deltaQty?: number; name?: string; unit?: 'KG' | 'ROLL' | 'BOX'; costPerUnit?: number; minStockQty?: number }) => Promise<void>;
  createMfgBatch: (batch: Omit<ManufacturingBatch, 'id' | 'totalBatchCost'>) => Promise<void>;
  markAttendance: (payload: {
    userId: string;
    date?: string;
    status: AttendanceEntry['status'];
    checkInTime?: string;
    checkOutTime?: string;
    lateMinutes?: number;
    earlyLeavingMinutes?: number;
    overtimeMinutes?: number;
    note?: string;
    modificationReason?: string;
    correctionStatus?: AttendanceEntry['correctionStatus'];
    exceptionApproved?: boolean;
    exceptionNote?: string;
  }) => Promise<ActionResult>;
  markAttendanceBulk: (date: string, entries: Array<{ userId: string; status: AttendanceEntry['status']; checkInTime?: string; checkOutTime?: string; lateMinutes?: number; note?: string }>) => Promise<ActionResult>;
  submitExpense: (payload: Partial<Omit<StaffExpenseEntry, 'id' | 'status'>> & {
    userId: string;
    userName: string;
    userRole: UserRole;
    category: string;
    date: string;
    amount: number;
    description: string;
    isDraft?: boolean;
    kmDriven?: number;
  }) => Promise<ActionResult & { expense?: StaffExpenseEntry }>;
  resolveExpense: (
    expenseId: string,
    actionOrStatus: 'APPROVED' | 'REJECTED' | 'APPROVE' | 'PARTIAL_APPROVE' | 'REJECT' | 'REQUEST_REVISION',
    extra?: { approvedAmount?: number; remarks?: string }
  ) => Promise<ActionResult>;
  submitDraftExpense: (expenseId: string, updates?: Partial<StaffExpenseEntry>) => Promise<ActionResult>;
  updateExpenseEntry: (expenseId: string, updates: Partial<StaffExpenseEntry> & { reason?: string }) => Promise<ActionResult>;
  deleteExpenseEntry: (expenseId: string) => Promise<ActionResult>;
  reimburseExpense: (
    expenseId: string,
    payload: {
      paidAmount?: number;
      paymentMode: string;
      paymentReference?: string;
      paymentDate?: string;
      remarks?: string;
      closeExpense?: boolean;
    }
  ) => Promise<ActionResult>;
  requestExpenseCorrection: (
    expenseId: string,
    payload: { reason: string; requestedAmount?: number; requestedDescription?: string; requestedCategory?: string }
  ) => Promise<ActionResult>;
  resolveExpenseCorrection: (id: string, action: 'APPROVE' | 'REJECT', remarks?: string) => Promise<ActionResult>;
  saveExpenseCategories: (payload: { categories?: ExpenseCategoryConfig[]; category?: ExpenseCategoryConfig }) => Promise<ActionResult>;
  saveExpensePolicySettings: (payload: Partial<ExpensePolicySettings> & { superAdminOnlyHierarchyChange?: boolean }) => Promise<ActionResult>;
  saveMenuPermissions: (payload: {
    targetType: 'ROLE' | 'USER';
    targetId: string;
    menuMap?: RoleMenuPermissionMap;
    action?: 'SAVE' | 'RESET_TO_DEFAULT';
    reason?: string;
  }) => Promise<ActionResult>;
  resetMenuPermissionsToDefault: (targetUserId: string, reason: string) => Promise<ActionResult>;
  saveWorkflowSettings: (payload: {
    section: 'ORDER' | 'PACKING' | 'DELIVERY' | 'COLLECTION' | 'SHOPKEEPER_CREDIT';
    reason: string;
    orderWorkflowSettings?: Partial<OrderWorkflowSettings>;
    billingPackingSettings?: Partial<BillingPackingSettings>;
    deliverySettings?: Partial<DeliveryWorkflowSettings>;
    collectionClosingSettings?: Partial<CollectionClosingSettings>;
    shopkeeperCreditPolicy?: Partial<ShopkeeperCreditPolicySettings>;
  }) => Promise<ActionResult>;
  createAdminUser: (payload: { name: string; phone: string; email?: string; username: string; password?: string; designation?: string; salary?: number }) => Promise<ActionResult>;
  updateAdminUser: (userId: string, payload: { status?: User['status']; employmentStatus?: User['employmentStatus']; isBlocked?: boolean; designation?: string; resetPassword?: string }) => Promise<ActionResult>;

  // Schemes & Orders Admin Controls
  createScheme: (scheme: Omit<PromoScheme, 'id'>) => Promise<void>;
  addScheme: (scheme: Omit<PromoScheme, 'id'>) => Promise<void>;
  updateScheme: (schemeId: string, updates: Partial<PromoScheme>) => Promise<void>;
  deleteScheme: (schemeId: string) => Promise<void>;
  toggleSchemeStatus: (schemeId: string) => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  deleteOrder: (orderId: string) => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  resetDemoData: () => Promise<void>;

  updateRolePermissions: (updates: Partial<RolePermissions>) => Promise<void>;
  approveOrder: (orderId: string) => Promise<void>;
  rejectOrder: (orderId: string, reason?: string) => Promise<void>;
  approveAllPendingRetailers: () => Promise<number>;
  adminBulkAdjustPrices: (percentDelta: number, category?: string) => Promise<number>;
  adminRefillLowStock: (thresholdCases?: number, addCases?: number) => Promise<number>;
  adminBulkAdjustCreditLimits: (amountDelta: number) => Promise<number>;
  adminFreezeOverdueRetailers: () => Promise<number>;
  adminBulkAdvanceOrders: (fromStatus: OrderStatus, toStatus: OrderStatus) => Promise<number>;
  adminEditOrder: (
    orderId: string,
    updates: {
      totalAmount?: number;
      schemeDiscount?: number;
      deliveryNotes?: string;
      isEmergency?: boolean;
      status?: OrderStatus;
    }
  ) => Promise<void>;
  adminBroadcastNotice: (title: string, message: string, audienceLabel: string) => Promise<void>;

  // Enterprise Super Admin Controls
  createEmployee: (
    payload: Partial<User> & { password?: string; templateKey?: PermissionTemplateKey; issueResetLink?: boolean }
  ) => Promise<ActionResult & { tempPassword?: string; resetUrl?: string; resetToken?: string; smtpConfigured?: boolean; user?: User }>;
  updateUserLifecycle: (
    userId: string,
    payload: {
      action:
        | 'ACTIVATE'
        | 'REACTIVATE'
        | 'DEACTIVATE'
        | 'TEMP_BLOCK'
        | 'PERM_DISABLE'
        | 'SUSPEND'
        | 'PUT_LEAVE'
        | 'DISABLE_LOGIN'
        | 'ENABLE_LOGIN'
        | 'ASSIGN_ROLE'
        | 'CHANGE_LOGIN_ID';
      reason?: string;
      role?: UserRole;
      templateKey?: PermissionTemplateKey;
      username?: string;
    }
  ) => Promise<ActionResult>;
  resetEmployeePassword: (
    userId: string,
    mode: 'TEMP_PASSWORD' | 'RESET_LINK',
    tempPassword?: string
  ) => Promise<ActionResult & { tempPassword?: string; loginId?: string; resetUrl?: string; resetToken?: string; smtpConfigured?: boolean; expiresAt?: string }>;
  forceLogoutUser: (userId: string) => Promise<ActionResult & { revokedCount?: number }>;
  revokeSession: (sessionId: string) => Promise<ActionResult>;
  fetchSessions: () => Promise<ActiveSessionInfo[]>;
  updateUserPermissions: (
    userId: string,
    payload: { templateKey?: PermissionTemplateKey; modules?: ModulePermissionMap; fields?: FieldPermissionMap; reason?: string }
  ) => Promise<ActionResult>;
  copyUserPermissions: (sourceUserId: string, targetUserId: string, reason?: string) => Promise<ActionResult>;
  previewUserPermissions: (userId: string) => Promise<{ user: User; effectivePermissions: EffectivePermissionSummary } | null>;
  grantTemporaryPermission: (payload: {
    userId: string;
    module: PermissionModule;
    actions: PermissionAction[];
    durationHours?: number;
    expiresAt?: string;
    shopId?: string;
    reason: string;
  }) => Promise<ActionResult>;
  revokeTemporaryPermission: (grantId: string) => Promise<ActionResult>;
  reassignWork: (payload: {
    fromUserId?: string;
    toUserId: string;
    targetType: 'ORDERS' | 'SHOPS' | 'FOLLOWUPS' | 'COMPLAINTS' | 'ALL';
    itemIds?: string[];
    reason?: string;
  }) => Promise<ActionResult & { movedCount?: number }>;
  adminEditOrderFull: (
    orderId: string,
    payload: {
      items?: { productId: string; cartons?: number; pieces?: number; quantity?: number; rate?: number }[];
      packingPriority?: Order['packingPriority'];
      expectedDeliveryDate?: string;
      deliveryNotes?: string;
      packerId?: string;
      billerId?: string;
      deliveryBoyId?: string;
      reason: string;
    }
  ) => Promise<ActionResult>;
  createCreditDebitNote: (payload: {
    retailerId: string;
    type: 'CREDIT_NOTE' | 'DEBIT_NOTE';
    orderId?: string;
    invoiceNumber?: string;
    amount: number;
    reason: string;
    applyImmediately?: boolean;
  }) => Promise<ActionResult>;
  updateCreditDebitNote: (noteId: string, status: CreditDebitNote['status']) => Promise<ActionResult>;
  fetchFinancialReconciliation: () => Promise<FinancialReconciliationReport | null>;
  setRetailerRestriction: (
    retailerId: string,
    payload: {
      mode:
        | 'ACTIVE'
        | 'ORDER_HOLD'
        | 'TEMPORARY_HOLD'
        | 'PAYMENT_HOLD'
        | 'CREDIT_HOLD'
        | 'LOGIN_BLOCK'
        | 'INACTIVE_CLOSED'
        | 'MANUAL_HOLD'
        | 'CREDIT_LIMIT_MODE'
        | 'TEMP_ORDER_HOLD'
        | 'FULL_LOCK';
      active?: boolean;
      reason?: string;
      releaseCondition?: string;
      creditLimitMode?: Retailer['creditLimitMode'];
      creditLimit?: number;
      holdStartDate?: string;
      holdEndDate?: string;
      allowCashOnlyOverride?: boolean;
    }
  ) => Promise<ActionResult>;
  handleCentralApproval: (payload: {
    itemType:
      | 'ORDER'
      | 'PACKING_REQUEST'
      | 'BILL_CORRECTION'
      | 'PAYMENT'
      | 'PAYMENT_CORRECTION'
      | 'PRODUCT_CHANGE'
      | 'EXPENSE'
      | 'LEAVE';
    itemId: string;
    action: 'APPROVE' | 'REJECT' | 'ASK_INFO' | 'FORWARD';
    note?: string;
    forwardToRole?: UserRole;
    forwardToUserId?: string;
  }) => Promise<ActionResult>;
  updateSystemAlert: (
    alertId: string,
    payload: { status?: SystemAlert['status']; assignedToUserId?: string; resolutionNote?: string }
  ) => Promise<ActionResult>;
  submitLeaveRequest: (payload: {
    userId?: string;
    fromDate: string;
    toDate: string;
    leaveType: LeaveRequest['leaveType'];
    reason: string;
    autoApprove?: boolean;
  }) => Promise<ActionResult>;
  resolveLeaveRequest: (
    leaveId: string,
    action: 'APPROVE' | 'REJECT' | 'MODIFY_CONVERT',
    reviewNote?: string,
    extra?: { fromDate?: string; toDate?: string; convertedLeaveType?: LeaveRequest['convertedLeaveType'] }
  ) => Promise<ActionResult>;
  saveCompanyHoliday: (payload: Omit<CompanyHoliday, 'id'>) => Promise<ActionResult>;
  deleteCompanyHoliday: (id: string) => Promise<ActionResult>;
  updateAttendancePolicy: (payload: Partial<AttendanceRulePolicy>) => Promise<ActionResult>;
  createSalaryAdvance: (payload: { userId: string; amount: number; monthlyRecoveryAmount: number; date?: string; reason: string }) => Promise<ActionResult>;
  updateSalaryAdvance: (id: string, payload: { monthlyRecoveryAmount?: number; manualRecoverAmount?: number; status?: SalaryAdvance['status'] }) => Promise<ActionResult>;
  previewMonthlyPayroll: (month: string, userIds?: string[]) => Promise<PayrollRecord[]>;
  generateMonthlyPayroll: (month: string, userIds?: string[]) => Promise<ActionResult & { createdCount?: number; skippedLockedCount?: number }>;
  payrollRecordAction: (
    payrollId: string,
    action: 'APPROVE' | 'MARK_PAID' | 'ADD_ADJUSTMENT',
    payload?: { paymentMode?: PayrollRecord['paymentMode']; paymentReference?: string; type?: PayrollAdjustment['type']; amount?: number; reason?: string }
  ) => Promise<ActionResult>;
  createTargetedAnnouncement: (payload: {
    title: string;
    message: string;
    audience: AnnouncementAudience;
    priority?: TargetedAnnouncement['priority'];
    targetIds?: string[];
    targetRoles?: UserRole[];
    targetVillage?: string;
    targetBeatId?: string;
    startDate?: string;
    expiryDate?: string;
  }) => Promise<ActionResult>;
  saveCmsDraft: (draft: Partial<CmsContentSnapshot>) => Promise<ActionResult>;
  publishCms: (draft?: Partial<CmsContentSnapshot>, note?: string) => Promise<ActionResult>;
  restoreCmsVersion: (versionId: string) => Promise<ActionResult>;
  updateCustomerEnquiry: (id: string, updates: { status?: CustomerEnquiry['status']; adminNote?: string }) => Promise<ActionResult>;
  updateThemeSettings: (settings: Partial<ThemeSettings>) => Promise<ActionResult>;
  createWarehouse: (payload: Partial<Warehouse>) => Promise<ActionResult>;
  updateWarehouse: (id: string, updates: Partial<Warehouse>) => Promise<ActionResult>;
  createStockTransfer: (payload: {
    fromWarehouseId: string;
    toWarehouseId: string;
    productId: string;
    quantityCases: number;
    reason: string;
  }) => Promise<ActionResult>;
  createBranch: (payload: Partial<Branch>) => Promise<ActionResult>;
  updateBranch: (id: string, updates: Partial<Branch>) => Promise<ActionResult>;
  toggleManufacturing: (enabled: boolean) => Promise<ActionResult>;
  updateSecurityPolicy: (policy: Partial<SecurityPolicy>) => Promise<ActionResult>;
  createDbBackup: (note?: string) => Promise<ActionResult & { backup?: DatabaseBackupRecord }>;
  restoreDbBackup: (backupId: string, confirmPhrase: string) => Promise<ActionResult>;
  fetchDbHealth: () => Promise<{ dbHealth: DbHealthStats; sessions: ActiveSessionInfo[] } | null>;
  searchGlobal: (query: string) => Promise<GlobalSearchResult[]>;
  fetchMyHrSummary: (month?: string) => Promise<Record<string, unknown> | null>;
  myCheckIn: (note?: string) => Promise<ActionResult>;
  myCheckOut: () => Promise<ActionResult>;
  requestSalaryAdvanceSelf: (amount: number, reason: string) => Promise<ActionResult>;
  assignStaffWork: (payload: { userId: string; title: string; description?: string; priority?: StaffWorkAssignment['priority']; dueDate?: string }) => Promise<ActionResult>;
  updateWorkAssignmentStatus: (id: string, status: StaffWorkAssignment['status']) => Promise<ActionResult>;
  submitDeliveryDayClosing: (payload?: Partial<DeliveryDayClosing>) => Promise<ActionResult>;
  verifyDeliveryDayClosing: (id: string) => Promise<ActionResult>;
  updateIntegrationSettings: (payload: Partial<IntegrationSettings>) => Promise<ActionResult>;
  downloadBusyExport: (format?: 'csv' | 'json') => Promise<void>;

  // Advanced Smart Notifications, Rights, Terms, Contact/Company Display, Reorder, Follow-ups, Mod/Sub, Delivery OTP & Bulk Images
  createSmartNotification: (payload: Partial<SmartNotification>) => Promise<ActionResult>;
  updateSmartNotification: (id: string, updates: Partial<SmartNotification>) => Promise<ActionResult>;
  deleteSmartNotification: (id: string) => Promise<ActionResult>;
  markSmartNotificationRead: (id: string, dismissed?: boolean) => Promise<void>;
  trackSmartNotificationAction: (id: string, actionType: 'CTA_CLICK' | 'DISMISS' | 'VIEW_SCHEME', ctaTargetType?: string, ctaTargetValue?: string) => Promise<void>;
  createShopkeeperRestriction: (payload: {
    retailerId: string;
    rightKey: ShopkeeperRightKey;
    affectedCompanies?: string[];
    affectedProductIds?: string[];
    reason: string;
    internalNote?: string;
    restrictionType: 'TEMPORARY' | 'PERMANENT';
    expiryDate?: string;
  }) => Promise<ActionResult>;
  reenableShopkeeperRestriction: (id: string, reason?: string) => Promise<ActionResult>;
  createTermsVersion: (payload: Partial<TermsVersion> & { publishNow?: boolean }) => Promise<ActionResult>;
  updateTermsVersion: (id: string, updates: Partial<TermsVersion>) => Promise<ActionResult>;
  publishTermsVersion: (id: string, requireAcceptanceBeforeOrder?: boolean) => Promise<ActionResult>;
  acceptTermsVersion: (termsVersionId: string) => Promise<ActionResult>;
  updateContactSettings: (
    payload: Partial<ContactSettings> & { action?: 'SAVE_DRAFT' | 'PUBLISH' | 'UNPUBLISH' | 'RESTORE_VERSION'; versionId?: string }
  ) => Promise<ActionResult>;
  updateCompanyDisplaySettings: (companies: CompanyDisplaySetting[]) => Promise<ActionResult>;
  recordProductView: (productId: string, retailerId?: string) => Promise<void>;
  fetchReorderSuggestions: (retailerId: string) => Promise<ReorderSuggestionItem[]>;
  fetchInactiveShops: (days?: number) => Promise<{ thresholdDays: number; shops: InactiveShopAlertSummary[] }>;
  assignFollowUpTask: (payload: {
    retailerId: string;
    assignedSalesmanId?: string;
    inactiveDays?: number;
    lastOrderDate?: string;
    lastOrderAmount?: number;
    lastCompany?: string;
    totalPreviousOrders?: number;
    outcome?: FollowUpOutcome;
    notes?: string;
    nextFollowUpDate?: string;
  }) => Promise<ActionResult>;
  updateFollowUpTask: (id: string, payload: { outcome?: FollowUpOutcome; status?: ShopFollowUpTask['status']; resultNote?: string; nextFollowUpDate?: string }) => Promise<ActionResult>;
  generateDeliveryOtp: (orderId: string, opts?: { simulateSmsFailure?: boolean }) => Promise<ActionResult & { channel?: string; expiresAt?: string; cooldownSeconds?: number; maskedPhone?: string }>;
  submitOrderModificationRequest: (orderId: string, payload: { requestedItems: OrderModificationRequest['requestedItems']; reason: string }) => Promise<ActionResult>;
  resolveOrderModificationRequest: (id: string, action: 'APPROVE' | 'REJECT', reviewNote?: string) => Promise<ActionResult>;
  createSubstitutionRequest: (payload: {
    orderId: string;
    originalProductId: string;
    suggestedProductId?: string;
    suggestedQty?: number;
    reason: string;
  }) => Promise<ActionResult>;
  respondSubstitutionRequest: (id: string, consent: 'ACCEPTED' | 'DECLINED', note?: string) => Promise<ActionResult>;
  bulkUpdateProductImages: (updates: Array<{ productId: string; imageUrl?: string; isNewLaunch?: boolean }>) => Promise<ActionResult & { updatedCount?: number }>;

  // Direct Billing + Self Packing, Biller Permissions, Delivery Assignment & Credit Management
  updateBillerWorkPermissions: (
    userId: string,
    payload: {
      permissions: Partial<BillerWorkPermissionProfile>;
      disabledReason?: string;
      disabledReasons?: BillerWorkPermissionProfile['disabledReasons'];
      reason?: string;
    }
  ) => Promise<ActionResult>;
  submitSelfPacking: (
    orderId: string,
    payload: {
      busyInvoiceNumber?: string;
      busyInvoiceDate?: string;
      busyInvoiceAmount?: number;
      expectedDeliveryDate?: string;
      packingMethod?: 'DIGITAL_ITEMS' | 'PHOTO_DIRECT';
      dispatchMode?: 'FULL' | 'PARTIAL_DISPATCH' | 'HOLD';
      holdReason?: string;
      addedItems?: Array<{ productId: string; packedQuantity: number; reason?: string; packerNotes?: string }>;
      items: Array<{
        productId: string;
        packedQuantity: number;
        packedCartons?: number;
        packedPieces?: number;
        removedDuringPacking?: boolean;
        removedReason?: string;
        shortageReason?: string;
        quantityChangeReason?: string;
        packerNotes?: string;
        packedChecked?: boolean;
      }>;
      cartonsCount: number;
      outerCartonCount?: number;
      kattaCount?: number;
      bagPacketCount?: number;
      loosePiecesCount?: number;
      totalPackages: number;
      shortageReason?: string;
      remarks?: string;
      photoUrl?: string;
      packingChecklist?: Order['packingChecklist'];
      completedAt?: string;
      takeoverReason?: string;
    }
  ) => Promise<ActionResult>;
  assignDeliveryOrder: (
    orderId: string,
    payload: {
      deliveryBoyId: string;
      expectedDeliveryDate: string;
      priority?: 'URGENT' | 'NORMAL' | 'SCHEDULED';
      collectionInstruction?: Order['collectionInstruction'];
      collectionTargetAmount?: number;
      collectionInstructionNote?: string;
      deliveryRemarks?: string;
      reason?: string;
      forceUpdate?: boolean;
      allowPartialDeliveryAssignment?: boolean;
      deliverySequence?: number;
    }
  ) => Promise<ActionResult & { overloadWarning?: number }>;
  bulkAssignDeliveryOrders: (payload: {
    orderIds: string[];
    sequences?: Array<{ orderId: string; sequence: number }>;
    deliveryBoyId: string;
    expectedDeliveryDate: string;
    priority?: 'URGENT' | 'NORMAL' | 'SCHEDULED';
    collectionInstruction?: Order['collectionInstruction'];
    collectionInstructionNote?: string;
    reason?: string;
    allowReassign?: boolean;
  }) => Promise<ActionResult & { assignedCount?: number; skipped?: string[] }>;
  resolveDeliveryReschedule: (
    orderId: string,
    action: 'APPROVE' | 'REJECT',
    reviewNote?: string,
    approvedDate?: string
  ) => Promise<ActionResult>;
  updateDeliveryControl: (
    orderId: string,
    payload: {
      action: 'HOLD' | 'RELEASE_HOLD' | 'CANCEL_DELIVERY' | 'PRIORITY_CHANGE' | 'DATE_CHANGE' | 'ALLOW_PARTIAL';
      reason: string;
      priority?: 'URGENT' | 'NORMAL' | 'SCHEDULED';
      expectedDeliveryDate?: string;
    }
  ) => Promise<ActionResult>;
  updateRetailerCreditSettings: (
    retailerId: string,
    payload: Partial<Pick<Retailer, 'paymentType' | 'creditFacilityEnabled' | 'creditLimit' | 'allowedCreditDays' | 'creditOrderPermission' | 'allowAdvancePayment' | 'creditStartDate' | 'creditReviewDate' | 'specialCreditInstructions' | 'temporaryCreditHold' | 'temporaryCreditHoldReason' | 'creditLimitMode'>>
  ) => Promise<ActionResult>;
  updateBusyOutstanding: (retailerId: string, busyOutstandingAmount: number, note?: string) => Promise<ActionResult>;
  resolveCreditApproval: (id: string, action: 'APPROVE' | 'REJECT', reviewNote?: string) => Promise<ActionResult>;
  reconcileDeliveryCollection: (id: string, busyVoucherRef?: string) => Promise<ActionResult>;

  updateProductVisibility: (payload: Partial<ProductVisibilitySettings>) => Promise<ActionResult>;
  previewProductVisibility: (
    role: VisibilityRoleKey
  ) => Promise<{
    roleKey: VisibilityRoleKey;
    defaultFlags: VisibilityRoleFlags;
    flagsByProduct: Record<string, VisibilityRoleFlags>;
    products: Product[];
  } | null>;
  submitSalesmanCollection: (payload: {
    retailerId: string;
    orderId?: string;
    invoiceNumber?: string;
    allocatedInvoices?: PaymentAllocationItem[];
    amount: number;
    mode: PaymentMode;
    utrRef?: string;
    chequeNumber?: string;
    chequeBank?: string;
    chequeDate?: string;
    collectionDate?: string;
    proofUrl?: string;
    receiptSourceType?: 'HARD_COPY' | 'SYSTEM';
    hardReceiptNumber?: string;
    receiptBookNumber?: string;
    hardReceiptPhotoUrl?: string;
    submittedFromAlternatePhone?: boolean;
    payerName?: string;
    payerPhone?: string;
    remarks?: string;
    salesmanId?: string;
  }) => Promise<ActionResult & { entry?: SalesmanCollectionEntry; payment?: PaymentCollection }>;
  submitDeliveryCollection: (payload: {
    retailerId?: string;
    orderId?: string;
    orderNumber?: string;
    invoiceNumber?: string;
    amount: number;
    mode: PaymentMode;
    utrRef?: string;
    chequeNumber?: string;
    chequeBank?: string;
    chequeDate?: string;
    proofUrl?: string;
    remarks?: string;
  }) => Promise<ActionResult & { entry?: DeliveryCollectionEntry }>;
  verifyCollectionEntry: (
    sourceType: 'SALESMAN' | 'DELIVERY',
    id: string,
    action: 'VERIFY' | 'REJECT' | 'CLEAR_CHEQUE' | 'BOUNCE_CHEQUE',
    note?: string
  ) => Promise<ActionResult>;
  reverseCollectionEntry: (
    sourceType: 'SALESMAN' | 'DELIVERY',
    id: string,
    reason: string
  ) => Promise<ActionResult>;
  requestCollectionCorrection: (
    sourceType: 'SALESMAN' | 'DELIVERY' | 'PAYMENT',
    id: string,
    payload: { fieldName: string; newValue: string; reason: string }
  ) => Promise<ActionResult>;
  resolveCollectionCorrection: (
    id: string,
    action: 'APPROVE' | 'REJECT',
    reviewNote?: string
  ) => Promise<ActionResult>;
  allocatePaymentToInvoices: (
    sourceType: 'SALESMAN' | 'DELIVERY' | 'PAYMENT',
    id: string,
    allocations: { orderId: string; invoiceNumber: string; amount: number }[]
  ) => Promise<ActionResult>;
  submitCashHandover: (payload: {
    collectionEntryIds?: string[];
    submittedCashAmount: number;
    handoverDate?: string;
    remarks?: string;
    employeeRole?: 'SALESMAN' | 'DELIVERY_BOY';
    employeeId?: string;
  }) => Promise<ActionResult & { handover?: CashHandoverRecord }>;
  verifyCashHandover: (
    id: string,
    payload: {
      receivedCashAmount: number;
      discrepancyReason?: string;
      status?: CashHandoverRecord['status'];
    }
  ) => Promise<ActionResult>;
  reconcileCollectionInBusy: (payload: {
    sourceType: 'SALESMAN' | 'DELIVERY' | 'PAYMENT';
    collectionEntryId: string;
    busyVoucherNumber: string;
    busyEntryDate?: string;
    remarks?: string;
  }) => Promise<ActionResult>;
  toggleEmployeeCollectionPermission: (userId: string, enabled: boolean) => Promise<ActionResult>;

  // 14-Section ERP Operational Actions
  verifyOrderPacking: (orderId: string, decision: 'VERIFY' | 'MISMATCH' | 'CORRECTION_REQUIRED', remarks?: string) => Promise<ActionResult>;
  reopenOrderPacking: (orderId: string, reason: string) => Promise<ActionResult>;
  editLockedOrder: (
    orderId: string,
    payload: { items: Array<{ productId: string; cartons?: number; pieces?: number; quantity?: number }>; remarks?: string; reason?: string }
  ) => Promise<ActionResult>;
  adminUnlockOrder: (orderId: string, reason: string, invoiceImpact?: string) => Promise<ActionResult>;
  createVillage: (payload: Partial<VillageRecord> & { effectiveDate?: string }) => Promise<ActionResult>;
  updateVillage: (villageId: string, updates: Partial<VillageRecord> & { reason?: string }) => Promise<ActionResult>;
  deactivateVillage: (villageId: string) => Promise<ActionResult>;
  assignVillage: (
    villageId: string,
    payload: { salesmanId: string; reason?: string; confirmOverride?: boolean }
  ) => Promise<ActionResult & { duplicateConflict?: boolean; existingSalesmanName?: string }>;
  assignVillageShops: (
    villageId: string,
    shopIds: string[],
    confirmOverride?: boolean
  ) => Promise<ActionResult & { duplicateConflict?: boolean }>;
  fetchSalesmanMarketPlan: (salesmanId?: string, date?: string) => Promise<Record<string, unknown> | null>;
  fetchAllSalesmanMarketPlans: (date?: string) => Promise<{ date: string; plans: Array<Record<string, unknown>> } | null>;
  submitEmployeeCollectionClosing: (payload: {
    date?: string;
    employeeId?: string;
    orderValueTotal?: number;
    invoiceAmountTotal?: number;
    cashTotal: number;
    upiTotal: number;
    bankTransferTotal: number;
    chequeTotal: number;
    cashSubmitted: number;
    paymentReferences?: string[];
    remarks?: string;
  }) => Promise<ActionResult>;
  verifyEmployeeCollectionClosing: (
    closingId: string,
    payload: {
      action: 'VERIFY' | 'REJECT' | 'CLARIFICATION' | 'CLOSE';
      actualCashReceived?: number;
      cashVerified?: boolean;
      upiVerified?: boolean;
      bankVerified?: boolean;
      chequeVerified?: boolean;
      discrepancyRemarks?: string;
    }
  ) => Promise<ActionResult>;
  reopenEmployeeCollectionClosing: (closingId: string, reason: string) => Promise<ActionResult>;
  resolveDeliveryDiscrepancy: (
    id: string,
    payload: { resolutionNote: string; status?: DeliveryDiscrepancyRecord['status'] }
  ) => Promise<ActionResult>;
  createCreditAgreement: (payload: {
    retailerId: string;
    creditLimit?: number;
    creditPeriodDays?: number;
    paymentDueTerms?: string;
    latePaymentTerms?: string;
    disputeResolutionProcess?: string;
    agreementDate?: string;
    authorizedSignatory?: string;
    digitalAcknowledged?: boolean;
    signatureDataUrl?: string;
    renewalNote?: string;
  }) => Promise<ActionResult>;
  acknowledgeCreditAgreement: (
    agreementId: string,
    payload: { signatureDataUrl?: string; acknowledgedByName?: string; writtenConfirmationChecked?: boolean }
  ) => Promise<ActionResult>;
  createPaymentReminder: (payload: {
    retailerId: string;
    channel: PaymentReminderRecord['channel'];
    notes: string;
    orderId?: string;
    invoiceNumber?: string;
    overdueDays?: number;
    overdueTier?: PaymentReminderRecord['overdueTier'];
    outstandingAmount?: number;
    promiseDate?: string;
    promiseAmount?: number;
    disputeReason?: string;
    nextFollowUpDate?: string;
  }) => Promise<ActionResult>;
  resolvePaymentReminder: (id: string, resolutionNotes: string) => Promise<ActionResult>;
  fetchRetailerCreditFile: (retailerId: string) => Promise<Record<string, unknown> | null>;
  updateCmsPolicy: (key: CmsPolicyKey, payload: Partial<CmsPolicyDocument> & { reason?: string }) => Promise<ActionResult>;
  restoreCmsPolicyVersion: (key: CmsPolicyKey, versionId: string, reason?: string) => Promise<ActionResult>;
  toggleEmployeeStockPermission: (userId: string, enabled: boolean) => Promise<ActionResult>;
  fetchMasterReports: (filters?: {
    fromDate?: string;
    toDate?: string;
    employeeId?: string;
    village?: string;
    retailerId?: string;
    status?: string;
  }) => Promise<Record<string, unknown> | null>;

  // Design Manager Portal, Scheme Templates & Shopkeeper Profile Update Workflow (Module 7 & 8)
  updateDesignPermissions: (userId: string, permissions: Partial<DesignManagerPermissionProfile>) => Promise<ActionResult>;
  saveWebsiteStudio: (payload: { draft?: Partial<CmsContentSnapshot>; websiteBanners?: WebsiteBannerItem[]; publishNow?: boolean }) => Promise<ActionResult>;
  reviewWebsiteBanner: (bannerId: string, action: 'APPROVE' | 'REJECT' | 'PUBLISH' | 'UNPUBLISH', reviewNote?: string) => Promise<ActionResult>;
  createSchemeTemplate: (payload: Partial<SchemeTemplateRecord> & { submitForApproval?: boolean; publishImmediately?: boolean }) => Promise<ActionResult & { schemeTemplate?: SchemeTemplateRecord }>;
  updateSchemeTemplate: (id: string, updates: Partial<SchemeTemplateRecord>) => Promise<ActionResult>;
  submitSchemeTemplate: (id: string) => Promise<ActionResult>;
  reviewSchemeTemplate: (
    id: string,
    payload: {
      action: 'APPROVE' | 'REJECT' | 'PUBLISH' | 'UNPUBLISH';
      reviewNote?: string;
      targetMode?: SchemeTemplateRecord['targetMode'];
      targetRetailerIds?: string[];
      targetCompany?: string;
      targetProductId?: string;
      popupFrequency?: SchemeTemplateRecord['popupFrequency'];
      publishToWebsite?: boolean;
      startDate?: string;
      endDate?: string;
    }
  ) => Promise<ActionResult>;
  trackSchemeEvent: (id: string, event: 'seen' | 'read' | 'click') => Promise<void>;
  submitProfileUpdateRequest: (payload: {
    retailerId: string;
    proposedValues: ShopkeeperProfileUpdateRequest['proposedValues'];
    descriptionNote?: string;
    notifyShopkeeperOnApprove?: boolean;
    applyImmediately?: boolean;
  }) => Promise<ActionResult>;
  reviewProfileUpdateRequest: (id: string, action: 'APPROVE' | 'REJECT', reviewNote?: string) => Promise<ActionResult>;
  savePromoContent: (payload: {
    title: string;
    message: string;
    priority?: TargetedAnnouncement['priority'];
    category?: TargetedAnnouncement['category'];
    audience?: AnnouncementAudience;
    targetIds?: string[];
    startDate?: string;
    expiryDate?: string;
    popupEnabled?: boolean;
    submitForApproval?: boolean;
    publishNow?: boolean;
  }) => Promise<ActionResult>;
  reviewPromoContent: (id: string, action: 'APPROVE' | 'REJECT' | 'PUBLISH', reviewNote?: string) => Promise<ActionResult>;

  calculateAppliedSchemes: (
    items: { productId: string; quantity: number; cartons?: number }[],
    retailerCategory: string
  ) => {
    schemeDiscounts: number;
    freeItems: { productId: string; name: string; quantity: number }[];
    eligibleGifts: string[];
  };

  // Enterprise Control Centre, Media, Banking & UPI, Catalogue PDFs, Photo Split Entry & Central Approvals
  uploadMediaFile: (
    dataUrl: string,
    filename: string,
    category: 'PRODUCT' | 'PRODUCT_GALLERY' | 'UPI_QR' | 'PAYMENT_PROOF' | 'CATALOGUE_COVER' | 'CMS_BANNER' | 'PHOTO_ORDER' | 'GENERAL'
  ) => Promise<{ success: boolean; url?: string; id?: string; error?: string }>;
  duplicateProduct: (productId: string) => Promise<ActionResult>;
  archiveProduct: (productId: string, archived?: boolean, activate?: boolean) => Promise<ActionResult>;
  bulkImportProducts: (
    products: Array<Record<string, unknown>>,
    opts?: { filename?: string; updateExisting?: boolean }
  ) => Promise<ActionResult & { created?: number; updated?: number; skipped?: number; failed?: number; errors?: Array<{ row: number; identifier?: string; error: string }> }>;
  bulkToggleProductStatus: (productIds: string[], isActive: boolean) => Promise<ActionResult & { count?: number }>;
  createProductCategory: (payload: Partial<ProductCategoryConfig>) => Promise<ActionResult>;
  updateProductCategory: (id: string, updates: Partial<ProductCategoryConfig>) => Promise<ActionResult>;
  deleteProductCategory: (id: string) => Promise<ActionResult>;
  createBrand: (payload: Partial<BrandConfig>) => Promise<ActionResult>;
  updateBrand: (id: string, updates: Partial<BrandConfig>) => Promise<ActionResult>;
  deleteBrand: (id: string) => Promise<ActionResult>;
  createBankAccount: (payload: Partial<BankAccountConfig> & { confirmAccountNumber?: string }) => Promise<ActionResult>;
  updateBankAccount: (id: string, updates: Partial<BankAccountConfig> & { confirmAccountNumber?: string }) => Promise<ActionResult>;
  deleteBankAccount: (id: string) => Promise<ActionResult>;
  createUpiAccount: (payload: Partial<UpiAccountConfig> & { generateQr?: boolean }) => Promise<ActionResult>;
  updateUpiAccount: (id: string, updates: Partial<UpiAccountConfig> & { generateQr?: boolean }) => Promise<ActionResult>;
  deleteUpiAccount: (id: string) => Promise<ActionResult>;
  fetchRetailerPaymentMethods: () => Promise<{
    businessName: string;
    upiAccounts: Array<UpiAccountConfig>;
    bankAccounts: Array<BankAccountConfig>;
    showPaymentAmount: boolean;
    gatewayConfigured: boolean;
    gatewayConfig?: PaymentGatewayConfigSafe;
    verificationNotice: string;
  } | null>;
  fetchRetailerDueInvoices: (retailerId?: string) => Promise<{
    retailerId: string;
    shopName: string;
    showAmounts: boolean;
    allowAdvancePayment: boolean;
    invoices: Array<{
      orderId: string;
      orderNumber: string;
      busyInvoiceNumber?: string;
      invoiceDate: string;
      status: string;
      billedAmount?: number;
      verifiedPaid?: number;
      pendingVerifying?: number;
      remainingBalance?: number;
      hasPendingBalance: boolean;
    }>;
  } | null>;
  verifyPaymentAction: (
    paymentId: string,
    action: 'UNDER_VERIFICATION' | 'VERIFY' | 'REJECT' | 'REQUEST_INFO' | 'FAILED' | 'REFUND',
    remarks?: string,
    allocatedInvoices?: PaymentAllocationItem[]
  ) => Promise<ActionResult>;
  createCataloguePdf: (payload: {
    title: string;
    description?: string;
    category?: string;
    brand?: string;
    coverImageUrl?: string;
    pdfDataUrl: string;
    fileName?: string;
    displayOrder?: number;
    isActive?: boolean;
    isPublished?: boolean;
    submitForApproval?: boolean;
    accessLevel?: 'PUBLIC' | 'LOGIN_REQUIRED' | 'SELECTED_ROLES';
    allowedRoles?: UserRole[];
    startDate?: string;
    endDate?: string;
  }) => Promise<ActionResult>;
  updateCataloguePdf: (
    id: string,
    updates: Partial<CataloguePdfItem> & { pdfDataUrl?: string; fileName?: string; submitForApproval?: boolean }
  ) => Promise<ActionResult>;
  reviewCataloguePdf: (id: string, action: 'APPROVE_PUBLISH' | 'REJECT' | 'UNPUBLISH', note?: string) => Promise<ActionResult>;
  deleteCataloguePdf: (id: string) => Promise<ActionResult>;
  savePhotoOrderItems: (
    orderId: string,
    payload: {
      items: Array<{
        productId: string;
        cartons?: number;
        pieces?: number;
        quantity?: number;
        packedQuantity?: number;
        shortQuantity?: number;
        extraQuantity?: number;
        damagedQuantity?: number;
        packingNote?: string;
      }>;
      packerRemarks?: string;
      reason?: string;
      requireReasonOnEdit?: boolean;
    }
  ) => Promise<ActionResult>;
  createCentralApproval: (payload: {
    requestType: CentralApprovalRequestType;
    title: string;
    reason: string;
    relatedRecordId?: string;
    relatedLabel?: string;
    previousSummary?: string;
    requestedSummary?: string;
    attachmentUrl?: string;
    priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  }) => Promise<ActionResult>;
  actOnCentralApproval: (
    id: string,
    payload: {
      action: 'APPROVE' | 'REJECT' | 'REQUEST_CORRECTION' | 'ASSIGN_APPROVER' | 'ADD_REMARK';
      remark?: string;
      approverId?: string;
      approverName?: string;
    }
  ) => Promise<ActionResult>;
  updateApprovalRules: (payload: Partial<CentralApprovalRuleSettings>) => Promise<ActionResult>;

  // Territory: Area, Beat & Village + Salesman Area Assignment + Visit Actions
  createArea: (payload: {
    areaName: string;
    areaCode?: string;
    district?: string;
    cityTown?: string;
    description?: string;
    isActive?: boolean;
    assignedSalesmanId?: string;
    backupSalesmanId?: string;
    assignedDeliveryBoyId?: string;
    deliveryRouteName?: string;
  }) => Promise<ActionResult>;
  updateArea: (id: string, updates: Partial<AreaRecord>) => Promise<ActionResult>;
  toggleAreaStatus: (id: string, isActive?: boolean) => Promise<ActionResult>;
  createSalesmanAreaAssignment: (payload: {
    salesmanId: string;
    assignmentMode: 'COMPLETE_AREA' | 'SELECTIVE';
    areaIds?: string[];
    beatIds?: string[];
    villageIds?: string[];
    shopIds?: string[];
    assignmentDate?: string;
    routeSequenceVillages?: string[];
    backupSalesmanId?: string;
    visitFrequency?: 'WEEKLY' | 'FORTNIGHTLY' | 'CUSTOM';
    customDays?: string[];
    effectiveDate?: string;
    notes?: string;
    reason?: string;
    confirmOverride?: boolean;
  }) => Promise<ActionResult & { duplicateConflict?: boolean }>;
  actionSalesmanAreaAssignment: (
    id: string,
    payload: {
      action: 'CHANGE_SALESMAN' | 'REASSIGN' | 'UPDATE_BACKUP' | 'PAUSE' | 'RESUME' | 'END';
      salesmanId?: string;
      backupSalesmanId?: string;
      effectiveDate?: string;
      visitFrequency?: 'WEEKLY' | 'FORTNIGHTLY' | 'CUSTOM';
      reason: string;
    }
  ) => Promise<ActionResult>;
  fetchSalesmanAllShops: (params?: { search?: string; villageId?: string; category?: string }) => Promise<{
    shops: Array<Retailer & { inTodayBeat?: boolean }>;
    total: number;
  } | null>;
  recordShopVisitAction: (payload: {
    retailerId: string;
    action:
      | 'START_VISIT'
      | 'COMPLETE_VISIT'
      | 'NO_ORDER'
      | 'SHOP_CLOSED'
      | 'SHOPKEEPER_NOT_AVAILABLE'
      | 'RESCHEDULE_VISIT'
      | 'FOLLOW_UP';
    remarks?: string;
    followUpDate?: string;
    visitDate?: string;
    visitType?: 'BEAT' | 'OUTSIDE_BEAT';
    orderNumber?: string;
    paymentRecordedAmount?: number;
    lat?: number;
    lng?: number;
    photoUrl?: string;
    salesmanId?: string;
  }) => Promise<ActionResult>;

  // Delivery Boy Management, Split Collection Entry & Daily Delivery Closing Lifecycle
  createDeliveryBoy: (payload: {
    name: string;
    phone: string;
    username: string;
    password?: string;
    email?: string;
    assignedVehicle?: string;
    assignedRoute?: string;
    assignedDeliveryAreaIds?: string[];
  }) => Promise<ActionResult>;
  updateDeliveryBoy: (
    id: string,
    updates: {
      name?: string;
      phone?: string;
      email?: string;
      assignedVehicle?: string;
      assignedRoute?: string;
      assignedDeliveryAreaIds?: string[];
      status?: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
      password?: string;
    }
  ) => Promise<ActionResult>;
  submitDeliverySplitCollection: (payload: {
    orderId?: string;
    retailerId: string;
    deliveryBoyId?: string;
    paymentStatus: DeliveryPaymentStatusOption;
    notes?: string;
    proofUrl?: string;
    splits?: Array<{
      mode: PaymentMode;
      amount: number;
      utrRef?: string;
      upiApp?: string;
      bankName?: string;
      chequeNumber?: string;
      chequeBank?: string;
      chequeDate?: string;
      proofUrl?: string;
      remarks?: string;
    }>;
  }) => Promise<ActionResult>;
  fetchDeliveryClosingPreview: (
    date: string,
    deliveryBoyId?: string
  ) => Promise<{ preview?: DeliveryClosingPreview; existingClosing?: DeliveryDayClosing; error?: string }>;
  submitStructuredDeliveryClosing: (payload: {
    date: string;
    deliveryBoyId?: string;
    action: 'DRAFT' | 'SUBMITTED';
    actualCashHandedOver?: number;
    cashDifferenceReason?: string;
    handedOverToId?: string;
    handedOverToName?: string;
    chequeStatus?: 'NONE' | 'RECEIVED' | 'DEPOSITED' | 'CLEARED';
    pendingOrderReasons?: Record<string, string>;
    remarks?: string;
  }) => Promise<ActionResult & { dayClosing?: DeliveryDayClosing }>;
  actionDeliveryDayClosing: (
    id: string,
    payload: {
      action: 'START_REVIEW' | 'VERIFY' | 'VERIFY_CASH_HANDOVER' | 'MARK_DISCREPANCY' | 'REQUEST_CLARIFICATION' | 'REJECT' | 'REOPEN';
      physicallyCountedCash?: number;
      note?: string;
      reason?: string;
      chequeStatus?: 'NONE' | 'RECEIVED' | 'DEPOSITED' | 'CLEARED';
    }
  ) => Promise<ActionResult>;

  // ERP Upgrade: Company Master, Step Packing Progress, Override Review, 24h Query, GPS Tracking, 5-Stage Shortage
  createCompanyMaster: (payload: {
    name: string;
    code?: string;
    hindiName?: string;
    description?: string;
    logoUrl?: string;
    displayOrder?: number;
    status?: 'ACTIVE' | 'INACTIVE';
  }) => Promise<ActionResult & { company?: CompanyMasterRecord }>;
  updateCompanyMaster: (
    id: string,
    updates: Partial<CompanyMasterRecord>
  ) => Promise<ActionResult & { company?: CompanyMasterRecord }>;
  toggleCompanyStatus: (id: string, status?: 'ACTIVE' | 'INACTIVE') => Promise<ActionResult>;
  savePackingProgress: (
    orderId: string,
    payload: {
      currentItemIndex: number;
      itemsDraft: PackingSessionItemDraft[];
      boxesCount: number;
      theliCount: number;
      kattaCount: number;
      otherCount: number;
      packingNotes?: string;
    }
  ) => Promise<ActionResult & { progress?: PackingSessionProgress }>;
  submitDeliveryQuery: (payload: {
    orderId: string;
    category: ShopkeeperDeliveryQueryCategory;
    productId?: string;
    productName?: string;
    expectedQty?: number;
    receivedQty?: number;
    shortageQty?: number;
    description: string;
    photoUrls?: string[];
    videoUrls?: string[];
  }) => Promise<ActionResult & { query?: ShopkeeperDeliveryQuery }>;
  replyDeliveryQuery: (queryId: string, message: string) => Promise<ActionResult & { query?: ShopkeeperDeliveryQuery }>;
  extendDeliveryQueryDeadline: (
    queryId: string,
    payload: { extendHours?: number; extendedUntil?: string; reason: string }
  ) => Promise<ActionResult & { query?: ShopkeeperDeliveryQuery }>;
  reviewDeliveryQuery: (
    queryId: string,
    payload: {
      status?: ShopkeeperDeliveryQuery['status'];
      responsibleEmployeeId?: string;
      responsibleEmployeeName?: string;
      responsibleEmployeeRole?: string;
      resolutionDecision?: string;
      resolutionRemarks?: string;
      adminRemarks?: string;
      createCreditNote?: boolean;
      creditNoteAmount?: number;
      creditNoteReason?: string;
    }
  ) => Promise<ActionResult & { query?: ShopkeeperDeliveryQuery }>;
  restoreCatalogueVersion: (catalogueId: string, versionId: string) => Promise<ActionResult & { versions?: CatalogueVersionRecord[] }>;
  fetchRetailerAnnouncements: () => Promise<RetailerAnnouncementFeed | null>;
  postRetailerAnnouncement: (payload: {
    title?: string;
    messageType?: 'NOTICE' | 'SCHEME_OFFER' | 'CATALOGUE_UPDATE' | 'GENERAL';
    body?: string;
    text?: string;
    category?: 'NOTICE' | 'SCHEME' | 'CATALOGUE' | 'GENERAL';
    isPinned?: boolean;
    attachmentDataUrl?: string;
    attachmentMimeType?: string;
    attachmentName?: string;
    attachments?: Array<{ fileName: string; mimeType: string; dataUrl: string }>;
  }) => Promise<ActionResult>;
  deleteRetailerAnnouncement: (id: string) => Promise<ActionResult>;
  markRetailerAnnouncementRead: (messageIds?: string[]) => Promise<void>;
  updateRetailerAnnouncementMember: (
    retailerId: string,
    inclusionMode: 'AUTO' | 'MANUAL_INCLUDE' | 'MANUAL_EXCLUDE'
  ) => Promise<ActionResult>;
  fetchMonitoringOperations: (params?: { date?: string; employeeId?: string }) => Promise<any>;
  syncDeliveryTodayData: (date?: string) => Promise<{
    date: string;
    session: DeliveryDaySession;
    assignedOrders: Order[];
    newlyAssignedOrders: Order[];
    error?: string;
    summary?: {
      totalAssigned: number;
      pendingCount: number;
      deliveredCount: number;
      cashCollected: number;
      onlineCollected: number;
    };
  } | null>;
  startDeliveryDaySession: (date?: string) => Promise<ActionResult & { session?: DeliveryDaySession }>;
  fetchDeliveryClosingHistory: (params?: { deliveryBoyId?: string; date?: string }) => Promise<{
    history: Array<DeliveryDayClosing & Record<string, any>>;
    closings: Array<DeliveryDayClosing & Record<string, any>>;
  }>;
  offlineSync: ReturnType<typeof useOfflineSync>;
  reviewDeliveryOverride: (
    id: string,
    payload: { reviewStatus: 'REVIEWED' | 'FLAGGED'; reviewNote?: string }
  ) => Promise<ActionResult>;
  toggleDutyTracking: (payload: { dutyStatus: 'ON' | 'OFF'; consentGiven?: boolean }) => Promise<ActionResult>;
  sendLocationPing: (payload: {
    lat: number;
    lng: number;
    accuracy?: number;
    address?: string;
    orderId?: string;
    retailerId?: string;
  }) => Promise<ActionResult>;
  fetchLiveTracking: () => Promise<{ employees: EmployeeLiveStatus[]; updatedAt: string } | null>;
  fetchEmployeeTrackingHistory: (
    userId: string,
    date?: string
  ) => Promise<{
    employee: {
      userId: string;
      userName: string;
      employeeId?: string;
      role: UserRole;
      dutyStatus: 'ON' | 'OFF';
      consentGiven: boolean;
      currentLocation?: { lat: number; lng: number; address?: string; updatedAt: string };
    };
    date: string;
    pings: EmployeeLocationPing[];
    visitedRetailers: Array<{
      retailerId: string;
      shopName: string;
      village: string;
      time: string;
      result: string;
      lat?: number;
      lng?: number;
    }>;
  } | null>;
  fetchShortageComparison: (params?: {
    fromDate?: string;
    toDate?: string;
    retailerId?: string;
    varianceOnly?: boolean;
  }) => Promise<{
    rows: ShortageComparisonRow[];
    summary: {
      totalRows: number;
      varianceRows: number;
      totalPackingShortage: number;
      totalDeliveryShortage: number;
      totalQueryShortage: number;
    };
  } | null>;

  // Live Tracking & Employee Activity + KYC Verification + Welcome Email + Account Control
  verifyShopkeeperKyc: (
    retailerId: string,
    payload: {
      decision: 'UNDER_VERIFICATION' | 'APPROVE' | 'REJECT' | 'REQUEST_MISSING_DOCS';
      remarks?: string;
      missingDocs?: KycDocType[];
      villageId?: string;
      approvedCreditLimit?: number;
      loginId?: string;
      assignedBeatId?: string;
      assignedSalesmanId?: string;
    }
  ) => Promise<ActionResult & { loginId?: string; welcomeEmailLog?: WelcomeEmailLog; retailer?: Retailer }>;
  resendWelcomeEmail: (retailerId: string) => Promise<ActionResult & { welcomeEmailLog?: WelcomeEmailLog }>;
  uploadRetailerKycDoc: (
    retailerId: string,
    payload: { docType: KycDocType; dataUrl: string; originalName?: string }
  ) => Promise<ActionResult>;
  reuploadPublicKycDocs: (payload: {
    phone: string;
    retailerCode: string;
    documents: Array<{ docType: KycDocType; dataUrl: string; originalName?: string }>;
  }) => Promise<ActionResult & { uploadedTypes?: KycDocType[]; kycStatus?: string }>;
  fetchProtectedKycBlobUrl: (docId: string, download?: boolean) => Promise<{ url: string; mimeType: string } | null>;
  fetchShopkeeperAccountsAdmin: () => Promise<{
    accounts: Array<
      Retailer & {
        userId?: string;
        accountDisabled?: boolean;
      }
    >;
    welcomeEmailLogs: WelcomeEmailLog[];
    passwordResetRequests: PasswordResetRequestRecord[];
    passwordResetLogs: PasswordResetLog[];
  } | null>;
  adminResetShopkeeperPassword: (
    retailerId: string,
    payload: {
      method: 'RESET_LINK' | 'TEMP_PASSWORD';
      loginId?: string;
      tempPassword?: string;
      expiryHours?: number;
      remarks?: string;
    }
  ) => Promise<
    ActionResult & {
      method?: 'RESET_LINK' | 'TEMP_PASSWORD';
      loginId?: string;
      tempPassword?: string;
      resetUrl?: string;
      expiresAt?: string;
      emailStatus?: string;
      emailError?: string;
    }
  >;
  toggleShopkeeperAccountStatus: (
    retailerId: string,
    active: boolean,
    reason?: string
  ) => Promise<ActionResult>;
  submitPublicResetRequest: (
    identifier: string,
    reason?: string
  ) => Promise<ActionResult & { message?: string; requestId?: string }>;
  postEmployeeActivity: (payload: {
    activityType: EmployeeActivityType;
    employeeId?: string;
    lat?: number;
    lng?: number;
    address?: string;
    retailerId?: string;
    orderId?: string;
    shopName?: string;
    village?: string;
    orderDetails?: string;
    collectionAmount?: number;
    paymentMode?: string;
    status?: string;
    remarks?: string;
  }) => Promise<ActionResult & { activity?: EmployeeActivityLog }>;
  fetchLiveActivityDashboard: (filters?: {
    date?: string;
    employeeId?: string;
    role?: string;
    village?: string;
    beat?: string;
    status?: string;
  }) => Promise<{
    date: string;
    kpis: {
      allEmployees: number;
      activeSalesmen: number;
      activeDeliveryBoys: number;
      currentlyOnDuty: number;
      currentlyOffline: number;
      completedVisits: number;
      pendingVisits: number;
      completedDeliveries: number;
      pendingDeliveries: number;
      failedDeliveries: number;
    };
    employees: EmployeeLiveStatus[];
    activities: EmployeeActivityLog[];
    updatedAt: string;
  } | null>;

  // Gateway, Dynamic QR, Locked Order Cancel, Control Centre Reports, Employee KYC & Role Terms
  saveGatewayConfig: (payload: {
    provider: PaymentGatewayProvider;
    mode: 'TEST' | 'LIVE';
    merchantId: string;
    merchantName: string;
    keyId: string;
    apiSecret?: string;
    webhookSecret?: string;
    webhookUrl?: string;
    successUrl?: string;
    failureUrl?: string;
    isActive: boolean;
  }) => Promise<ActionResult & { config?: PaymentGatewayConfigSafe }>;
  testGatewayConnectivity: () => Promise<{
    ok: boolean;
    message: string;
    checks?: Array<{ key: string; label: string; ok: boolean }>;
  }>;
  createGatewayOrder: (payload: {
    retailerId?: string;
    amount: number;
    paymentChannel?: PaymentMode;
    allocatedInvoices?: PaymentAllocationItem[];
    orderId?: string;
    invoiceNumber?: string;
    submittedFromAlternatePhone?: boolean;
    payerName?: string;
    payerPhone?: string;
    notes?: string;
  }) => Promise<
    ActionResult & {
      gatewayConfigured?: boolean;
      gatewayOrderId?: string;
      paymentId?: string;
      receiptNumber?: string;
      provider?: string;
      mode?: string;
      keyId?: string;
      merchantName?: string;
    }
  >;
  initiateShopkeeperGatewayPayment: (payload: {
    retailerId?: string;
    amount: number;
    channel: 'DYNAMIC_QR' | 'UPI_INTENT' | 'CARD' | 'NETBANKING';
    targetApp?: 'PHONEPE' | 'GPAY' | 'PAYTM' | 'BHIM' | 'OTHER';
  }) => Promise<
    ActionResult & {
      gatewayConfigured?: boolean;
      provider?: PaymentGatewayProvider;
      mode?: 'TEST' | 'LIVE';
      merchantName?: string;
      paymentId?: string;
      gatewayOrderId?: string;
      receiptNumber?: string;
      amount?: number;
      channel?: 'DYNAMIC_QR' | 'UPI_INTENT' | 'CARD' | 'NETBANKING';
      targetApp?: string;
      qrImageUrl?: string;
      qrPayload?: string;
      intentUrl?: string;
      redirectUrl?: string;
      expiresAt?: string;
      status?: string;
    }
  >;
  refreshShopkeeperGatewayQr: (payload: {
    retailerId?: string;
    amount: number;
    previousPaymentId?: string;
  }) => Promise<
    ActionResult & {
      gatewayConfigured?: boolean;
      provider?: PaymentGatewayProvider;
      mode?: 'TEST' | 'LIVE';
      merchantName?: string;
      paymentId?: string;
      gatewayOrderId?: string;
      receiptNumber?: string;
      amount?: number;
      qrImageUrl?: string;
      qrPayload?: string;
      expiresAt?: string;
    }
  >;
  checkShopkeeperGatewayStatus: (paymentId: string) => Promise<{
    success: boolean;
    state?: 'PENDING' | 'SUCCESS_UNDER_VERIFICATION' | 'FAILED' | 'EXPIRED';
    verificationStatus?: string;
    paymentId?: string;
    gatewayOrderId?: string;
    receiptNumber?: string;
    reason?: string;
    payment?: PaymentCollection;
    error?: string;
  }>;
  fetchRetailerOutstandingSummary: (retailerId?: string) => Promise<{
    hidden: boolean;
    summary: ShopkeeperOutstandingSummary;
  } | null>;
  createDynamicQrIntent: (payload: {
    retailerId: string;
    amount: number;
    allocatedInvoices?: PaymentAllocationItem[];
  }) => Promise<ActionResult & { gatewayConfigured?: boolean; intent?: DynamicQrIntent; invalidatedPreviousCount?: number }>;
  invalidateDynamicQr: (intentId: string, reason?: string) => Promise<ActionResult>;
  cancelOrder: (orderId: string, reason?: string) => Promise<ActionResult & { locked?: boolean }>;
  allocatePaymentInvoices: (
    paymentId: string,
    allocatedInvoices: PaymentAllocationItem[],
    remarks?: string
  ) => Promise<ActionResult>;
  editPaymentReceiptNumber: (paymentId: string, receiptNumber: string, reason: string) => Promise<ActionResult>;
  fetchCollectionControlReport: (filters?: {
    fromDate?: string;
    toDate?: string;
    retailerId?: string;
    salesmanId?: string;
    mode?: string;
    status?: string;
    receiptSourceType?: string;
    alternatePhoneOnly?: boolean;
  }) => Promise<{
    generatedAt: string;
    kpis: Record<string, number>;
    payments: PaymentCollection[];
    salesmanEntries: SalesmanCollectionEntry[];
    closings: EmployeeCollectionClosing[];
    reports: {
      shopkeeperWiseOutstanding: Array<ShopkeeperOutstandingSummary & { retailerCode?: string; shopName: string; village: string }>;
      pendingVerificationPayments: PaymentCollection[];
      overdue24HourVerification: Array<PaymentCollection & { hoursOverdue?: number }>;
      verifiedPaymentReceipts: PaymentCollection[];
      salesmanDailyCashClosing: EmployeeCollectionClosing[];
      salesmanDynamicQrCollections: SalesmanCollectionEntry[];
      hardCopyReceiptRegister: PaymentCollection[];
      alternatePhonePaymentLog: PaymentCollection[];
      gatewayPaymentLog: PaymentGatewayLog[];
      disputedRejectedFailedPayments: PaymentCollection[];
    };
  } | null>;
  uploadEmployeeKycDoc: (payload: {
    userId?: string;
    docType: EmployeeKycDocType;
    docNumber?: string;
    fileDataUrl: string;
    originalName?: string;
    consentGiven?: boolean;
  }) => Promise<ActionResult & { documents?: EmployeeKycDocumentSummary[] }>;
  fetchProtectedEmployeeKycBlobUrl: (docId: string, download?: boolean) => Promise<{ url: string; mimeType: string } | null>;
  verifyEmployeeKyc: (
    userId: string,
    payload: { action: 'APPROVED' | 'REJECTED' | 'RESUBMISSION_REQUIRED'; docType?: EmployeeKycDocType; remarks?: string }
  ) => Promise<ActionResult>;
  saveEmployeeKycRules: (rules: Partial<EmployeeKycRuleConfig>) => Promise<ActionResult>;
  overrideEmployeeKyc: (userId: string, active: boolean, reason: string) => Promise<ActionResult>;
  purgeEmployeeKycRetention: () => Promise<ActionResult & { purgedCount?: number }>;
  acceptRoleTerms: (termsVersionId: string) => Promise<ActionResult>;
  overrideEmployeeTerms: (userId: string, active: boolean, reason: string) => Promise<ActionResult>;

  // 14-Part Upgrade: Chat Control, Discussion Picker/Dashboard, Dispatch Self-Select, Start Route, Dynamic QR & Ext UPI, Daily Reports
  openOrderDiscussionWithTargets: (
    orderId: string,
    opts?: {
      targetRoles?: UserRole[];
      targetEmployeeIds?: string[];
      responderUserId?: string;
      initialMessage?: string;
    }
  ) => Promise<ActionResult & { thread?: ChatThreadSummary; discussionDetail?: OrderDiscussionDetail }>;
  fetchChatAdminUsers: () => Promise<ChatUserAccessRecord[]>;
  updateChatUserAccess: (
    userId: string,
    action: 'ADD' | 'REMOVE' | 'ACTIVATE' | 'DEACTIVATE',
    reason?: string
  ) => Promise<ActionResult>;
  fetchChatAdminActivity: () => Promise<{
    totalMessages: number;
    totalOrderDiscussions: number;
    onlineUserIds: string[];
    groups: Array<{
      groupId: string;
      name: string;
      category: string;
      isArchived: boolean;
      memberCount: number;
      groupAdminCount: number;
      totalMessages: number;
      messagesLast24h: number;
      lastMessageAt: string | null;
    }>;
  } | null>;
  fetchOrderDiscussionsDashboard: (filters?: {
    status?: string;
    role?: string;
    overdueOnly?: boolean;
    search?: string;
  }) => Promise<{
    counts: Record<string, number>;
    threads: OrderDiscussionDetail[];
  } | null>;
  updateOrderDiscussionStatus: (
    threadId: string,
    payload: {
      action: 'SOLVE' | 'REOPEN' | 'SET_STATUS' | 'SET_RESPONDER';
      resolutionNote?: string;
      reason?: string;
      status?: OrderDiscussionStatus;
      responderUserId?: string;
    }
  ) => Promise<ActionResult & { discussionDetail?: OrderDiscussionDetail }>;
  fetchSelectableDispatchOrders: () => Promise<{
    enabled: boolean;
    orders: Array<{
      id: string;
      orderNumber: string;
      busyInvoiceNumber?: string;
      retailerId: string;
      retailerName: string;
      village: string;
      totalNagCount: number;
      cartons: number;
      thailas: number;
      kattas: number;
      loose: number;
      packedBy?: string;
      packedAt?: string;
      packingNotes?: string;
    }>;
  } | null>;
  requestDispatchSelection: (payload: {
    orderIds: string[];
    remarks?: string;
    date?: string;
    deliveryBoyId?: string;
  }) => Promise<ActionResult & { request?: DispatchSelectionRequest }>;
  resolveDispatchSelection: (
    id: string,
    payload: { action: 'APPROVE' | 'REJECT'; note?: string; expectedDeliveryDate?: string }
  ) => Promise<ActionResult & { assignedCount?: number }>;
  startDeliveryRoute: (payload?: {
    orderIds?: string[];
    deliveryBoyId?: string;
    gpsLocation?: { lat: number; lng: number; locationName?: string };
  }) => Promise<ActionResult & { startedCount?: number }>;
  createDeliveryDynamicQr: (payload: {
    retailerId?: string;
    orderId?: string;
    amount: number;
  }) => Promise<ActionResult & { gatewayConfigured?: boolean; intent?: DynamicQrIntent }>;
  checkDeliveryDynamicQrStatus: (intentId: string) => Promise<{
    success: boolean;
    status?: string;
    gatewayStatus?: string;
    intent?: DynamicQrIntent;
    error?: string;
  }>;
  submitExternalUpi: (payload: {
    orderId?: string;
    retailerId: string;
    amount: number;
    utrNumber: string;
    upiSource?: string;
    paidTimestamp?: string;
    proofUrl?: string;
    remarks?: string;
    deliveryBoyId?: string;
  }) => Promise<ActionResult & { submission?: ExternalUpiSubmission }>;
  verifyExternalUpi: (
    id: string,
    action: 'APPROVE' | 'REJECT',
    note?: string
  ) => Promise<ActionResult & { submission?: ExternalUpiSubmission }>;
  fetchDeliveryDailyReport: (filters?: {
    date?: string;
    deliveryBoyId?: string;
    billerId?: string;
    village?: string;
    retailerId?: string;
    paymentMode?: string;
    deliveryStatus?: string;
  }) => Promise<DailyDeliveryReportPayload | null>;
  archiveDeliveryDailyReport: (payload: {
    reportType: 'CONSOLIDATED_DAILY_DELIVERY_REPORT' | 'BILLER_CASH_VERIFICATION_REPORT';
    date?: string;
    deliveryBoyId?: string;
    billerId?: string;
    village?: string;
    retailerId?: string;
    paymentMode?: string;
    deliveryStatus?: string;
    reopenReason?: string;
  }) => Promise<ActionResult & { savedReport?: SavedReportRecord }>;
  fetchDeliveryDailyReportHistory: () => Promise<SavedReportRecord[]>;
  reassignStuckPacker: (orderId: string, payload: { packerId?: string; reason: string }) => Promise<ActionResult>;
  returnOrderForPacking: (orderId: string, reason: string) => Promise<ActionResult>;
  createAccountAdjustment: (payload: {
    retailerId: string;
    adjustmentType: AccountAdjustmentType;
    amount: number;
    reason: string;
    referenceInvoice?: string;
    direction?: 'ADD' | 'LESS';
    idempotencyKey?: string;
  }) => Promise<ActionResult & { adjustment?: AccountAdjustmentRecord }>;
  reviewAccountAdjustment: (id: string, action: 'APPROVE' | 'REJECT', reason?: string) => Promise<ActionResult>;
  createStockAdjustment: (payload: {
    productId: string;
    adjustmentType: 'ADD' | 'LESS';
    quantityUnits: number;
    reason: string;
    referenceNote?: string;
  }) => Promise<ActionResult & { adjustment?: StockAdjustmentRecord }>;
  saveCompanySortOrder: (orderedCompanyIds: string[]) => Promise<ActionResult>;
  saveProductSortOrder: (items: Array<{ id: string; displayOrder: number }>, companyName?: string) => Promise<ActionResult>;
  toggleSortSequenceLock: (locked: boolean) => Promise<ActionResult>;
  fetchBillerSuiteReport: (params: {
    reportKey: BillerReportKey;
    date?: string;
    dateFrom?: string;
    dateTo?: string;
    employeeId?: string;
    village?: string;
    shopkeeperQuery?: string;
    status?: string;
  }) => Promise<{
    reportKey: BillerReportKey;
    title: string;
    generatedAt: string;
    filters: Record<string, string>;
    summaryCards: Array<{ label: string; value: string | number }>;
    columns: Array<{ key: string; label: string; align?: 'left' | 'right' }>;
    rows: Array<Record<string, string | number>>;
  } | null>;
  archiveBillerSuiteReport: (params: {
    reportKey: BillerReportKey;
    date?: string;
    dateFrom?: string;
    dateTo?: string;
    employeeId?: string;
    village?: string;
    shopkeeperQuery?: string;
    status?: string;
  }) => Promise<ActionResult & { savedReport?: SavedReportRecord }>;
  fetchBillerWorkflowQueue: (params?: {
    section?: BillerWorkflowSectionId;
    source?: OrderSourceFilter;
    dateScope?: 'TODAY_ACTIVE' | 'HISTORY' | 'ALL';
    exactDate?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
    village?: string;
    salesmanId?: string;
    packerId?: string;
    deliveryBoyId?: string;
    workflowStatus?: string;
    paymentStatus?: string;
    sort?: 'NEWEST' | 'OLDEST' | 'PRIORITY' | 'AMOUNT_DESC' | 'AMOUNT_ASC';
    page?: number;
    pageSize?: 25 | 50 | 100;
  }) => Promise<BillerWorkflowQueryResponse | null>;
  startOrderBilling: (
    orderId: string
  ) => Promise<ActionResult & { primaryWorkflowStage?: OrderPrimaryWorkflowStage; alreadyInProgress?: boolean }>;
  cancelOrderBilling: (
    orderId: string,
    note?: string
  ) => Promise<ActionResult & { primaryWorkflowStage?: OrderPrimaryWorkflowStage }>;
  flagOrderIssueHold: (
    orderId: string,
    payload: {
      issueType: OrderIssueHoldType;
      reason: string;
      actionRequired?: string;
      responsibleEmployeeId?: string;
      responsibleEmployeeName?: string;
    }
  ) => Promise<ActionResult & { primaryWorkflowStage?: OrderPrimaryWorkflowStage }>;
  resolveOrderIssueHold: (
    orderId: string,
    payload: {
      resolutionNote: string;
      targetStage?: OrderPrimaryWorkflowStage;
      reassignPackerId?: string;
      reassignDeliveryBoyId?: string;
    }
  ) => Promise<ActionResult & { primaryWorkflowStage?: OrderPrimaryWorkflowStage }>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

function getStoredToken(): string | null {
  try {
    return localStorage.getItem('vyapar_token');
  } catch {
    return null;
  }
}

function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem('vyapar_token', token);
    else localStorage.removeItem('vyapar_token');
  } catch {
    // ignore storage quota errors
  }
}

async function apiFetch<T = unknown>(url: string, options: RequestInit = {}): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('ऑफलाइन मोड (Offline): यह कार्य पूरा करने के लिए इंटरनेट कनेक्शन आवश्यक है।');
  }
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const resp = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || `Request failed (${resp.status})`);
  }
  return data as T;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User>(GUEST_USER);
  const [impersonationSession, setImpersonationSession] = useState<ImpersonationSessionInfo | null>(null);
  const [chatUnreadCount, setChatUnreadCount] = useState<number>(0);
  const [chatWsConnected, setChatWsConnected] = useState<boolean>(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState<boolean>(true);
  const [language, setLanguage] = useState<'hi' | 'en'>(() => {
    return (localStorage.getItem('vyapar_language') as 'hi' | 'en') || 'hi';
  });

  const [users, setUsers] = useState<User[]>([]);
  const [retailers, setRetailers] = useState<Retailer[]>([]);
  const [beats, setBeats] = useState<Beat[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [schemes, setSchemes] = useState<PromoScheme[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<PaymentCollection[]>([]);
  const [returns, setReturns] = useState<ReturnEntry[]>([]);
  const [complaints, setComplaints] = useState<ComplaintEntry[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierEntry[]>([]);
  const [purchases, setPurchases] = useState<PurchaseEntry[]>([]);
  const [stockLedger, setStockLedger] = useState<StockLedgerEntry[]>([]);
  const [mfgMaterials, setMfgMaterials] = useState<ManufacturingMaterial[]>([]);
  const [mfgBatches, setMfgBatches] = useState<ManufacturingBatch[]>([]);
  const [staffExpenses, setStaffExpenses] = useState<StaffExpenseEntry[]>([]);
  const [attendance, setAttendance] = useState<AttendanceEntry[]>([]);
  const [nilVisits, setNilVisits] = useState<NilVisitEntry[]>([]);
  const [callbacks, setCallbacks] = useState<CallbackReminder[]>([]);
  const [dayClosings, setDayClosings] = useState<DayClosingReport[]>([]);
  const [shopVisits, setShopVisits] = useState<ShopVisitEntry[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpEntry[]>([]);
  const [missedVisits, setMissedVisits] = useState<MissedVisitEntry[]>([]);
  const [shopNotes, setShopNotes] = useState<ShopNoteEntry[]>([]);
  const [packingRequests, setPackingRequests] = useState<PackingModificationRequest[]>([]);
  const [shortageReports, setShortageReports] = useState<PackingShortageReport[]>([]);
  const [warehouseDamageReports, setWarehouseDamageReports] = useState<WarehouseDamageReport[]>([]);
  const [shopkeeperNotices, setShopkeeperNotices] = useState<ShopkeeperNotice[]>([]);
  const [billCorrections, setBillCorrections] = useState<BillCorrectionRecord[]>([]);
  const [paymentCorrections, setPaymentCorrections] = useState<PaymentCorrectionRecord[]>([]);
  const [productChangeRequests, setProductChangeRequests] = useState<ProductChangeRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [companySettings, setCompanySettings] = useState<CompanySettings>(DEFAULT_COMPANY_SETTINGS);
  const [effectivePermissions, setEffectivePermissions] = useState<EffectivePermissionSummary | undefined>(undefined);
  const [temporaryPermissions, setTemporaryPermissions] = useState<TemporaryPermissionGrant[]>([]);
  const [accessHistory, setAccessHistory] = useState<AccessHistoryEntry[]>([]);
  const [systemAlerts, setSystemAlerts] = useState<SystemAlert[]>([]);
  const [creditDebitNotes, setCreditDebitNotes] = useState<CreditDebitNote[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [targetedAnnouncements, setTargetedAnnouncements] = useState<TargetedAnnouncement[]>([]);
  const [cmsState, setCmsState] = useState<CmsState | undefined>(undefined);
  const [securityPolicy, setSecurityPolicy] = useState<SecurityPolicy | undefined>(undefined);
  const [backups, setBackups] = useState<DatabaseBackupRecord[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [stockTransfers, setStockTransfers] = useState<StockTransfer[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [activeSessions, setActiveSessions] = useState<ActiveSessionInfo[]>([]);
  const [dbHealth, setDbHealth] = useState<DbHealthStats | undefined>(undefined);
  const [companyHolidays, setCompanyHolidays] = useState<CompanyHoliday[]>([]);
  const [attendancePolicy, setAttendancePolicy] = useState<AttendanceRulePolicy | undefined>(undefined);
  const [salaryAdvances, setSalaryAdvances] = useState<SalaryAdvance[]>([]);
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>([]);
  const [customerEnquiries, setCustomerEnquiries] = useState<CustomerEnquiry[]>([]);
  const [themeSettings, setThemeSettings] = useState<ThemeSettings>(DEFAULT_THEME_SETTINGS);
  const [integrationSettings, setIntegrationSettings] = useState<IntegrationSettings | undefined>(undefined);
  const [workAssignments, setWorkAssignments] = useState<StaffWorkAssignment[]>([]);
  const [deliveryDayClosings, setDeliveryDayClosings] = useState<DeliveryDayClosing[]>([]);
  const [smartNotifications, setSmartNotifications] = useState<SmartNotification[]>([]);
  const [notificationReads, setNotificationReads] = useState<NotificationReadRecord[]>([]);
  const [notificationActions, setNotificationActions] = useState<NotificationActionRecord[]>([]);
  const [shopkeeperRestrictions, setShopkeeperRestrictions] = useState<ShopkeeperRestriction[]>([]);
  const [termsVersions, setTermsVersions] = useState<TermsVersion[]>([]);
  const [termsAcceptances, setTermsAcceptances] = useState<TermsAcceptanceRecord[]>([]);
  const [contactSettings, setContactSettings] = useState<ContactSettings>(DEFAULT_CONTACT_SETTINGS);
  const [companyDisplaySettings, setCompanyDisplaySettings] = useState<CompanyDisplaySetting[]>([]);
  const [productViews, setProductViews] = useState<ProductViewRecord[]>([]);
  const [followUpTasks, setFollowUpTasks] = useState<ShopFollowUpTask[]>([]);
  const [deliveryProofs, setDeliveryProofs] = useState<DeliveryProofRecord[]>([]);
  const [deliveryStatusHistory, setDeliveryStatusHistory] = useState<DeliveryStatusHistoryEntry[]>([]);
  const [orderModificationRequests, setOrderModificationRequests] = useState<OrderModificationRequest[]>([]);
  const [productSubstitutionRequests, setProductSubstitutionRequests] = useState<ProductSubstitutionRequest[]>([]);
  const [packingActivityLogs, setPackingActivityLogs] = useState<PackingActivityLog[]>([]);
  const [deliveryAssignments, setDeliveryAssignments] = useState<DeliveryAssignmentRecord[]>([]);
  const [deliveryAssignmentHistory, setDeliveryAssignmentHistory] = useState<DeliveryAssignmentHistoryEntry[]>([]);
  const [deliveryOtpAttempts, setDeliveryOtpAttempts] = useState<DeliveryOtpAttempt[]>([]);
  const [creditApprovalRequests, setCreditApprovalRequests] = useState<CreditApprovalRequest[]>([]);
  const [deliveryCollectionEntries, setDeliveryCollectionEntries] = useState<DeliveryCollectionEntry[]>([]);
  const [billerPermissionAudits, setBillerPermissionAudits] = useState<BillerPermissionAuditEntry[]>([]);
  const [productVisibilitySettings, setProductVisibilitySettings] = useState<ProductVisibilitySettings | undefined>(undefined);
  const [effectiveProductVisibility, setEffectiveProductVisibility] = useState<EffectiveProductVisibilityPayload | undefined>(undefined);
  const [salesmanCollectionEntries, setSalesmanCollectionEntries] = useState<SalesmanCollectionEntry[]>([]);
  const [cashHandoverRecords, setCashHandoverRecords] = useState<CashHandoverRecord[]>([]);
  const [collectionCorrectionRequests, setCollectionCorrectionRequests] = useState<CollectionCorrectionRequest[]>([]);
  const [busyReconciliationRecords, setBusyReconciliationRecords] = useState<BusyReconciliationRecord[]>([]);
  const [invoiceUpdateHistory, setInvoiceUpdateHistory] = useState<InvoiceUpdateHistoryEntry[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategoryConfig[]>([]);
  const [expensePolicySettings, setExpensePolicySettings] = useState<ExpensePolicySettings | undefined>(undefined);
  const [expenseCorrectionRequests, setExpenseCorrectionRequests] = useState<ExpenseCorrectionRequest[]>([]);
  const [menuPermissionSettings, setMenuPermissionSettings] = useState<MenuPermissionSettings | undefined>(undefined);
  const [villages, setVillages] = useState<VillageRecord[]>([]);
  const [villageAssignmentHistory, setVillageAssignmentHistory] = useState<VillageAssignmentHistoryEntry[]>([]);
  const [employeeCollectionClosings, setEmployeeCollectionClosings] = useState<EmployeeCollectionClosing[]>([]);
  const [deliveryDiscrepancies, setDeliveryDiscrepancies] = useState<DeliveryDiscrepancyRecord[]>([]);
  const [creditAgreements, setCreditAgreements] = useState<CreditAgreementRecord[]>([]);
  const [paymentReminders, setPaymentReminders] = useState<PaymentReminderRecord[]>([]);
  const [contactSettingsHistory, setContactSettingsHistory] = useState<ContactSettingsVersion[]>([]);
  const [cmsPolicyDocuments, setCmsPolicyDocuments] = useState<CmsPolicyDocument[]>([]);
  const [schemeTemplates, setSchemeTemplates] = useState<SchemeTemplateRecord[]>([]);
  const [profileUpdateRequests, setProfileUpdateRequests] = useState<ShopkeeperProfileUpdateRequest[]>([]);
  const [websiteBanners, setWebsiteBanners] = useState<WebsiteBannerItem[]>([]);
  const [productCategories, setProductCategories] = useState<ProductCategoryConfig[]>([]);
  const [brands, setBrands] = useState<BrandConfig[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccountConfig[]>([]);
  const [upiAccounts, setUpiAccounts] = useState<UpiAccountConfig[]>([]);
  const [cataloguePdfs, setCataloguePdfs] = useState<CataloguePdfItem[]>([]);
  const [approvalRules, setApprovalRules] = useState<CentralApprovalRuleSettings | undefined>(undefined);
  const [genericApprovalRequests, setGenericApprovalRequests] = useState<GenericApprovalRequest[]>([]);
  const [areas, setAreas] = useState<AreaRecord[]>([]);
  const [salesmanAreaAssignments, setSalesmanAreaAssignments] = useState<SalesmanAreaAssignment[]>([]);
  const [salesmanAssignmentHistory, setSalesmanAssignmentHistory] = useState<SalesmanAssignmentHistoryEntry[]>([]);
  const [publicVillages, setPublicVillages] = useState<Array<{ id: string; villageCode?: string; name: string; hindiName?: string; tehsil?: string; district?: string; pincode?: string; areaId?: string; areaName?: string }>>([]);
  const [importHistoryLogs, setImportHistoryLogs] = useState<ImportHistoryRecord[]>([]);
  const [openingBalanceHistory, setOpeningBalanceHistory] = useState<OpeningBalanceHistoryEntry[]>([]);
  const [bankingConfigHistory, setBankingConfigHistory] = useState<BankingConfigHistoryEntry[]>([]);
  const [paymentVerificationHistory, setPaymentVerificationHistory] = useState<PaymentVerificationHistoryEntry[]>([]);
  const [companies, setCompanies] = useState<CompanyMasterRecord[]>([]);
  const [activeRetailerOtps, setActiveRetailerOtps] = useState<ActiveRetailerOtpCard[]>([]);
  const [emergencyDeliveryOverrides, setEmergencyDeliveryOverrides] = useState<EmergencyDeliveryOverride[]>([]);
  const [shopkeeperDeliveryQueries, setShopkeeperDeliveryQueries] = useState<ShopkeeperDeliveryQuery[]>([]);
  const [employeeLiveLocations, setEmployeeLiveLocations] = useState<EmployeeLiveStatus[]>([]);
  const [employeeActivities, setEmployeeActivities] = useState<EmployeeActivityLog[]>([]);
  const [welcomeEmailLogs, setWelcomeEmailLogs] = useState<WelcomeEmailLog[]>([]);
  const [passwordResetRequests, setPasswordResetRequests] = useState<PasswordResetRequestRecord[]>([]);
  const [passwordResetLogs, setPasswordResetLogs] = useState<PasswordResetLog[]>([]);
  const [paymentGatewayConfig, setPaymentGatewayConfig] = useState<PaymentGatewayConfigSafe | undefined>(undefined);
  const [paymentGatewayLogs, setPaymentGatewayLogs] = useState<PaymentGatewayLog[]>([]);
  const [dynamicQrIntents, setDynamicQrIntents] = useState<DynamicQrIntent[]>([]);
  const [outstandingSummary, setOutstandingSummary] = useState<ShopkeeperOutstandingSummary | undefined>(undefined);
  const [employeeKycRules, setEmployeeKycRules] = useState<EmployeeKycRuleConfig | undefined>(undefined);
  const [employeeKycAccessLogs, setEmployeeKycAccessLogs] = useState<EmployeeKycAccessLog[]>([]);
  const [pendingMandatoryTerms, setPendingMandatoryTerms] = useState<TermsVersion | null>(null);
  const [liveOtpPopup, setLiveOtpPopup] = useState<ActiveRetailerOtpCard | null>(null);
  const [publishedCms, setPublishedCms] = useState<CmsContentSnapshot | undefined>(undefined);
  const [dispatchSelectionRequests, setDispatchSelectionRequests] = useState<DispatchSelectionRequest[]>([]);
  const [externalUpiSubmissions, setExternalUpiSubmissions] = useState<ExternalUpiSubmission[]>([]);
  const [billerCashHandoverRegister, setBillerCashHandoverRegister] = useState<BillerCashHandoverRegisterEntry[]>([]);
  const [billRegister, setBillRegister] = useState<BillRegisterEntry[]>([]);
  const [stockAdjustments, setStockAdjustments] = useState<StockAdjustmentRecord[]>([]);
  const [accountAdjustments, setAccountAdjustments] = useState<AccountAdjustmentRecord[]>([]);

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    setSystemPrefersDark(mq.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  const [themeSyncToAccount, setThemeSyncToAccountState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mi_theme_sync_account') === '1';
    } catch {
      return false;
    }
  });

  const [userThemeOverride, setUserThemeOverride] = useState<'LIGHT' | 'DARK' | 'SYSTEM' | null>(() => {
    try {
      const saved = localStorage.getItem('mi_device_theme_pref') || localStorage.getItem('mi_theme_pref_global');
      if (saved === 'LIGHT' || saved === 'DARK' || saved === 'SYSTEM') return saved;
    } catch {
      // ignore storage read error
    }
    return null;
  });

  useEffect(() => {
    try {
      const deviceSaved = localStorage.getItem('mi_device_theme_pref');
      if (!themeSyncToAccount && (deviceSaved === 'LIGHT' || deviceSaved === 'DARK' || deviceSaved === 'SYSTEM')) {
        setUserThemeOverride(deviceSaved);
        return;
      }
      if (
        themeSyncToAccount &&
        (currentUser?.preferredTheme === 'LIGHT' ||
          currentUser?.preferredTheme === 'DARK' ||
          currentUser?.preferredTheme === 'SYSTEM')
      ) {
        setUserThemeOverride(currentUser.preferredTheme);
        return;
      }
      const userKey = currentUser?.id ? `mi_theme_pref_${currentUser.id}` : 'mi_theme_pref_global';
      const saved =
        deviceSaved ||
        localStorage.getItem(userKey) ||
        localStorage.getItem('mi_theme_pref_global');
      if (saved === 'LIGHT' || saved === 'DARK' || saved === 'SYSTEM') {
        setUserThemeOverride(saved);
      } else if (
        currentUser?.preferredTheme === 'LIGHT' ||
        currentUser?.preferredTheme === 'DARK' ||
        currentUser?.preferredTheme === 'SYSTEM'
      ) {
        setUserThemeOverride(currentUser.preferredTheme);
      } else {
        setUserThemeOverride(null);
      }
    } catch {
      // ignore
    }
  }, [currentUser?.id, currentUser?.preferredTheme, themeSyncToAccount]);

  const themePreference: 'LIGHT' | 'DARK' | 'SYSTEM' =
    userThemeOverride ?? (themeSettings.activeTheme === 'DARK_PRO' ? 'DARK' : 'LIGHT');

  const resolvedThemeMode: 'LIGHT' | 'DARK' =
    themePreference === 'SYSTEM'
      ? systemPrefersDark
        ? 'DARK'
        : 'LIGHT'
      : themePreference;

  const persistUserPreference = useCallback(
    (patch: { preferredLanguage?: 'hi' | 'en'; preferredTheme?: 'LIGHT' | 'DARK' | 'SYSTEM' }) => {
      if (!isAuthenticated || !currentUser?.id || currentUser.id === GUEST_USER.id) return;
      void apiFetch('/api/users/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }).catch(() => {
        // non-blocking preference sync
      });
    },
    [isAuthenticated, currentUser?.id]
  );

  const setThemeSyncToAccount = useCallback(
    (sync: boolean) => {
      setThemeSyncToAccountState(sync);
      try {
        localStorage.setItem('mi_theme_sync_account', sync ? '1' : '0');
      } catch {
        // ignore
      }
      if (sync) {
        persistUserPreference({ preferredTheme: themePreference });
      }
    },
    [persistUserPreference, themePreference]
  );

  const setLanguageAndPersist = useCallback(
    (lang: 'hi' | 'en') => {
      setLanguage(lang);
      try {
        localStorage.setItem('vyapar_language', lang);
      } catch {
        // ignore
      }
      persistUserPreference({ preferredLanguage: lang });
    },
    [persistUserPreference]
  );

  const setUserThemePreference = useCallback(
    (mode: 'LIGHT' | 'DARK' | 'SYSTEM' | 'DEFAULT') => {
      const normalized: 'LIGHT' | 'DARK' | 'SYSTEM' = mode === 'DEFAULT' ? 'SYSTEM' : mode;
      const userKey = currentUser?.id ? `mi_theme_pref_${currentUser.id}` : 'mi_theme_pref_global';
      try {
        localStorage.setItem('mi_device_theme_pref', normalized);
        localStorage.setItem(userKey, normalized);
        localStorage.setItem('mi_theme_pref_global', normalized);
        setUserThemeOverride(normalized);
        if (themeSyncToAccount) {
          persistUserPreference({ preferredTheme: normalized });
        }
      } catch {
        setUserThemeOverride(normalized);
      }
    },
    [currentUser?.id, persistUserPreference, themeSyncToAccount]
  );

  const toggleUserTheme = useCallback(() => {
    const nextMode: 'LIGHT' | 'DARK' = resolvedThemeMode === 'DARK' ? 'LIGHT' : 'DARK';
    setUserThemePreference(nextMode);
  }, [resolvedThemeMode, setUserThemePreference]);

  useEffect(() => {
    localStorage.setItem('vyapar_language', language);
  }, [language]);

  useEffect(() => {
    const root = document.documentElement;
    const effectiveTheme = resolvedThemeMode === 'DARK' ? 'DARK_PRO' : themeSettings.activeTheme === 'DARK_PRO' ? 'LIGHT' : (themeSettings.activeTheme || 'LIGHT');
    root.setAttribute('data-theme', effectiveTheme);
    if (resolvedThemeMode === 'DARK') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (effectiveTheme === 'CUSTOM' && resolvedThemeMode !== 'DARK') {
      root.style.setProperty('--erp-primary', themeSettings.customPrimaryColor || '#13a89e');
      root.style.setProperty('--erp-accent', themeSettings.customAccentColor || '#e5b86b');
    } else {
      root.style.removeProperty('--erp-primary');
      root.style.removeProperty('--erp-accent');
    }

    // Unified Monika Industries Signature Brand Accent across all ERP panels
    const isDark = resolvedThemeMode === 'DARK';
    root.style.setProperty('--erp-role-accent', '#13a89e');
    root.style.setProperty('--erp-role-soft', isDark ? 'rgba(19, 168, 158, 0.16)' : '#e6f6f5');
  }, [themeSettings, resolvedThemeMode, currentUser.role]);

  const applyBootstrap = useCallback((b: BootstrapPayload) => {
    setCurrentUser(b.currentUser);
    if (b.currentUser?.preferredLanguage === 'en' || b.currentUser?.preferredLanguage === 'hi') {
      setLanguage(b.currentUser.preferredLanguage);
    }
    const deviceTheme = (() => {
      try {
        return localStorage.getItem('mi_device_theme_pref');
      } catch {
        return null;
      }
    })();
    const syncAcct = (() => {
      try {
        return localStorage.getItem('mi_theme_sync_account') === '1';
      } catch {
        return false;
      }
    })();
    if (
      (syncAcct || !deviceTheme) &&
      (b.currentUser?.preferredTheme === 'LIGHT' ||
        b.currentUser?.preferredTheme === 'DARK' ||
        b.currentUser?.preferredTheme === 'SYSTEM')
    ) {
      setUserThemeOverride(b.currentUser.preferredTheme);
    }
    setEffectivePermissions(b.effectivePermissions);
    setUsers(b.users || []);
    setRetailers(b.retailers || []);
    setBeats(b.beats || []);
    setProducts(b.products || []);
    setSchemes(b.schemes || []);
    setOrders(b.orders || []);
    setPayments(b.payments || []);
    setReturns(b.returns || []);
    setComplaints(b.complaints || []);
    setSuppliers(b.suppliers || []);
    setPurchases(b.purchases || []);
    setStockLedger(b.stockLedger || []);
    setMfgMaterials(b.mfgMaterials || []);
    setMfgBatches(b.mfgBatches || []);
    setStaffExpenses(b.staffExpenses || []);
    setAttendance(b.attendance || []);
    setNilVisits(b.nilVisits || []);
    setCallbacks(b.callbacks || []);
    setDayClosings(b.dayClosings || []);
    setShopVisits(b.shopVisits || []);
    setFollowUps(b.followUps || []);
    setMissedVisits(b.missedVisits || []);
    setShopNotes(b.shopNotes || []);
    setPackingRequests(b.packingRequests || []);
    setShortageReports(b.shortageReports || []);
    setWarehouseDamageReports(b.warehouseDamageReports || []);
    setShopkeeperNotices(b.shopkeeperNotices || []);
    setBillCorrections(b.billCorrections || []);
    setPaymentCorrections(b.paymentCorrections || []);
    setProductChangeRequests(b.productChangeRequests || []);
    setNotifications(b.notifications || []);
    setAuditLogs(b.auditLogs || []);
    if (b.companySettings) setCompanySettings(b.companySettings);
    setTemporaryPermissions(b.temporaryPermissions || []);
    setAccessHistory(b.accessHistory || []);
    setSystemAlerts(b.systemAlerts || []);
    setCreditDebitNotes(b.creditDebitNotes || []);
    setLeaveRequests(b.leaveRequests || []);
    setTargetedAnnouncements(b.targetedAnnouncements || []);
    setCmsState(b.cmsState);
    setSecurityPolicy(b.securityPolicy);
    setBackups(b.backups || []);
    setWarehouses(b.warehouses || []);
    setStockTransfers(b.stockTransfers || []);
    setBranches(b.branches || []);
    setActiveSessions(b.activeSessions || []);
    setDbHealth(b.dbHealth);
    if (b.companyHolidays) setCompanyHolidays(b.companyHolidays);
    if (b.attendancePolicy) setAttendancePolicy(b.attendancePolicy);
    if (b.salaryAdvances) setSalaryAdvances(b.salaryAdvances);
    if (b.payrollRecords) setPayrollRecords(b.payrollRecords);
    if (b.customerEnquiries) setCustomerEnquiries(b.customerEnquiries);
    if (b.themeSettings) setThemeSettings(b.themeSettings);
    setIntegrationSettings(b.integrationSettings);
    setWorkAssignments(b.workAssignments || []);
    setDeliveryDayClosings(b.deliveryDayClosings || []);
    setSmartNotifications(b.smartNotifications || []);
    setNotificationReads(b.notificationReads || []);
    setNotificationActions(b.notificationActions || []);
    setShopkeeperRestrictions(b.shopkeeperRestrictions || []);
    setTermsVersions(b.termsVersions || []);
    setTermsAcceptances(b.termsAcceptances || []);
    if (b.contactSettings) setContactSettings(b.contactSettings);
    setCompanyDisplaySettings(b.companyDisplaySettings || []);
    setProductViews(b.productViews || []);
    setFollowUpTasks(b.followUpTasks || []);
    setDeliveryProofs(b.deliveryProofs || []);
    setDeliveryStatusHistory(b.deliveryStatusHistory || []);
    setOrderModificationRequests(b.orderModificationRequests || []);
    setProductSubstitutionRequests(b.productSubstitutionRequests || []);
    setPackingActivityLogs(b.packingActivityLogs || []);
    setDeliveryAssignments(b.deliveryAssignments || []);
    setDeliveryAssignmentHistory(b.deliveryAssignmentHistory || []);
    setDeliveryOtpAttempts(b.deliveryOtpAttempts || []);
    setCreditApprovalRequests(b.creditApprovalRequests || []);
    setDeliveryCollectionEntries(b.deliveryCollectionEntries || []);
    setBillerPermissionAudits(b.billerPermissionAudits || []);
    setProductVisibilitySettings(b.productVisibilitySettings);
    setEffectiveProductVisibility(b.effectiveProductVisibility);
    setSalesmanCollectionEntries(b.salesmanCollectionEntries || []);
    setCashHandoverRecords(b.cashHandoverRecords || []);
    setCollectionCorrectionRequests(b.collectionCorrectionRequests || []);
    setBusyReconciliationRecords(b.busyReconciliationRecords || []);
    setInvoiceUpdateHistory(b.invoiceUpdateHistory || []);
    setExpenseCategories(b.expenseCategories || []);
    setExpensePolicySettings(b.expensePolicySettings);
    setExpenseCorrectionRequests(b.expenseCorrectionRequests || []);
    setMenuPermissionSettings(b.menuPermissionSettings);
    setVillages(b.villages || []);
    setVillageAssignmentHistory(b.villageAssignmentHistory || []);
    setEmployeeCollectionClosings(b.employeeCollectionClosings || []);
    setDeliveryDiscrepancies(b.deliveryDiscrepancies || []);
    setCreditAgreements(b.creditAgreements || []);
    setPaymentReminders(b.paymentReminders || []);
    setContactSettingsHistory(b.contactSettingsHistory || []);
    setCmsPolicyDocuments(b.cmsPolicyDocuments || []);
    setSchemeTemplates(b.schemeTemplates || []);
    setProfileUpdateRequests(b.profileUpdateRequests || []);
    setWebsiteBanners(b.websiteBanners || []);
    setProductCategories(b.productCategories || []);
    setBrands(b.brands || []);
    setBankAccounts(b.bankAccounts || []);
    setUpiAccounts(b.upiAccounts || []);
    setCataloguePdfs(b.cataloguePdfs || []);
    setApprovalRules(b.approvalRules);
    setGenericApprovalRequests(b.genericApprovalRequests || []);
    setAreas(b.areas || []);
    setSalesmanAreaAssignments(b.salesmanAreaAssignments || []);
    setSalesmanAssignmentHistory(b.salesmanAssignmentHistory || []);
    setImportHistoryLogs(b.importHistoryLogs || []);
    setOpeningBalanceHistory(b.openingBalanceHistory || []);
    setBankingConfigHistory(b.bankingConfigHistory || []);
    setPaymentVerificationHistory(b.paymentVerificationHistory || []);
    setCompanies(b.companies || []);
    setActiveRetailerOtps(b.activeRetailerOtps || []);
    setEmergencyDeliveryOverrides(b.emergencyDeliveryOverrides || []);
    setShopkeeperDeliveryQueries(b.shopkeeperDeliveryQueries || []);
    setEmployeeLiveLocations(b.employeeLiveLocations || []);
    setEmployeeActivities(b.employeeActivities || []);
    setWelcomeEmailLogs(b.welcomeEmailLogs || []);
    setPasswordResetRequests(b.passwordResetRequests || []);
    setPasswordResetLogs(b.passwordResetLogs || []);
    setPaymentGatewayConfig(b.paymentGatewayConfig);
    setPaymentGatewayLogs(b.paymentGatewayLogs || []);
    setDynamicQrIntents(b.dynamicQrIntents || []);
    setOutstandingSummary(b.outstandingSummary);
    setEmployeeKycRules(b.employeeKycRules);
    setEmployeeKycAccessLogs(b.employeeKycAccessLogs || []);
    setPendingMandatoryTerms(b.pendingMandatoryTerms || null);
    setImpersonationSession(b.impersonationSession || null);
    setDispatchSelectionRequests(b.dispatchSelectionRequests || []);
    setExternalUpiSubmissions(b.externalUpiSubmissions || []);
    setBillerCashHandoverRegister(b.billerCashHandoverRegister || []);
    setBillRegister(b.billRegister || []);
    setStockAdjustments(b.stockAdjustments || []);
    setAccountAdjustments(b.accountAdjustments || []);
    if (typeof b.chatUnreadCount === 'number') {
      setChatUnreadCount(b.chatUnreadCount);
    } else if (b.currentUser?.role === 'RETAILER') {
      setChatUnreadCount(0);
    }
    if (b.villages && b.villages.length > 0) {
      setPublicVillages(
        b.villages
          .filter((v) => v.isActive !== false)
          .map((v) => ({
            id: v.id,
            villageCode: v.villageCode,
            name: v.name,
            hindiName: v.hindiName,
            tehsil: v.tehsil,
            district: v.district,
            pincode: v.pincode,
          }))
      );
    }
    if (b.cmsState?.published) setPublishedCms(b.cmsState.published);
    setIsAuthenticated(true);
  }, []);

  const offlineSync = useOfflineSync({
    currentUser,
    isAuthenticated,
    cataloguePdfs,
    onBootstrapSynced: (b) => {
      if (b) applyBootstrap(b);
    },
  });

  const loadPublicCatalog = useCallback(async () => {
    try {
      const data = await apiFetch<{
        products: Product[];
        schemes: PromoScheme[];
        companySettings: CompanySettings;
        themeSettings?: ThemeSettings;
        contactSettings?: ContactSettings;
        companyDisplaySettings?: CompanyDisplaySetting[];
        schemeTemplates?: SchemeTemplateRecord[];
        websiteBanners?: WebsiteBannerItem[];
        cataloguePdfs?: CataloguePdfItem[];
        productCategories?: ProductCategoryConfig[];
        brands?: BrandConfig[];
        publishedCms?: CmsContentSnapshot;
        cmsPolicyDocuments?: CmsPolicyDocument[];
        activeVillages?: Array<{ id: string; villageCode?: string; name: string; hindiName?: string; tehsil?: string; district?: string; pincode?: string }>;
      }>('/api/public/catalog');
      setProducts(data.products || []);
      setSchemes(data.schemes || []);
      if (data.companySettings) setCompanySettings(data.companySettings);
      if (data.themeSettings) setThemeSettings(data.themeSettings);
      if (data.contactSettings) setContactSettings(data.contactSettings);
      if (data.companyDisplaySettings) setCompanyDisplaySettings(data.companyDisplaySettings);
      if (data.schemeTemplates) setSchemeTemplates(data.schemeTemplates);
      if (data.websiteBanners) setWebsiteBanners(data.websiteBanners);
      if (data.cataloguePdfs) setCataloguePdfs(data.cataloguePdfs);
      if (data.productCategories) setProductCategories(data.productCategories);
      if (data.brands) setBrands(data.brands);
      if (data.publishedCms) setPublishedCms(data.publishedCms);
      if (data.cmsPolicyDocuments) setCmsPolicyDocuments(data.cmsPolicyDocuments);
      if (data.activeVillages) setPublicVillages(data.activeVillages);
    } catch {
      // Fallback already set
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const boot = await apiFetch<BootstrapPayload>('/api/bootstrap');
        if (active) applyBootstrap(boot);
      } catch {
        setStoredToken(null);
        if (active) {
          setIsAuthenticated(false);
          await loadPublicCatalog();
        }
      } finally {
        if (active) setIsLoadingAuth(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [applyBootstrap, loadPublicCatalog]);

  const refreshBootstrap = useCallback(async () => {
    try {
      const boot = await apiFetch<BootstrapPayload>('/api/bootstrap');
      applyBootstrap(boot);
    } catch {
      // ignore transient refresh failure
    }
  }, [applyBootstrap]);

  // Real-time SSE listener for OTP popups, 24h queries, overrides, complaints & Admin live GPS
  useEffect(() => {
    if (!isAuthenticated) return;
    const token = getStoredToken();
    if (!token || typeof EventSource === 'undefined') return;
    const es = new EventSource(`/api/events/stream?token=${encodeURIComponent(token)}`);

    const handleOtp = (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as ActiveRetailerOtpCard;
        if (data?.otp && data?.orderId) {
          setLiveOtpPopup(data);
          setActiveRetailerOtps((prev) => {
            const filtered = prev.filter((x) => x.orderId !== data.orderId);
            return [data, ...filtered];
          });
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            new Notification(`Monika Industries Delivery OTP: ${data.otp}`, {
              body: `Order ${data.orderNumber} के लिए आपका डिलीवरी OTP ${data.otp} है।`,
            });
          }
          void refreshBootstrap();
        }
      } catch {
        // ignore parse error
      }
    };

    const handleRefreshEvent = () => {
      void refreshBootstrap();
    };

    const handleLocationEvent = () => {
      if (isAdminRole(currentUser.role) || currentUser.role === 'BILLER') {
        void apiFetch<{ employees: EmployeeLiveStatus[] }>('/api/tracking/live')
          .then((res) => {
            if (Array.isArray(res.employees)) setEmployeeLiveLocations(res.employees);
          })
          .catch(() => {});
      }
    };

    const handleEmployeeActivityEvent = () => {
      if (isAdminRole(currentUser.role) || currentUser.role === 'BILLER') {
        void refreshBootstrap();
      }
    };

    es.addEventListener('otp', handleOtp as EventListener);
    es.addEventListener('delivery_query', handleRefreshEvent);
    es.addEventListener('delivery_override', handleRefreshEvent);
    es.addEventListener('complaint_update', handleRefreshEvent);
    es.addEventListener('location', handleLocationEvent);
    es.addEventListener('employee_activity', handleEmployeeActivityEvent);

    return () => {
      es.close();
    };
  }, [isAuthenticated, currentUser.role, refreshBootstrap]);

  // Real-time WebSocket for Monika Team Chat & Packing Urgent Updates (Strictly Internal Staff Only)
  useEffect(() => {
    if (!isAuthenticated || currentUser.role === 'RETAILER') {
      setChatWsConnected(false);
      return;
    }
    const token = getStoredToken();
    if (!token || typeof WebSocket === 'undefined') return;

    let ws: WebSocket | null = null;
    let closedByCleanup = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (closedByCleanup) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws/chat?token=${encodeURIComponent(token)}`;
      try {
        ws = new WebSocket(url);
      } catch {
        return;
      }
      ws.onopen = () => {
        if (!closedByCleanup) setChatWsConnected(true);
      };
      ws.onclose = () => {
        if (closedByCleanup) return;
        setChatWsConnected(false);
        reconnectTimer = setTimeout(connect, 4000);
      };
      ws.onerror = () => {
        setChatWsConnected(false);
      };
      ws.onmessage = (evt) => {
        try {
          const packet = JSON.parse(evt.data);
          window.dispatchEvent(new CustomEvent('monika:chat-ws', { detail: packet }));
          if (
            packet?.event === 'chat:message' &&
            (packet?.data?.message?.senderId ?? packet?.data?.senderId) !== currentUser.id
          ) {
            setChatUnreadCount((c) => c + 1);
          } else if (packet?.event === 'packing:new_order') {
            void refreshBootstrap();
          }
        } catch {
          // ignore malformed ws frame
        }
      };
    };

    connect();
    return () => {
      closedByCleanup = true;
      setChatWsConnected(false);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      try {
        ws?.close();
      } catch {
        // ignore close error
      }
    };
  }, [isAuthenticated, currentUser.id, currentUser.role, refreshBootstrap]);

  const dismissLiveOtpPopup = useCallback(() => setLiveOtpPopup(null), []);

  const unreadNotifCount = notifications.filter((n) => !n.isRead).length;

  // Auth handlers
  const loginWithPassword = async (
    idOrPhone: string,
    password: string,
    rememberMe = false
  ): Promise<ActionResult> => {
    try {
      const resp = await apiFetch<{ token: string; bootstrap: BootstrapPayload }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ idOrPhone, password, rememberMe }),
      });
      setStoredToken(resp.token);
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Login failed' };
    }
  };

  const requestOtp = async (identifier: string, purpose: 'LOGIN' | 'RESET' = 'LOGIN') => {
    try {
      const payload = identifier.includes('@')
        ? { email: identifier.trim().toLowerCase(), purpose }
        : { phone: identifier, purpose };
      const resp = await apiFetch<{
        success: boolean;
        message: string;
        cooldownSeconds?: number;
        retryAfterSeconds?: number;
      }>('/api/auth/request-otp', { method: 'POST', body: JSON.stringify(payload) });
      return resp;
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'OTP failed' };
    }
  };

  const loginWithPhone = async (
    identifier: string,
    otp: string,
    rememberMe = false
  ): Promise<ActionResult> => {
    try {
      const payload = identifier.includes('@')
        ? { email: identifier.trim().toLowerCase(), otp, rememberMe }
        : { phone: identifier, otp, rememberMe };
      const resp = await apiFetch<{ token: string; bootstrap: BootstrapPayload }>(
        '/api/auth/login-otp',
        { method: 'POST', body: JSON.stringify(payload) }
      );
      setStoredToken(resp.token);
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'OTP invalid' };
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string): Promise<ActionResult> => {
    try {
      const resp = await apiFetch<{ success: boolean; user: User }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentUser(resp.user);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update password' };
    }
  };

  const forgotPasswordReset = async (identifier: string, otp: string, newPassword: string): Promise<ActionResult> => {
    try {
      const payload = identifier.includes('@')
        ? { email: identifier.trim().toLowerCase(), otp, newPassword }
        : { phone: identifier, otp, newPassword };
      await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Reset failed' };
    }
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken(null);
    setIsAuthenticated(false);
    setCurrentUser(GUEST_USER);
    setEffectivePermissions(undefined);
    setRetailers([]);
    setOrders([]);
    setPayments([]);
    setUsers([]);
    setShopkeeperNotices([]);
    setBillCorrections([]);
    setPaymentCorrections([]);
    setProductChangeRequests([]);
    setTemporaryPermissions([]);
    setAccessHistory([]);
    setSystemAlerts([]);
    setCreditDebitNotes([]);
    setLeaveRequests([]);
    setTargetedAnnouncements([]);
    setCmsState(undefined);
    setSecurityPolicy(undefined);
    setBackups([]);
    setWarehouses([]);
    setStockTransfers([]);
    setBranches([]);
    setActiveSessions([]);
    setDbHealth(undefined);
    setSmartNotifications([]);
    setNotificationReads([]);
    setNotificationActions([]);
    setShopkeeperRestrictions([]);
    setTermsAcceptances([]);
    setProductViews([]);
    setFollowUpTasks([]);
    setDeliveryProofs([]);
    setDeliveryStatusHistory([]);
    setOrderModificationRequests([]);
    setProductSubstitutionRequests([]);
    setSchemeTemplates([]);
    setProfileUpdateRequests([]);
    setWebsiteBanners([]);
    setImportHistoryLogs([]);
    setOpeningBalanceHistory([]);
    setBankingConfigHistory([]);
    setPaymentVerificationHistory([]);
    setCompanies([]);
    setActiveRetailerOtps([]);
    setEmergencyDeliveryOverrides([]);
    setShopkeeperDeliveryQueries([]);
    setEmployeeLiveLocations([]);
    setPaymentGatewayConfig(undefined);
    setPaymentGatewayLogs([]);
    setDynamicQrIntents([]);
    setOutstandingSummary(undefined);
    setEmployeeKycAccessLogs([]);
    setPendingMandatoryTerms(null);
    setImpersonationSession(null);
    setChatUnreadCount(0);
    setChatWsConnected(false);
    setLiveOtpPopup(null);
    await loadPublicCatalog();
  };

  const switchRole = async (role: UserRole, userId?: string) => {
    try {
      const resp = await apiFetch<{ token: string; bootstrap: BootstrapPayload }>(
        '/api/auth/switch-role',
        { method: 'POST', body: JSON.stringify({ role, userId }) }
      );
      setStoredToken(resp.token);
      applyBootstrap(resp.bootstrap);
    } catch {
      // ignore if forbidden
    }
  };

  // Shopkeepers
  const registerShopkeeper: AppContextType['registerShopkeeper'] = async (data) => {
    try {
      const url = isAuthenticated ? '/api/retailers' : '/api/public/register-shopkeeper';
      const resp = await apiFetch<{ success?: boolean; retailerCode?: string; bootstrap?: BootstrapPayload }>(
        url,
        { method: 'POST', body: JSON.stringify(data) }
      );
      if (resp.bootstrap) applyBootstrap(resp.bootstrap);
      return { success: true, retailerCode: resp.retailerCode };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Registration failed' };
    }
  };

  const addRetailer = async (data: Omit<Retailer, 'id'>): Promise<ActionResult> => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/retailers', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to add retailer' };
    }
  };

  const deleteRetailer = async (retailerId: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/retailers/${retailerId}`, {
      method: 'DELETE',
    });
    applyBootstrap(resp.bootstrap);
  };

  const approveShopkeeper: AppContextType['approveShopkeeper'] = async (
    retailerId,
    assignedBeatId,
    approvedCreditLimit,
    tempPassword,
    loginId,
    assignedSalesmanId,
    extra
  ) => {
    const resp = await apiFetch<{
      credentials: { phone: string; username: string; password: string; shopName: string; ownerName: string };
      bootstrap: BootstrapPayload;
    }>(`/api/retailers/${retailerId}/approve`, {
      method: 'POST',
      body: JSON.stringify({
        assignedBeatId,
        approvedCreditLimit,
        tempPassword,
        loginId,
        assignedSalesmanId,
        ...(extra || {}),
      }),
    });
    applyBootstrap(resp.bootstrap);
    return resp.credentials;
  };

  const updateRetailerStatus: AppContextType['updateRetailerStatus'] = async (
    retailerId,
    applicationStatus,
    reviewNote,
    extra
  ) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/retailers/${retailerId}/status`, {
      method: 'POST',
      body: JSON.stringify({ applicationStatus, reviewNote, ...(extra || {}) }),
    });
    applyBootstrap(resp.bootstrap);
  };

  const resetRetailerPassword = async (retailerId: string, tempPassword?: string, loginId?: string) => {
    const resp = await apiFetch<{ tempPassword: string; loginId: string; bootstrap: BootstrapPayload }>(
      `/api/retailers/${retailerId}/reset-password`,
      { method: 'POST', body: JSON.stringify({ tempPassword, loginId }) }
    );
    applyBootstrap(resp.bootstrap);
    return { tempPassword: resp.tempPassword, loginId: resp.loginId };
  };

  const rejectShopkeeper = async (retailerId: string, reason?: string) => {
    await updateRetailerStatus(retailerId, 'REJECTED', reason);
  };

  const toggleRetailerBlock = async (retailerId: string) => {
    const target = retailers.find((r) => r.id === retailerId);
    if (!target) return;
    const nextStatus = target.status === 'BLOCKED' ? 'APPROVED' : 'BLOCKED';
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/retailers/${retailerId}/status`, {
      method: 'POST',
      body: JSON.stringify({ status: nextStatus }),
    });
    applyBootstrap(resp.bootstrap);
  };

  const updateRetailer = async (retailerId: string, updates: Partial<Retailer>) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/retailers/${retailerId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    applyBootstrap(resp.bootstrap);
  };

  const updateRetailerOpeningBalance: AppContextType['updateRetailerOpeningBalance'] = async (retailerId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/retailers/${encodeURIComponent(retailerId)}/opening-balance`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update opening balance' };
    }
  };

  const bulkImportShops: AppContextType['bulkImportShops'] = async (rows, opts) => {
    try {
      const resp = await apiFetch<{
        created: number;
        updated: number;
        skipped: number;
        failed: number;
        errors: Array<{ row: number; identifier?: string; error: string }>;
        bootstrap: BootstrapPayload;
      }>('/api/retailers/bulk-import', {
        method: 'POST',
        body: JSON.stringify({ rows, filename: opts?.filename, updateExisting: opts?.updateExisting }),
      });
      applyBootstrap(resp.bootstrap);
      return {
        success: true,
        created: resp.created,
        updated: resp.updated,
        skipped: resp.skipped,
        failed: resp.failed,
        errors: resp.errors,
      };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Bulk shop import failed' };
    }
  };

  const bulkImportVillages: AppContextType['bulkImportVillages'] = async (rows, opts) => {
    try {
      const resp = await apiFetch<{
        created: number;
        updated: number;
        skipped: number;
        failed: number;
        errors: Array<{ row: number; identifier?: string; error: string }>;
        bootstrap: BootstrapPayload;
      }>('/api/villages/bulk-import', {
        method: 'POST',
        body: JSON.stringify({ rows, filename: opts?.filename, updateExisting: opts?.updateExisting }),
      });
      applyBootstrap(resp.bootstrap);
      return {
        success: true,
        created: resp.created,
        updated: resp.updated,
        skipped: resp.skipped,
        failed: resp.failed,
        errors: resp.errors,
      };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Bulk village import failed' };
    }
  };

  const toggleFavouriteProduct = async (retailerId: string, productId: string) => {
    const ret = retailers.find((r) => r.id === retailerId);
    const existing = ret?.favouriteProductIds || [];
    const next = existing.includes(productId)
      ? existing.filter((id) => id !== productId)
      : [...existing, productId];
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/retailers/${retailerId}`, {
      method: 'PATCH',
      body: JSON.stringify({ favouriteProductIds: next }),
    });
    applyBootstrap(resp.bootstrap);
  };

  const adjustRetailerDue = async (retailerId: string, newDue: number, reason: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/retailers/${retailerId}/adjust-due`, {
      method: 'POST',
      body: JSON.stringify({ newDue, reason }),
    });
    applyBootstrap(resp.bootstrap);
  };

  const requestProfileEdit = async (retailerId: string, edits: RetailerEditRequest) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/retailers/${retailerId}/edit-request`, {
      method: 'POST',
      body: JSON.stringify(edits),
    });
    applyBootstrap(resp.bootstrap);
  };

  const recommendProfileEdit = async (retailerId: string, note: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(
      `/api/retailers/${retailerId}/edit-request/recommend`,
      { method: 'POST', body: JSON.stringify({ note }) }
    );
    applyBootstrap(resp.bootstrap);
  };

  const approveProfileEdit = async (retailerId: string): Promise<ActionResult> => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/retailers/${retailerId}/edit-request/resolve`,
        { method: 'POST', body: JSON.stringify({ action: 'APPROVE' }) }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Approval blocked' };
    }
  };

  const rejectProfileEdit = async (retailerId: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(
      `/api/retailers/${retailerId}/edit-request/resolve`,
      { method: 'POST', body: JSON.stringify({ action: 'REJECT' }) }
    );
    applyBootstrap(resp.bootstrap);
  };

  // Products
  const addProduct = async (product: Omit<Product, 'id'>) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/products', {
      method: 'POST',
      body: JSON.stringify(product),
    });
    applyBootstrap(resp.bootstrap);
  };

  const updateProduct = async (productId: string, updates: Partial<Product>) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/products/${productId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    applyBootstrap(resp.bootstrap);
  };

  const updateProductAvailability = async (
    productId: string,
    availability: ProductAvailability,
    reason?: string
  ) => {
    await updateProduct(productId, { availability, unavailableReason: reason });
  };

  const deleteProduct = async (productId: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/products/${productId}`, {
      method: 'DELETE',
    });
    applyBootstrap(resp.bootstrap);
  };

  // Staff Users
  const addUser = async (user: Omit<User, 'id'>): Promise<ActionResult> => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/users', {
        method: 'POST',
        body: JSON.stringify(user),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to create staff' };
    }
  };

  const updateUser = async (userId: string, updates: Partial<User>) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    applyBootstrap(resp.bootstrap);
  };

  const deleteUser = async (userId: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/users/${userId}`, {
      method: 'DELETE',
    });
    applyBootstrap(resp.bootstrap);
  };

  // Beats
  const addBeat = async (beat: Omit<Beat, 'id'>) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/beats', {
      method: 'POST',
      body: JSON.stringify(beat),
    });
    applyBootstrap(resp.bootstrap);
  };

  const updateBeat = async (beatId: string, updates: Partial<Beat>) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/beats/${beatId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    applyBootstrap(resp.bootstrap);
  };

  const deleteBeat = async (beatId: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/beats/${beatId}`, {
      method: 'DELETE',
    });
    applyBootstrap(resp.bootstrap);
  };

  const updateCompanySettings = async (settings: Partial<CompanySettings>) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(settings),
    });
    applyBootstrap(resp.bootstrap);
  };

  const addAuditLog = (_entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => {
    // Audited directly server-side for integrity
  };

  // Orders
  const createOrder = async (
    newOrder: Omit<Order, 'id' | 'orderNumber' | 'createdAt' | 'status'>
  ): Promise<Order | null> => {
    const resp = await apiFetch<{ order: Order; bootstrap: BootstrapPayload }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(newOrder),
    });
    applyBootstrap(resp.bootstrap);
    return resp.order;
  };

  const assignPacker: AppContextType['assignPacker'] = async (orderId, packerId, note) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${orderId}/assign-packer`, {
        method: 'POST',
        body: JSON.stringify({ packerId, note }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Packer assignment failed' };
    }
  };

  const startOrderPacking: AppContextType['startOrderPacking'] = async (orderId) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${orderId}/packing-start`, {
        method: 'POST',
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Unable to start packing' };
    }
  };

  const completeOrderPacking: AppContextType['completeOrderPacking'] = async (params) => {
    try {
      const resp = await apiFetch<{
        postBillCorrectionPending?: boolean;
        packingRefNumber?: string;
        versionNumber?: number;
        bootstrap: BootstrapPayload;
      }>(
        `/api/orders/${params.orderId}/pack`,
        {
          method: 'POST',
          body: JSON.stringify(params),
        }
      );
      applyBootstrap(resp.bootstrap);
      return {
        success: true,
        postBillCorrectionPending: resp.postBillCorrectionPending,
        packingRefNumber: resp.packingRefNumber,
        versionNumber: resp.versionNumber,
      };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Packing submission failed' };
    }
  };

  const billerModifyOrder: AppContextType['billerModifyOrder'] = async (orderId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/orders/${encodeURIComponent(orderId)}/biller-modify`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to modify order' };
    }
  };

  const holdOrderPacking: AppContextType['holdOrderPacking'] = async (orderId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/orders/${encodeURIComponent(orderId)}/packing-hold`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to hold packing' };
    }
  };

  const resumeOrderPacking: AppContextType['resumeOrderPacking'] = async (orderId) => {
    try {
      const resp = await apiFetch<{ order?: Order; bootstrap: BootstrapPayload }>(
        `/api/orders/${encodeURIComponent(orderId)}/packing-resume`,
        { method: 'POST', body: '{}' }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true, order: resp.order };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to resume packing' };
    }
  };

  const submitPackingClarification: AppContextType['submitPackingClarification'] = async (orderId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/orders/${encodeURIComponent(orderId)}/packing-clarification`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to send clarification to Biller' };
    }
  };

  const resolvePackingClarification: AppContextType['resolvePackingClarification'] = async (orderId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/orders/${encodeURIComponent(orderId)}/resolve-clarification`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to resolve clarification' };
    }
  };

  const changeOrderPackingPriority: AppContextType['changeOrderPackingPriority'] = async (orderId, priority, reason) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/orders/${encodeURIComponent(orderId)}/packing-priority-change`,
        { method: 'POST', body: JSON.stringify({ priority, reason }) }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to change packing priority' };
    }
  };

  const fetchDailyPackingReport: AppContextType['fetchDailyPackingReport'] = async (filters) => {
    const params = new URLSearchParams();
    if (filters?.date) params.set('date', filters.date);
    if (filters?.packerId) params.set('packerId', filters.packerId);
    if (filters?.source) params.set('source', filters.source);
    const qs = params.toString();
    return apiFetch(`/api/packing/daily-report${qs ? `?${qs}` : ''}`);
  };

  const openOrderDiscussion: AppContextType['openOrderDiscussion'] = async (orderId) => {
    if (currentUser.role === 'RETAILER') return;
    window.dispatchEvent(new CustomEvent('erp:open-order-chat', { detail: { orderId, mode: 'PICKER' } }));
  };

  const openOrderDiscussionWithTargets: AppContextType['openOrderDiscussionWithTargets'] = async (orderId, opts) => {
    if (currentUser.role === 'RETAILER') {
      return { success: false, error: 'Not available for Shopkeeper.' };
    }
    try {
      const data = await apiFetch<{
        thread?: ChatThreadSummary;
        discussionDetail?: OrderDiscussionDetail;
      }>(`/api/chat/order-thread/${encodeURIComponent(orderId)}`, {
        method: 'POST',
        body: JSON.stringify(opts || {}),
      });
      window.dispatchEvent(
        new CustomEvent('erp:open-order-chat', {
          detail: {
            orderId,
            thread: data.thread,
            discussionDetail: data.discussionDetail,
            mode: 'THREAD',
          },
        })
      );
      return { success: true, thread: data.thread, discussionDetail: data.discussionDetail };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Unable to start order discussion' };
    }
  };

  const createPackingRequest: AppContextType['createPackingRequest'] = async (params) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/orders/${params.orderId}/packing-requests`,
        {
          method: 'POST',
          body: JSON.stringify(params),
        }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Request failed' };
    }
  };

  const resolvePackingRequest: AppContextType['resolvePackingRequest'] = async (
    reqId,
    action,
    reviewNote,
    shopkeeperConsent
  ) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/packing-requests/${reqId}/resolve`,
        {
          method: 'POST',
          body: JSON.stringify({ action, reviewNote, shopkeeperConsent }),
        }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Resolve failed' };
    }
  };

  const setOrderPackingPriority: AppContextType['setOrderPackingPriority'] = async (
    orderId,
    packingPriority,
    holdReason
  ) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/orders/${orderId}/packing-priority`,
        {
          method: 'POST',
          body: JSON.stringify({ packingPriority, holdReason }),
        }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Priority update failed' };
    }
  };

  const reportWarehouseDamage: AppContextType['reportWarehouseDamage'] = async (params) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/warehouse-damage', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Damage report failed' };
    }
  };

  const resolveWarehouseDamage: AppContextType['resolveWarehouseDamage'] = async (reportId, status) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/warehouse-damage/${reportId}/resolve`,
        {
          method: 'POST',
          body: JSON.stringify({ status }),
        }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Resolve damage failed' };
    }
  };

  const linkBusyInvoice: AppContextType['linkBusyInvoice'] = async (
    orderId,
    busyInvoiceNumber,
    busyInvoiceLink,
    expectedDeliveryDate,
    deliveryBoyId,
    extra
  ) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${orderId}/link-busy`, {
        method: 'POST',
        body: JSON.stringify({
          busyInvoiceNumber,
          busyInvoiceLink,
          expectedDeliveryDate,
          deliveryBoyId,
          ...extra,
        }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Billing link failed' };
    }
  };

  const updateDeliveryStep = async (
    orderId: string,
    step: string,
    payload: Record<string, unknown> = {}
  ): Promise<ActionResult> => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/orders/${orderId}/delivery-step`,
        { method: 'POST', body: JSON.stringify({ step, ...payload }) }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Delivery update failed' };
    }
  };

  const markOrderDelivered: AppContextType['markOrderDelivered'] = async (params) => {
    await updateDeliveryStep(params.orderId, 'COMPLETE_DELIVERY', params);
  };

  // Biller Command Center Actions
  const submitBillCorrection: AppContextType['submitBillCorrection'] = async (orderId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${orderId}/bill-correction`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Bill correction failed' };
    }
  };

  const resolveBillCorrection: AppContextType['resolveBillCorrection'] = async (id, action, reviewNote) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/bill-corrections/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ action, reviewNote }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Resolve failed' };
    }
  };

  const updateDeliverySchedule: AppContextType['updateDeliverySchedule'] = async (orderId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${orderId}/delivery-schedule`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Schedule update failed' };
    }
  };

  const setRetailerLock: AppContextType['setRetailerLock'] = async (retailerId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/retailers/${retailerId}/lock`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Lock action failed' };
    }
  };

  const createShopkeeperNotice: AppContextType['createShopkeeperNotice'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/notices', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to send notice' };
    }
  };

  const markNoticeRead: AppContextType['markNoticeRead'] = async (noticeId) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/notices/${noticeId}/read`, {
      method: 'PATCH',
    });
    applyBootstrap(resp.bootstrap);
  };

  const deleteNotice: AppContextType['deleteNotice'] = async (noticeId) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/notices/${noticeId}`, {
      method: 'DELETE',
    });
    applyBootstrap(resp.bootstrap);
  };

  const correctPayment: AppContextType['correctPayment'] = async (paymentId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/payments/${paymentId}/correct`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Payment correction failed' };
    }
  };

  const resolvePaymentCorrection: AppContextType['resolvePaymentCorrection'] = async (id, action) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/payment-corrections/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Resolve failed' };
    }
  };

  const billerFollowUpAction: AppContextType['billerFollowUpAction'] = async (followUpId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/followups/${followUpId}/biller-action`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Action failed' };
    }
  };

  const resolveProductChangeRequest: AppContextType['resolveProductChangeRequest'] = async (id, action, reviewNote) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/product-change-requests/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ action, reviewNote }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Resolve failed' };
    }
  };

  // Payments
  const recordPayment: AppContextType['recordPayment'] = async (payment) => {
    const resp = await apiFetch<{ payment: PaymentCollection; bootstrap: BootstrapPayload }>(
      '/api/payments',
      { method: 'POST', body: JSON.stringify(payment) }
    );
    applyBootstrap(resp.bootstrap);
    return resp.payment;
  };

  const approvePayment = async (paymentId: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/payments/${paymentId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ action: 'VERIFY' }),
    });
    applyBootstrap(resp.bootstrap);
  };

  const rejectPayment = async (paymentId: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/payments/${paymentId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ action: 'REJECT' }),
    });
    applyBootstrap(resp.bootstrap);
  };

  const reversePayment = async (paymentId: string, reason: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/payments/${paymentId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ action: 'REVERSE', reason }),
    });
    applyBootstrap(resp.bootstrap);
  };

  const deletePayment = async (paymentId: string) => {
    // Payments are NEVER hard-deleted per audit law; reverse instead
    await reversePayment(paymentId, 'Reversed by Admin');
  };

  // Returns
  const recordReturn: AppContextType['recordReturn'] = async (returnEntry) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/returns', {
      method: 'POST',
      body: JSON.stringify(returnEntry),
    });
    applyBootstrap(resp.bootstrap);
  };

  const updateReturnStatus = async (returnId: string, status: ReturnWorkflowStatus) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/returns/${returnId}/status`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    applyBootstrap(resp.bootstrap);
  };

  const approveReturn = async (returnId: string) => {
    await updateReturnStatus(returnId, 'CREDIT_NOTE_COMPLETED');
  };

  const rejectReturn = async (returnId: string) => {
    await updateReturnStatus(returnId, 'REJECTED');
  };

  // Complaints
  const createComplaint = async (payload: Partial<ComplaintEntry>) => {
    const resp = await apiFetch<{ complaint: ComplaintEntry; bootstrap: BootstrapPayload }>(
      '/api/complaints',
      { method: 'POST', body: JSON.stringify(payload) }
    );
    applyBootstrap(resp.bootstrap);
    return resp.complaint;
  };

  const updateComplaint = async (complaintId: string, updates: Record<string, unknown>) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/complaints/${complaintId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    applyBootstrap(resp.bootstrap);
  };

  // Field / Visits / Closings
  const recordNilVisit: AppContextType['recordNilVisit'] = async (nilVisit) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/nil-visits', {
      method: 'POST',
      body: JSON.stringify(nilVisit),
    });
    applyBootstrap(resp.bootstrap);
  };

  const scheduleCallback: AppContextType['scheduleCallback'] = async (callback) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/callbacks', {
      method: 'POST',
      body: JSON.stringify(callback),
    });
    applyBootstrap(resp.bootstrap);
  };

  const toggleCallbackDone = async (callbackId: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/callbacks/${callbackId}/toggle`, {
      method: 'POST',
    });
    applyBootstrap(resp.bootstrap);
  };

  const submitDayClosing: AppContextType['submitDayClosing'] = async (report) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/day-closings', {
      method: 'POST',
      body: JSON.stringify(report),
    });
    applyBootstrap(resp.bootstrap);
  };

  const verifyDayClosing = async (closingId: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/day-closings/${closingId}/verify`, {
      method: 'POST',
    });
    applyBootstrap(resp.bootstrap);
  };

  // Purchase, Inventory, Manufacturing, HR
  const addSupplier = async (supplier: Omit<SupplierEntry, 'id'>) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/suppliers', {
      method: 'POST',
      body: JSON.stringify(supplier),
    });
    applyBootstrap(resp.bootstrap);
  };

  const createPurchase = async (purchase: Omit<PurchaseEntry, 'id' | 'purchaseNumber' | 'createdAt'>) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/purchases', {
      method: 'POST',
      body: JSON.stringify(purchase),
    });
    applyBootstrap(resp.bootstrap);
  };

  const adjustInventoryStock: AppContextType['adjustInventoryStock'] = async (params) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    applyBootstrap(resp.bootstrap);
  };

  const updateMfgMaterial: AppContextType['updateMfgMaterial'] = async (payload) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/manufacturing/materials', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    applyBootstrap(resp.bootstrap);
  };

  const createMfgBatch: AppContextType['createMfgBatch'] = async (batch) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/manufacturing/batches', {
      method: 'POST',
      body: JSON.stringify(batch),
    });
    applyBootstrap(resp.bootstrap);
  };

  const markAttendance: AppContextType['markAttendance'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/hr/attendance', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Attendance save failed' };
    }
  };

  const markAttendanceBulk: AppContextType['markAttendanceBulk'] = async (date, entries) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/hr/attendance/bulk', {
        method: 'POST',
        body: JSON.stringify({ date, entries }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Bulk attendance failed' };
    }
  };

  const submitExpense: AppContextType['submitExpense'] = async (payload) => {
    try {
      const resp = await apiFetch<{ expense?: StaffExpenseEntry; bootstrap: BootstrapPayload }>('/api/expenses', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true, expense: resp.expense };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Expense submission failed' };
    }
  };

  const resolveExpense: AppContextType['resolveExpense'] = async (expenseId, actionOrStatus, extra) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/expenses/${encodeURIComponent(expenseId)}/resolve`, {
        method: 'POST',
        body: JSON.stringify({
          action: actionOrStatus,
          status: actionOrStatus,
          approvedAmount: extra?.approvedAmount,
          remarks: extra?.remarks,
        }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Expense resolution failed' };
    }
  };

  const submitDraftExpense: AppContextType['submitDraftExpense'] = async (expenseId, updates) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/expenses/${encodeURIComponent(expenseId)}/submit`, {
        method: 'POST',
        body: JSON.stringify(updates || {}),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Submit draft failed' };
    }
  };

  const updateExpenseEntry: AppContextType['updateExpenseEntry'] = async (expenseId, updates) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/expenses/${encodeURIComponent(expenseId)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Update expense failed' };
    }
  };

  const deleteExpenseEntry: AppContextType['deleteExpenseEntry'] = async (expenseId) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/expenses/${encodeURIComponent(expenseId)}`, {
        method: 'DELETE',
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Delete expense failed' };
    }
  };

  const reimburseExpense: AppContextType['reimburseExpense'] = async (expenseId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/expenses/${encodeURIComponent(expenseId)}/reimburse`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Reimbursement recording failed' };
    }
  };

  const requestExpenseCorrection: AppContextType['requestExpenseCorrection'] = async (expenseId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/expenses/${encodeURIComponent(expenseId)}/correction-request`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Correction request failed' };
    }
  };

  const resolveExpenseCorrection: AppContextType['resolveExpenseCorrection'] = async (id, action, remarks) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/expense-corrections/${encodeURIComponent(id)}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ action, remarks }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Correction resolution failed' };
    }
  };

  const saveExpenseCategories: AppContextType['saveExpenseCategories'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/admin/expense-categories', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Saving expense categories failed' };
    }
  };

  const saveExpensePolicySettings: AppContextType['saveExpensePolicySettings'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/admin/expense-settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Saving expense settings failed' };
    }
  };

  const saveMenuPermissions: AppContextType['saveMenuPermissions'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/admin/menu-permissions', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Saving menu permissions failed' };
    }
  };

  const resetMenuPermissionsToDefault: AppContextType['resetMenuPermissionsToDefault'] = async (
    targetUserId,
    reason
  ) => {
    return saveMenuPermissions({
      targetType: 'USER',
      targetId: targetUserId,
      action: 'RESET_TO_DEFAULT',
      reason,
    });
  };

  const saveWorkflowSettings: AppContextType['saveWorkflowSettings'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/admin/workflow-settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Saving workflow settings failed',
      };
    }
  };

  const createAdminUser: AppContextType['createAdminUser'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/super-admin/admins', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Creating Admin account failed' };
    }
  };

  const updateAdminUser: AppContextType['updateAdminUser'] = async (userId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/super-admin/admins/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Updating Admin account failed' };
    }
  };

  // Schemes
  const createScheme = async (scheme: Omit<PromoScheme, 'id'>) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/schemes', {
      method: 'POST',
      body: JSON.stringify(scheme),
    });
    applyBootstrap(resp.bootstrap);
  };

  const addScheme = createScheme;

  const updateScheme = async (schemeId: string, updates: Partial<PromoScheme>) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/schemes/${schemeId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    applyBootstrap(resp.bootstrap);
  };

  const deleteScheme = async (schemeId: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/schemes/${schemeId}`, {
      method: 'DELETE',
    });
    applyBootstrap(resp.bootstrap);
  };

  const toggleSchemeStatus = async (schemeId: string) => {
    const target = schemes.find((s) => s.id === schemeId);
    if (target) await updateScheme(schemeId, { isActive: !target.isActive });
  };

  // Orders admin mutations
  const approveOrder = async (orderId: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${orderId}/approve`, {
      method: 'POST',
    });
    applyBootstrap(resp.bootstrap);
  };

  const rejectOrder = async (orderId: string, reason?: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${orderId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    applyBootstrap(resp.bootstrap);
  };

  const adminEditOrder: AppContextType['adminEditOrder'] = async (orderId, updates) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    applyBootstrap(resp.bootstrap);
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    await adminEditOrder(orderId, { status });
  };

  const deleteOrder = async (orderId: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${orderId}`, {
      method: 'DELETE',
    });
    applyBootstrap(resp.bootstrap);
  };

  const markNotificationRead = async (notifId: string) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ id: notifId }),
    });
    applyBootstrap(resp.bootstrap);
  };

  const markAllNotificationsRead = async () => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ all: true }),
    });
    applyBootstrap(resp.bootstrap);
  };

  const resetDemoData = async () => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/admin/reset', {
      method: 'POST',
    });
    applyBootstrap(resp.bootstrap);
  };

  // Salesman Management & Structured Field Workflows
  const createSalesman: AppContextType['createSalesman'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/salesmen', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to create salesman' };
    }
  };

  const updateSalesmanProfile: AppContextType['updateSalesmanProfile'] = async (salesmanId, updates) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/salesmen/${salesmanId}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update salesman' };
    }
  };

  const approveSalesmanAction: AppContextType['approveSalesmanAction'] = async (
    salesmanId,
    mode = 'ACCOUNT',
    reject = false
  ) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/salesmen/${salesmanId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ mode, reject }),
    });
    applyBootstrap(resp.bootstrap);
  };

  const resetSalesmanPassword: AppContextType['resetSalesmanPassword'] = async (salesmanId, tempPassword) => {
    const resp = await apiFetch<{ tempPassword: string; bootstrap: BootstrapPayload }>(
      `/api/salesmen/${salesmanId}/reset-password`,
      { method: 'POST', body: JSON.stringify({ tempPassword }) }
    );
    applyBootstrap(resp.bootstrap);
    return { tempPassword: resp.tempPassword };
  };

  const transferSalesmanShops: AppContextType['transferSalesmanShops'] = async (
    fromSalesmanId,
    targetSalesmanId,
    shopIds
  ) => {
    const resp = await apiFetch<{ movedCount: number; bootstrap: BootstrapPayload }>(
      `/api/salesmen/${fromSalesmanId}/transfer-shops`,
      { method: 'POST', body: JSON.stringify({ targetSalesmanId, shopIds }) }
    );
    applyBootstrap(resp.bootstrap);
    return resp.movedCount;
  };

  const recordShopVisit: AppContextType['recordShopVisit'] = async (payload) => {
    const resp = await apiFetch<{ visit: ShopVisitEntry; bootstrap: BootstrapPayload }>('/api/visits', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    applyBootstrap(resp.bootstrap);
    return resp.visit;
  };

  const createFollowUp: AppContextType['createFollowUp'] = async (payload) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/followups', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    applyBootstrap(resp.bootstrap);
  };

  const completeFollowUp: AppContextType['completeFollowUp'] = async (followUpId, payload) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/followups/${followUpId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    applyBootstrap(resp.bootstrap);
  };

  const deleteFollowUp: AppContextType['deleteFollowUp'] = async (followUpId, reason) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/followups/${followUpId}`, {
        method: 'DELETE',
        body: JSON.stringify({ reason }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Cannot delete follow-up' };
    }
  };

  const recordMissedVisit: AppContextType['recordMissedVisit'] = async (payload) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/missed-visits', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    applyBootstrap(resp.bootstrap);
  };

  const addShopNote: AppContextType['addShopNote'] = async (retailerId, note) => {
    const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/shop-notes', {
      method: 'POST',
      body: JSON.stringify({ retailerId, note }),
    });
    applyBootstrap(resp.bootstrap);
  };

  const updateRolePermissions = async (updates: Partial<RolePermissions>) => {
    await updateCompanySettings({
      rolePermissions: {
        ...(companySettings.rolePermissions || DEFAULT_COMPANY_SETTINGS.rolePermissions!),
        ...updates,
      },
    });
  };

  const runBulk = async (payload: Record<string, unknown>): Promise<number> => {
    const resp = await apiFetch<{ count: number; bootstrap: BootstrapPayload }>('/api/admin/bulk', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    applyBootstrap(resp.bootstrap);
    return resp.count;
  };

  const approveAllPendingRetailers = () => runBulk({ action: 'APPROVE_ALL_RETAILERS' });
  const adminBulkAdjustPrices = (percentDelta: number, category?: string) =>
    runBulk({ action: 'ADJUST_PRICES', percentDelta, category });
  const adminRefillLowStock = (thresholdCases = 90, addCases = 100) =>
    runBulk({ action: 'REFILL_STOCK', thresholdCases, addCases });
  const adminBulkAdjustCreditLimits = (amountDelta: number) =>
    runBulk({ action: 'ADJUST_CREDIT_LIMITS', amountDelta });
  const adminFreezeOverdueRetailers = () => runBulk({ action: 'FREEZE_OVERDUE' });
  const adminBulkAdvanceOrders = (fromStatus: OrderStatus, toStatus: OrderStatus) =>
    runBulk({ action: 'ADVANCE_ORDERS', fromStatus, toStatus });
  const adminBroadcastNotice = async (title: string, message: string, audienceLabel: string) => {
    await runBulk({ action: 'BROADCAST', title, message, audienceLabel });
  };

  // Enterprise Super Admin Methods
  const createEmployee: AppContextType['createEmployee'] = async (payload) => {
    try {
      const resp = await apiFetch<{
        user: User;
        tempPassword?: string;
        resetToken?: string;
        resetUrl?: string;
        smtpConfigured?: boolean;
        bootstrap: BootstrapPayload;
      }>('/api/users', { method: 'POST', body: JSON.stringify(payload) });
      applyBootstrap(resp.bootstrap);
      return {
        success: true,
        user: resp.user,
        tempPassword: resp.tempPassword,
        resetToken: resp.resetToken,
        resetUrl: resp.resetUrl,
        smtpConfigured: resp.smtpConfigured,
      };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to create employee' };
    }
  };

  const updateUserLifecycle: AppContextType['updateUserLifecycle'] = async (userId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/users/${userId}/lifecycle`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Lifecycle action failed' };
    }
  };

  const resetEmployeePassword: AppContextType['resetEmployeePassword'] = async (userId, mode, tempPassword) => {
    try {
      const resp = await apiFetch<{
        mode: string;
        tempPassword?: string;
        loginId?: string;
        resetToken?: string;
        resetUrl?: string;
        expiresAt?: string;
        smtpConfigured?: boolean;
        bootstrap: BootstrapPayload;
      }>(`/api/users/${userId}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ mode, tempPassword }),
      });
      applyBootstrap(resp.bootstrap);
      return {
        success: true,
        tempPassword: resp.tempPassword,
        loginId: resp.loginId,
        resetToken: resp.resetToken,
        resetUrl: resp.resetUrl,
        expiresAt: resp.expiresAt,
        smtpConfigured: resp.smtpConfigured,
      };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Password reset failed' };
    }
  };

  const forceLogoutUser: AppContextType['forceLogoutUser'] = async (userId) => {
    try {
      const resp = await apiFetch<{ revokedCount: number; bootstrap: BootstrapPayload }>(
        `/api/users/${userId}/force-logout`,
        { method: 'POST' }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true, revokedCount: resp.revokedCount };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Force logout failed' };
    }
  };

  const revokeSession: AppContextType['revokeSession'] = async (sessionId) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/sessions/${sessionId}/revoke`, {
        method: 'POST',
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Revoke session failed' };
    }
  };

  const fetchSessions: AppContextType['fetchSessions'] = async () => {
    try {
      const resp = await apiFetch<{ sessions: ActiveSessionInfo[] }>('/api/sessions');
      setActiveSessions(resp.sessions || []);
      return resp.sessions || [];
    } catch {
      return [];
    }
  };

  const updateUserPermissions: AppContextType['updateUserPermissions'] = async (userId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/users/${userId}/permissions`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Permission update failed' };
    }
  };

  const copyUserPermissions: AppContextType['copyUserPermissions'] = async (sourceUserId, targetUserId, reason) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/permissions/copy', {
        method: 'POST',
        body: JSON.stringify({ sourceUserId, targetUserId, reason }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Copy permissions failed' };
    }
  };

  const previewUserPermissions: AppContextType['previewUserPermissions'] = async (userId) => {
    try {
      return await apiFetch<{ user: User; effectivePermissions: EffectivePermissionSummary }>(
        `/api/permissions/preview/${userId}`
      );
    } catch {
      return null;
    }
  };

  const searchGlobal: AppContextType['searchGlobal'] = async (query) => {
    try {
      if (!query.trim()) return [];
      const resp = await apiFetch<{ results: GlobalSearchResult[] }>(`/api/search?q=${encodeURIComponent(query.trim())}`);
      return resp.results || [];
    } catch {
      return [];
    }
  };

  const fetchMyHrSummary: AppContextType['fetchMyHrSummary'] = async (month) => {
    try {
      const qs = month ? `?month=${encodeURIComponent(month)}` : '';
      return await apiFetch<Record<string, unknown>>(`/api/hr/my-summary${qs}`);
    } catch {
      return null;
    }
  };

  const myCheckIn: AppContextType['myCheckIn'] = async (note) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/hr/my-checkin', {
        method: 'POST',
        body: JSON.stringify({ note }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Check-in failed' };
    }
  };

  const myCheckOut: AppContextType['myCheckOut'] = async () => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/hr/my-checkout', {
        method: 'POST',
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Check-out failed' };
    }
  };

  const requestSalaryAdvanceSelf: AppContextType['requestSalaryAdvanceSelf'] = async (amount, reason) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/hr/my-advance-request', {
        method: 'POST',
        body: JSON.stringify({ amount, reason }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Request failed' };
    }
  };

  const assignStaffWork: AppContextType['assignStaffWork'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/staff/work-assign', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Assign work failed' };
    }
  };

  const updateWorkAssignmentStatus: AppContextType['updateWorkAssignmentStatus'] = async (id, status) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/staff/work-assign/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update task' };
    }
  };

  const submitDeliveryDayClosing: AppContextType['submitDeliveryDayClosing'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/delivery/day-closing', {
        method: 'POST',
        body: JSON.stringify(payload || {}),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Day closing submission failed' };
    }
  };

  const verifyDeliveryDayClosing: AppContextType['verifyDeliveryDayClosing'] = async (id) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/delivery/day-closing/${id}/verify`, {
        method: 'POST',
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Verification failed' };
    }
  };

  const updateIntegrationSettings: AppContextType['updateIntegrationSettings'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/admin/integrations', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Save integration failed' };
    }
  };

  const downloadBusyExport: AppContextType['downloadBusyExport'] = async (format = 'csv') => {
    const token = getStoredToken();
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const resp = await fetch(`/api/biller/busy-export?format=${format}`, { headers, credentials: 'include' });
    if (!resp.ok) throw new Error('Export failed');
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = format === 'json' ? 'monika_busy_invoices.json' : 'monika_busy_invoices_export.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const grantTemporaryPermission: AppContextType['grantTemporaryPermission'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/permissions/temporary', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Grant temporary permission failed' };
    }
  };

  const revokeTemporaryPermission: AppContextType['revokeTemporaryPermission'] = async (grantId) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/permissions/temporary/${grantId}/revoke`, {
        method: 'POST',
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Revoke temporary permission failed' };
    }
  };

  const reassignWork: AppContextType['reassignWork'] = async (payload) => {
    try {
      const resp = await apiFetch<{ movedCount: number; bootstrap: BootstrapPayload }>('/api/admin/reassign-work', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true, movedCount: resp.movedCount };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Work reassignment failed' };
    }
  };

  const adminEditOrderFull: AppContextType['adminEditOrderFull'] = async (orderId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/admin/orders/${orderId}/edit-full`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Order edit failed' };
    }
  };

  const createCreditDebitNote: AppContextType['createCreditDebitNote'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/admin/credit-debit-notes', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Note creation failed' };
    }
  };

  const updateCreditDebitNote: AppContextType['updateCreditDebitNote'] = async (noteId, status) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/admin/credit-debit-notes/${noteId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Note update failed' };
    }
  };

  const fetchFinancialReconciliation: AppContextType['fetchFinancialReconciliation'] = async () => {
    try {
      return await apiFetch<FinancialReconciliationReport>('/api/admin/financial-reconciliation');
    } catch {
      return null;
    }
  };

  const setRetailerRestriction: AppContextType['setRetailerRestriction'] = async (retailerId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/retailers/${retailerId}/restriction`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Restriction update failed' };
    }
  };

  const handleCentralApproval: AppContextType['handleCentralApproval'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/approvals/action', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Approval action failed' };
    }
  };

  const updateSystemAlert: AppContextType['updateSystemAlert'] = async (alertId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/alerts/${alertId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Alert update failed' };
    }
  };

  const submitLeaveRequest: AppContextType['submitLeaveRequest'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/hr/leaves', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Leave request failed' };
    }
  };

  const resolveLeaveRequest: AppContextType['resolveLeaveRequest'] = async (leaveId, action, reviewNote, extra) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/hr/leaves/${leaveId}`, {
        method: 'PATCH',
        body: JSON.stringify({ action, reviewNote, ...(extra || {}) }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Leave resolution failed' };
    }
  };

  const saveCompanyHoliday: AppContextType['saveCompanyHoliday'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/hr/holidays', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Save holiday failed' };
    }
  };

  const deleteCompanyHoliday: AppContextType['deleteCompanyHoliday'] = async (id) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/hr/holidays/${id}`, {
        method: 'DELETE',
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Delete holiday failed' };
    }
  };

  const updateAttendancePolicy: AppContextType['updateAttendancePolicy'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/hr/policies', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Update policy failed' };
    }
  };

  const createSalaryAdvance: AppContextType['createSalaryAdvance'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/hr/advances', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Create advance failed' };
    }
  };

  const updateSalaryAdvance: AppContextType['updateSalaryAdvance'] = async (id, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/hr/advances/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Update advance failed' };
    }
  };

  const previewMonthlyPayroll: AppContextType['previewMonthlyPayroll'] = async (month, userIds) => {
    try {
      const resp = await apiFetch<{ records: PayrollRecord[] }>('/api/hr/payroll/preview', {
        method: 'POST',
        body: JSON.stringify({ month, userIds }),
      });
      return resp.records || [];
    } catch {
      return [];
    }
  };

  const generateMonthlyPayroll: AppContextType['generateMonthlyPayroll'] = async (month, userIds) => {
    try {
      const resp = await apiFetch<{ createdCount: number; skippedLockedCount: number; bootstrap: BootstrapPayload }>('/api/hr/payroll/generate', {
        method: 'POST',
        body: JSON.stringify({ month, userIds }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true, createdCount: resp.createdCount, skippedLockedCount: resp.skippedLockedCount };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Payroll generation failed' };
    }
  };

  const payrollRecordAction: AppContextType['payrollRecordAction'] = async (payrollId, action, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/hr/payroll/${payrollId}/action`, {
        method: 'POST',
        body: JSON.stringify({ action, ...(payload || {}) }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Payroll action failed' };
    }
  };

  const createTargetedAnnouncement: AppContextType['createTargetedAnnouncement'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/announcements', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Announcement creation failed' };
    }
  };

  const saveCmsDraft: AppContextType['saveCmsDraft'] = async (draft) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/cms/draft', {
        method: 'PUT',
        body: JSON.stringify(draft),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Save CMS draft failed' };
    }
  };

  const publishCms: AppContextType['publishCms'] = async (draft, note) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/cms/publish', {
        method: 'POST',
        body: JSON.stringify(draft ? { draft, note } : { note }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'CMS publish failed' };
    }
  };

  const restoreCmsVersion: AppContextType['restoreCmsVersion'] = async (versionId) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/cms/restore', {
        method: 'POST',
        body: JSON.stringify({ versionId }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'CMS version restore failed' };
    }
  };

  const updateCustomerEnquiry: AppContextType['updateCustomerEnquiry'] = async (id, updates) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/enquiries/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Enquiry update failed' };
    }
  };

  const updateThemeSettings: AppContextType['updateThemeSettings'] = async (settings) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/settings/theme', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Theme update failed' };
    }
  };

  const createWarehouse: AppContextType['createWarehouse'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/warehouses', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Create warehouse failed' };
    }
  };

  const updateWarehouse: AppContextType['updateWarehouse'] = async (id, updates) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/warehouses/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Update warehouse failed' };
    }
  };

  const createStockTransfer: AppContextType['createStockTransfer'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/warehouse-transfers', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Stock transfer failed' };
    }
  };

  const createBranch: AppContextType['createBranch'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/branches', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Create branch failed' };
    }
  };

  const updateBranch: AppContextType['updateBranch'] = async (id, updates) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/branches/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Update branch failed' };
    }
  };

  const toggleManufacturing: AppContextType['toggleManufacturing'] = async (enabled) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/admin/manufacturing-toggle', {
        method: 'POST',
        body: JSON.stringify({ enabled }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Manufacturing toggle failed' };
    }
  };

  const updateSecurityPolicy: AppContextType['updateSecurityPolicy'] = async (policy) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/admin/security-settings', {
        method: 'PUT',
        body: JSON.stringify(policy),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Security policy update failed' };
    }
  };

  const createDbBackup: AppContextType['createDbBackup'] = async (note) => {
    try {
      const resp = await apiFetch<{ backup: DatabaseBackupRecord; dbHealth: DbHealthStats; bootstrap: BootstrapPayload }>(
        '/api/admin/backups',
        { method: 'POST', body: JSON.stringify({ note }) }
      );
      applyBootstrap(resp.bootstrap);
      if (resp.dbHealth) setDbHealth(resp.dbHealth);
      return { success: true, backup: resp.backup };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Backup creation failed' };
    }
  };

  const restoreDbBackup: AppContextType['restoreDbBackup'] = async (backupId, confirmPhrase) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/admin/backups/${backupId}/restore`, {
        method: 'POST',
        body: JSON.stringify({ confirmPhrase }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Restore failed' };
    }
  };

  const fetchDbHealth: AppContextType['fetchDbHealth'] = async () => {
    try {
      const resp = await apiFetch<{ dbHealth: DbHealthStats; sessions: ActiveSessionInfo[] }>('/api/admin/db-health');
      setDbHealth(resp.dbHealth);
      setActiveSessions(resp.sessions || []);
      return resp;
    } catch {
      return null;
    }
  };

  const createSmartNotification: AppContextType['createSmartNotification'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/smart-notifications', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to create notification' };
    }
  };

  const updateSmartNotification: AppContextType['updateSmartNotification'] = async (id, updates) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/smart-notifications/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Update failed' };
    }
  };

  const deleteSmartNotification: AppContextType['deleteSmartNotification'] = async (id) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/smart-notifications/${id}`, {
        method: 'DELETE',
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Delete failed' };
    }
  };

  const markSmartNotificationRead: AppContextType['markSmartNotificationRead'] = async (id, dismissed) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/smart-notifications/${id}/read`, {
        method: 'POST',
        body: JSON.stringify({ dismissed: Boolean(dismissed) }),
      });
      applyBootstrap(resp.bootstrap);
    } catch {
      // ignore non-blocking read errors
    }
  };

  const trackSmartNotificationAction: AppContextType['trackSmartNotificationAction'] = async (
    id,
    actionType,
    ctaTargetType,
    ctaTargetValue
  ) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/smart-notifications/${id}/action`, {
        method: 'POST',
        body: JSON.stringify({ actionType, ctaTargetType, ctaTargetValue }),
      });
      applyBootstrap(resp.bootstrap);
    } catch {
      // ignore
    }
  };

  const createShopkeeperRestriction: AppContextType['createShopkeeperRestriction'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/rights-restrictions', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to disable right' };
    }
  };

  const reenableShopkeeperRestriction: AppContextType['reenableShopkeeperRestriction'] = async (id, reason) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/rights-restrictions/${id}/reenable`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to re-enable right' };
    }
  };

  const createTermsVersion: AppContextType['createTermsVersion'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/terms-versions', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to save terms' };
    }
  };

  const updateTermsVersion: AppContextType['updateTermsVersion'] = async (id, updates) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/terms-versions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update terms' };
    }
  };

  const publishTermsVersion: AppContextType['publishTermsVersion'] = async (id, requireAcceptanceBeforeOrder) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/terms-versions/${id}/publish`, {
        method: 'POST',
        body: JSON.stringify({ requireAcceptanceBeforeOrder }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to publish terms' };
    }
  };

  const acceptTermsVersion: AppContextType['acceptTermsVersion'] = async (termsVersionId) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/terms/accept', {
        method: 'POST',
        body: JSON.stringify({ termsVersionId }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to accept terms' };
    }
  };

  const updateContactSettings: AppContextType['updateContactSettings'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/contact-settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update contacts' };
    }
  };

  const updateCompanyDisplaySettings: AppContextType['updateCompanyDisplaySettings'] = async (companies) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/company-display-settings', {
        method: 'PUT',
        body: JSON.stringify({ companies }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update companies' };
    }
  };

  const recordProductView: AppContextType['recordProductView'] = async (productId, retailerId) => {
    try {
      await apiFetch(`/api/products/${productId}/view`, {
        method: 'POST',
        body: JSON.stringify({ retailerId }),
      });
      setProductViews((prev) => [
        {
          id: `pv-local-${Date.now()}`,
          userId: currentUser.id,
          retailerId,
          productId,
          viewedAt: new Date().toISOString(),
        },
        ...prev.filter((v) => v.productId !== productId),
      ]);
    } catch {
      // non-blocking
    }
  };

  const fetchReorderSuggestions: AppContextType['fetchReorderSuggestions'] = async (retailerId) => {
    try {
      const resp = await apiFetch<{ suggestions: ReorderSuggestionItem[] }>(`/api/reorder-suggestions/${retailerId}`);
      return resp.suggestions || [];
    } catch {
      return [];
    }
  };

  const fetchInactiveShops: AppContextType['fetchInactiveShops'] = async (days = 30) => {
    try {
      const resp = await apiFetch<{ thresholdDays: number; shops: InactiveShopAlertSummary[] }>(
        `/api/admin/inactive-shops?days=${days}`
      );
      return resp;
    } catch {
      return { thresholdDays: days, shops: [] };
    }
  };

  const assignFollowUpTask: AppContextType['assignFollowUpTask'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/follow-up-tasks', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to assign follow-up' };
    }
  };

  const updateFollowUpTask: AppContextType['updateFollowUpTask'] = async (id, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/follow-up-tasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update task' };
    }
  };

  const generateDeliveryOtp: AppContextType['generateDeliveryOtp'] = async (orderId, opts) => {
    try {
      const resp = await apiFetch<{
        channel?: string;
        expiresAt?: string;
        cooldownSeconds?: number;
        maskedPhone?: string;
        bootstrap: BootstrapPayload;
      }>(`/api/orders/${orderId}/delivery-otp`, {
        method: 'POST',
        body: JSON.stringify(opts || {}),
      });
      applyBootstrap(resp.bootstrap);
      return {
        success: true,
        channel: resp.channel,
        expiresAt: resp.expiresAt,
        cooldownSeconds: resp.cooldownSeconds,
        maskedPhone: resp.maskedPhone,
      };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to generate OTP' };
    }
  };

  const submitOrderModificationRequest: AppContextType['submitOrderModificationRequest'] = async (orderId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${orderId}/modification-request`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Modification request failed' };
    }
  };

  const resolveOrderModificationRequest: AppContextType['resolveOrderModificationRequest'] = async (
    id,
    action,
    reviewNote
  ) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/order-modifications/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ action, reviewNote }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Resolve failed' };
    }
  };

  const createSubstitutionRequest: AppContextType['createSubstitutionRequest'] = async (payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/substitution-requests', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Substitution request failed' };
    }
  };

  const respondSubstitutionRequest: AppContextType['respondSubstitutionRequest'] = async (id, consent, note) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/substitution-requests/${id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ consent, note }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Response failed' };
    }
  };

  const bulkUpdateProductImages: AppContextType['bulkUpdateProductImages'] = async (updates) => {
    try {
      const resp = await apiFetch<{ updatedCount?: number; bootstrap: BootstrapPayload }>('/api/products/bulk-images', {
        method: 'POST',
        body: JSON.stringify({ updates }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true, updatedCount: resp.updatedCount };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Bulk image update failed' };
    }
  };

  const updateBillerWorkPermissions: AppContextType['updateBillerWorkPermissions'] = async (userId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/admin/biller-permissions/${userId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Permission update failed' };
    }
  };

  const submitSelfPacking: AppContextType['submitSelfPacking'] = async (orderId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${orderId}/self-pack`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Self-packing submission failed' };
    }
  };

  const assignDeliveryOrder: AppContextType['assignDeliveryOrder'] = async (orderId, payload) => {
    try {
      const resp = await apiFetch<{ overloadWarning?: number; bootstrap: BootstrapPayload }>(
        `/api/orders/${orderId}/assign-delivery`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true, overloadWarning: resp.overloadWarning };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Delivery assignment failed' };
    }
  };

  const bulkAssignDeliveryOrders: AppContextType['bulkAssignDeliveryOrders'] = async (payload) => {
    try {
      const resp = await apiFetch<{ assignedCount?: number; skipped?: string[]; bootstrap: BootstrapPayload }>(
        '/api/orders/bulk-assign-delivery',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      applyBootstrap(resp.bootstrap);
      return { success: true, assignedCount: resp.assignedCount, skipped: resp.skipped };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Bulk assignment failed' };
    }
  };

  const resolveDeliveryReschedule: AppContextType['resolveDeliveryReschedule'] = async (
    orderId,
    action,
    reviewNote,
    approvedDate
  ) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${orderId}/delivery-reschedule/resolve`, {
        method: 'POST',
        body: JSON.stringify({ action, reviewNote, approvedDate }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Reschedule resolution failed' };
    }
  };

  const updateDeliveryControl: AppContextType['updateDeliveryControl'] = async (orderId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${orderId}/delivery-control`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Delivery control failed' };
    }
  };

  const updateRetailerCreditSettings: AppContextType['updateRetailerCreditSettings'] = async (retailerId, payload) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/retailers/${retailerId}/credit-settings`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Credit settings update failed' };
    }
  };

  const updateBusyOutstanding: AppContextType['updateBusyOutstanding'] = async (
    retailerId,
    busyOutstandingAmount,
    note
  ) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/retailers/${retailerId}/busy-outstanding`, {
        method: 'POST',
        body: JSON.stringify({ busyOutstandingAmount, note }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'BUSY outstanding sync failed' };
    }
  };

  const resolveCreditApproval: AppContextType['resolveCreditApproval'] = async (id, action, reviewNote) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/credit-approvals/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ action, reviewNote }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Credit approval failed' };
    }
  };

  const reconcileDeliveryCollection: AppContextType['reconcileDeliveryCollection'] = async (id, busyVoucherRef) => {
    try {
      const resp = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/delivery/collections/${id}/reconcile`, {
        method: 'POST',
        body: JSON.stringify({ busyVoucherRef }),
      });
      applyBootstrap(resp.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Reconciliation failed' };
    }
  };

  const updateProductVisibility: AppContextType['updateProductVisibility'] = async (payload) => {
    try {
      const data = await apiFetch<{ settings: ProductVisibilitySettings; bootstrap: BootstrapPayload }>(
        '/api/admin/product-visibility',
        { method: 'PUT', body: JSON.stringify(payload) }
      );
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      else setProductVisibilitySettings(data.settings);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update product visibility' };
    }
  };

  const previewProductVisibility: AppContextType['previewProductVisibility'] = async (role) => {
    try {
      return await apiFetch<{
        roleKey: VisibilityRoleKey;
        defaultFlags: VisibilityRoleFlags;
        flagsByProduct: Record<string, VisibilityRoleFlags>;
        products: Product[];
      }>(`/api/admin/product-visibility/preview?role=${encodeURIComponent(role)}`);
    } catch {
      return null;
    }
  };

  const submitSalesmanCollection: AppContextType['submitSalesmanCollection'] = async (payload) => {
    try {
      const data = await apiFetch<{ entry: SalesmanCollectionEntry; payment?: PaymentCollection; bootstrap: BootstrapPayload }>(
        '/api/salesman/collections',
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, entry: data.entry, payment: data.payment };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to submit salesman collection' };
    }
  };

  const submitDeliveryCollection: AppContextType['submitDeliveryCollection'] = async (payload) => {
    try {
      const data = await apiFetch<{ entry: DeliveryCollectionEntry; bootstrap: BootstrapPayload }>(
        '/api/delivery/collections',
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, entry: data.entry };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to submit delivery collection' };
    }
  };

  const verifyCollectionEntry: AppContextType['verifyCollectionEntry'] = async (sourceType, id, action, note) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/collections/${sourceType}/${encodeURIComponent(id)}/verify`,
        { method: 'POST', body: JSON.stringify({ action, note }) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to verify collection' };
    }
  };

  const reverseCollectionEntry: AppContextType['reverseCollectionEntry'] = async (sourceType, id, reason) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/collections/${sourceType}/${encodeURIComponent(id)}/reverse`,
        { method: 'POST', body: JSON.stringify({ reason }) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to reverse collection' };
    }
  };

  const requestCollectionCorrection: AppContextType['requestCollectionCorrection'] = async (
    sourceType,
    id,
    payload
  ) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/collections/${sourceType}/${encodeURIComponent(id)}/correction-request`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to request correction' };
    }
  };

  const resolveCollectionCorrection: AppContextType['resolveCollectionCorrection'] = async (
    id,
    action,
    reviewNote
  ) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/collection-corrections/${encodeURIComponent(id)}/resolve`,
        { method: 'POST', body: JSON.stringify({ action, reviewNote }) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to resolve correction' };
    }
  };

  const allocatePaymentToInvoices: AppContextType['allocatePaymentToInvoices'] = async (
    sourceType,
    id,
    allocations
  ) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/collections/${sourceType}/${encodeURIComponent(id)}/allocate`,
        { method: 'POST', body: JSON.stringify({ allocations }) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to allocate payment' };
    }
  };

  const submitCashHandover: AppContextType['submitCashHandover'] = async (payload) => {
    try {
      const data = await apiFetch<{ handover: CashHandoverRecord; bootstrap: BootstrapPayload }>(
        '/api/cash-handovers',
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, handover: data.handover };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to submit cash handover' };
    }
  };

  const verifyCashHandover: AppContextType['verifyCashHandover'] = async (id, payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/cash-handovers/${encodeURIComponent(id)}/verify`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to verify cash handover' };
    }
  };

  const reconcileCollectionInBusy: AppContextType['reconcileCollectionInBusy'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        '/api/busy-reconciliation',
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to reconcile in BUSY' };
    }
  };

  const toggleEmployeeCollectionPermission: AppContextType['toggleEmployeeCollectionPermission'] = async (
    userId,
    enabled
  ) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/admin/employees/${encodeURIComponent(userId)}/collection-permission`,
        { method: 'PATCH', body: JSON.stringify({ enabled }) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to toggle permission' };
    }
  };

  const verifyOrderPacking: AppContextType['verifyOrderPacking'] = async (orderId, decision, remarks) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${encodeURIComponent(orderId)}/self-pack/verify`, {
        method: 'POST',
        body: JSON.stringify({ decision, remarks }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to verify packing' };
    }
  };

  const reopenOrderPacking: AppContextType['reopenOrderPacking'] = async (orderId, reason) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${encodeURIComponent(orderId)}/packing-reopen`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to reopen packing' };
    }
  };

  const editLockedOrder: AppContextType['editLockedOrder'] = async (orderId, payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${encodeURIComponent(orderId)}/edit`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update order' };
    }
  };

  const adminUnlockOrder: AppContextType['adminUnlockOrder'] = async (orderId, reason, invoiceImpact) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${encodeURIComponent(orderId)}/admin-unlock`, {
        method: 'POST',
        body: JSON.stringify({ reason, invoiceImpact }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to unlock order' };
    }
  };

  const createVillage: AppContextType['createVillage'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/villages', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to add village' };
    }
  };

  const updateVillage: AppContextType['updateVillage'] = async (villageId, updates) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/villages/${encodeURIComponent(villageId)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update village' };
    }
  };

  const deactivateVillage: AppContextType['deactivateVillage'] = async (villageId) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/villages/${encodeURIComponent(villageId)}`, {
        method: 'DELETE',
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to deactivate village' };
    }
  };

  const assignVillage: AppContextType['assignVillage'] = async (villageId, payload) => {
    try {
      const resp = await fetch(`/api/villages/${encodeURIComponent(villageId)}/assign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(getStoredToken() ? { Authorization: `Bearer ${getStoredToken()}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return {
          success: false,
          error: data.error || 'Failed to assign village',
          duplicateConflict: Boolean(data.duplicateConflict),
          existingSalesmanName: data.existingSalesmanName,
        };
      }
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to assign village' };
    }
  };

  const assignVillageShops: AppContextType['assignVillageShops'] = async (villageId, shopIds, confirmOverride) => {
    try {
      const resp = await fetch(`/api/villages/${encodeURIComponent(villageId)}/shops`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(getStoredToken() ? { Authorization: `Bearer ${getStoredToken()}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({ shopIds, confirmOverride }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return {
          success: false,
          error: data.error || 'Failed to link shops',
          duplicateConflict: Boolean(data.duplicateConflict),
        };
      }
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to link shops' };
    }
  };

  const fetchSalesmanMarketPlan: AppContextType['fetchSalesmanMarketPlan'] = async (salesmanId, date) => {
    try {
      const qs = new URLSearchParams();
      if (salesmanId) qs.set('salesmanId', salesmanId);
      if (date) qs.set('date', date);
      return await apiFetch<Record<string, unknown>>(`/api/salesman/market-plan?${qs.toString()}`);
    } catch {
      return null;
    }
  };

  const fetchAllSalesmanMarketPlans: AppContextType['fetchAllSalesmanMarketPlans'] = async (date) => {
    try {
      const qs = date ? `?date=${encodeURIComponent(date)}` : '';
      return await apiFetch<{ date: string; plans: Array<Record<string, unknown>> }>(`/api/admin/salesman-market-plans${qs}`);
    } catch {
      return null;
    }
  };

  const submitEmployeeCollectionClosing: AppContextType['submitEmployeeCollectionClosing'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/collection-closings', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to submit collection closing' };
    }
  };

  const verifyEmployeeCollectionClosing: AppContextType['verifyEmployeeCollectionClosing'] = async (closingId, payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/collection-closings/${encodeURIComponent(closingId)}/verify`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to verify closing' };
    }
  };

  const reopenEmployeeCollectionClosing: AppContextType['reopenEmployeeCollectionClosing'] = async (closingId, reason) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/collection-closings/${encodeURIComponent(closingId)}/reopen`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to reopen closing' };
    }
  };

  const resolveDeliveryDiscrepancy: AppContextType['resolveDeliveryDiscrepancy'] = async (id, payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/delivery-discrepancies/${encodeURIComponent(id)}/resolve`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to resolve discrepancy' };
    }
  };

  const createCreditAgreement: AppContextType['createCreditAgreement'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/credit-agreements', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to create credit agreement' };
    }
  };

  const acknowledgeCreditAgreement: AppContextType['acknowledgeCreditAgreement'] = async (agreementId, payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/credit-agreements/${encodeURIComponent(agreementId)}/acknowledge`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to acknowledge credit agreement' };
    }
  };

  const createPaymentReminder: AppContextType['createPaymentReminder'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/payment-reminders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to create reminder' };
    }
  };

  const resolvePaymentReminder: AppContextType['resolvePaymentReminder'] = async (id, resolutionNotes) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/payment-reminders/${encodeURIComponent(id)}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ resolutionNotes }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to resolve reminder' };
    }
  };

  const fetchRetailerCreditFile: AppContextType['fetchRetailerCreditFile'] = async (retailerId) => {
    try {
      return await apiFetch<Record<string, unknown>>(`/api/retailers/${encodeURIComponent(retailerId)}/credit-file`);
    } catch {
      return null;
    }
  };

  const updateCmsPolicy: AppContextType['updateCmsPolicy'] = async (key, payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/cms-policies/${encodeURIComponent(key)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update policy' };
    }
  };

  const restoreCmsPolicyVersion: AppContextType['restoreCmsPolicyVersion'] = async (
    key,
    versionId,
    reason
  ) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/cms-policies/${encodeURIComponent(key)}/restore`,
        {
          method: 'POST',
          body: JSON.stringify({ versionId, reason }),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to restore policy version',
      };
    }
  };

  const toggleEmployeeStockPermission: AppContextType['toggleEmployeeStockPermission'] = async (userId, enabled) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/admin/employees/${encodeURIComponent(userId)}/stock-permission`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update stock permission' };
    }
  };

  const fetchMasterReports: AppContextType['fetchMasterReports'] = async (filters) => {
    try {
      const qs = new URLSearchParams();
      if (filters?.fromDate) qs.set('fromDate', filters.fromDate);
      if (filters?.toDate) qs.set('toDate', filters.toDate);
      if (filters?.employeeId) qs.set('employeeId', filters.employeeId);
      if (filters?.village) qs.set('village', filters.village);
      if (filters?.retailerId) qs.set('retailerId', filters.retailerId);
      if (filters?.status) qs.set('status', filters.status);
      return await apiFetch<Record<string, unknown>>(`/api/admin/master-reports?${qs.toString()}`);
    } catch {
      return null;
    }
  };

  const calculateAppliedSchemes: AppContextType['calculateAppliedSchemes'] = (
    items,
    retailerCategory
  ) => {
    const schemeDiscounts = 0;
    const freeItems: { productId: string; name: string; quantity: number }[] = [];
    const eligibleGifts: string[] = [];

    schemes.forEach((scheme) => {
      if (!scheme.isActive) return;
      if (
        scheme.eligibleCategories.length > 0 &&
        !scheme.eligibleCategories.includes(retailerCategory as Retailer['category'])
      ) {
        return;
      }

      if ((scheme.type === 'BUY_X_GET_Y' || scheme.type === 'BUY_ONE_GET_ONE') && scheme.productIds) {
        const buyQty = scheme.type === 'BUY_ONE_GET_ONE' ? 1 : scheme.buyQty || 1;
        const freeQty = scheme.type === 'BUY_ONE_GET_ONE' ? 1 : scheme.freeQty || 1;
        items.forEach((item) => {
          if (scheme.productIds?.includes(item.productId)) {
            const q = scheme.qtyBasis === 'CARTON' ? item.cartons || 0 : item.quantity;
            if (q >= buyQty) {
              const totalFree = Math.floor(q / buyQty) * freeQty;
              const fp = products.find((pr) => pr.id === (scheme.freeProductId || item.productId));
              freeItems.push({
                productId: fp?.id || item.productId,
                name: scheme.freeProductName || fp?.name || 'Free Product',
                quantity: totalFree,
              });
            }
          }
        });
      } else if (scheme.type === 'TARGET_GIFT' && scheme.productIds && scheme.targetCases) {
        items.forEach((item) => {
          if (scheme.productIds?.includes(item.productId)) {
            const p = products.find((pr) => pr.id === item.productId);
            const cases = item.cartons || Math.floor(item.quantity / (p?.casePack || 1));
            if (cases >= scheme.targetCases! && scheme.targetGiftName) {
              eligibleGifts.push(scheme.targetGiftName);
            }
          }
        });
      }
    });

    return { schemeDiscounts, freeItems, eligibleGifts };
  };

  // ============================================================================
  // Design Manager Portal, Scheme Templates & Shopkeeper Profile Update Workflow
  // ============================================================================
  const updateDesignPermissions: AppContextType['updateDesignPermissions'] = async (userId, permissions) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/admin/users/${encodeURIComponent(userId)}/design-permissions`,
        {
          method: 'PUT',
          body: JSON.stringify({ designPermissions: permissions }),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update design permissions' };
    }
  };

  const saveWebsiteStudio: AppContextType['saveWebsiteStudio'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/design/website-studio', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to save website studio' };
    }
  };

  const reviewWebsiteBanner: AppContextType['reviewWebsiteBanner'] = async (bannerId, action, reviewNote) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/design/banners/${encodeURIComponent(bannerId)}/review`,
        {
          method: 'POST',
          body: JSON.stringify({ action, reviewNote }),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to review website banner' };
    }
  };

  const createSchemeTemplate: AppContextType['createSchemeTemplate'] = async (payload) => {
    try {
      const data = await apiFetch<{ schemeTemplate: SchemeTemplateRecord; bootstrap: BootstrapPayload }>(
        '/api/design/scheme-templates',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, schemeTemplate: data.schemeTemplate };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to create scheme template' };
    }
  };

  const updateSchemeTemplate: AppContextType['updateSchemeTemplate'] = async (id, updates) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/design/scheme-templates/${encodeURIComponent(id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(updates),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update scheme template' };
    }
  };

  const submitSchemeTemplate: AppContextType['submitSchemeTemplate'] = async (id) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/design/scheme-templates/${encodeURIComponent(id)}/submit`,
        { method: 'POST' }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to submit scheme template' };
    }
  };

  const reviewSchemeTemplate: AppContextType['reviewSchemeTemplate'] = async (id, payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/design/scheme-templates/${encodeURIComponent(id)}/review`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to review scheme template' };
    }
  };

  const trackSchemeEvent: AppContextType['trackSchemeEvent'] = async (id, event) => {
    try {
      const res = await apiFetch<{ seenCount?: number; readCount?: number; clickCount?: number }>(
        `/api/design/scheme-templates/${encodeURIComponent(id)}/track`,
        {
          method: 'POST',
          body: JSON.stringify({ event }),
        }
      );
      setSchemeTemplates((prev) =>
        prev.map((st) =>
          st.id === id
            ? {
                ...st,
                seenCount: res.seenCount ?? st.seenCount,
                readCount: res.readCount ?? st.readCount,
                clickCount: res.clickCount ?? st.clickCount,
              }
            : st
        )
      );
    } catch {
      // Non-blocking analytics ping
    }
  };

  const submitProfileUpdateRequest: AppContextType['submitProfileUpdateRequest'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/design/shopkeeper-profile-requests', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to submit profile update request' };
    }
  };

  const reviewProfileUpdateRequest: AppContextType['reviewProfileUpdateRequest'] = async (id, action, reviewNote) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/design/shopkeeper-profile-requests/${encodeURIComponent(id)}/review`,
        {
          method: 'POST',
          body: JSON.stringify({ action, reviewNote }),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to review profile update request' };
    }
  };

  const savePromoContent: AppContextType['savePromoContent'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/design/promo-notifications', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to save promotional content' };
    }
  };

  const reviewPromoContent: AppContextType['reviewPromoContent'] = async (id, action, reviewNote) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/design/promo-notifications/${encodeURIComponent(id)}/review-publish`,
        {
          method: 'POST',
          body: JSON.stringify({ action, reviewNote }),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to review promotional notice' };
    }
  };

  // Enterprise Control Centre, Media, Banking & UPI, Catalogue PDFs, Photo Split Entry & Central Approvals
  const uploadMediaFile: AppContextType['uploadMediaFile'] = async (dataUrl, filename, category) => {
    try {
      const data = await apiFetch<{ id: string; url: string }>('/api/media/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl, filename, category }),
      });
      return { success: true, id: data.id, url: data.url };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to upload image' };
    }
  };

  const duplicateProduct: AppContextType['duplicateProduct'] = async (productId) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/products/${encodeURIComponent(productId)}/duplicate`, {
        method: 'POST',
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to duplicate product' };
    }
  };

  const archiveProduct: AppContextType['archiveProduct'] = async (productId, archived = true, activate = false) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/products/${encodeURIComponent(productId)}/archive`, {
        method: 'POST',
        body: JSON.stringify({ archived, activate }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to archive product' };
    }
  };

  const bulkImportProducts: AppContextType['bulkImportProducts'] = async (items, opts) => {
    try {
      const data = await apiFetch<{
        created: number;
        updated: number;
        skipped?: number;
        failed?: number;
        errors?: Array<{ row: number; identifier?: string; error: string }>;
        bootstrap: BootstrapPayload;
      }>('/api/products/bulk-import', {
        method: 'POST',
        body: JSON.stringify({ products: items, filename: opts?.filename, updateExisting: opts?.updateExisting }),
      });
      applyBootstrap(data.bootstrap);
      return {
        success: true,
        created: data.created,
        updated: data.updated,
        skipped: data.skipped || 0,
        failed: data.failed || 0,
        errors: data.errors || [],
      };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Bulk import failed' };
    }
  };

  const bulkToggleProductStatus: AppContextType['bulkToggleProductStatus'] = async (productIds, isActive) => {
    try {
      const data = await apiFetch<{ count: number; bootstrap: BootstrapPayload }>('/api/products/bulk-status', {
        method: 'POST',
        body: JSON.stringify({ productIds, isActive }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true, count: data.count };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Bulk status update failed' };
    }
  };

  const createProductCategory: AppContextType['createProductCategory'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to create category' };
    }
  };

  const updateProductCategory: AppContextType['updateProductCategory'] = async (id, updates) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update category' };
    }
  };

  const deleteProductCategory: AppContextType['deleteProductCategory'] = async (id) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to delete category' };
    }
  };

  const createBrand: AppContextType['createBrand'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/admin/brands', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to create brand' };
    }
  };

  const updateBrand: AppContextType['updateBrand'] = async (id, updates) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/admin/brands/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update brand' };
    }
  };

  const deleteBrand: AppContextType['deleteBrand'] = async (id) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/admin/brands/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to delete brand' };
    }
  };

  const createBankAccount: AppContextType['createBankAccount'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/admin/banking/accounts', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to add bank account' };
    }
  };

  const updateBankAccount: AppContextType['updateBankAccount'] = async (id, updates) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/admin/banking/accounts/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update bank account' };
    }
  };

  const deleteBankAccount: AppContextType['deleteBankAccount'] = async (id) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/admin/banking/accounts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to delete bank account' };
    }
  };

  const createUpiAccount: AppContextType['createUpiAccount'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/admin/banking/upi', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to add UPI ID' };
    }
  };

  const updateUpiAccount: AppContextType['updateUpiAccount'] = async (id, updates) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/admin/banking/upi/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update UPI ID' };
    }
  };

  const deleteUpiAccount: AppContextType['deleteUpiAccount'] = async (id) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/admin/banking/upi/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to delete UPI ID' };
    }
  };

  const fetchRetailerPaymentMethods: AppContextType['fetchRetailerPaymentMethods'] = async () => {
    try {
      return await apiFetch('/api/retailer/payment-methods');
    } catch {
      return null;
    }
  };

  const fetchRetailerDueInvoices: AppContextType['fetchRetailerDueInvoices'] = async (retailerId) => {
    try {
      const qs = retailerId ? `?retailerId=${encodeURIComponent(retailerId)}` : '';
      return await apiFetch(`/api/retailer/due-invoices${qs}`);
    } catch {
      return null;
    }
  };

  const verifyPaymentAction: AppContextType['verifyPaymentAction'] = async (paymentId, action, remarks, allocatedInvoices) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/payments/${encodeURIComponent(paymentId)}/verify-action`, {
        method: 'POST',
        body: JSON.stringify({ action, remarks, allocatedInvoices }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Payment verification action failed' };
    }
  };

  const createCataloguePdf: AppContextType['createCataloguePdf'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/catalogues', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to upload catalogue PDF' };
    }
  };

  const updateCataloguePdf: AppContextType['updateCataloguePdf'] = async (id, updates) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/catalogues/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update catalogue PDF' };
    }
  };

  const reviewCataloguePdf: AppContextType['reviewCataloguePdf'] = async (id, action, note) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/catalogues/${encodeURIComponent(id)}/review`, {
        method: 'POST',
        body: JSON.stringify({ action, note }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to review catalogue PDF' };
    }
  };

  const deleteCataloguePdf: AppContextType['deleteCataloguePdf'] = async (id) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/catalogues/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to delete catalogue PDF' };
    }
  };

  const savePhotoOrderItems: AppContextType['savePhotoOrderItems'] = async (orderId, payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${encodeURIComponent(orderId)}/photo-items`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to save photo order items' };
    }
  };

  const createCentralApproval: AppContextType['createCentralApproval'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/approvals/central', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to submit approval request' };
    }
  };

  const actOnCentralApproval: AppContextType['actOnCentralApproval'] = async (id, payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/approvals/central/${encodeURIComponent(id)}/action`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to process approval action' };
    }
  };

  const updateApprovalRules: AppContextType['updateApprovalRules'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/admin/approval-rules', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update approval rules' };
    }
  };

  const createArea: AppContextType['createArea'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/areas', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to create area' };
    }
  };

  const updateArea: AppContextType['updateArea'] = async (id, updates) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/areas/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update area' };
    }
  };

  const toggleAreaStatus: AppContextType['toggleAreaStatus'] = async (id, isActive) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/areas/${encodeURIComponent(id)}/status`, {
        method: 'POST',
        body: JSON.stringify({ isActive }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update area status' };
    }
  };

  const createSalesmanAreaAssignment: AppContextType['createSalesmanAreaAssignment'] = async (payload) => {
    try {
      const token = getStoredToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const resp = await fetch('/api/salesman-assignments', {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return {
          success: false,
          error: data.error || `Request failed (${resp.status})`,
          duplicateConflict: Boolean(data.duplicateConflict),
        };
      }
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to save territory assignment' };
    }
  };

  const actionSalesmanAreaAssignment: AppContextType['actionSalesmanAreaAssignment'] = async (id, payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/salesman-assignments/${encodeURIComponent(id)}/action`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Assignment action failed' };
    }
  };

  const fetchSalesmanAllShops: AppContextType['fetchSalesmanAllShops'] = async (params) => {
    try {
      const sp = new URLSearchParams();
      if (params?.search) sp.set('search', params.search);
      if (params?.villageId) sp.set('villageId', params.villageId);
      if (params?.category) sp.set('category', params.category);
      const qs = sp.toString() ? `?${sp.toString()}` : '';
      return await apiFetch(`/api/salesman/all-shops${qs}`);
    } catch {
      return null;
    }
  };

  const recordShopVisitAction: AppContextType['recordShopVisitAction'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/salesman/shop-visit-action', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Shop visit update failed' };
    }
  };

  const createDeliveryBoy: AppContextType['createDeliveryBoy'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/delivery-boys', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to create delivery boy' };
    }
  };

  const updateDeliveryBoy: AppContextType['updateDeliveryBoy'] = async (id, updates) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/delivery-boys/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update delivery boy' };
    }
  };

  const submitDeliverySplitCollection: AppContextType['submitDeliverySplitCollection'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/delivery/collections-split', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to record delivery payment collection' };
    }
  };

  const fetchDeliveryClosingPreview: AppContextType['fetchDeliveryClosingPreview'] = async (date, deliveryBoyId) => {
    try {
      const params = new URLSearchParams({ date });
      if (deliveryBoyId) params.set('deliveryBoyId', deliveryBoyId);
      const data = await apiFetch<{ preview: DeliveryClosingPreview; existingClosing?: DeliveryDayClosing }>(
        `/api/delivery/day-closing/preview?${params.toString()}`
      );
      return { preview: data.preview, existingClosing: data.existingClosing };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Failed to load delivery closing preview' };
    }
  };

  const submitStructuredDeliveryClosing: AppContextType['submitStructuredDeliveryClosing'] = async (payload) => {
    try {
      const data = await apiFetch<{ dayClosing: DeliveryDayClosing; bootstrap: BootstrapPayload }>('/api/delivery/day-closings', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true, dayClosing: data.dayClosing };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to submit daily delivery closing' };
    }
  };

  const actionDeliveryDayClosing: AppContextType['actionDeliveryDayClosing'] = async (id, payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/delivery/day-closings/${encodeURIComponent(id)}/action`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Closing monitor action failed' };
    }
  };

  // =========================================================================
  // ERP UPGRADE ACTIONS
  // =========================================================================

  const createCompanyMaster: AppContextType['createCompanyMaster'] = async (payload) => {
    try {
      const data = await apiFetch<{ company: CompanyMasterRecord; bootstrap: BootstrapPayload }>('/api/companies', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true, company: data.company };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to create company' };
    }
  };

  const updateCompanyMaster: AppContextType['updateCompanyMaster'] = async (id, updates) => {
    try {
      const data = await apiFetch<{ company: CompanyMasterRecord; bootstrap: BootstrapPayload }>(
        `/api/companies/${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify(updates),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, company: data.company };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update company' };
    }
  };

  const toggleCompanyStatus: AppContextType['toggleCompanyStatus'] = async (id, status) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/companies/${encodeURIComponent(id)}/status`,
        {
          method: 'POST',
          body: JSON.stringify({ status }),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update company status' };
    }
  };

  const savePackingProgress: AppContextType['savePackingProgress'] = async (orderId, payload) => {
    try {
      const data = await apiFetch<{ progress: PackingSessionProgress; bootstrap: BootstrapPayload }>(
        `/api/orders/${encodeURIComponent(orderId)}/packing-progress`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, progress: data.progress };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to auto-save packing progress' };
    }
  };

  const submitDeliveryQuery: AppContextType['submitDeliveryQuery'] = async (payload) => {
    try {
      const data = await apiFetch<{ query: ShopkeeperDeliveryQuery; bootstrap: BootstrapPayload }>(
        '/api/delivery-queries',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, query: data.query };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to submit delivery query' };
    }
  };

  const replyDeliveryQuery: AppContextType['replyDeliveryQuery'] = async (queryId, message) => {
    try {
      const data = await apiFetch<{ query: ShopkeeperDeliveryQuery; bootstrap: BootstrapPayload }>(
        `/api/delivery-queries/${encodeURIComponent(queryId)}/reply`,
        {
          method: 'POST',
          body: JSON.stringify({ text: message, message }),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, query: data.query };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to post reply' };
    }
  };

  const extendDeliveryQueryDeadline: AppContextType['extendDeliveryQueryDeadline'] = async (queryId, payload) => {
    try {
      const data = await apiFetch<{ query: ShopkeeperDeliveryQuery; bootstrap: BootstrapPayload }>(
        `/api/delivery-queries/${encodeURIComponent(queryId)}/extend-deadline`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, query: data.query };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to extend query deadline' };
    }
  };

  const reviewDeliveryQuery: AppContextType['reviewDeliveryQuery'] = async (queryId, payload) => {
    try {
      const bodyPayload = {
        ...payload,
        resolutionRemarks: payload.resolutionRemarks ?? payload.adminRemarks,
      };
      const data = await apiFetch<{ query: ShopkeeperDeliveryQuery; bootstrap: BootstrapPayload }>(
        `/api/delivery-queries/${encodeURIComponent(queryId)}/review`,
        {
          method: 'POST',
          body: JSON.stringify(bodyPayload),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, query: data.query };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to review delivery query' };
    }
  };

  const restoreCatalogueVersion: AppContextType['restoreCatalogueVersion'] = async (catalogueId, versionId) => {
    try {
      const data = await apiFetch<{ versions?: CatalogueVersionRecord[]; bootstrap: BootstrapPayload }>(
        `/api/catalogues/${encodeURIComponent(catalogueId)}/restore-version`,
        {
          method: 'POST',
          body: JSON.stringify({ versionId }),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, versions: data.versions };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to restore catalogue version' };
    }
  };

  const fetchRetailerAnnouncements: AppContextType['fetchRetailerAnnouncements'] = async () => {
    try {
      return await apiFetch<RetailerAnnouncementFeed>('/api/retailer-announcements/feed');
    } catch {
      return null;
    }
  };

  const postRetailerAnnouncement: AppContextType['postRetailerAnnouncement'] = async (payload) => {
    try {
      const firstAttachment = payload.attachments?.[0];
      const mappedType =
        payload.messageType ||
        (payload.category === 'SCHEME'
          ? 'SCHEME_OFFER'
          : payload.category === 'CATALOGUE'
          ? 'CATALOGUE_UPDATE'
          : payload.category || 'NOTICE');
      await apiFetch('/api/retailer-announcements/messages', {
        method: 'POST',
        body: JSON.stringify({
          title: payload.title,
          messageType: mappedType,
          body: payload.body ?? payload.text ?? '',
          isPinned: payload.isPinned,
          attachmentDataUrl: payload.attachmentDataUrl || firstAttachment?.dataUrl,
          attachmentMimeType: payload.attachmentMimeType || firstAttachment?.mimeType,
          attachmentName: payload.attachmentName || firstAttachment?.fileName,
        }),
      });
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to post announcement' };
    }
  };

  const deleteRetailerAnnouncement: AppContextType['deleteRetailerAnnouncement'] = async (id) => {
    try {
      await apiFetch(`/api/retailer-announcements/messages/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to remove announcement' };
    }
  };

  const markRetailerAnnouncementRead: AppContextType['markRetailerAnnouncementRead'] = async (messageIds) => {
    try {
      await apiFetch('/api/retailer-announcements/read', {
        method: 'POST',
        body: JSON.stringify({ messageIds }),
      });
    } catch {
      // non-blocking
    }
  };

  const updateRetailerAnnouncementMember: AppContextType['updateRetailerAnnouncementMember'] = async (retailerId, inclusionMode) => {
    try {
      await apiFetch(`/api/retailer-announcements/members/${encodeURIComponent(retailerId)}`, {
        method: 'PUT',
        body: JSON.stringify({ mode: inclusionMode }),
      });
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update channel member' };
    }
  };

  const fetchMonitoringOperations: AppContextType['fetchMonitoringOperations'] = async (params) => {
    try {
      const q = new URLSearchParams();
      if (params?.date) q.set('date', params.date);
      if (params?.employeeId) q.set('employeeId', params.employeeId);
      const qs = q.toString();
      return await apiFetch(`/api/monitoring/operations${qs ? `?${qs}` : ''}`);
    } catch {
      return null;
    }
  };

  const syncDeliveryTodayData: AppContextType['syncDeliveryTodayData'] = async (date) => {
    try {
      const qs = date ? `?date=${encodeURIComponent(date)}` : '';
      const raw = await apiFetch<any>(`/api/delivery/today-sync${qs}`);
      return {
        ...raw,
        assignedOrders: raw.assignedOrders || raw.stops || [],
        newlyAssignedOrders: raw.newlyAssignedOrders || [],
      };
    } catch {
      return null;
    }
  };

  const startDeliveryDaySession: AppContextType['startDeliveryDaySession'] = async (date) => {
    try {
      const data = await apiFetch<{ session: DeliveryDaySession; bootstrap?: BootstrapPayload }>('/api/delivery/start-day', {
        method: 'POST',
        body: JSON.stringify({ date }),
      });
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      return { success: true, session: data.session };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to start delivery day' };
    }
  };

  const fetchDeliveryClosingHistory: AppContextType['fetchDeliveryClosingHistory'] = async (params) => {
    try {
      const qs = new URLSearchParams();
      if (params?.deliveryBoyId) qs.set('deliveryBoyId', params.deliveryBoyId);
      if (params?.date) qs.set('date', params.date);
      const q = qs.toString();
      const data = await apiFetch<{ closings: Array<DeliveryDayClosing & Record<string, any>> }>(
        `/api/delivery/closing-history${q ? `?${q}` : ''}`
      );
      const list = data.closings || [];
      return { history: list, closings: list };
    } catch {
      return { history: [], closings: [] };
    }
  };

  const reviewDeliveryOverride: AppContextType['reviewDeliveryOverride'] = async (id, payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/delivery-overrides/${encodeURIComponent(id)}/review`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to review delivery override' };
    }
  };

  const toggleDutyTracking: AppContextType['toggleDutyTracking'] = async (payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/tracking/duty-toggle', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to toggle duty status' };
    }
  };

  const sendLocationPing: AppContextType['sendLocationPing'] = async (payload) => {
    try {
      await apiFetch('/api/tracking/ping', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to send location ping' };
    }
  };

  const fetchLiveTracking: AppContextType['fetchLiveTracking'] = async () => {
    try {
      const data = await apiFetch<{ employees: EmployeeLiveStatus[]; updatedAt: string }>('/api/tracking/live');
      setEmployeeLiveLocations(data.employees || []);
      return data;
    } catch {
      return null;
    }
  };

  const fetchEmployeeTrackingHistory: AppContextType['fetchEmployeeTrackingHistory'] = async (userId, date) => {
    try {
      const q = date ? `?date=${encodeURIComponent(date)}` : '';
      return await apiFetch(`/api/tracking/history/${encodeURIComponent(userId)}${q}`);
    } catch {
      return null;
    }
  };

  const fetchShortageComparison: AppContextType['fetchShortageComparison'] = async (params) => {
    try {
      const qs = new URLSearchParams();
      if (params?.fromDate) qs.set('fromDate', params.fromDate);
      if (params?.toDate) qs.set('toDate', params.toDate);
      if (params?.retailerId) qs.set('retailerId', params.retailerId);
      if (params?.varianceOnly) qs.set('varianceOnly', 'true');
      const queryStr = qs.toString() ? `?${qs.toString()}` : '';
      return await apiFetch(`/api/reports/shortage-comparison${queryStr}`);
    } catch {
      return null;
    }
  };

  const verifyShopkeeperKyc: AppContextType['verifyShopkeeperKyc'] = async (retailerId, payload) => {
    try {
      const data = await apiFetch<{
        loginId?: string;
        welcomeEmailLog?: WelcomeEmailLog;
        retailer?: Retailer;
        bootstrap: BootstrapPayload;
      }>(`/api/retailers/${encodeURIComponent(retailerId)}/kyc-verify`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return {
        success: true,
        loginId: data.loginId,
        welcomeEmailLog: data.welcomeEmailLog,
        retailer: data.retailer,
      };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to verify KYC' };
    }
  };

  const resendWelcomeEmail: AppContextType['resendWelcomeEmail'] = async (retailerId) => {
    try {
      const data = await apiFetch<{ welcomeEmailLog?: WelcomeEmailLog; bootstrap: BootstrapPayload }>(
        `/api/retailers/${encodeURIComponent(retailerId)}/resend-welcome-email`,
        { method: 'POST', body: JSON.stringify({}) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, welcomeEmailLog: data.welcomeEmailLog };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to resend welcome email' };
    }
  };

  const uploadRetailerKycDoc: AppContextType['uploadRetailerKycDoc'] = async (retailerId, payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/retailers/${encodeURIComponent(retailerId)}/kyc-documents`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to upload KYC document' };
    }
  };

  const reuploadPublicKycDocs: AppContextType['reuploadPublicKycDocs'] = async (payload) => {
    try {
      const data = await apiFetch<{ uploadedTypes?: KycDocType[]; kycStatus?: string }>(
        '/api/public/kyc-reupload',
        { method: 'POST', body: JSON.stringify(payload) }
      );
      return { success: true, uploadedTypes: data.uploadedTypes, kycStatus: data.kycStatus };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to upload missing KYC documents' };
    }
  };

  const fetchProtectedKycBlobUrl: AppContextType['fetchProtectedKycBlobUrl'] = async (docId, download) => {
    try {
      const token = getStoredToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const q = download ? '?download=1' : '';
      const resp = await fetch(`/api/kyc/documents/${encodeURIComponent(docId)}${q}`, {
        headers,
        credentials: 'include',
      });
      if (!resp.ok) return null;
      const mimeType = resp.headers.get('Content-Type') || 'application/octet-stream';
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      return { url, mimeType };
    } catch {
      return null;
    }
  };

  const fetchShopkeeperAccountsAdmin: AppContextType['fetchShopkeeperAccountsAdmin'] = async () => {
    try {
      return await apiFetch('/api/admin/shopkeeper-accounts');
    } catch {
      return null;
    }
  };

  const adminResetShopkeeperPassword: AppContextType['adminResetShopkeeperPassword'] = async (
    retailerId,
    payload
  ) => {
    try {
      const data = await apiFetch<{
        method?: 'RESET_LINK' | 'TEMP_PASSWORD';
        loginId?: string;
        tempPassword?: string;
        resetUrl?: string;
        expiresAt?: string;
        emailStatus?: string;
        emailError?: string;
        bootstrap: BootstrapPayload;
      }>(`/api/admin/shopkeepers/${encodeURIComponent(retailerId)}/reset-password`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return {
        success: true,
        method: data.method,
        loginId: data.loginId,
        tempPassword: data.tempPassword,
        resetUrl: data.resetUrl,
        expiresAt: data.expiresAt,
        emailStatus: data.emailStatus,
        emailError: data.emailError,
      };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to reset shopkeeper password' };
    }
  };

  const toggleShopkeeperAccountStatus: AppContextType['toggleShopkeeperAccountStatus'] = async (
    retailerId,
    active,
    reason
  ) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/admin/shopkeepers/${encodeURIComponent(retailerId)}/toggle-status`,
        {
          method: 'POST',
          body: JSON.stringify({ active, reason }),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to toggle shopkeeper account status' };
    }
  };

  const submitPublicResetRequest: AppContextType['submitPublicResetRequest'] = async (identifier, reason) => {
    try {
      const data = await apiFetch<{ requestId?: string; message?: string }>(
        '/api/public/shopkeeper-reset-request',
        {
          method: 'POST',
          body: JSON.stringify({ identifier, reason }),
        }
      );
      return { success: true, requestId: data.requestId, message: data.message };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to submit password reset request' };
    }
  };

  const postEmployeeActivity: AppContextType['postEmployeeActivity'] = async (payload) => {
    try {
      const data = await apiFetch<{ activity: EmployeeActivityLog; bootstrap: BootstrapPayload }>(
        '/api/tracking/activity',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, activity: data.activity };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to log employee activity' };
    }
  };

  const fetchLiveActivityDashboard: AppContextType['fetchLiveActivityDashboard'] = async (filters) => {
    try {
      const qs = new URLSearchParams();
      if (filters?.date) qs.set('date', filters.date);
      if (filters?.employeeId) qs.set('employeeId', filters.employeeId);
      if (filters?.role) qs.set('role', filters.role);
      if (filters?.village) qs.set('village', filters.village);
      if (filters?.beat) qs.set('beat', filters.beat);
      if (filters?.status) qs.set('status', filters.status);
      const q = qs.toString() ? `?${qs.toString()}` : '';
      return await apiFetch(`/api/tracking/live-activity${q}`);
    } catch {
      return null;
    }
  };

  const saveGatewayConfig: AppContextType['saveGatewayConfig'] = async (payload) => {
    try {
      const data = await apiFetch<{ config: PaymentGatewayConfigSafe; bootstrap: BootstrapPayload }>(
        '/api/admin/gateway/config',
        { method: 'PUT', body: JSON.stringify(payload) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, config: data.config };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to save gateway configuration' };
    }
  };

  const testGatewayConnectivity: AppContextType['testGatewayConnectivity'] = async () => {
    try {
      return await apiFetch<{
        ok: boolean;
        message: string;
        checks?: Array<{ key: string; label: string; ok: boolean }>;
      }>('/api/admin/gateway/test-connectivity', { method: 'POST', body: '{}' });
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Gateway check failed' };
    }
  };

  const createGatewayOrder: AppContextType['createGatewayOrder'] = async (payload) => {
    try {
      const data = await apiFetch<{
        gatewayConfigured?: boolean;
        gatewayOrderId?: string;
        paymentId?: string;
        receiptNumber?: string;
        provider?: string;
        mode?: string;
        keyId?: string;
        merchantName?: string;
        bootstrap?: BootstrapPayload;
      }>('/api/gateway/create-order', { method: 'POST', body: JSON.stringify(payload) });
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      return { success: true, ...data };
    } catch (err) {
      return {
        success: false,
        gatewayConfigured: false,
        error: err instanceof Error ? err.message : 'Payment gateway order initialization failed',
      };
    }
  };

  const initiateShopkeeperGatewayPayment: AppContextType['initiateShopkeeperGatewayPayment'] = async (payload) => {
    try {
      const data = await apiFetch<{
        gatewayConfigured?: boolean;
        provider?: PaymentGatewayProvider;
        mode?: 'TEST' | 'LIVE';
        merchantName?: string;
        paymentId?: string;
        gatewayOrderId?: string;
        receiptNumber?: string;
        amount?: number;
        channel?: 'DYNAMIC_QR' | 'UPI_INTENT' | 'CARD' | 'NETBANKING';
        targetApp?: string;
        qrImageUrl?: string;
        qrPayload?: string;
        intentUrl?: string;
        redirectUrl?: string;
        expiresAt?: string;
        status?: string;
        bootstrap?: BootstrapPayload;
      }>('/api/gateway/shopkeeper/initiate', { method: 'POST', body: JSON.stringify(payload) });
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      return { success: true, ...data };
    } catch (err) {
      return {
        success: false,
        gatewayConfigured: false,
        error: err instanceof Error ? err.message : 'Unable to initiate online payment',
      };
    }
  };

  const refreshShopkeeperGatewayQr: AppContextType['refreshShopkeeperGatewayQr'] = async (payload) => {
    try {
      const data = await apiFetch<{
        gatewayConfigured?: boolean;
        provider?: PaymentGatewayProvider;
        mode?: 'TEST' | 'LIVE';
        merchantName?: string;
        paymentId?: string;
        gatewayOrderId?: string;
        receiptNumber?: string;
        amount?: number;
        qrImageUrl?: string;
        qrPayload?: string;
        expiresAt?: string;
        bootstrap?: BootstrapPayload;
      }>('/api/gateway/shopkeeper/refresh-qr', { method: 'POST', body: JSON.stringify(payload) });
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      return { success: true, ...data };
    } catch (err) {
      return {
        success: false,
        gatewayConfigured: false,
        error: err instanceof Error ? err.message : 'Unable to refresh QR code',
      };
    }
  };

  const checkShopkeeperGatewayStatus: AppContextType['checkShopkeeperGatewayStatus'] = async (paymentId) => {
    try {
      const data = await apiFetch<{
        state?: 'PENDING' | 'SUCCESS_UNDER_VERIFICATION' | 'FAILED' | 'EXPIRED';
        verificationStatus?: string;
        paymentId?: string;
        gatewayOrderId?: string;
        receiptNumber?: string;
        reason?: string;
        payment?: PaymentCollection;
        bootstrap?: BootstrapPayload;
      }>(`/api/gateway/shopkeeper/status/${encodeURIComponent(paymentId)}`);
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      return { success: true, ...data };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Status check failed',
      };
    }
  };

  const fetchRetailerOutstandingSummary: AppContextType['fetchRetailerOutstandingSummary'] = useCallback(
    async (retailerId?: string) => {
      try {
        const qs = retailerId ? `?retailerId=${encodeURIComponent(retailerId)}` : '';
        const data = await apiFetch<{ hidden: boolean; summary: ShopkeeperOutstandingSummary }>(
          `/api/retailer/outstanding-summary${qs}`
        );
        if (data?.summary && !retailerId) {
          setOutstandingSummary(data.summary);
        }
        return data;
      } catch {
        return null;
      }
    },
    []
  );

  const createDynamicQrIntent: AppContextType['createDynamicQrIntent'] = async (payload) => {
    try {
      const data = await apiFetch<{
        gatewayConfigured?: boolean;
        intent?: DynamicQrIntent;
        invalidatedPreviousCount?: number;
        bootstrap?: BootstrapPayload;
      }>('/api/salesman/dynamic-qr', { method: 'POST', body: JSON.stringify(payload) });
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      return { success: true, ...data };
    } catch (err) {
      return {
        success: false,
        gatewayConfigured: false,
        error: err instanceof Error ? err.message : 'Dynamic QR creation failed',
      };
    }
  };

  const invalidateDynamicQr: AppContextType['invalidateDynamicQr'] = async (intentId, reason) => {
    try {
      const data = await apiFetch<{ bootstrap?: BootstrapPayload }>(
        `/api/salesman/dynamic-qr/${encodeURIComponent(intentId)}/invalidate`,
        { method: 'POST', body: JSON.stringify({ reason }) }
      );
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to invalidate QR' };
    }
  };

  const cancelOrder: AppContextType['cancelOrder'] = async (orderId, reason) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to cancel order';
      return { success: false, locked: msg.includes('Packing में चला गया'), error: msg };
    }
  };

  const allocatePaymentInvoices: AppContextType['allocatePaymentInvoices'] = async (
    paymentId,
    allocatedInvoices,
    remarks
  ) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/payments/${encodeURIComponent(paymentId)}/allocate`, {
        method: 'POST',
        body: JSON.stringify({ allocatedInvoices, remarks }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to allocate invoices' };
    }
  };

  const editPaymentReceiptNumber: AppContextType['editPaymentReceiptNumber'] = async (
    paymentId,
    receiptNumber,
    reason
  ) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/payments/${encodeURIComponent(paymentId)}/receipt-number`,
        { method: 'PATCH', body: JSON.stringify({ receiptNumber, reason }) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update receipt number' };
    }
  };

  const fetchCollectionControlReport: AppContextType['fetchCollectionControlReport'] = async (filters) => {
    try {
      const qs = new URLSearchParams();
      if (filters?.fromDate) qs.set('fromDate', filters.fromDate);
      if (filters?.toDate) qs.set('toDate', filters.toDate);
      if (filters?.retailerId) qs.set('retailerId', filters.retailerId);
      if (filters?.salesmanId) qs.set('salesmanId', filters.salesmanId);
      if (filters?.mode) qs.set('mode', filters.mode);
      if (filters?.status) qs.set('status', filters.status);
      if (filters?.receiptSourceType) qs.set('receiptSourceType', filters.receiptSourceType);
      if (filters?.alternatePhoneOnly) qs.set('alternatePhoneOnly', 'true');
      const q = qs.toString() ? `?${qs.toString()}` : '';
      return await apiFetch(`/api/reports/collection-control${q}`);
    } catch {
      return null;
    }
  };

  const uploadEmployeeKycDoc: AppContextType['uploadEmployeeKycDoc'] = async (payload) => {
    try {
      const data = await apiFetch<{ documents: EmployeeKycDocumentSummary[]; bootstrap: BootstrapPayload }>(
        '/api/employee-kyc/upload',
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, documents: data.documents };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to upload KYC document' };
    }
  };

  const fetchProtectedEmployeeKycBlobUrl: AppContextType['fetchProtectedEmployeeKycBlobUrl'] = async (docId, download) => {
    try {
      const token = getStoredToken();
      const resp = await fetch(`/api/employee-kyc/documents/${encodeURIComponent(docId)}${download ? '?download=1' : ''}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!resp.ok) return null;
      const mimeType = resp.headers.get('content-type') || 'application/octet-stream';
      const blob = await resp.blob();
      return { url: URL.createObjectURL(blob), mimeType };
    } catch {
      return null;
    }
  };

  const verifyEmployeeKyc: AppContextType['verifyEmployeeKyc'] = async (userId, payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/admin/employee-kyc/${encodeURIComponent(userId)}/verify`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to verify employee KYC' };
    }
  };

  const saveEmployeeKycRules: AppContextType['saveEmployeeKycRules'] = async (rules) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/admin/employee-kyc/rules', {
        method: 'PUT',
        body: JSON.stringify(rules),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to save KYC policy rules' };
    }
  };

  const overrideEmployeeKyc: AppContextType['overrideEmployeeKyc'] = async (userId, active, reason) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/admin/employee-kyc/${encodeURIComponent(userId)}/override`,
        { method: 'POST', body: JSON.stringify({ active, reason }) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to override KYC status' };
    }
  };

  const purgeEmployeeKycRetention: AppContextType['purgeEmployeeKycRetention'] = async () => {
    try {
      const data = await apiFetch<{ purgedCount: number; bootstrap?: BootstrapPayload }>(
        '/api/admin/employee-kyc/purge-retention',
        { method: 'POST', body: '{}' }
      );
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      return { success: true, purgedCount: data.purgedCount };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to purge retention records' };
    }
  };

  const acceptRoleTerms: AppContextType['acceptRoleTerms'] = async (termsVersionId) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/terms/role-accept', {
        method: 'POST',
        body: JSON.stringify({ termsVersionId }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to accept Terms' };
    }
  };

  const overrideEmployeeTerms: AppContextType['overrideEmployeeTerms'] = async (userId, active, reason) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(
        `/api/admin/terms/${encodeURIComponent(userId)}/override`,
        { method: 'POST', body: JSON.stringify({ active, reason }) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to override terms gate' };
    }
  };

  // 14-Part Upgrade Actions
  const fetchChatAdminUsers: AppContextType['fetchChatAdminUsers'] = async () => {
    try {
      const data = await apiFetch<{ users: ChatUserAccessRecord[] }>('/api/chat/admin/users');
      return data.users || [];
    } catch {
      return [];
    }
  };

  const updateChatUserAccess: AppContextType['updateChatUserAccess'] = async (userId, action, reason) => {
    try {
      await apiFetch(`/api/chat/admin/users/${encodeURIComponent(userId)}/access`, {
        method: 'POST',
        body: JSON.stringify({ action, reason }),
      });
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update chat user access' };
    }
  };

  const fetchChatAdminActivity: AppContextType['fetchChatAdminActivity'] = async () => {
    try {
      return await apiFetch('/api/chat/admin/activity');
    } catch {
      return null;
    }
  };

  const fetchOrderDiscussionsDashboard: AppContextType['fetchOrderDiscussionsDashboard'] = async (filters) => {
    try {
      const qs = new URLSearchParams();
      if (filters?.status) qs.set('status', filters.status);
      if (filters?.role) qs.set('role', filters.role);
      if (filters?.overdueOnly) qs.set('overdueOnly', '1');
      if (filters?.search) qs.set('search', filters.search);
      const q = qs.toString() ? `?${qs.toString()}` : '';
      return await apiFetch(`/api/chat/discussions/dashboard${q}`);
    } catch {
      return null;
    }
  };

  const updateOrderDiscussionStatus: AppContextType['updateOrderDiscussionStatus'] = async (threadId, payload) => {
    try {
      const data = await apiFetch<{ discussionDetail: OrderDiscussionDetail }>(
        `/api/chat/order-threads/${encodeURIComponent(threadId)}/status`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      return { success: true, discussionDetail: data.discussionDetail };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to update discussion status' };
    }
  };

  const fetchSelectableDispatchOrders: AppContextType['fetchSelectableDispatchOrders'] = async () => {
    try {
      return await apiFetch('/api/delivery/selectable-dispatch-orders');
    } catch {
      return null;
    }
  };

  const requestDispatchSelection: AppContextType['requestDispatchSelection'] = async (payload) => {
    try {
      const data = await apiFetch<{ request: DispatchSelectionRequest; bootstrap: BootstrapPayload }>(
        '/api/delivery/dispatch-selection-request',
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, request: data.request };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Dispatch selection request failed' };
    }
  };

  const resolveDispatchSelection: AppContextType['resolveDispatchSelection'] = async (id, payload) => {
    try {
      const data = await apiFetch<{ assignedCount?: number; bootstrap: BootstrapPayload }>(
        `/api/delivery/dispatch-selection-requests/${encodeURIComponent(id)}/resolve`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, assignedCount: data.assignedCount };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to resolve dispatch selection request' };
    }
  };

  const startDeliveryRoute: AppContextType['startDeliveryRoute'] = async (payload) => {
    try {
      const data = await apiFetch<{ startedCount: number; bootstrap: BootstrapPayload }>('/api/delivery/start-route', {
        method: 'POST',
        body: JSON.stringify(payload || {}),
      });
      applyBootstrap(data.bootstrap);
      return { success: true, startedCount: data.startedCount };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Unable to start delivery route' };
    }
  };

  const createDeliveryDynamicQr: AppContextType['createDeliveryDynamicQr'] = async (payload) => {
    try {
      const data = await apiFetch<{ gatewayConfigured?: boolean; intent?: DynamicQrIntent; bootstrap?: BootstrapPayload }>(
        '/api/delivery/dynamic-qr',
        { method: 'POST', body: JSON.stringify(payload) }
      );
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      return { success: true, gatewayConfigured: data.gatewayConfigured, intent: data.intent };
    } catch (err) {
      return {
        success: false,
        gatewayConfigured: false,
        error: err instanceof Error ? err.message : 'Unable to generate Dynamic QR',
      };
    }
  };

  const checkDeliveryDynamicQrStatus: AppContextType['checkDeliveryDynamicQrStatus'] = async (intentId) => {
    try {
      const data = await apiFetch<{
        status?: string;
        gatewayStatus?: string;
        intent?: DynamicQrIntent;
        bootstrap?: BootstrapPayload;
      }>(`/api/delivery/dynamic-qr/${encodeURIComponent(intentId)}/status`);
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      return { success: true, status: data.status, gatewayStatus: data.gatewayStatus, intent: data.intent };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Status check failed' };
    }
  };

  const submitExternalUpi: AppContextType['submitExternalUpi'] = async (payload) => {
    try {
      const data = await apiFetch<{ submission: ExternalUpiSubmission; bootstrap: BootstrapPayload }>(
        '/api/delivery/external-upi',
        { method: 'POST', body: JSON.stringify(payload) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, submission: data.submission };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'External UPI submission failed' };
    }
  };

  const verifyExternalUpi: AppContextType['verifyExternalUpi'] = async (id, action, note) => {
    try {
      const data = await apiFetch<{ submission: ExternalUpiSubmission; bootstrap: BootstrapPayload }>(
        `/api/delivery/external-upi/${encodeURIComponent(id)}/verify`,
        { method: 'POST', body: JSON.stringify({ action, note }) }
      );
      applyBootstrap(data.bootstrap);
      return { success: true, submission: data.submission };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'External UPI verification failed' };
    }
  };

  const fetchDeliveryDailyReport: AppContextType['fetchDeliveryDailyReport'] = async (filters) => {
    try {
      const qs = new URLSearchParams();
      if (filters?.date) qs.set('date', filters.date);
      if (filters?.deliveryBoyId) qs.set('deliveryBoyId', filters.deliveryBoyId);
      if (filters?.billerId) qs.set('billerId', filters.billerId);
      if (filters?.village) qs.set('village', filters.village);
      if (filters?.retailerId) qs.set('retailerId', filters.retailerId);
      if (filters?.paymentMode) qs.set('paymentMode', filters.paymentMode);
      if (filters?.deliveryStatus) qs.set('deliveryStatus', filters.deliveryStatus);
      const q = qs.toString() ? `?${qs.toString()}` : '';
      const data = await apiFetch<{ report: DailyDeliveryReportPayload }>(`/api/reports/delivery-daily${q}`);
      return data.report || null;
    } catch {
      return null;
    }
  };

  const archiveDeliveryDailyReport: AppContextType['archiveDeliveryDailyReport'] = async (payload) => {
    try {
      const data = await apiFetch<{ savedReport: SavedReportRecord }>('/api/reports/delivery-daily/archive', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return { success: true, savedReport: data.savedReport };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to archive daily delivery report' };
    }
  };

  const fetchDeliveryDailyReportHistory: AppContextType['fetchDeliveryDailyReportHistory'] = async () => {
    try {
      const data = await apiFetch<{ reports: SavedReportRecord[] }>('/api/reports/delivery-daily/history');
      return data.reports || [];
    } catch {
      return [];
    }
  };

  const reassignStuckPacker: AppContextType['reassignStuckPacker'] = async (orderId, payload) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${encodeURIComponent(orderId)}/reassign-packer`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to reassign packer' };
    }
  };

  const returnOrderForPacking: AppContextType['returnOrderForPacking'] = async (orderId, reason) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/orders/${encodeURIComponent(orderId)}/return-for-packing`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to return order for packing' };
    }
  };

  const createAccountAdjustment: AppContextType['createAccountAdjustment'] = async (payload) => {
    try {
      const data = await apiFetch<{ adjustment: AccountAdjustmentRecord; bootstrap: BootstrapPayload }>('/api/biller/account-adjustments', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true, adjustment: data.adjustment };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to save account adjustment' };
    }
  };

  const reviewAccountAdjustment: AppContextType['reviewAccountAdjustment'] = async (id, action, reason) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>(`/api/biller/account-adjustments/${encodeURIComponent(id)}/review`, {
        method: 'POST',
        body: JSON.stringify({ action, reason }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to review adjustment' };
    }
  };

  const createStockAdjustment: AppContextType['createStockAdjustment'] = async (payload) => {
    try {
      const data = await apiFetch<{ adjustment: StockAdjustmentRecord; bootstrap: BootstrapPayload }>('/api/biller/stock-adjustments', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBootstrap(data.bootstrap);
      return { success: true, adjustment: data.adjustment };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to save stock adjustment' };
    }
  };

  const saveCompanySortOrder: AppContextType['saveCompanySortOrder'] = async (orderedCompanyIds) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/sorting/companies', {
        method: 'PUT',
        body: JSON.stringify({ orderedCompanyIds }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to save company sort order' };
    }
  };

  const saveProductSortOrder: AppContextType['saveProductSortOrder'] = async (items, companyName) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/sorting/products', {
        method: 'PUT',
        body: JSON.stringify({ items, companyName }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to save product sort order' };
    }
  };

  const toggleSortSequenceLock: AppContextType['toggleSortSequenceLock'] = async (locked) => {
    try {
      const data = await apiFetch<{ bootstrap: BootstrapPayload }>('/api/sorting/lock', {
        method: 'POST',
        body: JSON.stringify({ locked }),
      });
      applyBootstrap(data.bootstrap);
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to toggle sort lock' };
    }
  };

  const fetchBillerSuiteReport: AppContextType['fetchBillerSuiteReport'] = async (params) => {
    try {
      const q = new URLSearchParams();
      q.set('reportKey', params.reportKey);
      if (params.date) q.set('date', params.date);
      if (params.dateFrom) q.set('dateFrom', params.dateFrom);
      if (params.dateTo) q.set('dateTo', params.dateTo);
      if (params.employeeId) q.set('employeeId', params.employeeId);
      if (params.village) q.set('village', params.village);
      if (params.shopkeeperQuery) q.set('shopkeeperQuery', params.shopkeeperQuery);
      if (params.status) q.set('status', params.status);
      const data = await apiFetch<{ report: any }>(`/api/reports/biller-suite?${q.toString()}`);
      return data.report || null;
    } catch {
      return null;
    }
  };

  const archiveBillerSuiteReport: AppContextType['archiveBillerSuiteReport'] = async (params) => {
    try {
      const data = await apiFetch<{ savedReport: SavedReportRecord }>('/api/reports/biller-suite/archive', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      return { success: true, savedReport: data.savedReport };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to archive report snapshot' };
    }
  };

  const fetchBillerWorkflowQueue: AppContextType['fetchBillerWorkflowQueue'] = useCallback(async (params = {}) => {
    try {
      const q = new URLSearchParams();
      if (params.section) q.set('section', params.section);
      if (params.source) q.set('source', params.source);
      if (params.dateScope) q.set('dateScope', params.dateScope);
      if (params.exactDate) q.set('exactDate', params.exactDate);
      if (params.dateFrom) q.set('dateFrom', params.dateFrom);
      if (params.dateTo) q.set('dateTo', params.dateTo);
      if (params.search) q.set('search', params.search);
      if (params.village && params.village !== 'ALL') q.set('village', params.village);
      if (params.salesmanId && params.salesmanId !== 'ALL') q.set('salesmanId', params.salesmanId);
      if (params.packerId && params.packerId !== 'ALL') q.set('packerId', params.packerId);
      if (params.deliveryBoyId && params.deliveryBoyId !== 'ALL') q.set('deliveryBoyId', params.deliveryBoyId);
      if (params.workflowStatus && params.workflowStatus !== 'ALL') q.set('workflowStatus', params.workflowStatus);
      if (params.paymentStatus && params.paymentStatus !== 'ALL') q.set('paymentStatus', params.paymentStatus);
      if (params.sort) q.set('sort', params.sort);
      if (params.page) q.set('page', String(params.page));
      if (params.pageSize) q.set('pageSize', String(params.pageSize));
      return await apiFetch<BillerWorkflowQueryResponse>(`/api/biller/orders/workflow?${q.toString()}`);
    } catch {
      return null;
    }
  }, []);

  const startOrderBilling: AppContextType['startOrderBilling'] = async (orderId) => {
    try {
      const data = await apiFetch<{
        primaryWorkflowStage?: OrderPrimaryWorkflowStage;
        alreadyInProgress?: boolean;
        bootstrap?: BootstrapPayload;
      }>(`/api/biller/orders/${encodeURIComponent(orderId)}/start-billing`, { method: 'POST', body: JSON.stringify({}) });
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      return { success: true, primaryWorkflowStage: data.primaryWorkflowStage, alreadyInProgress: data.alreadyInProgress };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to start billing' };
    }
  };

  const cancelOrderBilling: AppContextType['cancelOrderBilling'] = async (orderId, note) => {
    try {
      const data = await apiFetch<{
        primaryWorkflowStage?: OrderPrimaryWorkflowStage;
        bootstrap?: BootstrapPayload;
      }>(`/api/biller/orders/${encodeURIComponent(orderId)}/cancel-billing`, {
        method: 'POST',
        body: JSON.stringify({ note }),
      });
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      return { success: true, primaryWorkflowStage: data.primaryWorkflowStage };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to pause billing' };
    }
  };

  const flagOrderIssueHold: AppContextType['flagOrderIssueHold'] = async (orderId, payload) => {
    try {
      const data = await apiFetch<{
        primaryWorkflowStage?: OrderPrimaryWorkflowStage;
        bootstrap?: BootstrapPayload;
      }>(`/api/biller/orders/${encodeURIComponent(orderId)}/flag-issue`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      return { success: true, primaryWorkflowStage: data.primaryWorkflowStage };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to flag issue/hold' };
    }
  };

  const resolveOrderIssueHold: AppContextType['resolveOrderIssueHold'] = async (orderId, payload) => {
    try {
      const data = await apiFetch<{
        primaryWorkflowStage?: OrderPrimaryWorkflowStage;
        bootstrap?: BootstrapPayload;
      }>(`/api/biller/orders/${encodeURIComponent(orderId)}/resolve-issue`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (data.bootstrap) applyBootstrap(data.bootstrap);
      return { success: true, primaryWorkflowStage: data.primaryWorkflowStage };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to resolve issue/hold' };
    }
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        users,
        retailers,
        beats,
        products,
        schemes,
        orders,
        payments,
        returns,
        complaints,
        suppliers,
        purchases,
        stockLedger,
        mfgMaterials,
        mfgBatches,
        staffExpenses,
        attendance,
        nilVisits,
        callbacks,
        dayClosings,
        shopVisits,
        followUps,
        missedVisits,
        shopNotes,
        packingRequests,
        shortageReports,
        warehouseDamageReports,
        shopkeeperNotices,
        billCorrections,
        paymentCorrections,
        productChangeRequests,
        notifications,
        companySettings,
        auditLogs,
        effectivePermissions,
        temporaryPermissions,
        accessHistory,
        systemAlerts,
        creditDebitNotes,
        leaveRequests,
        targetedAnnouncements,
        cmsState,
        securityPolicy,
        backups,
        warehouses,
        stockTransfers,
        branches,
        activeSessions,
        dbHealth,
        companyHolidays,
        attendancePolicy,
        salaryAdvances,
        payrollRecords,
        customerEnquiries,
        themeSettings,
        themePreference,
        themeSyncToAccount,
        setThemeSyncToAccount,
        resolvedThemeMode,
        toggleUserTheme,
        setUserThemePreference,
        integrationSettings,
        workAssignments,
        deliveryDayClosings,
        unreadNotifCount,
        isAuthenticated,
        isLoadingAuth,
        language,
        setLanguage: setLanguageAndPersist,
        setCurrentUser,
        switchRole,
        requestOtp,
        loginWithPhone,
        loginWithPassword,
        changePassword,
        forgotPasswordReset,
        logout,
        registerShopkeeper,
        addRetailer,
        deleteRetailer,
        approveShopkeeper,
        updateRetailerStatus,
        resetRetailerPassword,
        rejectShopkeeper,
        toggleRetailerBlock,
        updateRetailer,
        toggleFavouriteProduct,
        adjustRetailerDue,
        requestProfileEdit,
        recommendProfileEdit,
        approveProfileEdit,
        rejectProfileEdit,
        addProduct,
        updateProduct,
        updateProductAvailability,
        deleteProduct,
        addUser,
        updateUser,
        deleteUser,
        addBeat,
        updateBeat,
        deleteBeat,
        updateCompanySettings,
        addAuditLog,
        createOrder,
        startOrderPacking,
        completeOrderPacking,
        billerModifyOrder,
        holdOrderPacking,
        resumeOrderPacking,
        submitPackingClarification,
        resolvePackingClarification,
        changeOrderPackingPriority,
        fetchDailyPackingReport,
        openOrderDiscussion,
        createPackingRequest,
        resolvePackingRequest,
        setOrderPackingPriority,
        reportWarehouseDamage,
        resolveWarehouseDamage,
        linkBusyInvoice,
        updateDeliveryStep,
        markOrderDelivered,
        submitBillCorrection,
        resolveBillCorrection,
        updateDeliverySchedule,
        setRetailerLock,
        createShopkeeperNotice,
        markNoticeRead,
        deleteNotice,
        correctPayment,
        resolvePaymentCorrection,
        billerFollowUpAction,
        resolveProductChangeRequest,
        recordPayment,
        approvePayment,
        rejectPayment,
        reversePayment,
        deletePayment,
        recordReturn,
        approveReturn,
        rejectReturn,
        updateReturnStatus,
        createComplaint,
        updateComplaint,
        recordNilVisit,
        scheduleCallback,
        toggleCallbackDone,
        submitDayClosing,
        verifyDayClosing,
        createSalesman,
        updateSalesmanProfile,
        approveSalesmanAction,
        resetSalesmanPassword,
        transferSalesmanShops,
        recordShopVisit,
        createFollowUp,
        completeFollowUp,
        deleteFollowUp,
        recordMissedVisit,
        addShopNote,
        addSupplier,
        createPurchase,
        adjustInventoryStock,
        updateMfgMaterial,
        createMfgBatch,
        markAttendance,
        markAttendanceBulk,
        submitExpense,
        resolveExpense,
        createScheme,
        addScheme,
        updateScheme,
        deleteScheme,
        toggleSchemeStatus,
        updateOrderStatus,
        deleteOrder,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoData,
        updateRolePermissions,
        approveOrder,
        rejectOrder,
        approveAllPendingRetailers,
        adminBulkAdjustPrices,
        adminRefillLowStock,
        adminBulkAdjustCreditLimits,
        adminFreezeOverdueRetailers,
        adminBulkAdvanceOrders,
        adminEditOrder,
        adminBroadcastNotice,
        createEmployee,
        updateUserLifecycle,
        resetEmployeePassword,
        forceLogoutUser,
        revokeSession,
        fetchSessions,
        updateUserPermissions,
        copyUserPermissions,
        previewUserPermissions,
        grantTemporaryPermission,
        revokeTemporaryPermission,
        reassignWork,
        adminEditOrderFull,
        createCreditDebitNote,
        updateCreditDebitNote,
        fetchFinancialReconciliation,
        setRetailerRestriction,
        handleCentralApproval,
        updateSystemAlert,
        submitLeaveRequest,
        resolveLeaveRequest,
        saveCompanyHoliday,
        deleteCompanyHoliday,
        updateAttendancePolicy,
        createSalaryAdvance,
        updateSalaryAdvance,
        previewMonthlyPayroll,
        generateMonthlyPayroll,
        payrollRecordAction,
        createTargetedAnnouncement,
        saveCmsDraft,
        publishCms,
        restoreCmsVersion,
        updateCustomerEnquiry,
        updateThemeSettings,
        createWarehouse,
        updateWarehouse,
        createStockTransfer,
        createBranch,
        updateBranch,
        toggleManufacturing,
        updateSecurityPolicy,
        createDbBackup,
        restoreDbBackup,
        fetchDbHealth,
        searchGlobal,
        fetchMyHrSummary,
        myCheckIn,
        myCheckOut,
        requestSalaryAdvanceSelf,
        assignStaffWork,
        updateWorkAssignmentStatus,
        submitDeliveryDayClosing,
        verifyDeliveryDayClosing,
        updateIntegrationSettings,
        downloadBusyExport,
        smartNotifications,
        notificationReads,
        notificationActions,
        shopkeeperRestrictions,
        termsVersions,
        termsAcceptances,
        contactSettings,
        companyDisplaySettings,
        productViews,
        followUpTasks,
        deliveryProofs,
        deliveryStatusHistory,
        orderModificationRequests,
        productSubstitutionRequests,
        packingActivityLogs,
        deliveryAssignments,
        deliveryAssignmentHistory,
        deliveryOtpAttempts,
        creditApprovalRequests,
        deliveryCollectionEntries,
        billerPermissionAudits,
        createSmartNotification,
        updateSmartNotification,
        deleteSmartNotification,
        markSmartNotificationRead,
        trackSmartNotificationAction,
        createShopkeeperRestriction,
        reenableShopkeeperRestriction,
        createTermsVersion,
        updateTermsVersion,
        publishTermsVersion,
        acceptTermsVersion,
        updateContactSettings,
        updateCompanyDisplaySettings,
        recordProductView,
        fetchReorderSuggestions,
        fetchInactiveShops,
        assignFollowUpTask,
        updateFollowUpTask,
        generateDeliveryOtp,
        submitOrderModificationRequest,
        resolveOrderModificationRequest,
        createSubstitutionRequest,
        respondSubstitutionRequest,
        bulkUpdateProductImages,
        updateBillerWorkPermissions,
        submitSelfPacking,
        assignDeliveryOrder,
        bulkAssignDeliveryOrders,
        resolveDeliveryReschedule,
        updateDeliveryControl,
        updateRetailerCreditSettings,
        updateBusyOutstanding,
        resolveCreditApproval,
        reconcileDeliveryCollection,
        productVisibilitySettings,
        effectiveProductVisibility,
        salesmanCollectionEntries,
        cashHandoverRecords,
        collectionCorrectionRequests,
        busyReconciliationRecords,
        invoiceUpdateHistory,
        expenseCategories,
        expensePolicySettings,
        expenseCorrectionRequests,
        menuPermissionSettings,
        villages,
        villageAssignmentHistory,
        employeeCollectionClosings,
        deliveryDiscrepancies,
        creditAgreements,
        paymentReminders,
        contactSettingsHistory,
        cmsPolicyDocuments,
        updateProductVisibility,
        previewProductVisibility,
        submitSalesmanCollection,
        submitDeliveryCollection,
        verifyCollectionEntry,
        reverseCollectionEntry,
        requestCollectionCorrection,
        resolveCollectionCorrection,
        allocatePaymentToInvoices,
        submitCashHandover,
        verifyCashHandover,
        reconcileCollectionInBusy,
        toggleEmployeeCollectionPermission,
        verifyOrderPacking,
        reopenOrderPacking,
        editLockedOrder,
        adminUnlockOrder,
        createVillage,
        updateVillage,
        deactivateVillage,
        assignVillage,
        assignVillageShops,
        fetchSalesmanMarketPlan,
        fetchAllSalesmanMarketPlans,
        submitEmployeeCollectionClosing,
        verifyEmployeeCollectionClosing,
        reopenEmployeeCollectionClosing,
        resolveDeliveryDiscrepancy,
        createCreditAgreement,
        acknowledgeCreditAgreement,
        createPaymentReminder,
        resolvePaymentReminder,
        fetchRetailerCreditFile,
        updateCmsPolicy,
        restoreCmsPolicyVersion,
        toggleEmployeeStockPermission,
        fetchMasterReports,
        submitDraftExpense,
        updateExpenseEntry,
        deleteExpenseEntry,
        reimburseExpense,
        requestExpenseCorrection,
        resolveExpenseCorrection,
        saveExpenseCategories,
        saveExpensePolicySettings,
        saveMenuPermissions,
        resetMenuPermissionsToDefault,
        saveWorkflowSettings,
        createAdminUser,
        updateAdminUser,
        assignPacker,
        schemeTemplates,
        profileUpdateRequests,
        websiteBanners,
        updateDesignPermissions,
        saveWebsiteStudio,
        reviewWebsiteBanner,
        createSchemeTemplate,
        updateSchemeTemplate,
        submitSchemeTemplate,
        reviewSchemeTemplate,
        trackSchemeEvent,
        submitProfileUpdateRequest,
        reviewProfileUpdateRequest,
        savePromoContent,
        reviewPromoContent,
        calculateAppliedSchemes,
        productCategories,
        brands,
        bankAccounts,
        upiAccounts,
        cataloguePdfs,
        approvalRules,
        genericApprovalRequests,
        publishedCms,
        uploadMediaFile,
        duplicateProduct,
        archiveProduct,
        bulkImportProducts,
        bulkToggleProductStatus,
        createProductCategory,
        updateProductCategory,
        deleteProductCategory,
        createBrand,
        updateBrand,
        deleteBrand,
        createBankAccount,
        updateBankAccount,
        deleteBankAccount,
        createUpiAccount,
        updateUpiAccount,
        deleteUpiAccount,
        fetchRetailerPaymentMethods,
        fetchRetailerDueInvoices,
        verifyPaymentAction,
        createCataloguePdf,
        updateCataloguePdf,
        reviewCataloguePdf,
        deleteCataloguePdf,
        savePhotoOrderItems,
        createCentralApproval,
        actOnCentralApproval,
        updateApprovalRules,
        areas,
        salesmanAreaAssignments,
        salesmanAssignmentHistory,
        publicVillages,
        importHistoryLogs,
        openingBalanceHistory,
        bankingConfigHistory,
        paymentVerificationHistory,
        updateRetailerOpeningBalance,
        bulkImportShops,
        bulkImportVillages,
        createArea,
        updateArea,
        toggleAreaStatus,
        createSalesmanAreaAssignment,
        actionSalesmanAreaAssignment,
        fetchSalesmanAllShops,
        recordShopVisitAction,
        createDeliveryBoy,
        updateDeliveryBoy,
        submitDeliverySplitCollection,
        fetchDeliveryClosingPreview,
        submitStructuredDeliveryClosing,
        actionDeliveryDayClosing,
        companies,
        activeRetailerOtps,
        emergencyDeliveryOverrides,
        shopkeeperDeliveryQueries,
        employeeLiveLocations,
        employeeActivities,
        welcomeEmailLogs,
        passwordResetRequests,
        passwordResetLogs,
        liveOtpPopup,
        dismissLiveOtpPopup,
        refreshBootstrap,
        createCompanyMaster,
        updateCompanyMaster,
        toggleCompanyStatus,
        savePackingProgress,
        submitDeliveryQuery,
        reviewDeliveryOverride,
        toggleDutyTracking,
        sendLocationPing,
        fetchLiveTracking,
        fetchEmployeeTrackingHistory,
        fetchShortageComparison,
        verifyShopkeeperKyc,
        resendWelcomeEmail,
        uploadRetailerKycDoc,
        reuploadPublicKycDocs,
        fetchProtectedKycBlobUrl,
        fetchShopkeeperAccountsAdmin,
        adminResetShopkeeperPassword,
        toggleShopkeeperAccountStatus,
        submitPublicResetRequest,
        postEmployeeActivity,
        fetchLiveActivityDashboard,
        paymentGatewayConfig,
        paymentGatewayLogs,
        dynamicQrIntents,
        outstandingSummary,
        employeeKycRules,
        employeeKycAccessLogs,
        pendingMandatoryTerms,
        saveGatewayConfig,
        testGatewayConnectivity,
        createGatewayOrder,
        initiateShopkeeperGatewayPayment,
        refreshShopkeeperGatewayQr,
        checkShopkeeperGatewayStatus,
        fetchRetailerOutstandingSummary,
        createDynamicQrIntent,
        invalidateDynamicQr,
        cancelOrder,
        allocatePaymentInvoices,
        editPaymentReceiptNumber,
        fetchCollectionControlReport,
        uploadEmployeeKycDoc,
        fetchProtectedEmployeeKycBlobUrl,
        verifyEmployeeKyc,
        saveEmployeeKycRules,
        overrideEmployeeKyc,
        purgeEmployeeKycRetention,
        acceptRoleTerms,
        overrideEmployeeTerms,
        impersonationSession,
        chatUnreadCount,
        setChatUnreadCount,
        chatWsConnected,
        dispatchSelectionRequests,
        externalUpiSubmissions,
        billerCashHandoverRegister,
        openOrderDiscussionWithTargets,
        fetchChatAdminUsers,
        updateChatUserAccess,
        fetchChatAdminActivity,
        fetchOrderDiscussionsDashboard,
        updateOrderDiscussionStatus,
        fetchSelectableDispatchOrders,
        requestDispatchSelection,
        resolveDispatchSelection,
        startDeliveryRoute,
        createDeliveryDynamicQr,
        checkDeliveryDynamicQrStatus,
        submitExternalUpi,
        verifyExternalUpi,
        fetchDeliveryDailyReport,
        archiveDeliveryDailyReport,
        fetchDeliveryDailyReportHistory,
        billRegister,
        stockAdjustments,
        accountAdjustments,
        reassignStuckPacker,
        returnOrderForPacking,
        createAccountAdjustment,
        reviewAccountAdjustment,
        createStockAdjustment,
        saveCompanySortOrder,
        saveProductSortOrder,
        toggleSortSequenceLock,
        fetchBillerSuiteReport,
        archiveBillerSuiteReport,
        replyDeliveryQuery,
        extendDeliveryQueryDeadline,
        reviewDeliveryQuery,
        restoreCatalogueVersion,
        fetchRetailerAnnouncements,
        postRetailerAnnouncement,
        deleteRetailerAnnouncement,
        markRetailerAnnouncementRead,
        updateRetailerAnnouncementMember,
        fetchMonitoringOperations,
        syncDeliveryTodayData,
        startDeliveryDaySession,
        fetchDeliveryClosingHistory,
        offlineSync,
        fetchBillerWorkflowQueue,
        startOrderBilling,
        cancelOrderBilling,
        flagOrderIssueHold,
        resolveOrderIssueHold,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
};
