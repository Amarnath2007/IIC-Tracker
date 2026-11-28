import React, { useState, useEffect, useRef, useMemo } from 'react';
import type { FrameworkOption } from '@/utils/framework';
import {
  Search,
  ChevronDown,
  X,
  Check,
  Calendar,
  Sparkles,
  Award,
  BookOpen,
  FlaskConical,
  MoreHorizontal,
} from 'lucide-react';

interface ActivitySelectProps {
  options: FrameworkOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  quarter?: string;
  placeholder?: string;
  required?: boolean;
}

type CategoryTab = 'all' | 'calendar' | 'celebration' | 'nirf' | 'nisp' | 'rnd' | 'other';

export const ActivitySelect: React.FC<ActivitySelectProps> = ({
  options,
  value,
  onChange,
  disabled = false,
  quarter,
  placeholder,
  required = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<CategoryTab>('all');
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Find currently selected option
  const selectedOption = useMemo(() => {
    if (!value) return null;
    return options.find((opt) => opt.value === value) ||
      // Fallback check by title in case legacy title is stored
      options.find((opt) => opt.title.toLowerCase() === value.toLowerCase()) ||
      null;
  }, [options, value]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  // Focus search input when opened
  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setHighlightedIndex(-1);
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  // Filter options based on activeTab and searchQuery
  const filteredOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return options.filter((opt) => {
      // Filter by category tab if not 'all'
      if (activeTab !== 'all' && opt.category !== activeTab) {
        return false;
      }

      // If no search query, keep all matching the tab
      if (!q) return true;

      // Match query against title, code, group, detail, or label
      const codeMatch = opt.code ? opt.code.toLowerCase().includes(q) : false;
      const titleMatch = opt.title.toLowerCase().includes(q);
      const groupMatch = opt.group.toLowerCase().includes(q);
      const detailMatch = opt.detail ? opt.detail.toLowerCase().includes(q) : false;
      const labelMatch = opt.label.toLowerCase().includes(q);

      return codeMatch || titleMatch || groupMatch || detailMatch || labelMatch;
    });
  }, [options, searchQuery, activeTab]);

  // Group filtered options by group header
  const groupedOptions = useMemo(() => {
    const groups: Array<{ name: string; category: string; items: FrameworkOption[] }> = [];
    const groupMap = new Map<string, FrameworkOption[]>();

    filteredOptions.forEach((opt) => {
      if (!groupMap.has(opt.group)) {
        groupMap.set(opt.group, []);
      }
      groupMap.get(opt.group)!.push(opt);
    });

    groupMap.forEach((items, name) => {
      groups.push({
        name,
        category: items[0]?.category || 'other',
        items,
      });
    });

    return groups;
  }, [filteredOptions]);

  // Flat list of filtered options for keyboard navigation
  const flatFilteredOptions = useMemo(() => {
    return groupedOptions.flatMap((g) => g.items);
  }, [groupedOptions]);

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === ' ') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => {
        const next = prev + 1 >= flatFilteredOptions.length ? 0 : prev + 1;
        scrollHighlightedIntoView(next);
        return next;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => {
        const next = prev - 1 < 0 ? flatFilteredOptions.length - 1 : prev - 1;
        scrollHighlightedIntoView(next);
        return next;
      });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < flatFilteredOptions.length) {
        handleSelect(flatFilteredOptions[highlightedIndex]);
      }
    }
  };

  const scrollHighlightedIntoView = (index: number) => {
    const el = document.getElementById(`activity-opt-${index}`);
    if (el && listRef.current) {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  };

  const handleSelect = (option: FrameworkOption) => {
    onChange(option.value);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
  };

  // Helper for Category badge colors
  const getCategoryBadgeClass = (category: string) => {
    switch (category) {
      case 'calendar':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'celebration':
        return 'bg-teal-100 text-teal-800 border-teal-300';
      case 'nirf':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'nisp':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'rnd':
        return 'bg-purple-100 text-purple-800 border-purple-300';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-300';
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'calendar':
        return <Calendar className="w-3.5 h-3.5 text-emerald-700 inline mr-1" />;
      case 'celebration':
        return <Sparkles className="w-3.5 h-3.5 text-teal-700 inline mr-1" />;
      case 'nirf':
        return <Award className="w-3.5 h-3.5 text-blue-700 inline mr-1" />;
      case 'nisp':
        return <BookOpen className="w-3.5 h-3.5 text-amber-700 inline mr-1" />;
      case 'rnd':
        return <FlaskConical className="w-3.5 h-3.5 text-purple-700 inline mr-1" />;
      default:
        return <MoreHorizontal className="w-3.5 h-3.5 text-slate-700 inline mr-1" />;
    }
  };

  // Compute counts for tabs
  const categoryCounts = useMemo(() => {
    return {
      all: options.length,
      calendar: options.filter((o) => o.category === 'calendar').length,
      celebration: options.filter((o) => o.category === 'celebration').length,
      nirf: options.filter((o) => o.category === 'nirf').length,
      nisp: options.filter((o) => o.category === 'nisp').length,
      rnd: options.filter((o) => o.category === 'rnd').length,
    };
  }, [options]);

  const defaultPlaceholder = !quarter
    ? 'Select activity type (Calendar, NIRF, NISP, R&D)...'
    : 'Select or search activity type...';

  return (
    <div className="relative w-full" ref={containerRef}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`w-full min-h-[42px] px-3 py-2 text-left bg-white border rounded-xl text-xs sm:text-sm text-[#1C3027] transition shadow-xs flex items-center justify-between gap-2 ${
          isOpen
            ? 'ring-2 ring-[#198754] border-[#145A42]'
            : 'border-[#DFEAE2] hover:border-[#A3C9B0]'
        } ${disabled ? 'bg-slate-50 text-slate-400 cursor-not-allowed' : 'cursor-pointer'}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <div className="flex-1 flex items-center gap-2 overflow-hidden">
          {selectedOption ? (
            <div className="flex items-center gap-2 min-w-0">
              {selectedOption.code && (
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${getCategoryBadgeClass(
                    selectedOption.category
                  )}`}
                >
                  {selectedOption.code}
                </span>
              )}
              <span className="truncate font-medium text-[#1C3027]">
                {selectedOption.title}
              </span>
            </div>
          ) : (
            <span className="text-slate-400 truncate">
              {placeholder || defaultPlaceholder}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {selectedOption && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onChange('');
                }
              }}
              title="Clear selection"
              className="p-1 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 transition"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-[#145A42]' : ''
            }`}
          />
        </div>
      </button>

      {/* Hidden input for HTML5 form validation if required */}
      {required && (
        <input
          type="text"
          value={value}
          onChange={() => {}}
          tabIndex={-1}
          required={required}
          className="sr-only"
        />
      )}

      {/* Dropdown Menu Popover */}
      {isOpen && (
        <div
          className="absolute z-50 left-0 right-0 mt-1.5 bg-white border border-[#A3C9B0] rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[460px]"
          style={{ boxShadow: '0 12px 36px -4px rgba(20, 90, 66, 0.18), 0 4px 12px rgba(0, 0, 0, 0.05)' }}
        >
          {/* Header Search Bar */}
          <div className="p-2.5 bg-gradient-to-b from-[#F2FAF6] to-white border-b border-[#E0EFE7] space-y-2">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#145A42] absolute left-3 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search by code (e.g. FSI.SU, N3, R7, Q1.1) or keyword..."
                className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-white border border-[#C5DFCF] rounded-xl text-[#1C3027] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42] transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 text-slate-400 hover:text-slate-600 p-0.5 rounded-full hover:bg-slate-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick Filter Category Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] scrollbar-thin">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition ${
                  activeTab === 'all'
                    ? 'bg-[#145A42] text-white shadow-xs'
                    : 'bg-[#E5F5EC] text-[#145A42] hover:bg-[#D4EFE0]'
                }`}
              >
                All ({categoryCounts.all})
              </button>

              {categoryCounts.calendar > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('calendar')}
                  className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition flex items-center gap-1 ${
                    activeTab === 'calendar'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                  }`}
                >
                  <Calendar className="w-3 h-3" />
                  Calendar ({categoryCounts.calendar})
                </button>
              )}

              {categoryCounts.celebration > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('celebration')}
                  className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition flex items-center gap-1 ${
                    activeTab === 'celebration'
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'bg-teal-50 text-teal-800 hover:bg-teal-100 border border-teal-200'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  Celebrations ({categoryCounts.celebration})
                </button>
              )}

              <button
                type="button"
                onClick={() => setActiveTab('nirf')}
                className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition flex items-center gap-1 ${
                  activeTab === 'nirf'
                    ? 'bg-blue-700 text-white shadow-xs'
                    : 'bg-blue-50 text-blue-800 hover:bg-blue-100 border border-blue-200'
                }`}
              >
                <Award className="w-3 h-3" />
                NIRF ({categoryCounts.nirf})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('nisp')}
                className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition flex items-center gap-1 ${
                  activeTab === 'nisp'
                    ? 'bg-amber-700 text-white shadow-xs'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                }`}
              >
                <BookOpen className="w-3 h-3" />
                NISP ({categoryCounts.nisp})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('rnd')}
                className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition flex items-center gap-1 ${
                  activeTab === 'rnd'
                    ? 'bg-purple-700 text-white shadow-xs'
                    : 'bg-purple-50 text-purple-800 hover:bg-purple-100 border border-purple-200'
                }`}
              >
                <FlaskConical className="w-3 h-3" />
                R&D ({categoryCounts.rnd})
              </button>
            </div>
          </div>

          {/* Results Summary & Quarter Notice */}
          <div className="px-3 py-1.5 bg-[#FAFDFB] border-b border-[#EAF3EE] flex items-center justify-between text-[11px] text-slate-500">
            <span>
              Showing <strong className="text-[#145A42]">{flatFilteredOptions.length}</strong> activities
              {quarter ? ` for ${quarter}` : ''}
            </span>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-[#198754] font-medium hover:underline"
              >
                Reset search
              </button>
            )}
          </div>

          {/* Scrollable Grouped Options List */}
          <div
            ref={listRef}
            className="flex-1 overflow-y-auto divide-y divide-[#F0F5F2] p-1.5 space-y-2"
            role="listbox"
          >
            {groupedOptions.length === 0 ? (
              <div className="p-8 text-center">
                <Search className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs sm:text-sm font-semibold text-slate-700">No matching activities found</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Try searching with different keywords like &quot;FSI&quot;, &quot;R1&quot;, &quot;NISP&quot;, or &quot;Design&quot;.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveTab('all');
                  }}
                  className="mt-3 px-3 py-1 bg-[#E5F5EC] text-[#145A42] font-medium text-xs rounded-lg hover:bg-[#D4EFE0] transition"
                >
                  Clear all filters
                </button>
              </div>
            ) : (
              groupedOptions.map((group) => (
                <div key={group.name} className="pt-2 first:pt-0">
                  {/* Category / Sub-theme Header */}
                  <div className="px-2.5 py-1.5 mb-1 flex items-center gap-1.5 rounded-lg bg-[#F3F9F5] border border-[#E3EFE8] sticky top-0 z-10 backdrop-blur-xs">
                    {getCategoryIcon(group.category)}
                    <span className="text-[11px] font-bold text-[#145A42] uppercase tracking-wider">
                      {group.name}
                    </span>
                    <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full bg-white border border-[#D5E8DD] font-semibold text-slate-500">
                      {group.items.length}
                    </span>
                  </div>

                  {/* Items in this Group */}
                  <div className="space-y-0.5">
                    {group.items.map((opt) => {
                      const flatIndex = flatFilteredOptions.indexOf(opt);
                      const isSelected = selectedOption?.value === opt.value;
                      const isHighlighted = highlightedIndex === flatIndex;

                      return (
                        <div
                          key={opt.value}
                          id={`activity-opt-${flatIndex}`}
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => handleSelect(opt)}
                          onMouseEnter={() => setHighlightedIndex(flatIndex)}
                          className={`px-3 py-2.5 rounded-xl cursor-pointer transition flex items-start gap-2.5 text-left ${
                            isSelected
                              ? 'bg-[#E5F5EC] border border-[#A3C9B0] text-[#145A42] font-semibold shadow-2xs'
                              : isHighlighted
                              ? 'bg-[#F2FAF6] text-[#1C3027]'
                              : 'text-[#1C3027] hover:bg-[#F8FCFA]'
                          }`}
                        >
                          {/* Code pill */}
                          {opt.code && (
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-md border shrink-0 mt-0.5 ${getCategoryBadgeClass(
                                opt.category
                              )}`}
                            >
                              {opt.code}
                            </span>
                          )}

                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            <p className="text-xs sm:text-sm leading-snug line-clamp-2">
                              {opt.title}
                            </p>
                            {opt.detail && (
                              <p className="text-[11px] text-slate-500 font-normal mt-0.5 line-clamp-1">
                                {opt.detail}
                              </p>
                            )}
                          </div>

                          {/* Checkmark */}
                          {isSelected && (
                            <Check className="w-4 h-4 text-[#198754] shrink-0 mt-1" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer Notice */}
          <div className="px-3 py-2 bg-[#F8FCFA] border-t border-[#E8F2EC] flex items-center justify-between text-[11px] text-slate-500">
            <span>
              Tip: Use <kbd className="px-1 py-0.5 rounded bg-white border border-slate-200 text-[10px]">↑</kbd> <kbd className="px-1 py-0.5 rounded bg-white border border-slate-200 text-[10px]">↓</kbd> to navigate, <kbd className="px-1 py-0.5 rounded bg-white border border-slate-200 text-[10px]">Enter</kbd> to select
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-[#145A42] font-semibold hover:underline"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
export default ActivitySelect;
