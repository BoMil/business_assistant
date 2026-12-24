import { moneyFormat, readTypes, toggleType, transactionsNoun } from './transactions';

describe('moneyFormat', () => {
  it('uses the tenant currency when it is an ISO code', () => {
    expect(moneyFormat('en', 'EUR').resolvedOptions().currency).toBe('EUR');
  });

  it('is a plain number without a valid currency', () => {
    expect(moneyFormat('en', null).resolvedOptions().style).toBe('decimal');
    expect(moneyFormat('en', 'eu').resolvedOptions().style).toBe('decimal');
  });
});

describe('transactionsNoun', () => {
  it('calls them events for Rental tenants and transactions otherwise', () => {
    expect(transactionsNoun('Rental')).toBe('events');
    expect(transactionsNoun('Farming')).toBe('transactions');
    expect(transactionsNoun(undefined)).toBe('transactions');
  });
});

describe('readTypes / toggleType', () => {
  it('reads one or repeated types in a fixed order, dropping unknown values and duplicates', () => {
    expect(readTypes(undefined)).toEqual([]);
    expect(readTypes('Sale')).toEqual(['Sale']);
    expect(readTypes(['Production', 'Rental', 'Rental', 'Gift'])).toEqual(['Rental', 'Production']);
  });

  it('adds and removes a type, and removes the param when none is left', () => {
    expect(toggleType([], 'Sale', true)).toEqual(['Sale']);
    expect(toggleType(['Sale'], 'Rental', true)).toEqual(['Rental', 'Sale']);
    expect(toggleType(['Rental', 'Sale'], 'Rental', false)).toEqual(['Sale']);
    expect(toggleType(['Sale'], 'Sale', false)).toBeNull();
  });
});
