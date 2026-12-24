import { locationFields, locationOf, toLocation } from './location';

describe('locationOf / locationFields', () => {
  it('reads a location only when all three fields are set', () => {
    expect(
      locationOf({ locationAddress: 'Београд', locationLatitude: 44.8, locationLongitude: 20.4 }),
    ).toEqual({ address: 'Београд', latitude: 44.8, longitude: 20.4 });
    expect(
      locationOf({ locationAddress: 'Београд', locationLatitude: null, locationLongitude: 20.4 }),
    ).toBeNull();
    expect(
      locationOf({ locationAddress: null, locationLatitude: 44.8, locationLongitude: 20.4 }),
    ).toBeNull();
  });

  it('keeps a latitude or longitude of 0', () => {
    expect(locationOf({ locationAddress: 'X', locationLatitude: 0, locationLongitude: 0 })).toEqual(
      {
        address: 'X',
        latitude: 0,
        longitude: 0,
      },
    );
  });

  it('writes all three request fields, or all null', () => {
    expect(locationFields({ address: 'Београд', latitude: 44.8, longitude: 20.4 })).toEqual({
      locationAddress: 'Београд',
      locationLatitude: 44.8,
      locationLongitude: 20.4,
    });
    expect(locationFields(null)).toEqual({
      locationAddress: null,
      locationLatitude: null,
      locationLongitude: null,
    });
  });
});

describe('toLocation', () => {
  it('maps the suggestion text and the place coordinates', () => {
    expect(toLocation('Кнез Михаилова 1, Београд', { lat: () => 44.81, lng: () => 20.46 })).toEqual(
      {
        address: 'Кнез Михаилова 1, Београд',
        latitude: 44.81,
        longitude: 20.46,
      },
    );
  });

  it('is null without coordinates or text', () => {
    expect(toLocation('Београд', null)).toBeNull();
    expect(toLocation('Београд', undefined)).toBeNull();
    expect(toLocation('', { lat: () => 1, lng: () => 2 })).toBeNull();
  });
});
