/** A picked place. The backend keeps a location only when address, latitude and longitude are all set. */
export interface Location {
  address: string;
  latitude: number;
  longitude: number;
}

/** The location fields of the Business client and transaction DTOs and requests. */
export interface LocationFields {
  locationAddress: string | null;
  locationLatitude: number | null;
  locationLongitude: number | null;
}

/** The DTO's location, or null unless all three fields are set. */
export function locationOf(fields: LocationFields): Location | null {
  const {
    locationAddress: address,
    locationLatitude: latitude,
    locationLongitude: longitude,
  } = fields;
  return address && latitude !== null && longitude !== null
    ? { address, latitude, longitude }
    : null;
}

/** The request fields: all three, or all null. */
export function locationFields(location: Location | null): LocationFields {
  return {
    locationAddress: location?.address ?? null,
    locationLatitude: location?.latitude ?? null,
    locationLongitude: location?.longitude ?? null,
  };
}

/** A suggestion's text with the place's coordinates; null without coordinates (the backend would drop it). */
export function toLocation(
  address: string,
  position: { lat(): number; lng(): number } | null | undefined,
): Location | null {
  return address && position
    ? { address, latitude: position.lat(), longitude: position.lng() }
    : null;
}
