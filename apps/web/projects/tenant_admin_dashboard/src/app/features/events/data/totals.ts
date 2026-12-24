/** Money of one transaction, the same formula as the statistics. */
export interface Totals {
  /** Σ quantity × price. */
  assetsValue: number;
  includedCosts: number;
  notIncludedCosts: number;
  /** Charged to the client: assets + included costs. */
  charged: number;
  /** All costs, included or not. */
  costsTotal: number;
  /** charged − all costs. */
  net: number;
}

export function transactionTotals(
  assets: readonly { quantity: number; price: number }[],
  costs: readonly { cost: number; isIncludedInTotalCost: boolean }[],
): Totals {
  const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);
  const assetsValue = sum(assets.map((a) => a.quantity * a.price));
  const includedCosts = sum(costs.filter((c) => c.isIncludedInTotalCost).map((c) => c.cost));
  const notIncludedCosts = sum(costs.filter((c) => !c.isIncludedInTotalCost).map((c) => c.cost));
  const charged = assetsValue + includedCosts;
  const costsTotal = includedCosts + notIncludedCosts;
  return {
    assetsValue,
    includedCosts,
    notIncludedCosts,
    charged,
    costsTotal,
    net: charged - costsTotal,
  };
}
