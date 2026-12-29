"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ImagePlus,
  MessageSquareHeart,
  Palette,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  CakeProductLike,
  CakeWeightOption,
  getCakeWeightOptions,
  getDefaultCakeWeight,
} from "../data/cakeWeights";
import {
  CakeCustomizationDetails,
  compressReferenceImage,
  getAvailableCakeFlavours,
} from "../data/cakeCustomization";

interface CakeCustomizerModalProps {
  product: CakeProductLike | null;
  isOpen: boolean;
  initialWeightOption?: CakeWeightOption | null;
  initialCustomization?: CakeCustomizationDetails | null;
  submitLabel?: string;
  onClose: () => void;
  onConfirm: (
    selectedWeight: CakeWeightOption,
    customization: CakeCustomizationDetails
  ) => void;
}

const FALLBACK_CAKE_THUMB =
  "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=500&q=80";

export default function CakeCustomizerModal({
  product,
  isOpen,
  initialWeightOption,
  initialCustomization,
  submitLabel,
  onClose,
  onConfirm,
}: CakeCustomizerModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const weightOptions = useMemo(
    () => (product ? getCakeWeightOptions(product) : []),
    [product]
  );

  const flavourOptions = useMemo(
    () => (product ? getAvailableCakeFlavours(product) : []),
    [product]
  );

  const [selectedWeight, setSelectedWeight] =
    useState<CakeWeightOption | null>(null);
  const [flavour, setFlavour] = useState(
    "Signature Original (As Pictured)"
  );
  const [customMessage, setCustomMessage] = useState("");
  const [designRequirements, setDesignRequirements] = useState("");
  const [referenceImageDataUrl, setReferenceImageDataUrl] = useState<
    string | undefined
  >(undefined);
  const [referenceImageName, setReferenceImageName] = useState<
    string | undefined
  >(undefined);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [processingImage, setProcessingImage] = useState(false);

  // Hydrate fields whenever modal opens for a cake
  useEffect(() => {
    if (!isOpen || !product) return;

    const defaultWeight =
      (initialCustomization?.weight &&
        weightOptions.find(
          (w) =>
            w.label.toLowerCase() ===
            initialCustomization.weight.toLowerCase()
        )) ||
      initialWeightOption ||
      getDefaultCakeWeight(product) ||
      weightOptions[0] || {
        label: product.weight || "1 kg",
        kg: 1,
        price: product.price,
      };

    setSelectedWeight(defaultWeight);
    setFlavour(
      initialCustomization?.flavour ||
        flavourOptions[0] ||
        "Signature Original (As Pictured)"
    );
    setCustomMessage(initialCustomization?.customMessage || "");
    setDesignRequirements(initialCustomization?.designRequirements || "");
    setReferenceImageDataUrl(initialCustomization?.referenceImageDataUrl);
    setReferenceImageName(initialCustomization?.referenceImageName);
    setUploadError(null);
  }, [
    isOpen,
    product,
    initialWeightOption,
    initialCustomization,
    weightOptions,
    flavourOptions,
  ]);

  // Lock background scroll & handle Escape key
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !product || !selectedWeight) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setUploadError("Please choose an image smaller than 10 MB.");
      return;
    }

    setProcessingImage(true);
    setUploadError(null);

    try {
      const compressed = await compressReferenceImage(file);
      setReferenceImageDataUrl(compressed.dataUrl);
      setReferenceImageName(compressed.fileName);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : "Could not process reference image."
      );
    } finally {
      setProcessingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(selectedWeight, {
      flavour,
      weight: selectedWeight.label,
      customMessage: customMessage.trim(),
      designRequirements: designRequirements.trim(),
      referenceImageDataUrl,
      referenceImageName,
    });
  };

  const displayPrice = selectedWeight.price;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#181310]/55 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl border border-[#ebe5dd] max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Top Modal Header */}
        <div className="px-5 sm:px-6 py-4 bg-[#f8f3ec] border-b border-[#ebe3d8] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={product.image || FALLBACK_CAKE_THUMB}
              alt={product.name}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = FALLBACK_CAKE_THUMB;
              }}
              className="w-12 h-12 rounded-xl object-cover bg-[#efe7dc] border border-[#e3dacd] shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.15em] font-extrabold text-[#a35229] inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                <span>Bespoke Patisserie Studio</span>
              </p>
              <h3 className="text-base sm:text-lg font-extrabold text-[#181310] truncate">
                Customize {product.name}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close customization studio"
            className="w-8 h-8 rounded-lg bg-white border border-[#e3dacd] text-[#5c5249] hover:text-[#181310] flex items-center justify-center shrink-0 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Customization Form */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5"
        >
          {/* 1. Cake Weight Selection */}
          {weightOptions.length > 0 && (
            <div className="space-y-2">
              <label className="block text-xs font-extrabold text-[#181310]">
                1. Select Cake Weight
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {weightOptions.map((opt) => {
                  const active =
                    opt.label.toLowerCase() ===
                    selectedWeight.label.toLowerCase();
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setSelectedWeight(opt)}
                      className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between ${
                        active
                          ? "bg-[#181310] border-[#181310] text-white shadow-2xs"
                          : "bg-[#faf8f5] border-[#e3dcd3] text-[#181310] hover:border-[#a35229]"
                      }`}
                    >
                      <span className="text-xs font-extrabold">{opt.label}</span>
                      <span
                        className={`text-[11px] font-bold tabular-nums mt-0.5 ${
                          active ? "text-[#eab665]" : "text-[#6e6359]"
                        }`}
                      >
                        ₹{opt.price.toLocaleString("en-IN")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. Cake Flavour Selection */}
          <div className="space-y-2">
            <label className="block text-xs font-extrabold text-[#181310]">
              2. Cake Flavour / Sponge &amp; Ganache Profile
            </label>
            <select
              value={flavour}
              onChange={(e) => setFlavour(e.target.value)}
              className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-bold text-[#181310] focus:outline-none transition"
            >
              {flavourOptions.map((flav) => (
                <option key={flav} value={flav}>
                  {flav}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Custom Message on Cake */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-[#181310] inline-flex items-center gap-1.5">
                <MessageSquareHeart className="w-3.5 h-3.5 text-[#a35229]" />
                <span>3. Custom Message on Cake / Chocolate Plaque</span>
              </label>
              <span className="text-[11px] font-semibold text-[#786c61] tabular-nums">
                {customMessage.length}/50
              </span>
            </div>
            <input
              type="text"
              maxLength={50}
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              placeholder="e.g. Happy 5th Birthday Aiden! / Happy Anniversary"
              className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-medium text-[#181310] placeholder-[#8c8074] focus:outline-none transition"
            />
          </div>

          {/* 4. Cake Design / Customization Requirements */}
          <div className="space-y-2">
            <label className="text-xs font-extrabold text-[#181310] inline-flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-[#a35229]" />
              <span>4. Cake Design &amp; Customization Requirements</span>
            </label>
            <textarea
              rows={3}
              maxLength={350}
              value={designRequirements}
              onChange={(e) => setDesignRequirements(e.target.value)}
              placeholder="Describe frosting colours, theme accents, floral/gold-leaf finish, less sweet cream, 100% eggless sponge preference, etc."
              className="w-full bg-[#faf8f5] border border-[#e3dcd3] focus:border-[#a35229] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-medium text-[#181310] placeholder-[#8c8074] focus:outline-none transition resize-none leading-relaxed"
            />
          </div>

          {/* 5. Reference Image Upload */}
          <div className="space-y-2">
            <label className="text-xs font-extrabold text-[#181310] inline-flex items-center gap-1.5">
              <ImagePlus className="w-3.5 h-3.5 text-[#a35229]" />
              <span>5. Reference Design Image (Optional)</span>
            </label>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/jpg"
              onChange={handleFileChange}
              className="hidden"
            />

            {referenceImageDataUrl ? (
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#eef7f1] border border-[#b7dfc4]">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={referenceImageDataUrl}
                    alt="Cake reference preview"
                    className="w-14 h-14 rounded-lg object-cover border border-[#9fd4b1] bg-white shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#185e31] inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Reference Photo Attached</span>
                    </p>
                    <p className="text-[11px] text-[#3d5a45] truncate mt-0.5">
                      {referenceImageName || "custom-cake-reference.jpg"}
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[11px] font-bold text-[#a35229] hover:underline mt-0.5"
                    >
                      Replace image
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setReferenceImageDataUrl(undefined);
                    setReferenceImageName(undefined);
                  }}
                  aria-label="Remove reference image"
                  className="p-2 rounded-lg bg-white border border-[#cde6d5] text-[#9e2a1c] hover:bg-[#fdf3f1] transition shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={processingImage}
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-2 border-dashed border-[#dfd6ca] hover:border-[#a35229] bg-[#faf8f5] hover:bg-[#f8f3ec] rounded-xl p-4 text-center transition flex flex-col items-center justify-center gap-1.5"
              >
                <ImagePlus className="w-5 h-5 text-[#a35229]" />
                <span className="text-xs font-bold text-[#181310]">
                  {processingImage
                    ? "Optimizing reference image..."
                    : "Click to upload a reference cake photo"}
                </span>
                <span className="text-[11px] text-[#786c61]">
                  JPG, PNG or WEBP · Carried directly to Cart &amp; Kitchen
                  Checkout
                </span>
              </button>
            )}

            {uploadError && (
              <p className="text-[11px] font-semibold text-[#c93b2b]">
                {uploadError}
              </p>
            )}
          </div>

          {/* Sticky Modal Footer Submit */}
          <div className="pt-4 border-t border-[#ebe5dd] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-[#786c61] font-semibold">
                Selected: {selectedWeight.label} · {flavour}
              </p>
              <p className="text-lg font-extrabold text-[#181310] tabular-nums">
                ₹{displayPrice.toLocaleString("en-IN")}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-3 rounded-xl border border-[#dfd6ca] text-xs font-bold text-[#5c5249] hover:text-[#181310] transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={processingImage}
                className="flex-1 sm:flex-initial bg-[#181310] hover:bg-[#2e2520] disabled:opacity-60 text-white text-xs font-extrabold px-6 py-3 rounded-xl transition"
              >
                {submitLabel ||
                  `Add Customized Cake · ₹${displayPrice.toLocaleString("en-IN")}`}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}