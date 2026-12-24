import { AbstractControl, ValidationErrors } from '@angular/forms';
import { TenantType } from 'shared/api';
import { Asset } from '../../../core/business/business.models';
import { Location, locationFields } from '../../../core/location/location';
import { TransactionType } from '../../../core/tenant/transactions';
import { UpdateTransactionRequest } from './events.models';

/**
 * Only Rental spans time and needs an end; the other types have one date and time (`from`). Mobile builds only Rental
 * (start and end, each a date and a time), so the rule for the others follows the plan: `from` is their date.
 */
export function hasEnd(type: TransactionType): boolean {
  return type === 'Rental';
}

/** Rental tenants create Rental; others the first type they already have, else Sale. */
export function defaultType(
  tenantType: TenantType | undefined,
  known: TransactionType[],
): TransactionType {
  return tenantType === 'Rental' ? 'Rental' : (known[0] ?? 'Sale');
}

/** A new line's price: the rental price for Rental, else the sale price; null (to be entered) when the product has none. */
export function defaultPrice(
  asset: Pick<Asset, 'rentalPrice' | 'salePrice'>,
  type: TransactionType,
): number | null {
  return type === 'Rental' ? asset.rentalPrice : asset.salePrice;
}

/** The date's day at the time's hours and minutes; null unless both are set. */
export function combineDateTime(date: Date | null, time: Date | null): Date | null {
  return date && time
    ? new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
        time.getHours(),
        time.getMinutes(),
      )
    : null;
}

/** Form-group validator, error key `dateOrder`: the end (when set) must be after the start. */
export function dateOrder(group: AbstractControl): ValidationErrors | null {
  const v = group.getRawValue() as Pick<
    EventFormValue,
    'fromDate' | 'fromTime' | 'toDate' | 'toTime'
  >;
  const from = combineDateTime(v.fromDate, v.fromTime);
  const to = combineDateTime(v.toDate, v.toTime);
  return from && to && to.getTime() <= from.getTime() ? { dateOrder: true } : null;
}

/** Error key `quantity`: a whole number of at least 1. */
export function quantity(control: AbstractControl): ValidationErrors | null {
  const value = control.value as number | null;
  return value === null || (Number.isInteger(value) && value >= 1) ? null : { quantity: true };
}

/** Form-array validator, error key `required`: at least one item (the backend needs one asset line). */
export function atLeastOne(array: AbstractControl): ValidationErrors | null {
  return (array.value as unknown[]).length > 0 ? null : { required: true };
}

export interface EventFormValue {
  type: TransactionType;
  title: string;
  description: string;
  fromDate: Date | null;
  fromTime: Date | null;
  toDate: Date | null;
  toTime: Date | null;
  clientId: string | null;
  assets: { assetId: string | null; quantity: number | null; price: number | null }[];
  costs: { title: string; cost: number | null; isIncludedInTotalCost: boolean }[];
}

/** The request body from a valid form, with the picked location (all three fields, or all null). `to` only for types that have an end. */
export function toRequest(
  value: EventFormValue,
  location: Location | null,
): UpdateTransactionRequest {
  return {
    title: value.title.trim(),
    description: value.description.trim() || null,
    from: combineDateTime(value.fromDate, value.fromTime)?.toISOString() ?? null,
    to: hasEnd(value.type)
      ? (combineDateTime(value.toDate, value.toTime)?.toISOString() ?? null)
      : null,
    ...locationFields(location),
    clientId: value.clientId,
    assets: value.assets.map((a) => ({
      assetId: a.assetId!,
      quantity: a.quantity ?? 0,
      price: a.price ?? 0,
    })),
    costs: value.costs.map((c) => ({
      title: c.title.trim(),
      cost: c.cost ?? 0,
      isIncludedInTotalCost: c.isIncludedInTotalCost,
    })),
  };
}
