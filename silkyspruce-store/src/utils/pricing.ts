export interface StoreSaleConfig {
  sale_active: boolean;
  sale_percentage: number;
  sale_label?: string | null;
}

export function getDiscountedPrice(basePrice: number, sale?: StoreSaleConfig | null) {
  const pct = sale?.sale_active && Number(sale.sale_percentage) > 0 ? Number(sale.sale_percentage) : 0;
  if (pct <= 0) {
    return {
      isOnSale: false,
      originalPrice: basePrice,
      finalPrice: basePrice,
      percentage: 0,
      label: '',
    };
  }

  const finalPrice = Math.round(basePrice * (1 - pct / 100));
  return {
    isOnSale: true,
    originalPrice: basePrice,
    finalPrice,
    percentage: pct,
    label: sale?.sale_label?.trim() || `${pct}% OFF`,
  };
}