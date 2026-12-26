export function isCustomerOperativeAccountProduct(product: { category: string; productTypeCode: string }): boolean {
  return product.category === "DEPOSIT" && (product.productTypeCode === "01" || product.productTypeCode === "02");
}
