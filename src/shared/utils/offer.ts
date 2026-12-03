export interface OfferConfig {
  isOffer?: boolean | undefined;
  discountValue?: number | undefined;
  startDate?: Date | string | null | undefined;
  endDate?: Date | string | null | undefined;
}

export interface LegacyOfferEntity {
  offer?: number | undefined;
  offerStart?: Date | string | null | undefined;
  offerEnd?: Date | string | null | undefined;
}

/** Returns the active percentage discount if the offer is currently valid, otherwise 0. */
export const getActiveOfferDiscount = (
  offer: OfferConfig | null | undefined,
  now: Date = new Date(),
): number => {
  if (!offer?.isOffer) {
    return 0;
  }

  const startOk = !offer.startDate || now >= new Date(offer.startDate);
  const endOk = !offer.endDate || now <= new Date(offer.endDate);

  return startOk && endOk ? Number(offer.discountValue ?? 0) : 0;
};

/** Computes the discounted offer price (rounded) and best percentage discount. */
export const calculateBestOfferPrice = (
  regularPrice: number,
  productOffer?: OfferConfig | null,
  categoryOffer?: OfferConfig | null,
  now: Date = new Date(),
): { bestDiscount: number; offerPrice: number | null; finalPrice: number } => {
  const productDiscount = getActiveOfferDiscount(productOffer, now);
  const categoryDiscount = getActiveOfferDiscount(categoryOffer, now);
  const bestDiscount = Math.max(productDiscount, categoryDiscount);
  const offerPrice =
    bestDiscount > 0 ? Math.round(regularPrice - (regularPrice * bestDiscount) / 100) : null;

  return {
    bestDiscount,
    offerPrice,
    finalPrice: offerPrice ?? regularPrice,
  };
};

export const getActiveProductOffer = (product: LegacyOfferEntity | null | undefined): number => {
  if (!product || !product.offer || product.offer <= 0) return 0;

  const now = new Date();
  const start = product.offerStart ? new Date(product.offerStart) : null;
  const end = product.offerEnd ? new Date(product.offerEnd) : null;

  const validStart = start instanceof Date && !Number.isNaN(start.getTime());
  const validEnd = end instanceof Date && !Number.isNaN(end.getTime());

  if (!validStart && !validEnd) return product.offer;
  if (validStart && !validEnd && start) return now >= start ? product.offer : 0;
  if (!validStart && validEnd && end) return now <= end ? product.offer : 0;
  if (start && end && now >= start && now <= end) return product.offer;

  return 0;
};

export const getActiveCategoryOffer = (
  category: LegacyOfferEntity | null | undefined,
): number => {
  if (!category || !category.offer || category.offer <= 0) return 0;

  const now = new Date();
  const start = category.offerStart ? new Date(category.offerStart) : null;
  const end = category.offerEnd ? new Date(category.offerEnd) : null;

  if (!start && !end) return category.offer;
  if (start && !end) return now >= start ? category.offer : 0;
  if (!start && end) return now <= end ? category.offer : 0;
  if (start && end && now >= start && now <= end) return category.offer;

  return 0;
};
