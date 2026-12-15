'use client';

import React, { useState, useRef, useEffect } from 'react';
import { CalendarRange, ChevronDown, Check } from 'lucide-react';
import { useAcademicYear } from '@/components/AcademicYearContext';

/**
 * Dropdown Pemilihan Tahun Ajaran untuk Navbar (Desktop & Mobile) serta Filter Dashboard.
 * Pilihan tersimpan di query parameter URL `?tahunAjaran=...` dan tetap konsisten di semua halaman.
 */
export default function AcademicYearSelector({
  variant = 'navbar', // 'navbar' | 'mobile' | 'inline'
  align = 'right', // 'left' | 'right'
  onSelected,
}) {
  const { academicYearId, academicYear, allYears, setAcademicYear } = useAcademicYear();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleSelect = (id) => {
    setOpen(false);
    if (id !== academicYearId) {
      setAcademicYear(id);
    }
    if (typeof onSelected === 'function') {
      onSelected(id);
    }
  };

  // Mode Mobile Drawer: tombol pilihan langsung yang ramah sentuhan
  if (variant === 'mobile') {
    return (
      <div className="px-2.5 py-2.5 rounded-2xl bg-[#F4F8F5] border border-[#D8E5DC] space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-semibold text-[#5C6D66] flex items-center gap-1.5">
            <CalendarRange className="w-3.5 h-3.5 text-[#246D67]" aria-hidden="true" />
            Tahun Ajaran
          </span>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${academicYear.statusMeta.badgeClass}`}
          >
            {academicYear.statusMeta.shortBadge}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {allYears.map((yr) => {
            const active = yr.id === academicYearId;
            return (
              <button
                key={yr.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelect(yr.id)}
                className={`flex flex-col items-start justify-center min-h-[44px] px-3 py-2 rounded-xl text-left border transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] ${
                  active
                    ? 'bg-[#246D67] text-white border-[#246D67]'
                    : 'bg-white text-[#0F1714] border-[#D8E5DC] hover:border-[#246D67]/60'
                }`}
              >
                <span className="text-xs font-bold leading-tight">{yr.name}</span>
                <span
                  className={`text-[10.5px] mt-0.5 ${
                    active ? 'text-white' : 'text-[#5C6D66]'
                  }`}
                >
                  {yr.statusMeta.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const isUpcoming = academicYear.status === 'upcoming';

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Pilih Tahun Ajaran, saat ini ${academicYear.name}`}
        title={`Periode aktif: ${academicYear.fullLabel}. Klik untuk berpindah Tahun Ajaran.`}
        className={`inline-flex items-center gap-1.5 h-11 lg:h-10 px-2.5 2xl:px-3.5 rounded-full text-[11px] 2xl:text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] ${
          isUpcoming
            ? 'bg-[#FEF4D6] text-[#7A5600] border-[#C6A66B] hover:bg-[#FCE8B2]'
            : variant === 'inline'
              ? 'bg-[#F4F8F5] text-[#0F1714] border-[#D8E5DC] hover:bg-[#E3F7EC] hover:text-[#157A46]'
              : 'bg-white text-[#0F1714] border-[#D8E5DC] hover:bg-[#F4F8F5]'
        }`}
      >
        <CalendarRange
          className={`w-3.5 h-3.5 shrink-0 ${isUpcoming ? 'text-[#7A5600]' : 'text-[#157A46]'}`}
          aria-hidden="true"
        />
        <span className="hidden 2xl:inline text-[11px] text-[#5C6D66] font-semibold">TA</span>
        <span className="font-bold tabular-nums">{academicYear.name}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#5C6D66] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Daftar Tahun Ajaran"
          className={`absolute ${align === 'left' ? 'left-0' : 'right-0'} mt-1.5 w-64 rounded-2xl bg-white border border-[#D8E5DC] tooltip-shadow py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150`}
        >
          <div className="px-3 py-1.5 border-b border-[#E4F0E8]">
            <p className="text-[11px] font-semibold text-[#5C6D66]">
              Pilih Periode Tahun Ajaran
            </p>
          </div>
          <div className="p-1 space-y-0.5">
            {allYears.map((yr) => {
              const active = yr.id === academicYearId;
              return (
                <button
                  key={yr.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => handleSelect(yr.id)}
                  className={`w-full flex items-start justify-between gap-2 min-h-[44px] px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] ${
                    active
                      ? 'bg-[#E8F1EF] text-[#17514C]'
                      : 'text-[#0F1714] hover:bg-[#F4F8F5]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold">{yr.name}</span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${yr.statusMeta.badgeClass}`}
                      >
                        {yr.statusMeta.shortBadge}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#5C6D66] mt-0.5 truncate">
                      {yr.hijriLabel ? `${yr.hijriLabel} • ` : ''}
                      {yr.statusMeta.label}
                    </p>
                  </div>
                  {active && <Check className="w-4 h-4 text-[#17514C] shrink-0 mt-0.5" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
