export interface OfferConfig {
  isOffer?: boolean | undefined;
  discountValue?: number | undefined;
  startDate?: Date | string | null | undefined;
  endDate?: Date | string | null | undefined;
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
