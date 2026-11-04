"use client";

import { useState, useEffect, useRef } from "react";
import { Search, Building2, Check, ChevronDown, X } from "lucide-react";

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

interface SearchableCompanySelectProps {
  value?: string; // selected companyId
  onChange: (company: CompanyOption | null) => void;
  disabled?: boolean;
  required?: boolean;
}

export function SearchableCompanySelect({
  value,
  onChange,
  disabled = false,
  required = false,
}: SearchableCompanySelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [openAbove, setOpenAbove] = useState(false);
  const [maxListHeight, setMaxListHeight] = useState(240);
  const [searchTerm, setSearchTerm] = useState("");
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCompany, setSelectedCompany] = useState<CompanyOption | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Smart dropdown positioning to flip upwards if no space below
  const updateDropdownPosition = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const spaceBelow = viewportHeight - rect.bottom - 16;
    const spaceAbove = rect.top - 16;

    const shouldOpenAbove = spaceBelow < 280 && spaceAbove > spaceBelow;
    setOpenAbove(shouldOpenAbove);

    const availableSpace = shouldOpenAbove ? spaceAbove : spaceBelow;
    const computedMax = Math.max(120, Math.min(260, availableSpace - 80));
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

  // Fetch companies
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
            if (value) {
              const matched = data.find((c: CompanyOption) => c.id === value);
              if (matched) setSelectedCompany(matched);
            }
          }
        }
      } catch (err) {
        console.error("Failed to load companies", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadCompanies();
    return () => {
      isMounted = false;
    };
  }, [value]);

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

  const filteredCompanies = companies.filter((c: CompanyOption) => {
    if (c.isArchived) return false;
    const q = searchTerm.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      (c.regNumber && c.regNumber.toLowerCase().includes(q)) ||
      (c.email && c.email.toLowerCase().includes(q))
    );
  });

  const handleSelect = (company: CompanyOption) => {
    setSelectedCompany(company);
    onChange(company);
    setIsOpen(false);
    setSearchTerm("");
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedCompany(null);
    onChange(null);
    setSearchTerm("");
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            updateDropdownPosition();
            setIsOpen(!isOpen);
          }
        }}
        className={`w-full bg-[#f6f9fc] border rounded-xl px-3.5 py-2.5 text-xs text-left flex items-center justify-between transition-all ${
          isOpen ? "border-[#047857] ring-2 ring-[#047857]/20 bg-white" : "border-[#a8c3de] hover:border-[#047857]"
        } ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
      >
        <div className="flex items-center gap-2.5 overflow-hidden">
          <Building2 className="w-4 h-4 text-[#047857] shrink-0" />
          {selectedCompany ? (
            <div className="truncate">
              <span className="font-semibold text-[#0d253d]">{selectedCompany.name}</span>
              <span className="text-[10px] text-[#64748d] ml-2 font-mono">({selectedCompany.code})</span>
            </div>
          ) : (
            <span className="text-[#64748d]">Search and select contractor company...</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 ml-2">
          {selectedCompany && !disabled && (
            <span
              onClick={handleClear}
              className="p-1 text-[#64748d] hover:text-rose-600 rounded-full hover:bg-rose-50 transition-colors"
              title="Clear selection"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown className={`w-4 h-4 text-[#64748d] transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
        </div>
      </button>

      {/* Hidden input for HTML form validation */}
      {required && (
        <input
          type="text"
          value={selectedCompany ? selectedCompany.id : ""}
          required
          tabIndex={-1}
          className="sr-only"
          onChange={() => {}}
        />
      )}

      {/* Dropdown Menu with Smart Above/Below Flip */}
      {isOpen && (
        <div
          className={`absolute left-0 right-0 z-50 bg-white border border-[#a8c3de] rounded-2xl shadow-2xl overflow-hidden animate-in fade-in duration-150 ${
            openAbove
              ? "bottom-full mb-2 origin-bottom zoom-in-95"
              : "top-full mt-2 origin-top zoom-in-95"
          }`}
        >
          {/* Search Box */}
          <div className="p-2.5 border-b border-[#e3e8ee] bg-[#f8fafc] flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-[#64748d] shrink-0" />
            <input
              type="text"
              autoFocus
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Type to filter companies by name, code, registration..."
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

          {/* Options List with Dynamic Clamped Height */}
          <div
            style={{ maxHeight: `${maxListHeight}px` }}
            className="overflow-y-auto divide-y divide-[#f1f5f9]"
          >
            {loading ? (
              <div className="p-4 text-center text-xs text-[#64748d]">Loading registered companies...</div>
            ) : filteredCompanies.length === 0 ? (
              <div className="p-4 text-center text-xs text-[#64748d]">
                No companies match &quot;{searchTerm}&quot;
              </div>
            ) : (
              filteredCompanies.map((c) => {
                const isSelected = selectedCompany?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelect(c)}
                    className={`w-full text-left px-3.5 py-2.5 flex items-start justify-between gap-3 transition-colors ${
                      isSelected ? "bg-emerald-50 text-emerald-950 font-semibold" : "hover:bg-[#f8fafc]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-[#0d253d] truncate">{c.name}</span>
                        <span className="text-[10px] font-mono bg-slate-100 text-[#475569] px-1.5 py-0.5 rounded">
                          {c.code}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-[#64748d] mt-0.5">
                        {c.regNumber && <span>Reg: {c.regNumber}</span>}
                        {c.email && <span>{c.email}</span>}
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
