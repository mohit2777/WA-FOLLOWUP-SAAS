const REAL_ESTATE_TERMS = [
  "bhk",
  "flat",
  "apartment",
  "villa",
  "plot",
  "commercial",
  "office",
  "retail",
  "property",
  "project",
  "site visit",
  "broker",
  "rent",
  "rental",
  "lease",
  "buy",
  "invest",
  "investment",
  "possession",
  "amenities",
];

const COMMERCIAL_QUESTION_TERMS = [
  "price",
  "pricing",
  "cost",
  "payment",
  "emi",
  "loan",
  "floor plan",
  "brochure",
  "map",
  "photo",
  "image",
  "availability",
  "available",
  "discount",
];

export function hasRealEstateIntent(text: string) {
  const normalized = text.toLowerCase();
  return REAL_ESTATE_TERMS.some((term) => normalized.includes(term));
}

export function askedRealEstatePriceOrAssetQuestion(text: string) {
  const normalized = text.toLowerCase();
  return COMMERCIAL_QUESTION_TERMS.some((term) => normalized.includes(term));
}
