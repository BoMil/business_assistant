import { transactionTotals } from './totals';

describe('transactionTotals', () => {
  it('charges assets plus included costs and nets out all costs', () => {
    expect(
      transactionTotals(
        [
          { quantity: 2, price: 100 },
          { quantity: 3, price: 50 },
        ],
        [
          { cost: 40, isIncludedInTotalCost: true },
          { cost: 25, isIncludedInTotalCost: false },
          { cost: 10, isIncludedInTotalCost: false },
        ],
      ),
    ).toEqual({
      assetsValue: 350,
      includedCosts: 40,
      notIncludedCosts: 35,
      charged: 390,
      costsTotal: 75,
      net: 315,
    });
  });

  it('is all zeros without lines, and can go negative', () => {
    expect(transactionTotals([], [])).toEqual({
      assetsValue: 0,
      includedCosts: 0,
      notIncludedCosts: 0,
      charged: 0,
      costsTotal: 0,
      net: 0,
    });
    expect(
      transactionTotals([{ quantity: 1, price: 10 }], [{ cost: 30, isIncludedInTotalCost: false }])
        .net,
    ).toBe(-20);
  });
});
