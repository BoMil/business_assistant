import { Transaction } from '../../../core/tenant/transactions';

/** Newest first by `from`; the ones without a date last. */
export function sortByDateDesc(items: Transaction[]): Transaction[] {
  const time = (t: Transaction) => (t.from ? Date.parse(t.from) : -Infinity);
  // Two undated ones give NaN (−∞ − −∞): keep their order.
  return [...items].sort((a, b) => time(b) - time(a) || 0);
}
