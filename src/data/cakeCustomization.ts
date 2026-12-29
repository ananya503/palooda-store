import {
  CakeProductLike,
  CakeWeightOption,
  extractBaseProductId,
  getCakeWeightOptions,
} from "./cakeWeights";

export interface CakeCustomizationDetails {
  flavour: string;
  weight: string;
  customMessage: string;
  designRequirements: string;
  referenceImageDataUrl?: string;
  referenceImageName?: string;
}

export const PATISSERIE_CAKE_FLAVOURS: string[] = [
  "Signature Original (As Pictured)",
  "Belgian Dark Chocolate Truffle",
  "Classic Madagascar Vanilla",
  "Rich Choco-Vanilla (Vancho)",
  "Red Velvet Cream Cheese",
  "Lotus Biscoff Caramel",
  "Roasted Hazelnut Praline",
  "Butterscotch Praline Crunch",
  "Tender Coconut Fresh Cream",
  "Mocha Coffee Ganache",
];

/**
 * Returns selectable flavours tailored to a cake product.
 */
export function getAvailableCakeFlavours(product: CakeProductLike): string[] {
  const lower = `${product.name} ${product.category}`.toLowerCase();

  if (lower.includes("cheese")) {
    return [
      "Signature Original (As Pictured)",
      "Lotus Biscoff Cheesecake",
      "Blueberry Baked Cheesecake",
      "Belgian Chocolate Cheesecake",
      "Strawberry Cream Cheese",
    ];
  }

  return PATISSERIE_CAKE_FLAVOURS;
}

/**
 * Compresses an uploaded reference image to a lightweight JPEG Data URL (~40–80 KB)
 * so it persists reliably in localStorage and travels to Cart & Checkout.
 */
export function compressReferenceImage(
  file: File,
  maxDimension = 640,
  quality = 0.74
): Promise<{ dataUrl: string; fileName: string }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please upload a valid image file (JPG, PNG, WEBP)."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Unable to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({
            dataUrl: String(reader.result || ""),
            fileName: file.name,
          });
          return;
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const compressedDataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve({
          dataUrl: compressedDataUrl,
          fileName: file.name,
        });
      };
      img.src = String(reader.result || "");
    };

    reader.readAsDataURL(file);
  });
}

function computeCustomizationHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) % 899;
  }
  return hash + 100; // 3-digit suffix 100..998 (distinct from standard weight slots 001..009)
}

/**
 * Checks whether a customization object contains custom shopper selections.
 */
export function hasActiveCustomization(
  details?: CakeCustomizationDetails | null
): boolean {
  if (!details) return false;
  return Boolean(
    (details.flavour &&
      details.flavour !== "Signature Original (As Pictured)") ||
      details.customMessage?.trim() ||
      details.designRequirements?.trim() ||
      details.referenceImageDataUrl
  );
}

/**
 * Creates a cart-ready cake product with a deterministic ID per customization
 * while preserving `parentProductId` for WooCommerce order creation.
 */
export function buildCustomizedCartProduct<T extends CakeProductLike>(
  product: T,
  weightOption: CakeWeightOption,
  customization: CakeCustomizationDetails
): T & {
  parentProductId: number;
  variationId?: number;
  customization: CakeCustomizationDetails;
} {
  const baseId = extractBaseProductId(product);
  const options = getCakeWeightOptions(product);

  const normalizedCustomization: CakeCustomizationDetails = {
    flavour:
      customization.flavour?.trim() || "Signature Original (As Pictured)",
    weight: weightOption.label,
    customMessage: (customization.customMessage || "").trim(),
    designRequirements: (customization.designRequirements || "").trim(),
    referenceImageDataUrl: customization.referenceImageDataUrl,
    referenceImageName: customization.referenceImageName,
  };

  const signature = [
    baseId,
    normalizedCustomization.weight.toLowerCase(),
    normalizedCustomization.flavour.toLowerCase(),
    normalizedCustomization.customMessage.toLowerCase(),
    normalizedCustomization.designRequirements.toLowerCase(),
    normalizedCustomization.referenceImageName || "",
    (normalizedCustomization.referenceImageDataUrl || "").slice(-32),
  ].join("|");

  const customCartId = baseId * 1000 + computeCustomizationHash(signature);

  return {
    ...product,
    id: customCartId,
    parentProductId: baseId,
    variationId: weightOption.variationId,
    weight: weightOption.label,
    price: weightOption.price,
    weightOptions: options,
    customization: normalizedCustomization,
  };
}