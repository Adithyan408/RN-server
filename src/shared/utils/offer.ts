export interface OfferConfig {
  isOffer?: boolean | undefined;
  discountValue?: number | undefined;
  startDate?: Date | string | null | undefined;
  endDate?: Date | string | null | undefined;
}

export interface LegacyOfferEntity {
  offer?: number | OfferConfig | null | undefined;
  offerStart?: Date | string | null | undefined;
  offerEnd?: Date | string | null | undefined;
}

const normalizeOfferInput = (
  input: number | OfferConfig | LegacyOfferEntity | null | undefined,
): { amount: number; startRaw?: Date | string | null; endRaw?: Date | string | null } => {
  if (input === null || input === undefined) {
    return { amount: 0 };
  }
  if (typeof input === 'number') {
    return { amount: input };
  }
  if ('isOffer' in input || 'discountValue' in input) {
    const cfg = input as OfferConfig;
    if (!cfg.isOffer) return { amount: 0 };
    return {
      amount: Number(cfg.discountValue ?? 0),
      startRaw: cfg.startDate ?? null,
      endRaw: cfg.endDate ?? null,
    };
  }
  const legacy = input as LegacyOfferEntity;
  if (legacy.offer && typeof legacy.offer === 'object') {
    return normalizeOfferInput(legacy.offer);
  }
  return {
    amount: typeof legacy.offer === 'number' ? legacy.offer : 0,
    startRaw: legacy.offerStart ?? null,
    endRaw: legacy.offerEnd ?? null,
  };
};

export const getActiveProductOffer = (
  product: number | OfferConfig | LegacyOfferEntity | null | undefined,
): number => {
  const { amount, startRaw, endRaw } = normalizeOfferInput(product);
  if (!amount || amount <= 0) return 0;

  const now = new Date();
  const start = startRaw ? new Date(startRaw) : null;
  const end = endRaw ? new Date(endRaw) : null;

  const validStart = start instanceof Date && !Number.isNaN(start.getTime());
  const validEnd = end instanceof Date && !Number.isNaN(end.getTime());

  if (!validStart && !validEnd) return amount;
  if (validStart && !validEnd && start) return now >= start ? amount : 0;
  if (!validStart && validEnd && end) return now <= end ? amount : 0;
  if (validStart && validEnd && start && end && now >= start && now <= end) return amount;

  return 0;
};

export const getActiveCategoryOffer = (
  category: number | OfferConfig | LegacyOfferEntity | null | undefined,
): number => {
  const { amount, startRaw, endRaw } = normalizeOfferInput(category);
  if (!amount || amount <= 0) return 0;

  const now = new Date();
  const start = startRaw ? new Date(startRaw) : null;
  const end = endRaw ? new Date(endRaw) : null;

  const validStart = start instanceof Date && !Number.isNaN(start.getTime());
  const validEnd = end instanceof Date && !Number.isNaN(end.getTime());

  if (!validStart && !validEnd) return amount;
  if (validStart && !validEnd && start) return now >= start ? amount : 0;
  if (!validStart && validEnd && end) return now <= end ? amount : 0;
  if (validStart && validEnd && start && end && now >= start && now <= end) return amount;

  return 0;
};

/** Returns the active percentage discount if the offer is currently valid, otherwise 0. */
export const getActiveOfferDiscount = (
  offer: OfferConfig | null | undefined,
  _now: Date = new Date(),
): number => {
  return getActiveProductOffer(offer);
};

/** Computes the discounted offer price (rounded) and best percentage discount. */
export const calculateBestOfferPrice = (
  regularPrice: number,
  productOffer?: OfferConfig | LegacyOfferEntity | number | null,
  categoryOffer?: OfferConfig | LegacyOfferEntity | number | null,
  _now: Date = new Date(),
): { bestDiscount: number; offerPrice: number | null; finalPrice: number } => {
  const productDiscount = getActiveProductOffer(productOffer);
  const categoryDiscount = getActiveCategoryOffer(categoryOffer);
  const bestDiscount = Math.max(productDiscount, categoryDiscount);
  const offerPrice =
    bestDiscount > 0 ? Math.round(regularPrice - (regularPrice * bestDiscount) / 100) : null;

  return {
    bestDiscount,
    offerPrice,
    finalPrice: offerPrice ?? regularPrice,
  };
};
