import { FormControl, FormGroup } from '@angular/forms';
import { priceRequired } from './inventory';

describe('priceRequired', () => {
  const group = (rentalPrice: number | null, salePrice: number | null) =>
    new FormGroup({
      rentalPrice: new FormControl(rentalPrice),
      salePrice: new FormControl(salePrice),
    });

  it('fails without both prices', () => {
    expect(priceRequired(group(null, null))).toEqual({ priceRequired: true });
  });

  it('passes with either price or both, also 0', () => {
    expect(priceRequired(group(0, null))).toBeNull();
    expect(priceRequired(group(null, 500))).toBeNull();
    expect(priceRequired(group(100, 500))).toBeNull();
  });
});
