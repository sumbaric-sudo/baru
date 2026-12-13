import React from 'react';
import { Check } from 'lucide-react';

interface IdentityPresetChipsProps {
  options: readonly string[];
  value: string;
  onSelect: (option: string) => void;
  groupLabel: string;
  hint?: string;
}

export const IdentityPresetChips: React.FC<IdentityPresetChipsProps> = ({
  options,
  value,
  onSelect,
  groupLabel,
  hint = 'Pilih cepat atau ketik manual:',
}) => {
  const normalizedValue = value.trim().toLowerCase();

  return (
    <div className="mt-1.5 space-y-1">
      <div className="text-[11px] font-medium text-slate-500">{hint}</div>
      <div
        role="group"
        aria-label={groupLabel}
        className="flex flex-wrap gap-1.5"
      >
        {options.map((option) => {
          const isSelected = normalizedValue === option.toLowerCase();
          return (
            <button
              key={option}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(option)}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 transition-colors text-left ${
                isSelected
                  ? 'bg-[#1B4332] border-[#1B4332] text-white'
                  : 'bg-[#F8FAFC] border-slate-300 text-slate-700 hover:bg-emerald-50 hover:border-[#2D6A4F]/60 hover:text-[#1B4332]'
              }`}
            >
              {isSelected && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
              <span>{option}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
