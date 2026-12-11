import type { PharmacyInvoiceItem } from "@/types/pharmacy";

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

/**
 * Returns the line amount for a prescription/bill item.
 * Preserves an explicit user-entered customLineTotal when present so
 * odd totals (e.g., ₹100 for 3 tabs) do not drift on qty*unitPrice rounding.
 */
export function getPharmacyItemLineTotal(
  item: Pick<PharmacyInvoiceItem, "qty" | "unitPrice" | "customLineTotal" | "buyOutside">
): number {
  if (item.buyOutside) {
    return 0;
  }
  if (
    typeof item.customLineTotal === "number" &&
    Number.isFinite(item.customLineTotal) &&
    item.customLineTotal >= 0
  ) {
    return roundCurrency(item.customLineTotal);
  }
  const qty = Math.max(0, Number(item.qty) || 0);
  const rate = Math.max(0, Number(item.unitPrice) || 0);
  return roundCurrency(qty * rate);
}

export interface CalculatePharmacyTotalsInput {
  items: Array<Pick<PharmacyInvoiceItem, "qty" | "unitPrice" | "customLineTotal" | "buyOutside">>;
  discountPercent?: number;
  flatDiscountAmount?: number | null;
  customGrandTotal?: number | null;
  customAmountPaid?: number | null;
}

export interface CalculatedPharmacyTotals {
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  gstAmount: number;
  roundOff: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
}

export function calculatePharmacyTotals({
  items,
  discountPercent = 0,
  flatDiscountAmount = null,
  customGrandTotal = null,
  customAmountPaid = null,
}: CalculatePharmacyTotalsInput): CalculatedPharmacyTotals {
  let subtotal = 0;
  for (const item of items) {
    subtotal += getPharmacyItemLineTotal(item);
  }
  subtotal = roundCurrency(subtotal);

  let effectiveDiscountAmount = 0;
  let effectiveDiscountPercent = Math.max(0, Math.min(100, Number(discountPercent) || 0));

  if (
    typeof flatDiscountAmount === "number" &&
    Number.isFinite(flatDiscountAmount) &&
    flatDiscountAmount >= 0
  ) {
    effectiveDiscountAmount = roundCurrency(Math.min(subtotal, flatDiscountAmount));
    effectiveDiscountPercent =
      subtotal > 0 ? roundCurrency((effectiveDiscountAmount / subtotal) * 100) : 0;
  } else {
    effectiveDiscountAmount = roundCurrency((subtotal * effectiveDiscountPercent) / 100);
  }

  let grandTotal: number;
  let roundOff: number;

  if (
    typeof customGrandTotal === "number" &&
    Number.isFinite(customGrandTotal) &&
    customGrandTotal >= 0
  ) {
    grandTotal = roundCurrency(customGrandTotal);
    const derivedDiscount = subtotal - grandTotal;
    if (derivedDiscount >= 0) {
      effectiveDiscountAmount = roundCurrency(derivedDiscount);
      effectiveDiscountPercent =
        subtotal > 0 ? roundCurrency((effectiveDiscountAmount / subtotal) * 100) : 0;
      roundOff = 0;
    } else {
      // Custom payable above subtotal acts as manual adjustment / round-off
      effectiveDiscountAmount = 0;
      effectiveDiscountPercent = 0;
      roundOff = roundCurrency(grandTotal - subtotal);
    }
  } else {
    const netBeforeRound = Math.max(0, subtotal - effectiveDiscountAmount);
    grandTotal = Math.round(netBeforeRound);
    roundOff = roundCurrency(grandTotal - netBeforeRound);
  }

  const amountPaid =
    typeof customAmountPaid === "number" &&
    Number.isFinite(customAmountPaid) &&
    customAmountPaid >= 0
      ? roundCurrency(customAmountPaid)
      : grandTotal;

  const balanceDue = roundCurrency(Math.max(0, grandTotal - amountPaid));

  return {
    subtotal,
    discountPercent: effectiveDiscountPercent,
    discountAmount: effectiveDiscountAmount,
    gstAmount: 0,
    roundOff,
    grandTotal,
    amountPaid,
    balanceDue,
  };
}
