import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Ban } from 'lucide-react';

export interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

export interface CustomSelectProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  disabledOptions?: string[];
  placeholder?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
  menuClassName?: string;
}

interface MenuPosition {
  top: number;
  left: number;
  width: number;
  openUpward: boolean;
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
  disabled = false,
  size = 'md',
  className = '',
  menuClassName = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updateMenuPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const estimatedMenuHeight = Math.min(264, Math.max(56, options.length * 38 + 14));
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow;

    setMenuPos({
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 160) - 8)),
      width: Math.max(rect.width, size === 'sm' ? 112 : rect.width),
      openUpward,
    });
  }, [options.length, size]);

  useEffect(() => {
    if (!isOpen) return;
    updateMenuPosition();

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      updateMenuPosition();
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, updateMenuPosition]);

  const isOptionDisabled = useCallback(
    (opt: SelectOption) => Boolean(opt.disabled || disabledOptions.includes(opt.value)),
    [disabledOptions]
  );

  const selectedOption = options.find((opt) => opt.value === value);

  const handleToggle = () => {
    if (disabled) return;
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        const currentIdx = options.findIndex((o) => o.value === value && !isOptionDisabled(o));
        setHighlightedIndex(currentIdx >= 0 ? currentIdx : options.findIndex((o) => !isOptionDisabled(o)));
      }
      return next;
    });
  };

  const handleSelectOption = (opt: SelectOption) => {
    if (isOptionDisabled(opt)) return;
    onChange(opt.value);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (e.key === 'Escape') {
      if (isOpen) {
        e.preventDefault();
        setIsOpen(false);
      }
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!isOpen) {
        handleToggle();
      } else if (highlightedIndex >= 0 && highlightedIndex < options.length) {
        handleSelectOption(options[highlightedIndex]);
      }
      return;
    }

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        handleToggle();
        return;
      }
      if (options.length === 0) return;

      const delta = e.key === 'ArrowDown' ? 1 : -1;
      let nextIdx = highlightedIndex;
      for (let step = 0; step < options.length; step++) {
        nextIdx = (nextIdx + delta + options.length) % options.length;
        if (!isOptionDisabled(options[nextIdx])) {
          setHighlightedIndex(nextIdx);
          break;
        }
      }
    }
  };

  const sizeStyles =
    size === 'sm'
      ? 'px-3 py-1.5 text-[11px] rounded-xl gap-2'
      : 'px-3.5 py-2.5 text-xs rounded-xl gap-2';

  return (
    <div className={size === 'sm' ? 'relative inline-block' : 'w-full relative'}>
      {label && (
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {/* Sleek Soft Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={handleToggle}
        onKeyDown={handleKeyDown}
        className={`w-full bg-slate-50/90 dark:bg-slate-900/80 border text-slate-900 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 focus:outline-none flex items-center justify-between cursor-pointer transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed ${sizeStyles} ${
          isOpen
            ? 'border-brand-500/80 ring-2 ring-brand-500/20 bg-white dark:bg-slate-900'
            : error
            ? 'border-rose-500/80 ring-1 ring-rose-500/20'
            : 'border-slate-200/90 dark:border-slate-800/90'
        } ${className}`}
      >
        <span className={`font-medium truncate text-left ${!selectedOption ? 'text-slate-400 dark:text-slate-500' : ''}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 dark:text-slate-500 transition-transform duration-200 flex-shrink-0 ${
            isOpen ? 'rotate-180 text-brand-500 dark:text-brand-400' : ''
          }`}
        />
      </button>

      {/* Portal-Mounted Floating Non-Boxed Glass Popover */}
      {isOpen &&
        menuPos &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: menuPos.top,
              left: menuPos.left,
              width: menuPos.width,
              transform: menuPos.openUpward ? 'translateY(-100%)' : 'none',
            }}
            className={`z-[99999] p-1.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/60 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.45)] max-h-64 overflow-y-auto ${menuClassName}`}
          >
            {options.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-slate-400 text-center">No options available</div>
            ) : (
              <div className="space-y-0.5">
                {options.map((opt, idx) => {
                  const optDisabled = isOptionDisabled(opt);
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightedIndex && !optDisabled;

                  return (
                    <button
                      key={`${opt.value}-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={optDisabled}
                      onMouseEnter={() => {
                        if (!optDisabled) setHighlightedIndex(idx);
                      }}
                      onClick={() => handleSelectOption(opt)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-all duration-100 flex items-center justify-between gap-2 ${
                        optDisabled
                          ? 'opacity-45 cursor-not-allowed text-slate-400 dark:text-slate-500 line-through'
                          : isSelected
                          ? 'bg-brand-500/15 text-brand-600 dark:text-brand-300 font-semibold'
                          : isHighlighted
                          ? 'bg-slate-100 dark:bg-slate-800/85 text-slate-900 dark:text-white font-medium'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-medium'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>

                      {optDisabled ? (
                        <span className="flex items-center text-[10px] font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-lg border border-rose-500/20 whitespace-nowrap flex-shrink-0">
                          <Ban className="w-3 h-3 mr-1" /> Disabled
                        </span>
                      ) : isSelected ? (
                        <Check className="w-3.5 h-3.5 text-brand-500 dark:text-brand-400 stroke-[2.75] flex-shrink-0" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </div>,
          document.body
        )}

      {error && <p className="text-xs text-rose-600 dark:text-rose-500 mt-1 font-medium">{error}</p>}
    </div>
  );
};
