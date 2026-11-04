"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
  group?: string;
}

export interface SelectProps {
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (e: any) => void;
  onValueChange?: (value: string) => void;
  options?: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  className?: string;
  triggerClassName?: string;
  dropdownClassName?: string;
  title?: string;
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
      onChange,
      onValueChange,
      options: propOptions,
      placeholder = "Select an option...",
      disabled = false,
      required = false,
      name,
      id,
      className,
      triggerClassName,
      dropdownClassName,
      title,
      children,
    },
    forwardedRef
  ) => {
    const [internalValue, setInternalValue] = React.useState<string>(() => {
      if (controlledValue !== undefined) return String(controlledValue);
      if (defaultValue !== undefined) return String(defaultValue);
      return "";
    });

    const isControlled = controlledValue !== undefined;
    const currentValue = isControlled ? String(controlledValue) : internalValue;

    const [isOpen, setIsOpen] = React.useState(false);
    const [mounted, setMounted] = React.useState(false);
    const [highlightedIndex, setHighlightedIndex] = React.useState<number>(-1);

    const triggerRef = React.useRef<HTMLButtonElement | null>(null);
    const dropdownRef = React.useRef<HTMLDivElement | null>(null);
    const [coords, setCoords] = React.useState<{ top: number; left: number; width: number; placeAbove: boolean }>({
      top: 0,
      left: 0,
      width: 0,
      placeAbove: false,
    });

    React.useEffect(() => {
      setMounted(true);
    }, []);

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

    // Calculate selected option label
    const selectedOption = React.useMemo(() => {
      return options.find((opt) => String(opt.value) === currentValue);
    }, [options, currentValue]);

    // Recalculate popup position
    const updatePosition = React.useCallback(() => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const spaceBelow = viewportHeight - rect.bottom;
      const spaceAbove = rect.top;

      // Desired max height of dropdown is approx 280px
      const placeAbove = spaceBelow < 280 && spaceAbove > spaceBelow;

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
        const activeIdx = options.findIndex((opt) => String(opt.value) === currentValue);
        setHighlightedIndex(activeIdx >= 0 ? activeIdx : 0);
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
            return next >= options.length ? 0 : next;
          });
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setHighlightedIndex((prev) => {
            const next = prev - 1;
            return next < 0 ? options.length - 1 : next;
          });
        } else if (e.key === "Enter" || e.key === " ") {
          if (highlightedIndex >= 0 && highlightedIndex < options.length) {
            e.preventDefault();
            const chosen = options[highlightedIndex];
            if (!chosen.disabled) {
              handleSelectValue(chosen.value);
            }
          }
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
    }, [isOpen, options, highlightedIndex, updatePosition]);

    const handleSelectValue = (newVal: string) => {
      if (!isControlled) {
        setInternalValue(newVal);
      }
      setIsOpen(false);
      onValueChange?.(newVal);

      if (onChange) {
        // Construct a synthetic event object for full backwards compatibility
        const syntheticEvent = {
          target: { value: newVal, name: name || id || "" },
          currentTarget: { value: newVal, name: name || id || "" },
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
        const ungrouped = options.filter((o) => !o.group);
        return (
          <>
            {ungrouped.map((opt, idx) => renderOptionItem(opt, idx))}
            {groups.map((group) => {
              const groupOptions = options.filter((o) => o.group === group);
              return (
                <div key={group} className="pt-2 first:pt-0">
                  <div className="px-3 py-1 text-[10px] font-bold text-[#64748d] uppercase tracking-wider bg-slate-50/80 rounded-md mb-1 mx-1">
                    {group}
                  </div>
                  {groupOptions.map((opt) => {
                    const globalIdx = options.indexOf(opt);
                    return renderOptionItem(opt, globalIdx);
                  })}
                </div>
              );
            })}
          </>
        );
      }

      return options.map((opt, idx) => renderOptionItem(opt, idx));
    };

    const renderOptionItem = (opt: SelectOption, idx: number) => {
      const isSelected = String(opt.value) === currentValue;
      const isHighlighted = idx === highlightedIndex;

      return (
        <button
          key={`${opt.value}-${idx}`}
          type="button"
          disabled={opt.disabled}
          onClick={() => handleSelectValue(opt.value)}
          onMouseEnter={() => setHighlightedIndex(idx)}
          className={cn(
            "w-full text-left px-3 py-2 text-xs rounded-xl flex items-center justify-between gap-2.5 transition-all duration-150 cursor-pointer select-none",
            isSelected
              ? "bg-emerald-50 text-emerald-800 font-bold"
              : isHighlighted
              ? "bg-slate-100/80 text-[#0d253d] font-medium"
              : "text-[#0d253d] hover:bg-slate-50 font-normal",
            opt.disabled && "opacity-40 cursor-not-allowed hover:bg-transparent"
          )}
        >
          <span className="truncate">{opt.label}</span>
          {isSelected && <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 stroke-[2.5]" />}
        </button>
      );
    };

    return (
      <div className={cn("relative inline-block w-full", className)}>
        {/* Hidden input for native form compatibility */}
        {name && <input type="hidden" name={name} value={currentValue} required={required} />}

        {/* The Trigger Button */}
        <button
          ref={handleSetRef}
          id={id}
          type="button"
          disabled={disabled}
          title={title}
          onClick={handleToggle}
          className={cn(
            "w-full flex items-center justify-between gap-2 text-left transition-all duration-200 cursor-pointer select-none",
            "bg-[#f6f9fc] border border-[#a8c3de] rounded-xl px-3.5 py-2.5 text-xs text-[#0d253d] font-semibold",
            "hover:border-emerald-700/60 hover:bg-white",
            "focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700",
            isOpen && "border-emerald-700 ring-2 ring-emerald-700/20 bg-white",
            "disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none disabled:bg-slate-100",
            disabled && "opacity-50 cursor-not-allowed bg-slate-100 hover:border-[#a8c3de]",
            triggerClassName
          )}
        >
          <span className={cn("truncate flex-1", !selectedOption && "text-[#64748d] font-normal")}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <ChevronDown
            className={cn(
              "w-4 h-4 text-[#64748d] shrink-0 transition-transform duration-200 ease-out",
              isOpen && "rotate-180 text-emerald-700"
            )}
          />
        </button>

        {/* Floating Portal Menu */}
        {mounted &&
          isOpen &&
          createPortal(
            <div
              ref={dropdownRef}
              style={{
                position: "fixed",
                left: `${coords.left}px`,
                width: `${coords.width}px`,
                top: coords.placeAbove ? "auto" : `${coords.top + 6}px`,
                bottom: coords.placeAbove ? `${window.innerHeight - coords.top + 6}px` : "auto",
                maxHeight: `${Math.max(120, Math.min(280, (coords.placeAbove ? coords.top : window.innerHeight - coords.top) - 20))}px`,
                zIndex: 99999,
              }}
              className={cn(
                "bg-white/98 backdrop-blur-md border border-slate-200/90 rounded-2xl shadow-xl shadow-indigo-950/15 p-1.5",
                "overflow-y-auto overscroll-contain",
                "transition-all duration-150 ease-out",
                coords.placeAbove ? "origin-bottom animate-in fade-in zoom-in-95" : "origin-top animate-in fade-in zoom-in-95",
                dropdownClassName
              )}
            >
              {options.length === 0 ? (
                <div className="py-3 px-4 text-center text-xs text-[#64748d]">No options available</div>
              ) : (
                <div className="space-y-0.5">{renderItems()}</div>
              )}
            </div>,
            document.body
          )}
      </div>
    );
  }
);

Select.displayName = "Select";
export default Select;
