/** A search the backend rejected because of its location filter (`400` on `geography`). */
export class GeographySearchError extends Error {}

/** A search the backend rejected because of its delivery filter (`400` on `shipping`). */
export class ShippingSearchError extends Error {}
