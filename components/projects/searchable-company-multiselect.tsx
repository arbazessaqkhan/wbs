"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { Search, Building2, ChevronDown, X, ShieldCheck, Check } from "lucide-react";

export interface CompanyOption {
  id: string;
  name: string;
  code: string;
  regNumber?: string | null;
  email?: string | null;
  phone?: string | null;
  status: string;
  isArchived?: boolean;
}

interface SearchableCompanyMultiSelectProps {
  value: string[]; // array of company IDs
  onChange: (selectedIds: string[], selectedCompanies: CompanyOption[]) => void;
  disabled?: boolean;
}

export function SearchableCompanyMultiSelect({
  value = [],
  onChange,
  disabled = false,
}: SearchableCompanyMultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [openAbove, setOpenAbove] = useState(false);
  const [maxListHeight, setMaxListHeight] = useState(250);
  const [searchTerm, setSearchTerm] = useState("");
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [loading, setLoading] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);

  // Smart dropdown positioning to flip upwards if no space below
  const updateDropdownPosition = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const spaceBelow = viewportHeight - rect.bottom - 16;
    const spaceAbove = rect.top - 16;

    const shouldOpenAbove = spaceBelow < 300 && spaceAbove > spaceBelow;
    setOpenAbove(shouldOpenAbove);

    const availableSpace = shouldOpenAbove ? spaceAbove : spaceBelow;
    const computedMax = Math.max(120, Math.min(260, availableSpace - 100));
    setMaxListHeight(computedMax);
  };

  useEffect(() => {
    if (!isOpen) return;
    updateDropdownPosition();
    window.addEventListener("scroll", updateDropdownPosition, true);
    window.addEventListener("resize", updateDropdownPosition);
    return () => {
      window.removeEventListener("scroll", updateDropdownPosition, true);
      window.removeEventListener("resize", updateDropdownPosition);
    };
  }, [isOpen]);

  // Fetch active companies
  useEffect(() => {
    let isMounted = true;
    async function loadCompanies() {
      setLoading(true);
      try {
        const res = await fetch("/api/companies");
        if (res.ok) {
          const data = await res.json();
          if (isMounted) {
            setCompanies(data);
          }
        }
      } catch (err) {
        console.error("Failed to load contractor companies", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadCompanies();
    return () => {
      isMounted = false;
    };
  }, []);

  // Click outside to close
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const compMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);

  // Strictly maintain selection order (FIFO)
  const selectedCompanies = useMemo(
    () => value.map((id) => compMap.get(id)).filter(Boolean) as CompanyOption[],
    [value, compMap]
  );

  const filteredCompanies = companies.filter((c) => {
    if (c.isArchived) return false;
    const q = searchTerm.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      (c.regNumber && c.regNumber.toLowerCase().includes(q)) ||
      (c.email && c.email.toLowerCase().includes(q))
    );
  });

  const toggleSelect = (comp: CompanyOption) => {
    let newIds: string[];
    if (value.includes(comp.id)) {
      newIds = value.filter((id) => id !== comp.id);
    } else {
      newIds = [...value, comp.id];
    }
    const newSelected = newIds.map((id) => compMap.get(id)).filter(Boolean) as CompanyOption[];
    onChange(newIds, newSelected);
  };

  const removeCompany = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newIds = value.filter((item) => item !== id);
    const newSelected = newIds.map((id) => compMap.get(id)).filter(Boolean) as CompanyOption[];
    onChange(newIds, newSelected);
  };

  return (
    <div className="space-y-2 w-full relative" ref={containerRef}>
      {/* Trigger Area with Selected Chips */}
      <div
        onClick={() => {
          if (!disabled) {
            updateDropdownPosition();
            setIsOpen(!isOpen);
          }
        }}
        className={`w-full bg-[#f6f9fc] border rounded-xl p-2.5 text-xs text-left transition-all ${
          isOpen ? "border-emerald-700 ring-2 ring-emerald-700/20 bg-white" : "border-[#a8c3de] hover:border-emerald-700"
        } ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
      >
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-700" />
            <span className="font-semibold text-[#0d253d]">
              Select Contractor Firm(s) ({value.length} selected)
            </span>
          </div>
          <ChevronDown className={`w-4 h-4 text-[#64748d] transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
        </div>

        {/* Selected Chips */}
        {selectedCompanies.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {selectedCompanies.map((c, idx) => (
              <span
                key={c.id}
                className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-900 px-2.5 py-1 rounded-full text-[11px] font-medium"
              >
                <span className="w-4 h-4 rounded-full bg-emerald-200/90 text-emerald-800 text-[10px] font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <span>{c.name}</span>
                {c.code && (
                  <span className="text-[10px] text-emerald-700 font-mono">
                    ({c.code})
                  </span>
                )}
                {!disabled && (
                  <button
                    type="button"
                    onClick={(e) => removeCompany(c.id, e)}
                    className="hover:text-rose-600 rounded-full p-0.5 ml-0.5"
                    title="Remove company"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-[#64748d]">Click to select contractor company(ies) for this project...</p>
        )}
      </div>

      {/* Dropdown Menu with Smart Above/Below Flip */}
      {isOpen && (
        <div
          className={`absolute left-0 right-0 z-50 bg-white border border-[#a8c3de] rounded-2xl shadow-2xl overflow-hidden animate-in fade-in duration-150 ${
            openAbove
              ? "bottom-full mb-2 origin-bottom zoom-in-95"
              : "top-full mt-2 origin-top zoom-in-95"
          }`}
        >
          {/* Search Filter */}
          <div className="p-2.5 border-b border-[#e3e8ee] bg-[#f8fafc] flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-[#64748d] shrink-0" />
            <input
              type="text"
              autoFocus
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search contractor company name, code, registration..."
              className="w-full bg-transparent text-xs text-[#0d253d] placeholder:text-[#94a3b8] focus:outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="text-[#94a3b8] hover:text-[#0d253d]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Contractor Companies List with Checkboxes and Dynamic Clamped Height */}
          <div
            style={{ maxHeight: `${maxListHeight}px` }}
            className="overflow-y-auto divide-y divide-[#f1f5f9]"
          >
              {loading ? (
                <div className="p-4 text-center text-xs text-[#64748d]">Loading contractor firms...</div>
              ) : filteredCompanies.length === 0 ? (
                <div className="p-4 text-center text-xs text-[#64748d]">
                  No contractor companies match &quot;{searchTerm}&quot;
                </div>
              ) : (
                filteredCompanies.map((c) => {
                  const selectedIndex = value.indexOf(c.id);
                  const isSelected = selectedIndex !== -1;
                  return (
                    <div
                      key={c.id}
                      onClick={() => toggleSelect(c)}
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        isSelected ? "bg-emerald-50/70" : "hover:bg-[#f8fafc]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}} // handled by parent div onClick
                          className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-700 cursor-pointer"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-xs text-[#0d253d] truncate">{c.name}</span>
                            <span className="text-[10px] font-mono bg-slate-100 text-[#475569] px-1.5 py-0.5 rounded">
                              {c.code}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-[#64748d] mt-0.5">
                            {c.email && <span>{c.email}</span>}
                            {c.regNumber && <span>• Reg: {c.regNumber}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isSelected && (
                          <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full">
                            #{selectedIndex + 1}
                          </span>
                        )}
                        {c.status === "ACTIVE" && (
                          <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

          {/* Footer Summary */}
          <div className="p-2.5 border-t border-[#e3e8ee] bg-[#f8fafc] flex items-center justify-between text-[11px] text-[#64748d]">
            <span className="font-semibold">{value.length} contractor firm(s) selected</span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="bg-emerald-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-semibold hover:bg-emerald-800 shadow-xs cursor-pointer active:scale-95 transition-all"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
