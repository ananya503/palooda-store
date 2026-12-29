export interface CakeWeightOption {
  label: string; // e.g. "0.5 kg", "1 kg", "1.5 kg", "2 kg"
  kg: number;
  price: number;
  variationId?: number;
}

export interface CakeWeightRule {
  defaultWeight?: string;
  options: CakeWeightOption[];
}

export interface CakeProductLike {
  id: number;
  parentProductId?: number;
  variationId?: number;
  name: string;
  subtitle?: string;
  category: string;
  categories?: string[];
  weight?: string;
  price: number;
  eggless?: boolean;
  tag?: string;
  image: string;
  rawImage?: string;
  permalink?: string;
  weightOptions?: CakeWeightOption[];
}

/**
 * PER-CAKE WEIGHT & PRICE CONFIGURATION
 * Keyed by normalized cake name (lowercase) or exact WooCommerce product ID (as string).
 * Customize available weights and exact prices per cake here.
 */
export const CAKE_WEIGHT_CONFIG: Record<string, CakeWeightRule> = {
  macafio: {
    defaultWeight: "1 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 690 },
      { label: "1 kg", kg: 1, price: 1250 },
      { label: "1.5 kg", kg: 1.5, price: 1850 },
      { label: "2 kg", kg: 2, price: 2400 },
    ],
  },
  "japanese choco": {
    defaultWeight: "1 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 720 },
      { label: "1 kg", kg: 1, price: 1300 },
      { label: "1.5 kg", kg: 1.5, price: 1920 },
      { label: "2 kg", kg: 2, price: 2500 },
    ],
  },
  "japanese milk": {
    defaultWeight: "1 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 690 },
      { label: "1 kg", kg: 1, price: 1250 },
      { label: "1.5 kg", kg: 1.5, price: 1850 },
      { label: "2 kg", kg: 2, price: 2400 },
    ],
  },
  "lotus biscoff cheese": {
    defaultWeight: "0.5 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 850 },
      { label: "1 kg", kg: 1, price: 1600 },
    ],
  },
  "belgium unique": {
    defaultWeight: "1 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 750 },
      { label: "1 kg", kg: 1, price: 1380 },
      { label: "2 kg", kg: 2, price: 2650 },
    ],
  },
  ferrero: {
    defaultWeight: "1 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 780 },
      { label: "1 kg", kg: 1, price: 1450 },
      { label: "2 kg", kg: 2, price: 2800 },
    ],
  },
  raffaello: {
    defaultWeight: "1 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 760 },
      { label: "1 kg", kg: 1, price: 1400 },
      { label: "2 kg", kg: 2, price: 2700 },
    ],
  },
  "royal chocolate": {
    defaultWeight: "1 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 700 },
      { label: "1 kg", kg: 1, price: 1280 },
      { label: "1.5 kg", kg: 1.5, price: 1890 },
      { label: "2 kg", kg: 2, price: 2480 },
    ],
  },
  "tender coconut": {
    defaultWeight: "1 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 620 },
      { label: "1 kg", kg: 1, price: 1150 },
      { label: "1.5 kg", kg: 1.5, price: 1700 },
      { label: "2 kg", kg: 2, price: 2200 },
    ],
  },
  "fig & honey": {
    defaultWeight: "1 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 650 },
      { label: "1 kg", kg: 1, price: 1200 },
      { label: "2 kg", kg: 2, price: 2320 },
    ],
  },
  dryfruit: {
    defaultWeight: "1 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 680 },
      { label: "1 kg", kg: 1, price: 1250 },
      { label: "2 kg", kg: 2, price: 2400 },
    ],
  },
  "white nut cake": {
    defaultWeight: "1 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 640 },
      { label: "1 kg", kg: 1, price: 1180 },
      { label: "2 kg", kg: 2, price: 2280 },
    ],
  },
  "red bee cake": {
    defaultWeight: "1 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 650 },
      { label: "1 kg", kg: 1, price: 1200 },
      { label: "1.5 kg", kg: 1.5, price: 1780 },
      { label: "2 kg", kg: 2, price: 2300 },
    ],
  },
  "nutty fantasy": {
    defaultWeight: "1 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 680 },
      { label: "1 kg", kg: 1, price: 1250 },
      { label: "2 kg", kg: 2, price: 2400 },
    ],
  },
  "nutty bubbly": {
    defaultWeight: "1 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 690 },
      { label: "1 kg", kg: 1, price: 1260 },
      { label: "2 kg", kg: 2, price: 2420 },
    ],
  },
  "classic vanilla cake": {
    defaultWeight: "0.5 kg",
    options: [
      { label: "0.5 kg", kg: 0.5, price: 480 },
      { label: "1 kg", kg: 1, price: 890 },
      { label: "1.5 kg", kg: 1.5, price: 1320 },
      { label: "2 kg", kg: 2, price: 1720 },
    ],
  },
};

function normalizeCakeKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^\w\s&]/g, "")
    .trim();
}

function roundToTen(amount: number): number {
  return Math.max(99, Math.round(amount / 10) * 10);
}

export function extractBaseProductId(product: {
  id: number;
  parentProductId?: number;
}): number {
  if (product.parentProductId) return Number(product.parentProductId);
  const numId = Number(product.id);
  return numId >= 1000000 ? Math.floor(numId / 1000) : numId;
}

/**
 * Returns true only for whole cakes (excludes Lov'u'da cake cans, sweet boxes, pastries, faloodas).
 */
export function isWeightedCakeProduct(product: CakeProductLike): boolean {
  if (product.weightOptions && product.weightOptions.length > 1) return true;

  const baseId = String(extractBaseProductId(product));
  const normName = normalizeCakeKey(product.name);
  if (CAKE_WEIGHT_CONFIG[baseId] || CAKE_WEIGHT_CONFIG[normName]) {
    return true;
  }

  const allCats = [product.category, ...(product.categories || [])]
    .join(" ")
    .toLowerCase();
  const combined = `${product.name} ${allCats} ${product.weight || ""}`.toLowerCase();

  // Exclude grab-and-go cans, jars, slices, sweet boxes, drinks
  if (
    combined.includes("lov u da") ||
    combined.includes("lov'u'da") ||
    combined.includes("lovuda") ||
    combined.includes("cake can") ||
    combined.includes("pull-tab") ||
    combined.includes("sweet box") ||
    combined.includes("diwali") ||
    combined.includes("falooda") ||
    combined.includes("continental") ||
    combined.includes("pastry") ||
    combined.includes("cupcake") ||
    combined.includes("jar")
  ) {
    return false;
  }

  // Match cake categories or cake names
  return (
    allCats.includes("cake") ||
    allCats.includes("ganache") ||
    allCats.includes("chocolate") ||
    allCats.includes("vanilla") ||
    allCats.includes("butter") ||
    allCats.includes("fresh fruit") ||
    allCats.includes("dry fruit") ||
    allCats.includes("almond") ||
    allCats.includes("honey") ||
    allCats.includes("premium") ||
    normName.includes("cake") ||
    normName.includes("gateau") ||
    normName.includes("truffle") ||
    normName.includes("vancho") ||
    normName.includes("biscoff")
  );
}

function findConfiguredRule(product: CakeProductLike): CakeWeightRule | null {
  const baseId = String(extractBaseProductId(product));
  if (CAKE_WEIGHT_CONFIG[baseId]) return CAKE_WEIGHT_CONFIG[baseId];

  const normName = normalizeCakeKey(product.name);
  if (CAKE_WEIGHT_CONFIG[normName]) return CAKE_WEIGHT_CONFIG[normName];

  // Partial name match for configured specialty cakes
  for (const [key, rule] of Object.entries(CAKE_WEIGHT_CONFIG)) {
    if (key.length > 4 && normName.includes(key)) {
      return rule;
    }
  }

  return null;
}

/**
 * Resolves available weights & corresponding prices for a cake product.
 */
export function getCakeWeightOptions(
  product: CakeProductLike
): CakeWeightOption[] {
  if (!isWeightedCakeProduct(product)) return [];

  // 1. Explicit per-cake configuration
  const configured = findConfiguredRule(product);
  if (configured && configured.options.length > 0) {
    return configured.options;
  }

  // 2. Live backend variations if attached on product
  if (product.weightOptions && product.weightOptions.length > 0) {
    return product.weightOptions;
  }

  // 3. Smart tier derivation from the cake's base WooCommerce price
  const basePrice = Number(product.price) || 950;

  // On palooda.com, prices >= ₹750 represent the 1 kg base cake price
  if (basePrice >= 750) {
    return [
      { label: "0.5 kg", kg: 0.5, price: roundToTen(basePrice * 0.55) },
      { label: "1 kg", kg: 1, price: basePrice },
      { label: "1.5 kg", kg: 1.5, price: roundToTen(basePrice * 1.48) },
      { label: "2 kg", kg: 2, price: roundToTen(basePrice * 1.92) },
    ];
  }

  // Base price < ₹750 represents a 0.5 kg base cake price
  return [
    { label: "0.5 kg", kg: 0.5, price: basePrice },
    { label: "1 kg", kg: 1, price: roundToTen(basePrice * 1.85) },
    { label: "1.5 kg", kg: 1.5, price: roundToTen(basePrice * 2.75) },
    { label: "2 kg", kg: 2, price: roundToTen(basePrice * 3.6) },
  ];
}

export function getDefaultCakeWeight(
  product: CakeProductLike
): CakeWeightOption | null {
  const options = getCakeWeightOptions(product);
  if (options.length === 0) return null;

  // Preserve current weight if already set on a cart item (e.g. "0.5 kg")
  if (product.weight) {
    const existing = options.find(
      (o) => o.label.toLowerCase() === product.weight?.toLowerCase()
    );
    if (existing) return existing;
  }

  const configured = findConfiguredRule(product);
  if (configured?.defaultWeight) {
    const match = options.find(
      (o) => o.label.toLowerCase() === configured.defaultWeight?.toLowerCase()
    );
    if (match) return match;
  }

  // Default to the option matching the catalog's listed price, or first option (0.5 kg)
  return options.find((o) => o.price === product.price) || options[0];
}

const WEIGHT_SLOT_CODES: Record<string, number> = {
  "0.5 kg": 1,
  "1 kg": 2,
  "1.5 kg": 3,
  "2 kg": 4,
  "2.5 kg": 5,
  "3 kg": 6,
};

export function getWeightedCartItemId(
  baseProductId: number,
  weightLabel: string,
  optionIndex = 0
): number {
  const cleanBase =
    baseProductId >= 1000000
      ? Math.floor(baseProductId / 1000)
      : baseProductId;
  const code =
    WEIGHT_SLOT_CODES[weightLabel.toLowerCase().trim()] || optionIndex + 1;
  return cleanBase * 1000 + code;
}

/**
 * Builds a cart-ready product entry with a unique ID per (cake + weight)
 * so shoppers can add both 0.5 kg and 1 kg of the same cake to their bag.
 */
export function buildWeightedCartProduct<T extends CakeProductLike>(
  product: T,
  selectedOption?: CakeWeightOption | null
): T & { parentProductId: number; variationId?: number } {
  const baseId = extractBaseProductId(product);

  if (!selectedOption) {
    return {
      ...product,
      id: baseId,
      parentProductId: baseId,
    };
  }

  const options = getCakeWeightOptions(product);
  const idx = Math.max(
    0,
    options.findIndex((o) => o.label === selectedOption.label)
  );

  return {
    ...product,
    id: getWeightedCartItemId(baseId, selectedOption.label, idx),
    parentProductId: baseId,
    variationId: selectedOption.variationId,
    weight: selectedOption.label,
    price: selectedOption.price,
    weightOptions: options,
  };
}