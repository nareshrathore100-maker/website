import type { Product, VisibilityRoleFlags, VisibilityRoleKey } from '../types';

export interface EffectiveProductVisibilityPayload {
  roleKey: VisibilityRoleKey;
  defaultFlags: VisibilityRoleFlags;
  byProductId: Record<string, VisibilityRoleFlags>;
}

const DEFAULT_FALLBACK_FLAGS: VisibilityRoleFlags = {
  showStock: false,
  showPurchaseRate: false,
  showSellingRate: false,
  showMrp: false,
  showDiscount: false,
  showSchemeBenefit: false,
  showSkuCode: false,
  showAvailableQuantity: false,
  showCartonQuantity: true,
  showLoosePieceQuantity: false,
  showOrderItemAmount: false,
  showEstimatedOrderTotal: false,
  showFinalInvoiceAmount: false,
  showBusyInvoiceAmountRef: false,
  showCollectionAmount: false,
  showPaymentAmount: false,
  showExportPriceInfo: false,
  showPrintPriceInfo: false,
};

export function getProductFlags(
  visibility: EffectiveProductVisibilityPayload | undefined,
  product?: Pick<Product, 'id'> | string
): VisibilityRoleFlags {
  if (!visibility) return DEFAULT_FALLBACK_FLAGS;
  const pid = typeof product === 'string' ? product : product?.id;
  if (pid && visibility.byProductId && visibility.byProductId[pid]) {
    return visibility.byProductId[pid];
  }
  return visibility.defaultFlags || DEFAULT_FALLBACK_FLAGS;
}
