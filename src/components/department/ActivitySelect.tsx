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
      if (activeTab !== 'all' && opt.category !== activeTab) {
        return false;
      }
      if (!q) return true;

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

  const getCategoryBadgeClass = (category: string) => {
    switch (category) {
      case 'calendar':
        return 'bg-[#183424] text-[#7bd6a0] border-[#2c3d38]';
      case 'celebration':
        return 'bg-[#14302d] text-[#5cc4a8] border-[#2c3d38]';
      case 'nirf':
        return 'bg-[#1c2c42] text-[#9cc0ef] border-[#2c3d38]';
      case 'nisp':
        return 'bg-[#2c2040] text-[#cfaef0] border-[#2c3d38]';
      case 'rnd':
        return 'bg-[#261f36] text-[#d4bbf0] border-[#2c3d38]';
      default:
        return 'bg-[#1c2a26] text-[#a1bcb3] border-[#2c3d38]';
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'calendar':
        return <Calendar className="w-3.5 h-3.5 text-[#7bd6a0] inline mr-1" />;
      case 'celebration':
        return <Sparkles className="w-3.5 h-3.5 text-[#5cc4a8] inline mr-1" />;
      case 'nirf':
        return <Award className="w-3.5 h-3.5 text-[#9cc0ef] inline mr-1" />;
      case 'nisp':
        return <BookOpen className="w-3.5 h-3.5 text-[#cfaef0] inline mr-1" />;
      case 'rnd':
        return <FlaskConical className="w-3.5 h-3.5 text-[#d4bbf0] inline mr-1" />;
      default:
        return <MoreHorizontal className="w-3.5 h-3.5 text-[#a1bcb3] inline mr-1" />;
    }
  };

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
        className={`w-full min-h-[42px] px-3 py-2 text-left bg-[#16211e] border rounded-md text-xs sm:text-sm text-[#e4ede9] transition flex items-center justify-between gap-2 ${
          isOpen
            ? 'border-[#5cc4a8] ring-1 ring-[#5cc4a8]'
            : 'border-[#2c3d38] hover:border-[#5cc4a8]'
        } ${disabled ? 'opacity-50 cursor-not-allowed bg-[#1c2a26]' : 'cursor-pointer'}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <div className="flex-1 flex items-center gap-2 overflow-hidden">
          {selectedOption ? (
            <div className="flex items-center gap-2 min-w-0">
              {selectedOption.code && (
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-sm border shrink-0 ${getCategoryBadgeClass(
                    selectedOption.category
                  )}`}
                >
                  {selectedOption.code}
                </span>
              )}
              <span className="truncate font-medium text-[#e4ede9]">
                {selectedOption.title}
              </span>
            </div>
          ) : (
            <span className="text-[#a1bcb3] truncate">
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
              className="p-1 text-[#a1bcb3] hover:text-[#f09691] rounded hover:bg-[#3d1f1c] transition"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-[#a1bcb3] transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-[#5cc4a8]' : ''
            }`}
          />
        </div>
      </button>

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
          className="absolute z-50 left-0 right-0 mt-1.5 bg-[#16211e] border border-[#2c3d38] rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[460px]"
          style={{ boxShadow: '0 12px 36px -4px rgba(0, 0, 0, 0.6), 0 4px 12px rgba(0, 0, 0, 0.4)' }}
        >
          {/* Header Search Bar */}
          <div className="p-2.5 bg-[#1c2a26] border-b border-[#2c3d38] space-y-2">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#5cc4a8] absolute left-3 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search by code (e.g. FSI.SU, N3, R7, Q1.1) or keyword..."
                className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-[#16211e] border border-[#2c3d38] rounded-md text-[#e4ede9] placeholder-[#9db0a9] focus:outline-none focus:border-[#5cc4a8] transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 text-[#9db0a9] hover:text-[#e4ede9] p-0.5 rounded-full"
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
                className={`px-2.5 py-1 rounded font-medium whitespace-nowrap transition ${
                  activeTab === 'all'
                    ? 'bg-[#5cc4a8] text-[#0b1a16] font-bold'
                    : 'bg-[#1c2a26] text-[#a1bcb3] hover:bg-[#1d3a33] hover:text-[#e4ede9]'
                }`}
              >
                All ({categoryCounts.all})
              </button>

              {categoryCounts.calendar > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('calendar')}
                  className={`px-2.5 py-1 rounded font-medium whitespace-nowrap transition flex items-center gap-1 ${
                    activeTab === 'calendar'
                      ? 'bg-[#7bd6a0] text-[#0b1a16] font-bold'
                      : 'bg-[#183424] text-[#7bd6a0] hover:bg-[#1d3a33] border border-[#2c3d38]'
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
                  className={`px-2.5 py-1 rounded font-medium whitespace-nowrap transition flex items-center gap-1 ${
                    activeTab === 'celebration'
                      ? 'bg-[#5cc4a8] text-[#0b1a16] font-bold'
                      : 'bg-[#14302d] text-[#5cc4a8] hover:bg-[#1d3a33] border border-[#2c3d38]'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  Celebrations ({categoryCounts.celebration})
                </button>
              )}

              <button
                type="button"
                onClick={() => setActiveTab('nirf')}
                className={`px-2.5 py-1 rounded font-medium whitespace-nowrap transition flex items-center gap-1 ${
                  activeTab === 'nirf'
                    ? 'bg-[#9cc0ef] text-[#0b1a16] font-bold'
                    : 'bg-[#1c2c42] text-[#9cc0ef] hover:bg-[#1d3a33] border border-[#2c3d38]'
                }`}
              >
                <Award className="w-3 h-3" />
                NIRF ({categoryCounts.nirf})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('nisp')}
                className={`px-2.5 py-1 rounded font-medium whitespace-nowrap transition flex items-center gap-1 ${
                  activeTab === 'nisp'
                    ? 'bg-[#cfaef0] text-[#0b1a16] font-bold'
                    : 'bg-[#2c2040] text-[#cfaef0] hover:bg-[#1d3a33] border border-[#2c3d38]'
                }`}
              >
                <BookOpen className="w-3 h-3" />
                NISP ({categoryCounts.nisp})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('rnd')}
                className={`px-2.5 py-1 rounded font-medium whitespace-nowrap transition flex items-center gap-1 ${
                  activeTab === 'rnd'
                    ? 'bg-[#d4bbf0] text-[#0b1a16] font-bold'
                    : 'bg-[#261f36] text-[#d4bbf0] hover:bg-[#1d3a33] border border-[#2c3d38]'
                }`}
              >
                <FlaskConical className="w-3 h-3" />
                R&D ({categoryCounts.rnd})
              </button>
            </div>
          </div>

          {/* Results Summary */}
          <div className="px-3 py-1.5 bg-[#16211e] border-b border-[#2c3d38] flex items-center justify-between text-[11px] text-[#a1bcb3]">
            <span>
              Showing <strong className="text-[#5cc4a8]">{flatFilteredOptions.length}</strong> activities
              {quarter ? ` for ${quarter}` : ''}
            </span>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-[#5cc4a8] font-medium hover:underline"
              >
                Reset search
              </button>
            )}
          </div>

          {/* Scrollable Grouped Options List */}
          <div
            ref={listRef}
            className="flex-1 overflow-y-auto divide-y divide-[#2c3d38] p-1.5 space-y-2"
            role="listbox"
          >
            {groupedOptions.length === 0 ? (
              <div className="p-8 text-center">
                <Search className="w-8 h-8 text-[#5a6b65] mx-auto mb-2" />
                <p className="text-xs sm:text-sm font-semibold text-[#e4ede9]">No matching activities found</p>
                <p className="text-[11px] text-[#a1bcb3] mt-1">
                  Try searching with keywords like &quot;FSI&quot;, &quot;R1&quot;, &quot;NISP&quot;, or &quot;Design&quot;.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveTab('all');
                  }}
                  className="mt-3 px-3 py-1 bg-[#1d3a33] text-[#5cc4a8] font-medium text-xs rounded hover:bg-[#2c3d38] transition"
                >
                  Clear all filters
                </button>
              </div>
            ) : (
              groupedOptions.map((group) => (
                <div key={group.name} className="pt-2 first:pt-0">
                  {/* Category Header */}
                  <div className="px-2.5 py-1.5 mb-1 flex items-center gap-1.5 rounded bg-[#1c2a26] border border-[#2c3d38] sticky top-0 z-10">
                    {getCategoryIcon(group.category)}
                    <span className="text-[11px] font-bold text-[#5cc4a8] uppercase tracking-wider">
                      {group.name}
                    </span>
                    <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full bg-[#16211e] border border-[#2c3d38] font-semibold text-[#a1bcb3]">
                      {group.items.length}
                    </span>
                  </div>

                  {/* Items */}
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
                          className={`px-3 py-2.5 rounded cursor-pointer transition flex items-start gap-2.5 text-left ${
                            isSelected
                              ? 'bg-[#1d3a33] border border-[#5cc4a8] text-[#5cc4a8] font-semibold'
                              : isHighlighted
                              ? 'bg-[#1c2a26] text-[#e4ede9]'
                              : 'text-[#e4ede9] hover:bg-[#1c2a26]'
                          }`}
                        >
                          {opt.code && (
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-sm border shrink-0 mt-0.5 ${getCategoryBadgeClass(
                                opt.category
                              )}`}
                            >
                              {opt.code}
                            </span>
                          )}

                          <div className="flex-1 min-w-0">
                            <p className="text-xs sm:text-sm leading-snug line-clamp-2">
                              {opt.title}
                            </p>
                            {opt.detail && (
                              <p className="text-[11px] text-[#a1bcb3] font-normal mt-0.5 line-clamp-1">
                                {opt.detail}
                              </p>
                            )}
                          </div>

                          {isSelected && (
                            <Check className="w-4 h-4 text-[#5cc4a8] shrink-0 mt-1" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer Tip */}
          <div className="px-3 py-2 bg-[#1c2a26] border-t border-[#2c3d38] flex items-center justify-between text-[11px] text-[#a1bcb3]">
            <span>
              Tip: Use <kbd className="px-1 py-0.5 rounded bg-[#16211e] border border-[#2c3d38] text-[10px]">↑</kbd> <kbd className="px-1 py-0.5 rounded bg-[#16211e] border border-[#2c3d38] text-[10px]">↓</kbd> to navigate, <kbd className="px-1 py-0.5 rounded bg-[#16211e] border border-[#2c3d38] text-[10px]">Enter</kbd> to select
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-[#5cc4a8] font-semibold hover:underline"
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
