import { FormArray, FormControl, FormGroup } from '@angular/forms';
import {
  atLeastOne,
  combineDateTime,
  dateOrder,
  defaultPrice,
  defaultType,
  EventFormValue,
  hasEnd,
  quantity,
  toRequest,
} from './event-form';

const at = (h: number, m = 0) => new Date(2000, 0, 1, h, m);

describe('defaultType / hasEnd', () => {
  it('is Rental for Rental tenants, else the first known type, else Sale', () => {
    expect(defaultType('Rental', ['Sale'])).toBe('Rental');
    expect(defaultType('Farming', ['Production', 'Sale'])).toBe('Production');
    expect(defaultType('Farming', [])).toBe('Sale');
    expect(defaultType(undefined, [])).toBe('Sale');
  });

  it('only Rental has an end', () => {
    expect(hasEnd('Rental')).toBe(true);
    expect(hasEnd('Sale')).toBe(false);
  });
});

describe('defaultPrice', () => {
  it('takes the rental price for Rental and the sale price otherwise, null when missing', () => {
    expect(defaultPrice({ rentalPrice: 100, salePrice: 900 }, 'Rental')).toBe(100);
    expect(defaultPrice({ rentalPrice: 100, salePrice: 900 }, 'Sale')).toBe(900);
    expect(defaultPrice({ rentalPrice: null, salePrice: 900 }, 'Rental')).toBeNull();
  });
});

describe('combineDateTime', () => {
  it("puts the time's hours and minutes on the date's day", () => {
    expect(combineDateTime(new Date(2026, 11, 24), at(18, 30))).toEqual(
      new Date(2026, 11, 24, 18, 30),
    );
    expect(combineDateTime(new Date(2026, 11, 24), null)).toBeNull();
    expect(combineDateTime(null, at(9))).toBeNull();
  });
});

describe('validators', () => {
  const group = (
    fromDate: Date | null,
    fromTime: Date | null,
    toDate: Date | null,
    toTime: Date | null,
  ) =>
    new FormGroup({
      fromDate: new FormControl(fromDate),
      fromTime: new FormControl(fromTime),
      toDate: new FormControl(toDate),
      toTime: new FormControl(toTime),
    });
  const day = new Date(2026, 11, 24);

  it('dateOrder fails an end at or before the start, and passes otherwise or while incomplete', () => {
    expect(dateOrder(group(day, at(10), day, at(9)))).toEqual({ dateOrder: true });
    expect(dateOrder(group(day, at(10), day, at(10)))).toEqual({ dateOrder: true });
    expect(dateOrder(group(day, at(10), new Date(2026, 11, 25), at(9)))).toBeNull();
    expect(dateOrder(group(day, at(10), null, null))).toBeNull();
  });

  it('quantity needs a whole number of at least 1 (empty is left to required)', () => {
    expect(quantity(new FormControl(1))).toBeNull();
    expect(quantity(new FormControl(null))).toBeNull();
    expect(quantity(new FormControl(0))).toEqual({ quantity: true });
    expect(quantity(new FormControl(1.5))).toEqual({ quantity: true });
  });

  it('atLeastOne fails an empty array', () => {
    expect(atLeastOne(new FormArray<FormControl<number>>([]))).toEqual({ required: true });
    expect(atLeastOne(new FormArray([new FormControl(1)]))).toBeNull();
  });
});

describe('toRequest', () => {
  const value: EventFormValue = {
    type: 'Rental',
    title: '  Свадба ',
    description: '  ',
    fromDate: new Date(2026, 11, 24),
    fromTime: at(9),
    toDate: new Date(2026, 11, 25),
    toTime: at(18, 30),
    clientId: 'c1',
    assets: [{ assetId: 'a1', quantity: 2, price: 100 }],
    costs: [{ title: ' Превоз ', cost: 30, isIncludedInTotalCost: true }],
  };

  it('trims the texts, sends UTC instants and all location fields null without a location', () => {
    expect(toRequest(value, null)).toEqual({
      title: 'Свадба',
      description: null,
      from: new Date(2026, 11, 24, 9).toISOString(),
      to: new Date(2026, 11, 25, 18, 30).toISOString(),
      locationAddress: null,
      locationLatitude: null,
      locationLongitude: null,
      clientId: 'c1',
      assets: [{ assetId: 'a1', quantity: 2, price: 100 }],
      costs: [{ title: 'Превоз', cost: 30, isIncludedInTotalCost: true }],
    });
  });

  it('sends all three location fields for a location', () => {
    expect(
      toRequest(value, { address: 'Кнез Михаилова 1', latitude: 44.8, longitude: 20.4 }),
    ).toMatchObject({
      locationAddress: 'Кнез Михаилова 1',
      locationLatitude: 44.8,
      locationLongitude: 20.4,
    });
  });

  it('converts local times to UTC with the offset of each date, across the DST change', () => {
    const request = toRequest(
      {
        ...value,
        fromDate: new Date(2027, 2, 27),
        fromTime: at(10),
        toDate: new Date(2027, 2, 29),
        toTime: at(10),
      },
      null,
    );
    expect(request.from).toBe('2027-03-27T09:00:00.000Z');
    expect(request.to).toBe('2027-03-29T08:00:00.000Z');
  });

  it('sends no end for types without one', () => {
    expect(toRequest({ ...value, type: 'Sale' }, null).to).toBeNull();
  });
});
