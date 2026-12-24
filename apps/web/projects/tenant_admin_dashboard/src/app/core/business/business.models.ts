/**
 * Business DTOs used by more than one feature. A client's location is set only when address, latitude and longitude
 * all are.
 */

/** `GET /clients` item and `GET /clients/{id}`. */
export interface Client {
  id: string;
  name: string;
  phoneNumber: string;
  email: string;
  locationAddress: string | null;
  locationLatitude: number | null;
  locationLongitude: number | null;
  description: string | null;
}

/** `GET /assets` and `GET /assets/paged` item. `categoryName` is null without a category. */
export interface Asset {
  id: string;
  name: string;
  categoryId: string | null;
  categoryName: string | null;
  description: string | null;
  salePrice: number | null;
  rentalPrice: number | null;
  stockCount: number;
  imgUrl: string | null;
}
