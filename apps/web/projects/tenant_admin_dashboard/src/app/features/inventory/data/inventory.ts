import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Form-group validator, error key `priceRequired`: a product needs a rental price, a sale price or both (like mobile). */
export function priceRequired(group: AbstractControl): ValidationErrors | null {
  const { rentalPrice, salePrice } = group.value as {
    rentalPrice: number | null;
    salePrice: number | null;
  };
  return rentalPrice === null && salePrice === null ? { priceRequired: true } : null;
}
