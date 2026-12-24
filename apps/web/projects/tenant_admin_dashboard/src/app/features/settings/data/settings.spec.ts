import { TenantDetail } from 'shared/api';
import { CURRENCIES, currencyOptions, toSettingsValue, toUpdateRequest } from './settings';

const tenant = {
  name: 'Шатори Плус',
  primaryColor: '#1A237E',
  accentColor: '#FF6F00',
  errorColor: '#EB2E25',
  logoUrl: null,
  currency: 'RSD',
} as TenantDetail;

describe('currencyOptions', () => {
  it('offers the short list when the saved currency is in it', () => {
    expect(currencyOptions('EUR')).toEqual(CURRENCIES);
  });

  it('adds the saved currency when it is not in the list', () => {
    expect(currencyOptions('SEK')).toEqual([...CURRENCIES, 'SEK']);
  });
});

describe('settings form mapping', () => {
  it('shows no logo as an empty string', () => {
    expect(toSettingsValue(tenant)).toEqual({
      name: 'Шатори Плус',
      primaryColor: '#1A237E',
      accentColor: '#FF6F00',
      errorColor: '#EB2E25',
      logoUrl: '',
      currency: 'RSD',
    });
    expect(toSettingsValue({ ...tenant, logoUrl: 'https://blob/l.png' }).logoUrl).toBe(
      'https://blob/l.png',
    );
  });

  it('sends an empty logo as null, so the backend clears it, and trims the name', () => {
    const value = { ...toSettingsValue(tenant), name: '  Шатори  ' };
    expect(toUpdateRequest(value)).toEqual({
      name: 'Шатори',
      primaryColor: '#1A237E',
      accentColor: '#FF6F00',
      errorColor: '#EB2E25',
      logoUrl: null,
      currency: 'RSD',
    });
  });

  it('keeps a logo URL', () => {
    const value = { ...toSettingsValue(tenant), logoUrl: 'https://blob/l.png' };
    expect(toUpdateRequest(value).logoUrl).toBe('https://blob/l.png');
  });
});
