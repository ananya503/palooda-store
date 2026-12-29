"use client";

import React from "react";
import { CakeWeightOption } from "../data/cakeWeights";

interface CakeWeightSelectorProps {
  options: CakeWeightOption[];
  selectedLabel: string;
  onSelect: (option: CakeWeightOption) => void;
  variant?: "compact" | "detailed";
}

export default function CakeWeightSelector({
  options,
  selectedLabel,
  onSelect,
  variant = "compact",
}: CakeWeightSelectorProps) {
  if (!options || options.length === 0) return null;

  if (variant === "detailed") {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] uppercase tracking-[0.13em] font-extrabold text-[#786c61]">
            Select Cake Weight
          </span>
          <span className="text-[11px] font-semibold text-[#a35229]">
            Freshly frosted to order
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {options.map((opt) => {
            const active =
              opt.label.toLowerCase() === selectedLabel.toLowerCase();
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => onSelect(opt)}
                className={`px-3 py-2.5 rounded-xl border text-left transition flex items-center justify-between ${
                  active
                    ? "bg-[#181310] border-[#181310] text-white shadow-2xs"
                    : "bg-[#faf8f5] border-[#e3dcd3] text-[#181310] hover:border-[#a35229]"
                }`}
              >
                <span className="text-xs font-extrabold">{opt.label}</span>
                <span
                  className={`text-xs font-bold tabular-nums ${
                    active ? "text-[#eab665]" : "text-[#5c5249]"
                  }`}
                >
                  ₹{opt.price.toLocaleString("en-IN")}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Select cake weight"
      className="flex flex-wrap items-center gap-1.5 pt-1"
    >
      {options.map((opt) => {
        const active = opt.label.toLowerCase() === selectedLabel.toLowerCase();
        return (
          <button
            key={opt.label}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(opt);
            }}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition tabular-nums ${
              active
                ? "bg-[#181310] text-white border-[#181310]"
                : "bg-[#faf8f5] text-[#4a413a] border-[#e3dcd3] hover:border-[#a35229] hover:text-[#181310]"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}