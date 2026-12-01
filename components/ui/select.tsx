"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, Search, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: React.ReactNode;
  subLabel?: string;
  disabled?: boolean;
  group?: string;
  badge?: string;
  searchKeywords?: string;
}

export interface SelectProps {
  value?: string | number;
  defaultValue?: string | number;
  values?: string[];
  defaultValues?: string[];
  isMulti?: boolean;
  onChange?: (e: any) => void;
  onValueChange?: (value: string) => void;
  onValuesChange?: (values: string[]) => void;
  options?: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  className?: string;
  triggerClassName?: string;
  dropdownClassName?: string;
  title?: string;
  searchable?: boolean;
  isLoading?: boolean;
  clearable?: boolean;
  onClear?: () => void;
  "aria-label"?: string;
  children?: React.ReactNode;
}

/**
 * Recursively extracts options and optgroups from React children (like <option> and <optgroup>).
 */
function parseChildrenToOptions(children: React.ReactNode): { options: SelectOption[]; groups: string[] } {
  const options: SelectOption[] = [];
  const groups: string[] = [];

  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;

    // Handle <optgroup label="...">
    if (child.type === "optgroup") {
      const groupLabel = (child.props as any).label || "";
      if (groupLabel && !groups.includes(groupLabel)) {
        groups.push(groupLabel);
      }
      React.Children.forEach((child.props as any).children, (nestedChild) => {
        if (!React.isValidElement(nestedChild)) return;
        const val = String((nestedChild.props as any).value ?? "");
        options.push({
          value: val,
          label: (nestedChild.props as any).children ?? val,
          disabled: Boolean((nestedChild.props as any).disabled),
          group: groupLabel,
        });
      });
      return;
    }

    // Handle <option value="...">
    if (child.type === "option" || (child.props && "value" in (child.props as any))) {
      const val = String((child.props as any).value ?? "");
      options.push({
        value: val,
        label: (child.props as any).children ?? val,
        disabled: Boolean((child.props as any).disabled),
      });
      return;
    }

    // Handle nested fragments or arrays
    if ((child.props as any)?.children) {
      const sub = parseChildrenToOptions((child.props as any).children);
      options.push(...sub.options);
      sub.groups.forEach((g) => {
        if (!groups.includes(g)) groups.push(g);
      });
    }
  });

  return { options, groups };
}

export const Select = React.forwardRef<HTMLButtonElement, SelectProps>(
  (
    {
      value: controlledValue,
      defaultValue,
      values: controlledValues,
      defaultValues,
      isMulti = false,
      onChange,
      onValueChange,
      onValuesChange,
      options: propOptions,
      placeholder = "Select an option...",
      searchPlaceholder = "Type to search...",
      disabled = false,
      required = false,
      name,
      id,
      className,
      triggerClassName,
      dropdownClassName,
      title,
      searchable,
      isLoading = false,
      clearable = false,
      onClear,
      "aria-label": ariaLabel,
      children,
    },
    forwardedRef
  ) => {
    const generatedId = React.useId();
    const selectId = id || generatedId;
    const listboxId = `${selectId}-listbox`;

    // Single-select internal state
    const [internalValue, setInternalValue] = React.useState<string>(() => {
      if (controlledValue !== undefined) return String(controlledValue);
      if (defaultValue !== undefined) return String(defaultValue);
      return "";
    });

    // Multi-select internal state
    const [internalValues, setInternalValues] = React.useState<string[]>(() => {
      if (controlledValues !== undefined) return controlledValues.map(String);
      if (defaultValues !== undefined) return defaultValues.map(String);
      return [];
    });

    const isControlledSingle = controlledValue !== undefined;
    const currentValue = isControlledSingle ? String(controlledValue) : internalValue;

    const isControlledMulti = controlledValues !== undefined;
    const currentValues = isControlledMulti ? controlledValues.map(String) : internalValues;

    const [isOpen, setIsOpen] = React.useState(false);
    const [mounted, setMounted] = React.useState(false);
    const [highlightedIndex, setHighlightedIndex] = React.useState<number>(-1);
    const [searchQuery, setSearchQuery] = React.useState("");

    const triggerRef = React.useRef<HTMLButtonElement | null>(null);
    const dropdownRef = React.useRef<HTMLDivElement | null>(null);
    const searchInputRef = React.useRef<HTMLInputElement | null>(null);
    const [coords, setCoords] = React.useState<{ top: number; left: number; width: number; placeAbove: boolean }>({
      top: 0,
      left: 0,
      width: 0,
      placeAbove: false,
    });

    React.useEffect(() => {
      setMounted(true);
    }, []);

    // Reset search query when closed
    React.useEffect(() => {
      if (!isOpen) {
        setSearchQuery("");
      } else {
        setTimeout(() => {
          searchInputRef.current?.focus();
        }, 50);
      }
    }, [isOpen]);

    // Parse options from props or children
    const { options, groups } = React.useMemo(() => {
      if (propOptions && propOptions.length > 0) {
        const uniqueGroups = Array.from(new Set(propOptions.map((o) => o.group).filter(Boolean))) as string[];
        return { options: propOptions, groups: uniqueGroups };
      }
      if (children) {
        return parseChildrenToOptions(children);
      }
      return { options: [], groups: [] };
    }, [propOptions, children]);

    // Enable search if explicitly set, or in multi-select mode, or if >= 6 options
    const isSearchEnabled = searchable !== undefined ? Boolean(searchable) : isMulti || options.length >= 6;

    // Filter options based on search query
    const filteredOptions = React.useMemo(() => {
      if (!isSearchEnabled || !searchQuery.trim()) return options;
      const q = searchQuery.toLowerCase().trim();
      return options.filter((opt) => {
        let labelText = "";
        if (typeof opt.label === "string" || typeof opt.label === "number") {
          labelText = String(opt.label);
        } else {
          labelText = String(opt.value || "");
        }
        const sub = opt.subLabel || "";
        const keywords = opt.searchKeywords || "";
        return (
          labelText.toLowerCase().includes(q) ||
          String(opt.value).toLowerCase().includes(q) ||
          sub.toLowerCase().includes(q) ||
          keywords.toLowerCase().includes(q)
        );
      });
    }, [options, searchQuery, isSearchEnabled]);

    // Calculate selected option label for single select
    const selectedOption = React.useMemo(() => {
      return options.find((opt) => String(opt.value) === currentValue);
    }, [options, currentValue]);

    // Selected options for multi select
    const selectedMultiOptions = React.useMemo(() => {
      return options.filter((opt) => currentValues.includes(String(opt.value)));
    }, [options, currentValues]);

    // Recalculate popup position
    const updatePosition = React.useCallback(() => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const spaceBelow = viewportHeight - rect.bottom;
      const spaceAbove = rect.top;

      const placeAbove = spaceBelow < 260 && spaceAbove > spaceBelow;

      setCoords({
        top: placeAbove ? rect.top : rect.bottom,
        left: rect.left,
        width: Math.max(rect.width, 160),
        placeAbove,
      });
    }, []);

    // Toggle dropdown
    const handleToggle = () => {
      if (disabled) return;
      if (!isOpen) {
        updatePosition();
        if (isMulti) {
          setHighlightedIndex(0);
        } else {
          const activeIdx = options.findIndex((opt) => String(opt.value) === currentValue);
          setHighlightedIndex(activeIdx >= 0 ? activeIdx : 0);
        }
      }
      setIsOpen((prev) => !prev);
    };

    // Close on click outside or escape
    React.useEffect(() => {
      if (!isOpen) return;

      const handleClickOutside = (e: MouseEvent | TouchEvent) => {
        const target = e.target as Node;
        if (
          triggerRef.current &&
          !triggerRef.current.contains(target) &&
          dropdownRef.current &&
          !dropdownRef.current.contains(target)
        ) {
          setIsOpen(false);
        }
      };

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          setIsOpen(false);
          triggerRef.current?.focus();
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          setHighlightedIndex((prev) => {
            const next = prev + 1;
            return next >= filteredOptions.length ? 0 : next;
          });
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setHighlightedIndex((prev) => {
            const next = prev - 1;
            return next < 0 ? filteredOptions.length - 1 : next;
          });
        } else if (e.key === "Enter" && !isMulti) {
          if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
            e.preventDefault();
            const chosen = filteredOptions[highlightedIndex];
            if (!chosen.disabled) {
              handleSelectValue(chosen.value);
            }
          }
        } else if (e.key === "Tab") {
          setIsOpen(false);
        }
      };

      const handleScrollOrResize = () => {
        updatePosition();
      };

      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
      window.addEventListener("resize", handleScrollOrResize);
      window.addEventListener("scroll", handleScrollOrResize, true);

      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
        document.removeEventListener("touchstart", handleClickOutside);
        document.removeEventListener("keydown", handleKeyDown);
        window.removeEventListener("resize", handleScrollOrResize);
        window.removeEventListener("scroll", handleScrollOrResize, true);
      };
    }, [isOpen, filteredOptions, highlightedIndex, isMulti, updatePosition]);

    const handleSelectValue = (newVal: string) => {
      if (isMulti) {
        const strVal = String(newVal);
        let nextVals: string[];
        if (currentValues.includes(strVal)) {
          nextVals = currentValues.filter((v) => v !== strVal);
        } else {
          nextVals = [...currentValues, strVal];
        }

        if (!isControlledMulti) {
          setInternalValues(nextVals);
        }
        onValuesChange?.(nextVals);

        if (onChange) {
          const syntheticEvent = {
            target: { value: nextVals, name: name || selectId || "" },
            currentTarget: { value: nextVals, name: name || selectId || "" },
            value: nextVals,
            preventDefault: () => {},
            stopPropagation: () => {},
          };
          try {
            (onChange as any)(syntheticEvent);
          } catch {
            (onChange as any)(nextVals);
          }
        }
      } else {
        if (!isControlledSingle) {
          setInternalValue(newVal);
        }
        setIsOpen(false);
        onValueChange?.(newVal);

        if (onChange) {
          const syntheticEvent = {
            target: { value: newVal, name: name || selectId || "" },
            currentTarget: { value: newVal, name: name || selectId || "" },
            value: newVal,
            preventDefault: () => {},
            stopPropagation: () => {},
          };
          try {
            (onChange as any)(syntheticEvent);
          } catch {
            (onChange as any)(newVal);
          }
        }
        triggerRef.current?.focus();
      }
    };

    const handleClear = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (isMulti) {
        if (!isControlledMulti) setInternalValues([]);
        onValuesChange?.([]);
      } else {
        if (!isControlledSingle) setInternalValue("");
        onValueChange?.("");
      }
      onClear?.();
    };

    // Forward ref assignment
    const handleSetRef = (el: HTMLButtonElement | null) => {
      triggerRef.current = el;
      if (typeof forwardedRef === "function") {
        forwardedRef(el);
      } else if (forwardedRef) {
        (forwardedRef as React.MutableRefObject<HTMLButtonElement | null>).current = el;
      }
    };

    // Render grouped or non-grouped items
    const renderItems = () => {
      if (groups.length > 0) {
        const ungrouped = filteredOptions.filter((o) => !o.group);
        return (
          <>
            {ungrouped.map((opt) => renderOptionItem(opt, filteredOptions.indexOf(opt)))}
            {groups.map((group) => {
              const groupOptions = filteredOptions.filter((o) => o.group === group);
              if (groupOptions.length === 0) return null;
              return (
                <div key={group} className="pt-2 first:pt-0" role="group" aria-label={group}>
                  <div className="px-3 py-1 text-[10px] font-bold text-slate-500 uppercase tracking-wider bg-slate-50 rounded-md mb-1 mx-1 select-none">
                    {group}
                  </div>
                  {groupOptions.map((opt) => {
                    const globalIdx = filteredOptions.indexOf(opt);
                    return renderOptionItem(opt, globalIdx);
                  })}
                </div>
              );
            })}
          </>
        );
      }

      return filteredOptions.map((opt, idx) => renderOptionItem(opt, idx));
    };

    const renderOptionItem = (opt: SelectOption, idx: number) => {
      const isSelected = isMulti
        ? currentValues.includes(String(opt.value))
        : String(opt.value) === currentValue;
      const isHighlighted = idx === highlightedIndex;

      return (
        <button
          key={`${opt.value}-${idx}`}
          type="button"
          role="option"
          aria-selected={isSelected}
          disabled={opt.disabled}
          onClick={() => handleSelectValue(opt.value)}
          onMouseEnter={() => setHighlightedIndex(idx)}
          className={cn(
            "w-full text-left px-3 py-2 text-xs rounded-xl flex items-center justify-between gap-2.5 transition-all duration-150 cursor-pointer select-none",
            isSelected
              ? "bg-sky-50 text-[#0077b6] font-bold"
              : isHighlighted
              ? "bg-slate-100 text-slate-900 font-medium"
              : "text-slate-800 hover:bg-slate-50 font-normal",
            opt.disabled && "opacity-40 cursor-not-allowed hover:bg-transparent"
          )}
        >
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {isMulti && (
              <div
                className={cn(
                  "w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors",
                  isSelected
                    ? "bg-[#0077b6] border-[#0077b6] text-white"
                    : "border-slate-300 bg-white"
                )}
              >
                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <span className="truncate block">{opt.label}</span>
              {opt.subLabel && (
                <span className="text-[10px] text-slate-400 block truncate mt-0.5">{opt.subLabel}</span>
              )}
            </div>
            {opt.badge && (
              <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded shrink-0">
                {opt.badge}
              </span>
            )}
          </div>
          {!isMulti && isSelected && (
            <Check className="w-4 h-4 text-[#0077b6] shrink-0 stroke-[2.5]" />
          )}
        </button>
      );
    };

    return (
      <div className={cn("relative inline-block w-full", className)}>
        {/* Hidden inputs for native form compatibility */}
        {name &&
          (isMulti ? (
            currentValues.map((v) => <input key={v} type="hidden" name={name} value={v} />)
          ) : (
            <input type="hidden" name={name} value={currentValue} required={required} />
          ))}

        {/* The Trigger Button */}
        <button
          ref={handleSetRef}
          id={selectId}
          type="button"
          role="combobox"
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-controls={listboxId}
          aria-label={ariaLabel || title || (typeof placeholder === "string" ? placeholder : undefined)}
          disabled={disabled || isLoading}
          title={title}
          onClick={handleToggle}
          className={cn(
            "w-full flex items-center justify-between gap-2 text-left transition-all duration-200 cursor-pointer select-none",
            "bg-[#f4f7fa] border border-slate-200/90 rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-semibold",
            "hover:border-[#0077b6] hover:bg-white",
            "focus:outline-none focus:ring-2 focus:ring-[#0077b6]/20 focus:border-[#0077b6]",
            isOpen && "border-[#0077b6] ring-2 ring-[#0077b6]/20 bg-white",
            "disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none disabled:bg-slate-100",
            disabled && "opacity-50 cursor-not-allowed bg-slate-100 hover:border-slate-200",
            triggerClassName
          )}
        >
          <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-hidden">
            {isLoading ? (
              <span className="text-slate-400 font-normal flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading options...
              </span>
            ) : isMulti ? (
              selectedMultiOptions.length === 0 ? (
                <span className="text-slate-400 font-normal">{placeholder}</span>
              ) : selectedMultiOptions.length <= 2 ? (
                <div className="flex items-center gap-1 overflow-hidden">
                  {selectedMultiOptions.map((opt) => (
                    <span
                      key={String(opt.value)}
                      className="inline-flex items-center gap-1 bg-sky-50 text-[#0077b6] border border-sky-200/80 px-2 py-0.5 rounded-lg text-[11px] font-semibold truncate max-w-[150px]"
                    >
                      <span className="truncate">{typeof opt.label === "string" ? opt.label : opt.value}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-slate-800 font-semibold text-xs">
                  {selectedMultiOptions.length} items selected
                </span>
              )
            ) : selectedOption ? (
              <span className="truncate">{selectedOption.label}</span>
            ) : (
              <span className="text-slate-400 font-normal">{placeholder}</span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {clearable &&
              ((!isMulti && currentValue) || (isMulti && currentValues.length > 0)) && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={handleClear}
                  className="p-0.5 text-slate-400 hover:text-slate-600 rounded hover:bg-slate-200/60"
                  title="Clear selection"
                >
                  <X className="w-3.5 h-3.5" />
                </span>
              )}
            <ChevronDown
              className={cn(
                "w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ease-out",
                isOpen && "rotate-180 text-[#0077b6]"
              )}
            />
          </div>
        </button>

        {/* Floating Portal Menu */}
        {mounted &&
          isOpen &&
          createPortal(
            <div
              ref={dropdownRef}
              id={listboxId}
              role="listbox"
              tabIndex={-1}
              style={{
                position: "fixed",
                left: `${coords.left}px`,
                width: `${coords.width}px`,
                top: coords.placeAbove ? "auto" : `${coords.top + 6}px`,
                bottom: coords.placeAbove ? `${window.innerHeight - coords.top + 6}px` : "auto",
                maxHeight: `${Math.max(180, Math.min(340, (coords.placeAbove ? coords.top : window.innerHeight - coords.top) - 20))}px`,
                zIndex: 99999,
              }}
              className={cn(
                "bg-white border border-slate-200/90 rounded-2xl shadow-xl shadow-slate-900/10 p-1.5",
                "overflow-hidden flex flex-col",
                "transition-all duration-150 ease-out",
                coords.placeAbove ? "origin-bottom animate-in fade-in zoom-in-95" : "origin-top animate-in fade-in zoom-in-95",
                dropdownClassName
              )}
            >
              {isSearchEnabled && (
                <div className="p-1 border-b border-slate-100 shrink-0 mb-1">
                  <div className="relative flex items-center">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={searchPlaceholder}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-6 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0077b6] focus:bg-white"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === "Escape") setIsOpen(false);
                      }}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSearchQuery("");
                          searchInputRef.current?.focus();
                        }}
                        className="absolute right-2 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Multi-select Header / Clear */}
              {isMulti && currentValues.length > 0 && (
                <div className="px-2 py-1 flex items-center justify-between text-[11px] text-slate-500 border-b border-slate-100 mb-1">
                  <span>{currentValues.length} selected</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isControlledMulti) setInternalValues([]);
                      onValuesChange?.([]);
                    }}
                    className="text-[#0077b6] hover:underline font-semibold"
                  >
                    Clear all
                  </button>
                </div>
              )}

              <div className="overflow-y-auto overscroll-contain flex-1">
                {isLoading ? (
                  <div className="py-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#0077b6]" /> Loading records...
                  </div>
                ) : filteredOptions.length === 0 ? (
                  <div className="py-6 px-4 text-center text-xs text-slate-400">
                    {searchQuery ? "No matching records found" : "No records available"}
                  </div>
                ) : (
                  <div className="space-y-0.5">{renderItems()}</div>
                )}
              </div>
            </div>,
            document.body
          )}
      </div>
    );
  }
);

Select.displayName = "Select";

/**
 * Convenience wrapper for Single-Entity Searchable Select
 */
export const SearchableSelect = React.forwardRef<HTMLButtonElement, SelectProps>((props, ref) => (
  <Select ref={ref} searchable={true} {...props} />
));
SearchableSelect.displayName = "SearchableSelect";

/**
 * Convenience wrapper for Multi-Entity Searchable Select
 */
export const SearchableMultiSelect = React.forwardRef<HTMLButtonElement, SelectProps>((props, ref) => (
  <Select ref={ref} isMulti={true} searchable={true} {...props} />
));
SearchableMultiSelect.displayName = "SearchableMultiSelect";

export default Select;
