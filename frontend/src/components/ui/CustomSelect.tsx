import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Ban } from 'lucide-react';

export interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

interface CustomSelectProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  disabledOptions?: string[];
  placeholder?: string;
  error?: string;
  required?: boolean;
  className?: string;
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  label,
  value,
  onChange,
  options = [],
  disabledOptions = [],
  placeholder = 'Select option...',
  error,
  required,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const selectedOption = options.find((opt) => opt.value === value);

  const handleSelectOption = (optValue: string, isDisabled: boolean) => {
    if (isDisabled) return;
    onChange(optValue);
    setIsOpen(false);
  };

  return (
    <div className="w-full relative" ref={containerRef}>
      {label && (
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {/* Trigger Box */}
      <div
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full bg-white dark:bg-slate-950 border text-slate-900 dark:text-slate-100 rounded-xl px-3.5 py-2.5 text-xs shadow-2xs hover:border-slate-400 dark:hover:border-slate-700 focus:outline-none flex items-center justify-between cursor-pointer transition-all ${
          isOpen ? 'border-brand-500 ring-2 ring-brand-500/20' : error ? 'border-rose-500' : 'border-slate-300 dark:border-slate-800'
        } ${className}`}
      >
        <span className={`font-medium truncate ${!selectedOption ? 'text-slate-400' : ''}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-500 dark:text-slate-400 transition-transform duration-200 flex-shrink-0 ${
            isOpen ? 'rotate-180 text-brand-500' : ''
          }`}
        />
      </div>

      {/* Custom Dropdown Popover List */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden py-1 z-[9999] max-h-60 overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
          {options.length === 0 ? (
            <div className="px-3.5 py-2.5 text-xs text-slate-400 text-center">No options available</div>
          ) : (
            options.map((opt) => {
              const isOptionDisabled = opt.disabled || disabledOptions.includes(opt.value);
              const isSelected = opt.value === value;

              return (
                <div
                  key={opt.value}
                  onClick={() => handleSelectOption(opt.value, isOptionDisabled)}
                  className={`px-3.5 py-2.5 text-xs transition-colors flex items-center justify-between ${
                    isOptionDisabled
                      ? 'opacity-40 cursor-not-allowed bg-slate-100/50 dark:bg-slate-950/40 text-slate-400 dark:text-slate-500 line-through'
                      : isSelected
                      ? 'bg-brand-500/10 text-brand-500 font-bold dark:text-brand-400'
                      : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-brand-500 dark:hover:text-white cursor-pointer font-medium'
                  }`}
                >
                  <span className="truncate pr-2">{opt.label}</span>

                  {isOptionDisabled ? (
                    <span className="flex items-center text-[10px] font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20 whitespace-nowrap">
                      <Ban className="w-3 h-3 mr-1" /> Disabled
                    </span>
                  ) : isSelected ? (
                    <Check className="w-4 h-4 text-brand-500 stroke-[3] flex-shrink-0" />
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      )}

      {error && <p className="text-xs text-rose-600 dark:text-rose-500 mt-1 font-medium">{error}</p>}
    </div>
  );
};
