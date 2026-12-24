/** DTOs of the Business `/assets` and `/categories` endpoints. */

/** `POST /assets` and `PUT /assets/{id}` body. */
export interface AssetRequest {
  name: string;
  categoryId: string | null;
  description: string | null;
  salePrice: number | null;
  rentalPrice: number | null;
  stockCount: number;
  imgUrl: string | null;
}

/** `GET /categories` item. */
export interface Category {
  id: string;
  name: string;
  imgUrl: string | null;
}

/** `POST /categories` and `PUT /categories/{id}` body. */
export interface CategoryRequest {
  name: string;
  imgUrl: string | null;
}
