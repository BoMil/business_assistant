import { Transaction } from '../../../core/tenant/transactions';
import { sortByDateDesc } from './client-list';

describe('sortByDateDesc', () => {
  const t = (id: string, from: string | null) => ({ id, from }) as Transaction;

  it('puts the newest first and the ones without a date last', () => {
    const items = [
      t('old', '2026-01-01T00:00:00Z'),
      t('none1', null),
      t('new', '2026-06-01T00:00:00Z'),
      t('none2', null),
    ];
    expect(sortByDateDesc(items).map((i) => i.id)).toEqual(['new', 'old', 'none1', 'none2']);
    expect(items[0].id).toBe('old');
  });
});
